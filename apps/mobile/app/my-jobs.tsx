import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  computeOfferVersionDiff,
  computeSeafarerRhythmSummary,
  formatMaritimeSalary,
  formatPlainDateVi,
  getApplicationStageLabel,
  getLifecycleDictionary,
  getPortName,
  getRankName,
  getVesselTypeName,
  localizeApplicationContent,
} from '@crewlink/maritime-constants';
import type {
  JobApplicationDto,
  JobInvitationDto,
  JobSearchResponseDto,
  VesselSpecDto,
} from '@crewlink/shared-types';
import { useM5Copy } from '../src/constants/m5-i18n';
import { JobRow } from '../src/features/jobs/JobRow';
import {
  resolveSubmissionStepFromStage,
  SubmissionTraceBar,
} from '../src/features/jobs/SubmissionTraceBar';
import { useJobMatcher } from '../src/features/jobs/useJobMatcher';
import { RoleGuard } from '../src/features/shell/guards';
import { Page } from '../src/features/shell/Page';
import { MlcReportDialog, ReviewDialog } from '../src/features/trust/TrustDialogs';
import {
  FamilyVoyageCardDialog,
  type FamilyVoyageCardDialogProps,
} from '../src/features/voyage/FamilyVoyageCardDialog';
import { VesselSafetyLookupBox } from '../src/features/voyage/VesselSafetyLookupBox';
import { VoyageSignOffDialog } from '../src/features/voyage/VoyageSignOffDialog';
import { api, apiRequest } from '../src/services/api-client';
import { useAuthStore } from '../src/store/auth.store';
import { useI18n } from '../src/store/language.store';
import {
  type QueuedOfflineApplication,
  useNetworkModeStore,
} from '../src/store/network-mode.store';
import { useSeafarerStore } from '../src/store/seafarer.store';
import type { ThemePalette } from '../src/store/theme.store';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  clean,
  Dialog,
  Divider,
  Empty,
  Fact,
  Field,
  Icon,
  Input,
  Loading,
  Notice,
  radius,
  Row,
  SectionTitle,
  space,
  T,
  Tabs,
  useCopy,
  useTheme,
} from '../src/ui';

const STAGES = ['APPLIED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'SIGNED_ON'] as const;

export default function MyJobsScreen() {
  return (
    <RoleGuard allow={['SEAFARER']}>
      <MyJobs />
    </RoleGuard>
  );
}

function MyJobs() {
  const [tab, setTab] = useState<'APPLICATIONS' | 'INVITATIONS' | 'SAVED'>('APPLICATIONS');
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const fullName = useSeafarerStore((s) => s.fullName);
  const seaStatus = useSeafarerStore((s) => s.seaStatus);
  const isAvailable = useSeafarerStore((s) => s.isAvailable);
  const estimatedSignOffDate = useSeafarerStore((s) => s.estimatedSignOffDate);
  const readyToJoinDate = useSeafarerStore((s) => s.readyToJoinDate);
  const seaServices = useSeafarerStore((s) => s.seaServices);
  const savedJobIds = useSeafarerStore((s) => s.savedJobIds);
  const toggleSavedJob = useSeafarerStore((s) => s.toggleSavedJob);

  const queuedApplications = useNetworkModeStore((s) => s.queuedApplications);
  const removeQueuedApplication = useNetworkModeStore((s) => s.removeQueuedApplication);
  const setSubmissionTrace = useNetworkModeStore((s) => s.setSubmissionTrace);
  const markQueueAttemptError = useNetworkModeStore((s) => s.markQueueAttemptError);

  const { language, dict, fmt } = useI18n();
  const isVi = language === 'vi';
  const life = getLifecycleDictionary(language).myJobsExtended;
  const c = useCopy();
  const t = dict.myJobs;
  const matchJob = useJobMatcher();

  const [voyageNotice, setVoyageNotice] = useState<string | null>(null);
  const [flushingQueueId, setFlushingQueueId] = useState<string | null>(null);
  const [signOffTarget, setSignOffTarget] = useState<{
    id: string;
    vesselName: string;
    signOnDate?: string | null;
  } | null>(null);
  const [familySeed, setFamilySeed] = useState<FamilyVoyageCardDialogProps['seed'] | null>(null);

  const apps = useQuery({
    queryKey: ['marketplace-applications', userId],
    queryFn: () => apiRequest<JobApplicationDto[]>('/applications', { authenticated: true }),
  });

  const invites = useQuery({
    queryKey: ['seafarer-invitations', userId],
    queryFn: () => api.invitations.getMyInvitations(),
  });

  const ids = encodeURIComponent(savedJobIds.join(','));
  const saved = useQuery({
    queryKey: ['marketplace-jobs', 'saved-for-user', userId, ids],
    queryFn: () => apiRequest<JobSearchResponseDto>(`/jobs?ids=${ids}`, { authenticated: true }),
    enabled: tab === 'SAVED' && savedJobIds.length > 0,
    placeholderData: (previous) => previous,
  });

  const respondInvite = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'ACCEPT' | 'DECLINE' }) =>
      api.invitations.respondInvitation(id, { action, sharePrivateDocs: true }),
    onSuccess: (_res, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['seafarer-invitations', userId] });
      void queryClient.invalidateQueries({ queryKey: ['marketplace-applications', userId] });
      if (vars.action === 'ACCEPT') {
        setTab('APPLICATIONS');
      }
    },
  });

  const handleFlushSingleQueuedApp = async (item: QueuedOfflineApplication) => {
    setFlushingQueueId(item.queueId);
    setSubmissionTrace(item.jobId, 'SENDING');
    try {
      const created = await api.applications.applyToJob(item.jobId, item.payload);
      await removeQueuedApplication(item.queueId);
      setSubmissionTrace(item.jobId, 'SERVER_RECEIVED', { applicationId: created.id });
      await queryClient.invalidateQueries({ queryKey: ['marketplace-applications', userId] });
      setVoyageNotice(
        isVi
          ? `Đã gửi thành công đơn ứng tuyển "${item.jobTitle}" lên máy chủ!`
          : `Sent queued application "${item.jobTitle}" to server!`,
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isVi
            ? 'Sóng chưa ổn định, đơn vẫn giữ an toàn trên máy.'
            : 'Network unavailable, application remains safely queued.';
      await markQueueAttemptError(item.queueId, msg);
    } finally {
      setFlushingQueueId(null);
    }
  };

  const applications = apps.data ?? [];
  const invitations = invites.data ?? [];
  const savedJobs = (saved.data?.items ?? []).filter((j) => savedJobIds.includes(j.id));
  const current = tab === 'APPLICATIONS' ? apps : tab === 'INVITATIONS' ? invites : saved;

  const openSeaLeg = useMemo(
    () => seaServices.find((leg) => !leg.signOffDate) ?? null,
    [seaServices],
  );
  const signedOnApp = useMemo(
    () => applications.find((a) => a.stage === 'SIGNED_ON') ?? null,
    [applications],
  );

  const rhythm = useMemo(
    () =>
      computeSeafarerRhythmSummary({
        seaStatus: openSeaLeg || signedOnApp ? 'ONBOARD' : seaStatus,
        isAvailable,
        estimatedSignOffDate: estimatedSignOffDate || null,
        readyToJoinDate: readyToJoinDate || null,
      }),
    [estimatedSignOffDate, isAvailable, openSeaLeg, readyToJoinDate, seaStatus, signedOnApp],
  );

  const rhythmBadgeTone =
    rhythm.seaStatus === 'READY_TO_JOIN'
      ? 'ok'
      : rhythm.seaStatus === 'ONBOARD'
        ? 'primary'
        : 'sand';

  return (
    <Page title={dict.header.navMyJobs} maxWidth={880}>
      {voyageNotice && <Notice tone="ok">{voyageNotice}</Notice>}

      <Card testID="active-voyage-log-card">
        <SectionTitle
          title={isVi ? 'Nhịp Nghề Biển & Sổ Chuyến Hiện Tại' : 'Sea Rhythm & Current Voyage Log'}
          sub={rhythm.timelineTextVi}
          action={<Badge tone={rhythmBadgeTone} icon="compass" label={rhythm.statusLabelVi} />}
        />

        {openSeaLeg || signedOnApp ? (
          <View style={{ gap: space.sm }}>
            <Row wrap gap={space.md} style={{ justifyContent: 'space-between' }}>
              <View style={{ flexGrow: 1, flexBasis: 220, gap: 3 }}>
                <Row wrap gap={space.sm} style={{ alignItems: 'center' }}>
                  <T variant="h3">
                    {openSeaLeg?.vesselName ||
                      signedOnApp?.offer?.disclosedVessel?.name ||
                      signedOnApp?.offer?.vesselDisclosedName ||
                      signedOnApp?.jobTitle}
                  </T>
                  {(openSeaLeg?.imoOrVrNumber ||
                    signedOnApp?.offer?.disclosedVessel?.imoOrVrNumber ||
                    signedOnApp?.offer?.vesselDisclosedImoOrVr) && (
                    <Badge
                      tone="neutral"
                      label={
                        openSeaLeg?.imoOrVrNumber ||
                        signedOnApp?.offer?.disclosedVessel?.imoOrVrNumber ||
                        signedOnApp?.offer?.vesselDisclosedImoOrVr ||
                        ''
                      }
                    />
                  )}
                </Row>
                <T variant="small" tone="inkSoft">
                  {openSeaLeg
                    ? `${getRankName(openSeaLeg.rankCode, language, { withShortCode: true })} • ${getVesselTypeName(openSeaLeg.vesselTypeCode, language, { short: true })}${openSeaLeg.companyName ? ` • ${openSeaLeg.companyName}` : ''}`
                    : `${signedOnApp?.jobTitle ?? ''} • ${signedOnApp?.companyName ?? ''}`}
                </T>
                <T variant="tiny" tone="inkMuted">
                  {`${isVi ? 'Ngày xuống tàu (Sign-on)' : 'Sign-on'}: ${formatPlainDateVi(openSeaLeg?.signOnDate || signedOnApp?.offer?.expectedFlightDate || signedOnApp?.createdAt)}`}
                </T>
              </View>

              <Row wrap gap={space.sm} style={{ alignItems: 'center' }}>
                <Button
                  size="sm"
                  kind="secondary"
                  icon="share-2"
                  label={isVi ? 'Phiếu gửi người nhà' : 'Family Voyage Card'}
                  onPress={() =>
                    setFamilySeed({
                      seafarerName: fullName || 'Thuyền viên',
                      vesselName:
                        openSeaLeg?.vesselName ||
                        signedOnApp?.offer?.disclosedVessel?.name ||
                        signedOnApp?.offer?.vesselDisclosedName ||
                        signedOnApp?.jobTitle ||
                        'Tàu vận tải biển',
                      vesselTypeCode:
                        openSeaLeg?.vesselTypeCode ||
                        signedOnApp?.offer?.disclosedVessel?.vesselTypeCode ||
                        'BULK_CARRIER',
                      joiningDate:
                        openSeaLeg?.signOnDate ||
                        signedOnApp?.offer?.expectedFlightDate ||
                        null,
                      joiningPortCode: signedOnApp?.offer?.joiningPortCode ?? null,
                      contractMonths: signedOnApp?.offer?.contractMonths ?? null,
                      companyName:
                        openSeaLeg?.companyName ||
                        signedOnApp?.companyName ||
                        'Công ty quản lý thuyền viên',
                      companySupportPhone: signedOnApp?.offer?.portAgentContact ?? null,
                      agreedSalary: signedOnApp?.offer?.agreedSalary ?? null,
                      currency: signedOnApp?.offer?.currency ?? 'USD',
                    })
                  }
                />
                {openSeaLeg && (
                  <Button
                    size="sm"
                    icon="anchor"
                    label={
                      isVi
                        ? 'Hoàn tất chuyến / Rời tàu (Sign-off)'
                        : 'Complete Voyage / Sign-off'
                    }
                    onPress={() =>
                      setSignOffTarget({
                        id: openSeaLeg.id,
                        vesselName: openSeaLeg.vesselName,
                        signOnDate: openSeaLeg.signOnDate,
                      })
                    }
                  />
                )}
              </Row>
            </Row>
          </View>
        ) : (
          <Row wrap gap={space.sm}>
            <Button
              size="sm"
              kind="secondary"
              icon="sliders"
              label={
                isVi
                  ? 'Cập nhật Nhịp đi biển / Ngày sẵn sàng'
                  : 'Update Sea Rhythm / Ready Date'
              }
              onPress={() => router.push('/vault' as never)}
            />
          </Row>
        )}
      </Card>

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          {
            key: 'APPLICATIONS',
            label: fmt(t.tabApplications, {
              count: applications.length + queuedApplications.length,
            }),
          },
          {
            key: 'INVITATIONS',
            label: fmt(life.tabInvitations, { count: invitations.length }),
          },
          { key: 'SAVED', label: clean(fmt(t.tabSaved, { count: savedJobIds.length })) },
        ]}
      />

      {tab === 'APPLICATIONS' && queuedApplications.length > 0 && (
        <View style={{ gap: space.md }}>
          {queuedApplications.map((q) => (
            <Card key={q.queueId} testID="queued-offline-application-card">
              <Row wrap gap={space.md} style={{ justifyContent: 'space-between' }}>
                <View style={{ flexGrow: 1, flexBasis: 200, gap: 2 }}>
                  <T variant="h3">{q.jobTitle}</T>
                  <T variant="small" tone="inkSoft">
                    {q.companyName}
                  </T>
                </View>
                <Badge
                  tone="sand"
                  icon="clock"
                  label={isVi ? 'Đã lưu máy • Chờ sóng gửi' : 'Saved on device • Queued'}
                />
              </Row>
              <SubmissionTraceBar step="QUEUED_FOR_SIGNAL" errorVi={q.lastErrorVi} />
              <Row wrap gap={space.sm}>
                <Button
                  size="sm"
                  icon="send"
                  loading={flushingQueueId === q.queueId}
                  label={isVi ? 'Gửi đơn ngay' : 'Send now'}
                  onPress={() => void handleFlushSingleQueuedApp(q)}
                />
                <Button
                  size="sm"
                  kind="ghost"
                  icon="trash-2"
                  label={isVi ? 'Hủy bản nháp chờ gửi' : 'Remove queued draft'}
                  onPress={() => void removeQueuedApplication(q.queueId)}
                />
              </Row>
            </Card>
          ))}
        </View>
      )}

      {current.isError ? (
        <Empty icon="wifi-off" title={c('resultsLoadError')}>
          <Button kind="secondary" label={c('retry')} onPress={() => void current.refetch()} />
        </Empty>
      ) : current.isLoading ? (
        <Loading />
      ) : tab === 'APPLICATIONS' ? (
        applications.length === 0 && queuedApplications.length === 0 ? (
          <Empty icon="send" title={t.emptyApplicationsTitle}>
            <Button label={t.exploreJobsBtn} onPress={() => router.push('/')} />
          </Empty>
        ) : (
          applications.map((app) => (
            <ApplicationCard
              key={app.id}
              app={app}
              onOpenFamilyCard={(seed) => setFamilySeed(seed)}
            />
          ))
        )
      ) : tab === 'INVITATIONS' ? (
        invitations.length === 0 ? (
          <Empty icon="mail" title={life.tabInvitations.replace(/\s*\([^)]*\)/, '')}>
            <Button label={t.exploreJobsBtn} onPress={() => router.push('/')} />
          </Empty>
        ) : (
          invitations.map((inv) => (
            <InvitationCard
              key={inv.id}
              inv={inv}
              busy={respondInvite.isPending && respondInvite.variables?.id === inv.id}
              onRespond={(action) => respondInvite.mutate({ id: inv.id, action })}
            />
          ))
        )
      ) : savedJobs.length === 0 ? (
        <Empty icon="bookmark" title={t.emptySavedTitle}>
          <Button label={t.findAndSaveBtn} onPress={() => router.push('/')} />
        </Empty>
      ) : (
        <View style={{ gap: space.md }}>
          {savedJobs.map((job) => (
            <JobRow
              key={job.id}
              job={job}
              saved
              score={matchJob(job)?.totalScore}
              onSelect={() => router.push(`/jobs/${job.id}` as never)}
              onToggleSave={toggleSavedJob}
            />
          ))}
        </View>
      )}

      {familySeed && (
        <FamilyVoyageCardDialog
          visible
          seed={familySeed}
          onClose={() => setFamilySeed(null)}
        />
      )}

      {signOffTarget && (
        <VoyageSignOffDialog
          visible
          voyageId={signOffTarget.id}
          vesselName={signOffTarget.vesselName}
          signOnDate={signOffTarget.signOnDate}
          onCompleted={(msg) => setVoyageNotice(msg)}
          onClose={() => setSignOffTarget(null)}
        />
      )}
    </Page>
  );
}

function InvitationCard({
  inv,
  busy,
  onRespond,
}: {
  inv: JobInvitationDto;
  busy: boolean;
  onRespond: (action: 'ACCEPT' | 'DECLINE') => void;
}) {
  const { language, langOption } = useI18n();
  const life = getLifecycleDictionary(language).myJobsExtended;
  const tone =
    inv.status === 'ACCEPTED'
      ? 'ok'
      : inv.status === 'DECLINED'
        ? 'danger'
        : 'sand';

  return (
    <Card>
      <Row wrap gap={space.md} style={{ justifyContent: 'space-between' }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0, gap: 2 }}>
          <T variant="h2">{inv.jobTitle}</T>
          <T tone="inkSoft">{inv.companyName}</T>
          <T variant="h3">{inv.salaryText}</T>
          <T variant="small" tone="inkMuted">
            {`${getPortName(inv.joiningPortCode, language, { short: true })} • ${new Date(inv.createdAt).toLocaleDateString(langOption.htmlLang)}`}
          </T>
        </View>
        <Badge tone={tone} label={inv.status} />
      </Row>
      {inv.message ? <T variant="small">{inv.message}</T> : null}
      <Row wrap gap={space.sm}>
        {inv.status === 'PENDING' && (
          <>
            <Button
              size="sm"
              loading={busy}
              label={life.acceptInviteBtn}
              onPress={() => onRespond('ACCEPT')}
            />
            <Button
              kind="danger"
              size="sm"
              loading={busy}
              label={life.declineInviteBtn}
              onPress={() => onRespond('DECLINE')}
            />
          </>
        )}
        <Button
          kind="ghost"
          size="sm"
          label={inv.jobTitle}
          onPress={() => router.push(`/jobs/${inv.jobId}` as never)}
        />
      </Row>
    </Card>
  );
}

function ApplicationCard({
  app,
  onOpenFamilyCard,
}: {
  app: JobApplicationDto;
  onOpenFamilyCard: (seed: FamilyVoyageCardDialogProps['seed']) => void;
}) {
  const userId = useAuthStore((s) => s.user?.id);
  const fullName = useSeafarerStore((s) => s.fullName);
  const submissionTrace = useNetworkModeStore((s) => s.submissionTraces[app.jobId]);
  const { color } = useTheme();
  const styles = useMemo(() => createStyles(color), [color]);
  const queryClient = useQueryClient();
  const { language, dict, fmt, langOption } = useI18n();
  const isVi = language === 'vi';
  const t = dict.myJobs;
  const life = getLifecycleDictionary(language).myJobsExtended;
  const m5 = useM5Copy();
  const loc = localizeApplicationContent(app, language);
  const current = STAGES.findIndex((s) => s === app.stage);

  const [editingOpen, setEditingOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [offerReviewed, setOfferReviewed] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  const needsDetail =
    app.stage === 'INTERVIEW' || app.stage === 'OFFERED' || app.stage === 'SIGNED_ON';

  const detailQuery = useQuery({
    queryKey: ['application-detail', app.id],
    queryFn: () => api.applications.getApplicationDetail(app.id),
    enabled: needsDetail,
  });

  const interview = detailQuery.data?.interview ?? app.interview ?? null;
  const offer = detailQuery.data?.offer ?? app.offer ?? null;
  const offerHistory = detailQuery.data?.offerHistory ?? app.offerHistory ?? [];

  const previousOffer = useMemo(() => {
    if (!offer || (offer.versionNumber ?? 1) <= 1) return null;
    return (
      offerHistory.find((h) => h.id === offer.previousOfferId) ??
      offerHistory.find((h) => (h.versionNumber ?? 1) === (offer.versionNumber ?? 1) - 1) ??
      null
    );
  }, [offer, offerHistory]);

  const offerDiffs = useMemo(
    () => (offer && previousOffer ? computeOfferVersionDiff(previousOffer, offer) : []),
    [offer, previousOffer],
  );

  const disclosedVesselSpec = useMemo<VesselSpecDto | null>(() => {
    if (!offer) return null;
    if (offer.disclosedVessel) return offer.disclosedVessel;
    if (!offer.vesselDisclosedName && !offer.vesselDisclosedImoOrVr) return null;
    return {
      id: `offer-vessel-${offer.id}`,
      companyId: '',
      name: offer.vesselDisclosedName || 'Tàu chỉ định trong Offer',
      vesselTypeCode: app.vesselTypeCode || 'BULK_CARRIER',
      routeScope: 'INTERNATIONAL',
      imoOrVrNumber: offer.vesselDisclosedImoOrVr || '',
      flagState: 'Vietnam / International',
      dwt: 0,
      grt: 0,
      engineKw: 0,
      mainEngineMake: 'MAN B&W',
      buildYear: 2020,
    };
  }, [app.vesselTypeCode, offer]);

  const confirmInterview = useMutation({
    mutationFn: ({
      id,
      confirmationStatus,
    }: {
      id: string;
      confirmationStatus: 'CONFIRMED' | 'DECLINED';
    }) => api.applications.confirmInterview(id, { confirmationStatus }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['application-detail', app.id] });
      void queryClient.invalidateQueries({ queryKey: ['marketplace-applications', userId] });
    },
    onError: (err) =>
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      }),
  });

  const respondOffer = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'ACCEPT' | 'DECLINE' }) =>
      api.applications.respondOffer(id, { action }),
    onSuccess: (_res, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['application-detail', app.id] });
      void queryClient.invalidateQueries({ queryKey: ['marketplace-applications', userId] });
      if (vars.action === 'ACCEPT' && userId) {
        void useSeafarerStore.getState().loadVault(userId);
      }
    },
    onError: (err) =>
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      }),
  });

  const withdraw = useMutation({
    mutationFn: () => api.applications.withdrawApplication(app.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['marketplace-applications', userId] });
      setFeedback({ tone: 'ok', text: m5('withdrawConfirm') });
    },
    onError: (err) =>
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      }),
  });

  const openChat = useMutation({
    mutationFn: () => api.chat.createThread({ applicationId: app.id }),
    onSuccess: (thread) => {
      router.push(`/chat/${thread.id}` as never);
    },
    onError: (err) =>
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      }),
  });

  return (
    <Card>
      <Row wrap gap={space.md} style={{ alignItems: 'flex-start' }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0, gap: 2 }}>
          <T variant="h2">{loc.jobTitle}</T>
          <T tone="inkSoft">{loc.companyName}</T>
          <T variant="h3">{app.salaryText}</T>
        </View>
        <Badge
          tone={app.matchScore >= 75 ? 'ok' : 'neutral'}
          label={fmt(t.matchScoreLabel, { score: app.matchScore })}
        />
      </Row>

      {feedback && <Notice tone={feedback.tone}>{feedback.text}</Notice>}

      {app.stage !== 'WITHDRAWN' && (
        <SubmissionTraceBar
          step={resolveSubmissionStepFromStage(app.stage, submissionTrace?.step)}
        />
      )}

      {app.stage === 'REJECTED' ? (
        <Notice tone="sand">{t.rejectedBanner}</Notice>
      ) : app.stage === 'WITHDRAWN' ? (
        <Notice tone="sand">{getApplicationStageLabel('WITHDRAWN', language)}</Notice>
      ) : (
        <View style={{ flexDirection: 'row' }}>
          {STAGES.map((stage, i) => {
            const done = i <= current;
            return (
              <View key={stage} style={styles.step}>
                <View style={styles.track}>
                  <View style={[styles.line, i === 0 && { opacity: 0 }, done && styles.lineDone]} />
                  <View style={[styles.node, done && styles.nodeDone]}>
                    {done && <Icon name="check" size={11} tone="onDark" />}
                  </View>
                  <View
                    style={[
                      styles.line,
                      i === STAGES.length - 1 && { opacity: 0 },
                      i < current && styles.lineDone,
                    ]}
                  />
                </View>
                <T
                  variant="tiny"
                  weight={i === current ? 600 : 500}
                  tone={i === current ? 'primary' : done ? 'ink' : 'inkMuted'}
                  style={{ textAlign: 'center' }}
                >
                  {getApplicationStageLabel(stage, language)}
                </T>
              </View>
            );
          })}
        </View>
      )}

      {interview && (
        <View style={styles.subBox}>
          <Row style={{ justifyContent: 'space-between' }} wrap>
            <T variant="h3">{life.interviewSectionTitle}</T>
            <Badge
              tone={
                interview.confirmationStatus === 'CONFIRMED'
                  ? 'ok'
                  : interview.confirmationStatus === 'DECLINED'
                    ? 'danger'
                    : 'sand'
              }
              label={interview.confirmationStatus}
            />
          </Row>
          <T variant="small">
            {`${new Date(interview.scheduledAt).toLocaleString(langOption.htmlLang)} • ${interview.mode} • ${interview.locationOrLink}`}
          </T>
          {interview.interviewerName ? (
            <T variant="small" tone="inkMuted">
              {`${m5('interviewerLabel')}: ${interview.interviewerName}`}
            </T>
          ) : null}
          {interview.confirmationStatus === 'PENDING' && (
            <Row wrap gap={space.sm}>
              <Button
                size="sm"
                loading={confirmInterview.isPending}
                label={life.confirmInterviewBtn}
                onPress={() =>
                  confirmInterview.mutate({ id: interview.id, confirmationStatus: 'CONFIRMED' })
                }
              />
              <Button
                kind="danger"
                size="sm"
                loading={confirmInterview.isPending}
                label={life.declineInterviewBtn}
                onPress={() =>
                  confirmInterview.mutate({ id: interview.id, confirmationStatus: 'DECLINED' })
                }
              />
            </Row>
          )}
        </View>
      )}

      {offer && (
        <View style={styles.subBox}>
          <Row style={{ justifyContent: 'space-between' }} wrap gap={space.sm}>
            <Row wrap gap={space.sm} style={{ alignItems: 'center' }}>
              <T variant="h3">{life.offerSectionTitle}</T>
              <Badge
                tone={(offer.versionNumber ?? 1) > 1 ? 'info' : 'neutral'}
                label={`Offer v${offer.versionNumber ?? 1}`}
              />
            </Row>
            <Badge
              tone={
                offer.status === 'ACCEPTED'
                  ? 'ok'
                  : offer.status === 'DECLINED'
                    ? 'danger'
                    : 'sand'
              }
              label={offer.status}
            />
          </Row>

          {offerDiffs.length > 0 && (
            <View testID="offer-version-diff-box" style={styles.diffBox}>
              <T variant="small" weight={600} tone="primary">
                {isVi
                  ? `🔄 So sánh điều khoản thay đổi (v${previousOffer?.versionNumber ?? 1} → v${offer.versionNumber ?? 2}):`
                  : `🔄 Terms changed from v${previousOffer?.versionNumber ?? 1} to v${offer.versionNumber ?? 2}:`}
              </T>
              {offerDiffs.map((d) => (
                <Row key={d.field} wrap gap={space.xs} style={{ alignItems: 'center' }}>
                  <T variant="tiny" weight={600}>
                    {`• ${d.labelVi}:`}
                  </T>
                  <T variant="tiny" tone="inkMuted" style={{ textDecorationLine: 'line-through' }}>
                    {d.previousValue}
                  </T>
                  <T variant="tiny" tone="inkMuted">
                    {'→'}
                  </T>
                  <T variant="tiny" weight={600} tone="primary">
                    {d.currentValue}
                  </T>
                </Row>
              ))}
            </View>
          )}

          <Row wrap gap={space.lg}>
            <Fact
              label={life.agreedSalaryLabel}
              value={formatMaritimeSalary(offer.agreedSalary, null, offer.currency, language)}
            />
            {offer.victuallingAllowance ? (
              <Fact label={life.victuallingLabel} value={offer.victuallingAllowance} />
            ) : null}
            {offer.joiningPortCode ? (
              <Fact
                label={life.joiningPortLabel}
                value={getPortName(offer.joiningPortCode, language, { short: true })}
              />
            ) : null}
            {offer.expectedFlightDate ? (
              <Fact label={life.flightDateLabel} value={offer.expectedFlightDate} />
            ) : null}
            {offer.contractMonths ? (
              <Fact
                label={isVi ? 'Hợp đồng' : 'Contract'}
                value={isVi ? `${offer.contractMonths} tháng` : `${offer.contractMonths} mo`}
              />
            ) : null}
            {offer.portAgentName || offer.portAgentContact ? (
              <Fact
                label={life.portAgentLabel}
                value={[offer.portAgentName, offer.portAgentContact].filter(Boolean).join(' • ')}
              />
            ) : null}
          </Row>

          {disclosedVesselSpec && (
            <VesselSafetyLookupBox
              scopeKey={`offer-${offer.id}`}
              vessel={disclosedVesselSpec}
              hideVesselName={false}
              isOfferStageDisclosure
            />
          )}

          {offer.notes ? <T variant="small">{offer.notes}</T> : null}

          {offer.status === 'PENDING' && (
            <View style={{ gap: space.sm, paddingTop: 4 }}>
              <Notice tone="info">
                {isVi
                  ? 'Bấm "Đồng ý nhận chuyến" chỉ báo cho công ty biết bạn nhận lời mời với các điều kiện dự kiến ở trên. CrewLink VN không ký hợp đồng thay bạn — hợp đồng thuyền viên (SEA) sẽ được ký trực tiếp với công ty trước khi xuống tàu.'
                  : 'Accepting only tells the company you agree to the proposed terms above. CrewLink VN never signs contracts on your behalf — the SEA is signed directly with the company before joining.'}
              </Notice>
              <Checkbox
                checked={offerReviewed}
                onToggle={() => setOfferReviewed((v) => !v)}
                label={
                  isVi
                    ? 'Tôi đã đọc tên tàu, số IMO/VR và các điều kiện của phiên bản Offer này'
                    : 'I have read the vessel name, IMO/VR and the terms of this Offer version'
                }
              />
              <Row wrap gap={space.sm}>
                <Button
                  size="sm"
                  disabled={!offerReviewed}
                  loading={respondOffer.isPending}
                  label={life.acceptOfferBtn}
                  onPress={() => respondOffer.mutate({ id: offer.id, action: 'ACCEPT' })}
                />
                <Button
                  kind="danger"
                  size="sm"
                  loading={respondOffer.isPending}
                  label={life.declineOfferBtn}
                  onPress={() => respondOffer.mutate({ id: offer.id, action: 'DECLINE' })}
                />
              </Row>
            </View>
          )}
        </View>
      )}

      {loc.coverNote ? (
        <T variant="small" tone="inkSoft">
          {`${t.notePrefix}: ${loc.coverNote}`}
        </T>
      ) : null}

      <Divider />

      <Row wrap gap={space.sm}>
        <Button
          kind="ghost"
          size="sm"
          label={clean(t.viewVesselSpecsLink)}
          onPress={() => router.push(`/jobs/${app.jobId}` as never)}
        />
        {(app.stage === 'OFFERED' || app.stage === 'SIGNED_ON') && (
          <Button
            kind="secondary"
            size="sm"
            icon="share-2"
            label={isVi ? 'Phiếu gửi người nhà' : 'Family Voyage Card'}
            onPress={() =>
              onOpenFamilyCard({
                seafarerName: fullName || app.candidateName || 'Thuyền viên',
                vesselName:
                  offer?.disclosedVessel?.name ||
                  offer?.vesselDisclosedName ||
                  loc.jobTitle,
                vesselTypeCode: offer?.disclosedVessel?.vesselTypeCode || 'BULK_CARRIER',
                joiningDate: offer?.expectedFlightDate ?? null,
                joiningPortCode: offer?.joiningPortCode ?? null,
                contractMonths: offer?.contractMonths ?? null,
                companyName: loc.companyName,
                companySupportPhone: offer?.portAgentContact ?? null,
                agreedSalary: offer?.agreedSalary ?? null,
                currency: offer?.currency ?? 'USD',
              })
            }
          />
        )}
        {app.stage !== 'WITHDRAWN' && (
          <Button
            kind="secondary"
            size="sm"
            icon="message-square"
            loading={openChat.isPending}
            label={life.openChatBtn}
            onPress={() => openChat.mutate()}
          />
        )}
        {app.stage === 'APPLIED' && (
          <>
            <Button
              kind="secondary"
              size="sm"
              icon="edit-2"
              label={life.editAppBtn}
              onPress={() => setEditingOpen(true)}
            />
            <Button
              kind="danger"
              size="sm"
              icon="x"
              loading={withdraw.isPending}
              label={life.withdrawAppBtn}
              onPress={() => withdraw.mutate()}
            />
          </>
        )}
        {app.stage === 'SIGNED_ON' && (
          <Button
            size="sm"
            icon="star"
            label={life.leaveReviewBtn}
            onPress={() => setReviewOpen(true)}
          />
        )}
        <Button
          kind="ghost"
          size="sm"
          icon="flag"
          label={life.reportMlcBtn}
          onPress={() => setReportOpen(true)}
        />
      </Row>

      {editingOpen && (
        <UpdateApplicationDialog
          app={app}
          onSaved={() => {
            void queryClient.invalidateQueries({ queryKey: ['marketplace-applications', userId] });
            setEditingOpen(false);
          }}
          onClose={() => setEditingOpen(false)}
        />
      )}
      {reviewOpen && (
        <ReviewDialog
          visible
          applicationId={app.id}
          targetLabel={loc.companyName}
          onSubmitted={() => setFeedback({ tone: 'ok', text: m5('reviewSubmitted') })}
          onClose={() => setReviewOpen(false)}
        />
      )}
      {reportOpen && (
        <MlcReportDialog
          visible
          jobId={app.jobId}
          targetLabel={`${loc.jobTitle} • ${loc.companyName}`}
          onClose={() => setReportOpen(false)}
        />
      )}
    </Card>
  );
}

function UpdateApplicationDialog({
  app,
  onSaved,
  onClose,
}: {
  app: JobApplicationDto;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { dict } = useI18n();
  const m5 = useM5Copy();
  const c = useCopy();

  const [candidatePhone, setCandidatePhone] = useState(app.candidatePhone);
  const [coverNote, setCoverNote] = useState(app.coverNote ?? '');
  const [sharePrivateDocs, setSharePrivateDocs] = useState(app.sharePrivateDocs);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () =>
      api.applications.updateApplication(app.id, {
        candidatePhone: candidatePhone.trim(),
        coverNote: coverNote.trim(),
        sharePrivateDocs,
      }),
    onSuccess: onSaved,
    onError: (err) => setError(err instanceof Error ? err.message : dict.auth.tryAgainFallback),
  });

  return (
    <Dialog
      visible
      title={m5('updateAppTitle')}
      sub={app.jobTitle}
      width={520}
      onClose={onClose}
      footer={
        <>
          <Button kind="ghost" label={c('cancel')} onPress={onClose} />
          <Button
            loading={save.isPending}
            disabled={candidatePhone.trim().length < 8}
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
      <Field label={m5('phoneLabel')}>
        <Input keyboardType="phone-pad" value={candidatePhone} onChangeText={setCandidatePhone} />
      </Field>
      <Field label={dict.jobDetail.coverNoteLabel}>
        <Input multiline value={coverNote} onChangeText={setCoverNote} />
      </Field>
      <Checkbox
        checked={sharePrivateDocs}
        onToggle={() => setSharePrivateDocs((v) => !v)}
        label={dict.jobDetail.consentText.replace('{shortCode}', app.companyName)}
      />
    </Dialog>
  );
}

const createStyles = (color: ThemePalette) =>
  StyleSheet.create({
    step: { flex: 1, minWidth: 0, gap: 6, alignItems: 'center', paddingHorizontal: 1 },
    track: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'stretch',
      marginHorizontal: -2,
    },
    line: { flex: 1, height: 2, backgroundColor: color.line },
    lineDone: { backgroundColor: color.primary },
    node: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: color.lineStrong,
      backgroundColor: color.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    nodeDone: { backgroundColor: color.primary, borderColor: color.primary },
    subBox: {
      gap: space.sm,
      padding: space.md,
      borderRadius: radius.md,
      backgroundColor: color.canvas,
      borderWidth: 1,
      borderColor: color.line,
    },
    diffBox: {
      gap: 4,
      padding: space.sm,
      borderRadius: radius.sm,
      backgroundColor: color.shoal,
      borderWidth: 1,
      borderColor: color.primary,
    },
  });

