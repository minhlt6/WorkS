import { useState } from 'react';
import { router } from 'expo-router';
import { Linking, Platform, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getApplicationStageLabel,
  getCertificateName,
  getLifecycleDictionary,
  getPortName,
  getRankName,
  getVerifyStatusLabel,
  localizeApplicationContent,
  localizeCvDocumentForDisplay,
  localizeFreeSeafarerText,
  MARITIME_PORTS,
  type SeafarerCvDocument,
} from '@crewlink/maritime-constants';
import type {
  ApplicantCertificateDto,
  ApplicationStage,
  CurrencyCode,
  InterviewMode,
  JobApplicationDto,
} from '@crewlink/shared-types';
import { useM5Copy } from '../../constants/m5-i18n';
import { api, apiRequest } from '../../services/api-client';
import { useAuthStore } from '../../store/auth.store';
import { useI18n } from '../../store/language.store';
import {
  Badge,
  Button,
  Card,
  Chip,
  clean,
  color,
  DateField,
  Dialog,
  Divider,
  Empty,
  Fact,
  Field,
  Input,
  Loading,
  Notice,
  Row,
  Segmented,
  Select,
  space,
  T,
  Tap,
  useCopy,
  useScreenSize,
} from '../../ui';
import { CvDialog } from '../cv/CvDialog';
import { ReviewDialog } from '../trust/TrustDialogs';

const STAGES: readonly ApplicationStage[] = [
  'APPLIED',
  'SHORTLISTED',
  'INTERVIEW',
  'OFFERED',
  'SIGNED_ON',
  'REJECTED',
  'WITHDRAWN',
];

export function Applicants({
  applications,
  loading,
}: {
  applications: JobApplicationDto[];
  loading: boolean;
}) {
  const { language } = useI18n();
  const c = useCopy();
  const [stage, setStage] = useState<ApplicationStage | 'ALL'>('ALL');
  const [cv, setCv] = useState<SeafarerCvDocument | null>(null);

  if (loading) return <Loading />;
  if (applications.length === 0) {
    return (
      <Card>
        <Empty icon="users" title={c('noApplicants')} sub={c('noApplicantsSub')} />
      </Card>
    );
  }

  const shown = applications
    .filter((a) => stage === 'ALL' || a.stage === stage)
    .sort((a, b) => b.matchScore - a.matchScore);

  return (
    <View style={{ gap: space.lg }}>
      <Row wrap>
        <Chip
          label={`${c('allStages')} (${applications.length})`}
          selected={stage === 'ALL'}
          onPress={() => setStage('ALL')}
        />
        {STAGES.map((s) => {
          const n = applications.filter((a) => a.stage === s).length;
          return n > 0 || s === stage ? (
            <Chip
              key={s}
              label={`${getApplicationStageLabel(s, language)} (${n})`}
              selected={stage === s}
              onPress={() => setStage(s)}
            />
          ) : null;
        })}
      </Row>
      {shown.map((app) => (
        <ApplicantCard key={app.id} app={app} onOpenCv={setCv} />
      ))}
      <CvDialog
        cv={cv}
        title={cv ? localizeCvDocumentForDisplay(cv, language).cvTitle : ''}
        onClose={() => setCv(null)}
      />
    </View>
  );
}

function ApplicantCard({
  app,
  onOpenCv,
}: {
  app: JobApplicationDto;
  onOpenCv: (cv: SeafarerCvDocument) => void;
}) {
  const { compact } = useScreenSize();
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const { language, dict, extra, cvDict, fmt } = useI18n();
  const t = dict.employer;
  const x = cvDict.employerExtra;
  const life = getLifecycleDictionary(language).employerExtended;
  const chatCopy = getLifecycleDictionary(language).chatAndNotifications;
  const myJobsLife = getLifecycleDictionary(language).myJobsExtended;
  const m5 = useM5Copy();
  const c = useCopy();
  const loc = localizeApplicationContent(app, language);
  const free = (v?: string | null) => localizeFreeSeafarerText(v, language);

  const [certsModal, setCertsModal] = useState<ApplicantCertificateDto[] | null>(null);
  const [interviewOpen, setInterviewOpen] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const [endorseOpen, setEndorseOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(
    null,
  );

  const move = useMutation({
    mutationFn: (stage: string) =>
      apiRequest<JobApplicationDto>(`/applications/${app.id}/stage`, {
        method: 'PATCH',
        authenticated: true,
        body: JSON.stringify({ stage }),
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['marketplace-applications', userId] }),
  });

  const loadDetail = useMutation({
    mutationFn: async () => api.applications.getApplicationDetail(app.id),
  });

  const loadCv = useMutation({
    mutationFn: async () =>
      app.attachedCvSnapshot ??
      (await api.applications.getApplicationDetail(app.id)).attachedCvSnapshot ??
      null,
    onSuccess: (doc) => {
      if (doc) onOpenCv(doc);
    },
  });

  const openScans = async () => {
    setActionNotice(null);
    try {
      const detail = await loadDetail.mutateAsync();
      setCertsModal(detail.applicantCertificates ?? []);
    } catch (err) {
      setActionNotice({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      });
    }
  };

  const startChat = useMutation({
    mutationFn: () => api.chat.createThread({ applicationId: app.id }),
    onSuccess: (thread) => {
      router.push(`/chat/${thread.id}` as never);
    },
    onError: (err) => {
      setActionNotice({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      });
    },
  });

  const openZalo = () => {
    const digits = app.candidatePhone.replace(/\D/g, '');
    if (!digits) return;
    const url = `https://zalo.me/${digits}`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      void Linking.openURL(url);
    }
  };

  const callPhone = () => {
    if (!app.candidatePhone) return;
    void Linking.openURL(`tel:${app.candidatePhone}`);
  };

  const hasCv = Boolean(app.attachedCvId || app.attachedCvTitle || app.attachedCvSnapshot);
  const failure = move.error ?? loadCv.error;
  const cell = { flexGrow: 1, flexBasis: 190 } as const;
  const verifiedCerts = app.verifiedCertCodes ?? [];
  const selfCerts = app.selfDeclaredCertCodes ?? [];
  const seamanDisplay = app.seamanBookNumber || app.seamanBookNumberMasked;

  return (
    <Card style={{ padding: space.lg }}>
      <Row wrap gap={space.md} style={{ alignItems: 'flex-start' }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 240, minWidth: 0, gap: 2 }}>
          <Row wrap>
            <T variant="h2">{app.candidateName}</T>
            <Badge
              tone={app.matchScore >= 75 ? 'ok' : app.matchScore >= 50 ? 'primary' : 'neutral'}
              label={fmt(t.atsMatchScore, { score: app.matchScore })}
            />
            {app.source === 'JOB_INVITATION' && <Badge tone="primary" label="INVITED" />}
          </Row>
          <T tone="inkSoft">
            {`${getRankName(app.currentRankCode, language, { withShortCode: true })} • ${fmt(t.atsCandidateMonths, { months: app.totalSeaMonths })}`}
          </T>
          <T variant="small" tone="inkMuted">
            {fmt(t.atsAppliedFor, { title: loc.jobTitle })}
          </T>
        </View>
        {app.stage === 'WITHDRAWN' ? (
          <Badge tone="sand" label={getApplicationStageLabel('WITHDRAWN', language)} />
        ) : (
          <Field
            label={c('moveTo')}
            style={{ width: compact ? '100%' : 210, maxWidth: '100%', minWidth: 0 }}
          >
            <Select
              label={`${c('moveTo')}: ${app.candidateName}`}
              value={move.isPending ? move.variables : app.stage}
              onChange={(stage) => move.mutate(stage)}
              options={STAGES.filter(
                (s) => s !== 'WITHDRAWN' && (s !== 'APPLIED' || app.stage === 'APPLIED'),
              ).map((s) => ({
                value: s,
                label: getApplicationStageLabel(s, language),
              }))}
            />
          </Field>
        )}
      </Row>

      <Row wrap gap={space.lg} style={{ alignItems: 'flex-start' }}>
        <Fact
          style={cell}
          label={c('viewContact')}
          value={`${app.candidatePhone}\n${app.candidateEmail}`}
        />
        {app.homeCityVi ? (
          <Fact style={cell} label={extra.vaultTemplates.homeCityLabel} value={free(app.homeCityVi)} />
        ) : null}
        {seamanDisplay ? (
          <Fact style={cell} label={extra.vaultTemplates.seamanBookLabel} value={seamanDisplay} />
        ) : null}
        {app.certificateGradeVi || app.englishLevelVi ? (
          <Fact
            style={cell}
            label={extra.vaultTemplates.certGradeLabel}
            value={[free(app.certificateGradeVi), free(app.englishLevelVi)]
              .filter(Boolean)
              .join(' • ')}
          />
        ) : null}
      </Row>

      {(verifiedCerts.length > 0 || selfCerts.length > 0) && (
        <Row wrap gap={6}>
          {verifiedCerts.map((code) => (
            <Badge
              key={`v-${code}`}
              tone="ok"
              icon="check-circle"
              label={`${getCertificateName(code, language).split(' (')[0] ?? code} • ${life.verifiedCertBadge}`}
            />
          ))}
          {selfCerts.map((code) => (
            <Badge
              key={`s-${code}`}
              tone="sand"
              label={`${getCertificateName(code, language).split(' (')[0] ?? code} • ${life.selfDeclaredCertBadge}`}
            />
          ))}
        </Row>
      )}

      {app.bio ? <T style={{ maxWidth: 760 }}>{free(app.bio)}</T> : null}
      {loc.coverNote ? (
        <T tone="inkSoft" style={{ maxWidth: 760 }}>
          {fmt(x.atsCoverNotePrefix, { note: loc.coverNote })}
        </T>
      ) : null}
      {loc.warnings.length > 0 && (
        <Notice tone="sand" title={t.atsWarningPrefix}>
          {loc.warnings.map(clean).join('\n')}
        </Notice>
      )}
      {failure && (
        <Notice tone="danger">
          {failure instanceof Error ? failure.message : dict.auth.tryAgainFallback}
        </Notice>
      )}
      {actionNotice && <Notice tone={actionNotice.tone}>{actionNotice.text}</Notice>}
      {loadCv.isSuccess && loadCv.data === null && <Notice tone="sand">{c('cvMissing')}</Notice>}

      <Row wrap gap={space.sm}>
        {hasCv && (
          <Button
            kind="secondary"
            size="sm"
            icon="file-text"
            loading={loadCv.isPending}
            label={clean(x.viewCandidateCvBtn)}
            onPress={() => loadCv.mutate()}
          />
        )}
        {app.sharePrivateDocs && (
          <Button
            kind="secondary"
            size="sm"
            icon="eye"
            loading={loadDetail.isPending}
            label={life.viewDocScanBtn}
            onPress={() => void openScans()}
          />
        )}
        <Button
          kind="secondary"
          size="sm"
          icon="calendar"
          disabled={app.stage === 'WITHDRAWN'}
          label={life.scheduleInterviewBtn}
          onPress={() => setInterviewOpen(true)}
        />
        <Button
          kind="secondary"
          size="sm"
          icon="award"
          disabled={app.stage === 'WITHDRAWN'}
          label={life.sendOfferBtn}
          onPress={() => setOfferOpen(true)}
        />
        <Button
          kind="secondary"
          size="sm"
          icon="check-square"
          label={life.endorseSeaServiceBtn}
          onPress={() => setEndorseOpen(true)}
        />
        <Button
          kind="secondary"
          size="sm"
          icon="message-square"
          loading={startChat.isPending}
          label={myJobsLife.openChatBtn}
          onPress={() => startChat.mutate()}
        />
        <Button kind="ghost" size="sm" icon="phone" label={chatCopy.callPhoneBtn} onPress={callPhone} />
        <Button kind="ghost" size="sm" icon="message-circle" label={chatCopy.openZaloBtn} onPress={openZalo} />
        {app.stage === 'SIGNED_ON' && (
          <Button
            kind="primary"
            size="sm"
            icon="star"
            label={myJobsLife.leaveReviewBtn}
            onPress={() => setReviewOpen(true)}
          />
        )}
      </Row>

      {certsModal !== null && (
        <ApplicantScansDialog
          candidateName={app.candidateName}
          certs={certsModal}
          onClose={() => setCertsModal(null)}
        />
      )}
      {interviewOpen && (
        <ScheduleInterviewDialog
          applicationId={app.id}
          candidateName={app.candidateName}
          onDone={() => {
            void queryClient.invalidateQueries({ queryKey: ['marketplace-applications', userId] });
            setActionNotice({ tone: 'ok', text: life.scheduleInterviewBtn });
          }}
          onClose={() => setInterviewOpen(false)}
        />
      )}
      {offerOpen && (
        <SendOfferDialog
          applicationId={app.id}
          candidateName={app.candidateName}
          onDone={() => {
            void queryClient.invalidateQueries({ queryKey: ['marketplace-applications', userId] });
            setActionNotice({ tone: 'ok', text: life.sendOfferBtn });
          }}
          onClose={() => setOfferOpen(false)}
        />
      )}
      {endorseOpen && (
        <EndorseSeaServiceDialog
          applicationId={app.id}
          candidateName={app.candidateName}
          onDone={() => setActionNotice({ tone: 'ok', text: m5('endorseSeaBtn') })}
          onClose={() => setEndorseOpen(false)}
        />
      )}
      {reviewOpen && (
        <ReviewDialog
          visible
          applicationId={app.id}
          targetLabel={app.candidateName}
          onSubmitted={() => setActionNotice({ tone: 'ok', text: m5('reviewSubmitted') })}
          onClose={() => setReviewOpen(false)}
        />
      )}
    </Card>
  );
}

function ApplicantScansDialog({
  candidateName,
  certs,
  onClose,
}: {
  candidateName: string;
  certs: ApplicantCertificateDto[];
  onClose: () => void;
}) {
  const { language, dict } = useI18n();
  const life = getLifecycleDictionary(language).employerExtended;
  const vaultLife = getLifecycleDictionary(language).vaultExtended;
  const m5 = useM5Copy();
  const [error, setError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const openScan = async (cert: ApplicantCertificateDto) => {
    if (!cert.privateFileKey) return;
    setError(null);
    setOpeningId(cert.id);
    try {
      const parts = cert.privateFileKey.split('/');
      const seafarerUserId = parts[1];
      const res = await api.storage.presignView({
        privateFileKey: cert.privateFileKey,
        ...(seafarerUserId ? { seafarerUserId } : {}),
      });
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.open(res.viewUrl, '_blank', 'noopener,noreferrer');
      } else {
        await Linking.openURL(res.viewUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : m5('viewScanError'));
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <Dialog
      visible
      title={life.viewDocScanBtn}
      sub={candidateName}
      width={600}
      onClose={onClose}
      footer={<Button label={dict.header.close} onPress={onClose} />}
    >
      {error && <Notice tone="danger">{error}</Notice>}
      {certs.length === 0 ? (
        <T tone="inkMuted">{m5('noScanYet')}</T>
      ) : (
        <View>
          {certs.map((cert, idx) => (
            <View key={cert.id}>
              {idx > 0 && <Divider />}
              <Row wrap gap={space.sm} style={{ paddingVertical: 10 }}>
                <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0 }}>
                  <T variant="strong">{getCertificateName(cert.certTypeCode, language)}</T>
                  <T variant="small" tone="inkMuted">
                    {`${cert.certNumber}${cert.expiryDate ? ` • ${cert.expiryDate}` : ''}`}
                  </T>
                </View>
                <Badge
                  tone={cert.verifyStatus === 'VERIFIED' ? 'ok' : 'sand'}
                  label={clean(getVerifyStatusLabel(cert.verifyStatus, language))}
                />
                {cert.privateFileKey ? (
                  <Button
                    kind="secondary"
                    size="sm"
                    icon="eye"
                    loading={openingId === cert.id}
                    label={vaultLife.viewScanBtn}
                    onPress={() => void openScan(cert)}
                  />
                ) : (
                  <T variant="tiny" tone="inkMuted">
                    {m5('noScanYet')}
                  </T>
                )}
              </Row>
            </View>
          ))}
        </View>
      )}
    </Dialog>
  );
}

function ScheduleInterviewDialog({
  applicationId,
  candidateName,
  onDone,
  onClose,
}: {
  applicationId: string;
  candidateName: string;
  onDone: () => void;
  onClose: () => void;
}) {
  const { dict } = useI18n();
  const m5 = useM5Copy();
  const c = useCopy();

  const [scheduledAt, setScheduledAt] = useState(
    new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 16).replace('T', ' '),
  );
  const [mode, setMode] = useState<InterviewMode>('ONLINE');
  const [locationOrLink, setLocationOrLink] = useState('https://meet.google.com/');
  const [interviewerName, setInterviewerName] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () =>
      api.applications.scheduleInterview(applicationId, {
        scheduledAt: scheduledAt.trim().includes('T')
          ? scheduledAt.trim()
          : scheduledAt.trim().replace(' ', 'T') + ':00.000Z',
        mode,
        locationOrLink: locationOrLink.trim(),
        interviewerName: interviewerName.trim() || undefined,
        notes: notes.trim() || undefined,
      }),
    onSuccess: () => {
      onDone();
      onClose();
    },
    onError: (err) => setError(err instanceof Error ? err.message : dict.auth.tryAgainFallback),
  });

  return (
    <Dialog
      visible
      title={m5('interviewTitle')}
      sub={candidateName}
      width={560}
      onClose={onClose}
      footer={
        <>
          <Button kind="ghost" label={c('cancel')} onPress={onClose} />
          <Button
            loading={save.isPending}
            disabled={locationOrLink.trim().length < 2}
            label={c('save')}
            onPress={() => {
              setError(null);
              save.mutate();
            }}
          />
        </>
      }
    >
      {error && <Notice tone="danger">{error}</Notice>}
      <Field label={m5('interviewDateLabel')}>
        <Input value={scheduledAt} onChangeText={setScheduledAt} />
      </Field>
      <Field label={m5('interviewModeLabel')}>
        <Segmented
          full
          value={mode}
          onChange={setMode}
          items={[
            { key: 'ONLINE', label: 'Online' },
            { key: 'IN_PERSON', label: 'In Person' },
          ]}
        />
      </Field>
      <Field label={m5('interviewLocationLabel')}>
        <Input value={locationOrLink} onChangeText={setLocationOrLink} />
      </Field>
      <Field label={m5('interviewerLabel')}>
        <Input value={interviewerName} onChangeText={setInterviewerName} />
      </Field>
      <Field label={dict.myJobs.notePrefix}>
        <Input multiline value={notes} onChangeText={setNotes} />
      </Field>
    </Dialog>
  );
}

function SendOfferDialog({
  applicationId,
  candidateName,
  onDone,
  onClose,
}: {
  applicationId: string;
  candidateName: string;
  onDone: () => void;
  onClose: () => void;
}) {
  const { language, dict } = useI18n();
  const life = getLifecycleDictionary(language).myJobsExtended;
  const m5 = useM5Copy();
  const c = useCopy();

  const [agreedSalary, setAgreedSalary] = useState('5000');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [victuallingAllowance, setVictuallingAllowance] = useState('10 USD/day');
  const [joiningPortCode, setJoiningPortCode] = useState(MARITIME_PORTS[0]?.code ?? 'VN_HPH');
  const [portAgentName, setPortAgentName] = useState('');
  const [portAgentContact, setPortAgentContact] = useState('');
  const [expectedFlightDate, setExpectedFlightDate] = useState(
    new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10),
  );
  const [contractMonths, setContractMonths] = useState('6');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () =>
      api.applications.createOffer(applicationId, {
        agreedSalary: parseInt(agreedSalary.replace(/\D/g, ''), 10) || 1000,
        currency,
        victuallingAllowance: victuallingAllowance.trim() || undefined,
        joiningPortCode,
        portAgentName: portAgentName.trim() || undefined,
        portAgentContact: portAgentContact.trim() || undefined,
        expectedFlightDate: expectedFlightDate.trim() || undefined,
        contractMonths: parseInt(contractMonths.replace(/\D/g, ''), 10) || 6,
        notes: notes.trim() || undefined,
      }),
    onSuccess: () => {
      onDone();
      onClose();
    },
    onError: (err) => setError(err instanceof Error ? err.message : dict.auth.tryAgainFallback),
  });

  const cell = { flexGrow: 1, flexBasis: 200 } as const;

  return (
    <Dialog
      visible
      title={m5('offerTitle')}
      sub={candidateName}
      width={620}
      onClose={onClose}
      footer={
        <>
          <Button kind="ghost" label={c('cancel')} onPress={onClose} />
          <Button
            loading={save.isPending}
            label={c('save')}
            onPress={() => {
              setError(null);
              save.mutate();
            }}
          />
        </>
      }
    >
      {error && <Notice tone="danger">{error}</Notice>}
      <Row wrap gap={space.md}>
        <Field label={m5('agreedSalaryLabel')} style={cell}>
          <Input keyboardType="numeric" value={agreedSalary} onChangeText={setAgreedSalary} />
        </Field>
        <Field label={dict.employer.currencyLabel} style={cell}>
          <Segmented
            full
            value={currency}
            onChange={setCurrency}
            items={[
              { key: 'USD', label: 'USD' },
              { key: 'VND', label: 'VND' },
            ]}
          />
        </Field>
        <Field label={life.victuallingLabel} style={cell}>
          <Input value={victuallingAllowance} onChangeText={setVictuallingAllowance} />
        </Field>
        <Field label={life.joiningPortLabel} style={cell}>
          <Select
            label={life.joiningPortLabel}
            value={joiningPortCode}
            onChange={setJoiningPortCode}
            options={MARITIME_PORTS.map((p) => ({
              value: p.code,
              label: getPortName(p.code, language),
            }))}
          />
        </Field>
        <Field label={m5('flightDateLabel')} style={cell}>
          <DateField
            label={m5('flightDateLabel')}
            value={expectedFlightDate}
            onChange={setExpectedFlightDate}
          />
        </Field>
        <Field label={dict.employer.contractMonthsLabel} style={cell}>
          <Input keyboardType="numeric" value={contractMonths} onChangeText={setContractMonths} />
        </Field>
        <Field label={m5('portAgentNameLabel')} style={cell}>
          <Input value={portAgentName} onChangeText={setPortAgentName} />
        </Field>
        <Field label={m5('portAgentContactLabel')} style={cell}>
          <Input value={portAgentContact} onChangeText={setPortAgentContact} />
        </Field>
      </Row>
      <Field label={dict.myJobs.notePrefix}>
        <Input multiline value={notes} onChangeText={setNotes} />
      </Field>
    </Dialog>
  );
}

function EndorseSeaServiceDialog({
  applicationId,
  candidateName,
  onDone,
  onClose,
}: {
  applicationId: string;
  candidateName: string;
  onDone: () => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { language, dict, fmt } = useI18n();
  const m5 = useM5Copy();
  const c = useCopy();

  const [seaServiceId, setSeaServiceId] = useState('');
  const [status, setStatus] = useState<'ENDORSED' | 'REJECTED'>('ENDORSED');
  const [error, setError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['application-detail', applicationId],
    queryFn: () => api.applications.getApplicationDetail(applicationId),
  });

  const seaLogs = detailQuery.data?.applicantSeaServices ?? [];
  const selectedId = seaServiceId.trim() || seaLogs[0]?.id || '';

  const endorse = useMutation({
    mutationFn: () =>
      api.employer.endorseSeaService(selectedId, {
        status,
        applicationId,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['application-detail', applicationId] });
      onDone();
      onClose();
    },
    onError: (err) => setError(err instanceof Error ? err.message : dict.auth.tryAgainFallback),
  });

  return (
    <Dialog
      visible
      title={m5('endorseSeaBtn')}
      sub={candidateName}
      width={560}
      onClose={onClose}
      footer={
        <>
          <Button kind="ghost" label={c('cancel')} onPress={onClose} />
          <Button
            loading={endorse.isPending}
            disabled={selectedId.length < 10}
            label={c('save')}
            onPress={() => {
              setError(null);
              endorse.mutate();
            }}
          />
        </>
      }
    >
      {error && <Notice tone="danger">{error}</Notice>}
      {detailQuery.isPending ? (
        <Loading />
      ) : seaLogs.length > 0 ? (
        <View style={{ gap: space.sm }}>
          {seaLogs.map((log) => {
            const selected = selectedId === log.id;
            const endorseTone =
              log.endorsementStatus === 'ENDORSED'
                ? 'ok'
                : log.endorsementStatus === 'REJECTED'
                  ? 'danger'
                  : 'neutral';
            return (
              <Tap
                key={log.id}
                onPress={() => setSeaServiceId(log.id)}
                style={{
                  padding: space.md,
                  borderRadius: 8,
                  borderWidth: 1.5,
                  borderColor: selected ? color.primary : color.line,
                  backgroundColor: selected ? color.shoal : color.surface,
                  gap: 4,
                }}
              >
                <Row style={{ justifyContent: 'space-between' }} wrap>
                  <T variant="strong">{log.vesselName}</T>
                  <Badge tone={endorseTone} label={log.endorsementStatus} />
                </Row>
                <T variant="small" tone="inkSoft">
                  {`${getRankName(log.rankCode, language, { withShortCode: true })} • ${log.signOnDate}${log.signOffDate ? ` → ${log.signOffDate}` : ''} • ${fmt(dict.vault.monthsTag, { months: log.monthsServed })}`}
                </T>
              </Tap>
            );
          })}
        </View>
      ) : (
        <Field label={m5('seaServiceIdLabel')}>
          <Input
            value={seaServiceId}
            onChangeText={setSeaServiceId}
            placeholder="UUID"
          />
        </Field>
      )}
      <Field label={m5('status')}>
        <Segmented
          full
          value={status}
          onChange={setStatus}
          items={[
            { key: 'ENDORSED', label: 'ENDORSED' },
            { key: 'REJECTED', label: 'REJECTED' },
          ]}
        />
      </Field>
    </Dialog>
  );
}
