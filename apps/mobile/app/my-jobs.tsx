import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  formatMaritimeSalary,
  getApplicationStageLabel,
  getLifecycleDictionary,
  getPortName,
  localizeApplicationContent,
} from '@crewlink/maritime-constants';
import type {
  JobApplicationDto,
  JobInvitationDto,
  JobSearchResponseDto,
} from '@crewlink/shared-types';
import { useM5Copy } from '../src/constants/m5-i18n';
import { JobRow } from '../src/features/jobs/JobRow';
import { useJobMatcher } from '../src/features/jobs/useJobMatcher';
import { RoleGuard } from '../src/features/shell/guards';
import { Page } from '../src/features/shell/Page';
import { MlcReportDialog, ReviewDialog } from '../src/features/trust/TrustDialogs';
import { api, apiRequest } from '../src/services/api-client';
import { useAuthStore } from '../src/store/auth.store';
import { useI18n } from '../src/store/language.store';
import { useSeafarerStore } from '../src/store/seafarer.store';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  clean,
  color,
  Dialog,
  Divider,
  Empty,
  Fact,
  Field,
  Icon,
  Input,
  Loading,
  Notice,
  Row,
  space,
  T,
  Tabs,
  useCopy,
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
  const savedJobIds = useSeafarerStore((s) => s.savedJobIds);
  const toggleSavedJob = useSeafarerStore((s) => s.toggleSavedJob);
  const { language, dict, fmt } = useI18n();
  const life = getLifecycleDictionary(language).myJobsExtended;
  const c = useCopy();
  const t = dict.myJobs;
  const matchJob = useJobMatcher();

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

  const applications = apps.data ?? [];
  const invitations = invites.data ?? [];
  const savedJobs = (saved.data?.items ?? []).filter((j) => savedJobIds.includes(j.id));
  const current = tab === 'APPLICATIONS' ? apps : tab === 'INVITATIONS' ? invites : saved;

  return (
    <Page title={dict.header.navMyJobs} maxWidth={880}>
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { key: 'APPLICATIONS', label: fmt(t.tabApplications, { count: applications.length }) },
          {
            key: 'INVITATIONS',
            label: fmt(life.tabInvitations, { count: invitations.length }),
          },
          { key: 'SAVED', label: clean(fmt(t.tabSaved, { count: savedJobIds.length })) },
        ]}
      />
      {current.isError ? (
        <Empty icon="wifi-off" title={c('resultsLoadError')}>
          <Button kind="secondary" label={c('retry')} onPress={() => void current.refetch()} />
        </Empty>
      ) : current.isLoading ? (
        <Loading />
      ) : tab === 'APPLICATIONS' ? (
        applications.length === 0 ? (
          <Empty icon="send" title={t.emptyApplicationsTitle}>
            <Button label={t.exploreJobsBtn} onPress={() => router.push('/')} />
          </Empty>
        ) : (
          applications.map((app) => <ApplicationCard key={app.id} app={app} />)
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

function ApplicationCard({ app }: { app: JobApplicationDto }) {
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const { language, dict, fmt, langOption } = useI18n();
  const t = dict.myJobs;
  const life = getLifecycleDictionary(language).myJobsExtended;
  const m5 = useM5Copy();
  const loc = localizeApplicationContent(app, language);
  const current = STAGES.findIndex((s) => s === app.stage);

  const [editingOpen, setEditingOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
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

  const confirmInterview = useMutation({
    mutationFn: ({ id, confirmationStatus }: { id: string; confirmationStatus: 'CONFIRMED' | 'DECLINED' }) =>
      api.applications.confirmInterview(id, { confirmationStatus }),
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
          <Row style={{ justifyContent: 'space-between' }} wrap>
            <T variant="h3">{life.offerSectionTitle}</T>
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
            {offer.portAgentName || offer.portAgentContact ? (
              <Fact
                label={life.portAgentLabel}
                value={[offer.portAgentName, offer.portAgentContact].filter(Boolean).join(' • ')}
              />
            ) : null}
          </Row>
          {offer.notes ? <T variant="small">{offer.notes}</T> : null}
          {offer.status === 'PENDING' && (
            <Row wrap gap={space.sm}>
              <Button
                size="sm"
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

const styles = StyleSheet.create({
  step: { flex: 1, minWidth: 0, gap: 6, alignItems: 'center', paddingHorizontal: 1 },
  track: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', marginHorizontal: -2 },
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
    borderRadius: 8,
    backgroundColor: color.canvas,
    borderWidth: 1,
    borderColor: color.line,
  },
});
