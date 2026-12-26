import { useState } from 'react';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  formatHiringConfirmationFreshnessVi,
  formatMaritimeSalary,
  getLifecycleDictionary,
  getOnboardInternetLabel,
  getPortName,
  getVictuallingModeLabel,
  localizeJobContent,
  type OnboardInternetMode,
  type WageUnit,
} from '@crewlink/maritime-constants';
import type { MaritimeJobListingDto } from '@crewlink/shared-types';
import { useM5Copy } from '../../constants/m5-i18n';
import { api } from '../../services/api-client';
import { useAuthStore } from '../../store/auth.store';
import { useI18n } from '../../store/language.store';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  clean,
  DateField,
  Dialog,
  Divider,
  Empty,
  Field,
  Input,
  Loading,
  Notice,
  Row,
  SectionTitle,
  Segmented,
  Select,
  space,
  T,
  useCopy,
} from '../../ui';
import { ZaloJobShareDialog } from '../voyage/ZaloJobShareDialog';

export function ManageJobs() {
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const { language, dict, fmt } = useI18n();
  const isVi = language === 'vi';
  const life = getLifecycleDictionary(language).employerExtended;
  const m5 = useM5Copy();
  const c = useCopy();

  const [editing, setEditing] = useState<MaritimeJobListingDto | null>(null);
  const [sharingJob, setSharingJob] = useState<MaritimeJobListingDto | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  const jobsQuery = useQuery({
    queryKey: ['employer-jobs', userId],
    queryFn: () => api.employer.getEmployerJobs(),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'PAUSED' | 'CLOSED' }) =>
      api.employer.updateJobStatus(id, { status }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employer-jobs', userId] });
      void queryClient.invalidateQueries({ queryKey: ['marketplace-jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['employer-quota', userId] });
      setFeedback({ tone: 'ok', text: m5('jobUpdated') });
    },
    onError: (err) => {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      });
    },
  });

  const confirmHiringMutation = useMutation({
    mutationFn: (id: string) => api.employer.confirmJobHiring(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employer-jobs', userId] });
      void queryClient.invalidateQueries({ queryKey: ['marketplace-jobs'] });
      setFeedback({
        tone: 'ok',
        text: isVi
          ? '🟢 Đã làm mới dấu "Công ty vừa xác nhận còn tuyển" trên sàn thuyền viên!'
          : '🟢 Refreshed "Confirmed still hiring" timestamp on the public job board!',
      });
    },
    onError: (err) => {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => api.employer.duplicateJob(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employer-jobs', userId] });
      void queryClient.invalidateQueries({ queryKey: ['marketplace-jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['employer-quota', userId] });
      setFeedback({ tone: 'ok', text: m5('jobDuplicated') });
    },
    onError: (err) => {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      });
    },
  });

  if (jobsQuery.isPending) return <Loading />;
  if (jobsQuery.isError) {
    return (
      <Card>
        <Empty icon="wifi-off" title={c('resultsLoadError')}>
          <Button kind="secondary" label={c('retry')} onPress={() => void jobsQuery.refetch()} />
        </Empty>
      </Card>
    );
  }

  const jobs = jobsQuery.data ?? [];

  return (
    <Card>
      <SectionTitle title={`${life.tabManageJobs} (${jobs.length})`} />
      {feedback && <Notice tone={feedback.tone}>{feedback.text}</Notice>}
      {jobs.length === 0 ? (
        <Empty icon="briefcase" title={m5('manageJobsEmpty')} />
      ) : (
        <View>
          {jobs.map((job, idx) => {
            const loc = localizeJobContent(job, language);
            const statusTone =
              job.status === 'ACTIVE'
                ? 'ok'
                : job.status === 'PENDING_KYC' || job.status === 'PAUSED'
                  ? 'sand'
                  : 'neutral';
            const freshness = formatHiringConfirmationFreshnessVi(
              job.lastHiringConfirmedAt,
              job.createdAt,
            );

            return (
              <View key={job.id}>
                {idx > 0 && <Divider />}
                <View style={{ paddingVertical: space.lg, gap: space.sm }}>
                  <Row wrap gap={space.sm} style={{ justifyContent: 'space-between' }}>
                    <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0, gap: 3 }}>
                      <T variant="h3">{loc.title}</T>
                      <T variant="small" tone="inkMuted">
                        {`${formatMaritimeSalary(job.salaryMin, job.salaryMax, job.currency, language, job.wageUnit ?? 'PER_MONTH')} • ${getPortName(job.joiningPortCode, language, { short: true })} • ${job.estimatedSignOnDate}`}
                      </T>
                      {job.status === 'ACTIVE' && (
                        <T variant="tiny" tone={freshness.isFresh ? 'ok' : 'sand'}>
                          {`🟢 ${freshness.badgeVi}`}
                        </T>
                      )}
                    </View>
                    <Row wrap gap={6}>
                      {job.isUrgent && (
                        <Badge tone="urgent" label={clean(dict.jobBoard.quickUrgent)} />
                      )}
                      {job.hideVesselName && (
                        <Badge
                          tone="info"
                          label={isVi ? 'Ẩn tên tàu công khai' : 'Hidden Vessel'}
                        />
                      )}
                      <Badge tone={statusTone} label={job.status} />
                      <Badge
                        tone="primary"
                        label={fmt(dict.employer.tabAts, { count: job.appliedCount })}
                      />
                    </Row>
                  </Row>

                  <Row wrap gap={space.sm}>
                    {job.status === 'ACTIVE' && (
                      <Button
                        size="sm"
                        icon="check-circle"
                        loading={
                          confirmHiringMutation.isPending &&
                          confirmHiringMutation.variables === job.id
                        }
                        label={isVi ? 'Xác nhận còn tuyển' : 'Confirm still hiring'}
                        onPress={() => confirmHiringMutation.mutate(job.id)}
                      />
                    )}
                    <Button
                      kind="secondary"
                      size="sm"
                      icon="share-2"
                      label={isVi ? 'Thẻ Zalo / Link nhẹ' : 'Zalo Card / Link'}
                      onPress={() => setSharingJob(job)}
                    />
                    <Button
                      kind="secondary"
                      size="sm"
                      icon="edit-2"
                      label={life.editJobBtn}
                      onPress={() => setEditing(job)}
                    />
                    {job.status === 'ACTIVE' && (
                      <Button
                        kind="secondary"
                        size="sm"
                        icon="pause"
                        loading={statusMutation.isPending && statusMutation.variables?.id === job.id}
                        label={life.pauseJobBtn}
                        onPress={() => statusMutation.mutate({ id: job.id, status: 'PAUSED' })}
                      />
                    )}
                    {(job.status === 'PAUSED' || job.status === 'PENDING_KYC') && (
                      <Button
                        kind="secondary"
                        size="sm"
                        icon="play"
                        loading={statusMutation.isPending && statusMutation.variables?.id === job.id}
                        label={life.resumeJobBtn}
                        onPress={() => statusMutation.mutate({ id: job.id, status: 'ACTIVE' })}
                      />
                    )}
                    {job.status !== 'CLOSED' && (
                      <Button
                        kind="danger"
                        size="sm"
                        icon="x-circle"
                        loading={statusMutation.isPending && statusMutation.variables?.id === job.id}
                        label={life.closeJobBtn}
                        onPress={() => statusMutation.mutate({ id: job.id, status: 'CLOSED' })}
                      />
                    )}
                    <Button
                      kind="ghost"
                      size="sm"
                      icon="copy"
                      loading={duplicateMutation.isPending && duplicateMutation.variables === job.id}
                      label={life.duplicateJobBtn}
                      onPress={() => duplicateMutation.mutate(job.id)}
                    />
                    {job.status === 'ACTIVE' && (
                      <Button
                        kind="ghost"
                        size="sm"
                        icon="external-link"
                        label={clean(dict.employer.viewPublishedLink)}
                        onPress={() => router.push(`/jobs/${job.id}` as never)}
                      />
                    )}
                  </Row>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {editing && (
        <EditJobDialog
          job={editing}
          onSaved={() => {
            setFeedback({ tone: 'ok', text: m5('jobUpdated') });
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}

      <ZaloJobShareDialog
        job={sharingJob}
        visible={sharingJob !== null}
        onClose={() => setSharingJob(null)}
      />
    </Card>
  );
}

function EditJobDialog({
  job,
  onSaved,
  onClose,
}: {
  job: MaritimeJobListingDto;
  onSaved: () => void;
  onClose: () => void;
}) {
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const { language, dict } = useI18n();
  const isVi = language === 'vi';
  const m5 = useM5Copy();
  const c = useCopy();

  const [title, setTitle] = useState(job.title);
  const [wageUnit, setWageUnit] = useState<WageUnit>(job.wageUnit ?? 'PER_MONTH');
  const [salaryMin, setSalaryMin] = useState(String(job.salaryMin));
  const [salaryMax, setSalaryMax] = useState(job.salaryMax ? String(job.salaryMax) : '');
  const [victualling, setVictualling] = useState(job.victuallingAllowanceText ?? '');
  const [victuallingMode, setVictuallingMode] = useState<'ONBOARD_CATERING' | 'CASH_ALLOWANCE'>(
    job.victuallingMode ?? 'ONBOARD_CATERING',
  );
  const [signOnDate, setSignOnDate] = useState(job.estimatedSignOnDate);
  const [contractMonths, setContractMonths] = useState(String(job.contractMonths));
  const [vacanciesCount, setVacanciesCount] = useState(String(job.vacanciesCount ?? 1));
  const [maxAge, setMaxAge] = useState(job.maxAge ? String(job.maxAge) : '');
  const [cargoGearOrEngineReq, setCargoGearOrEngineReq] = useState(
    job.cargoGearOrEngineReqVi ?? '',
  );
  const [onboardInternet, setOnboardInternet] = useState<OnboardInternetMode>(
    job.onboardInternet ?? 'LIMITED_QUOTA',
  );
  const [description, setDescription] = useState(job.descriptionVi);
  const [isUrgent, setIsUrgent] = useState(job.isUrgent);
  const [hideVesselName, setHideVesselName] = useState(job.hideVesselName);
  const [acceptsCadet, setAcceptsCadet] = useState(Boolean(job.acceptsCadet));
  const [acceptsFirstInRank, setAcceptsFirstInRank] = useState(Boolean(job.acceptsFirstInRank));
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () =>
      api.employer.updateJob(job.id, {
        title: title.trim(),
        wageUnit,
        salaryMin: parseInt(salaryMin.replace(/\D/g, ''), 10) || job.salaryMin,
        salaryMax: salaryMax.trim() ? parseInt(salaryMax.replace(/\D/g, ''), 10) || null : null,
        victuallingAllowanceText: victualling.trim(),
        victuallingMode,
        estimatedSignOnDate: signOnDate,
        contractMonths: parseInt(contractMonths.replace(/\D/g, ''), 10) || job.contractMonths,
        vacanciesCount: Math.max(1, parseInt(vacanciesCount.replace(/\D/g, ''), 10) || 1),
        maxAge: maxAge.trim() ? Math.min(70, Math.max(18, parseInt(maxAge, 10) || 55)) : null,
        cargoGearOrEngineReqVi: cargoGearOrEngineReq.trim() || null,
        onboardInternet,
        descriptionVi: description.trim(),
        isUrgent,
        hideVesselName,
        acceptsCadet,
        acceptsFirstInRank,
        acceptsNewOrCadet: acceptsCadet || acceptsFirstInRank,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employer-jobs', userId] });
      void queryClient.invalidateQueries({ queryKey: ['marketplace-jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['employer-quota', userId] });
      onSaved();
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : dict.auth.tryAgainFallback);
    },
  });

  const cell = { flexGrow: 1, flexBasis: 180 } as const;

  return (
    <Dialog
      visible
      title={dict.employer.tabPostJob}
      width={640}
      onClose={onClose}
      footer={
        <>
          <Button kind="ghost" label={c('cancel')} onPress={onClose} />
          <Button
            loading={save.isPending}
            disabled={title.trim().length < 5 || description.trim().length < 10}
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
      <Field label={dict.webAdmin.colPositionVessel}>
        <Input value={title} onChangeText={setTitle} />
      </Field>
      <Field label={m5('wageUnitLabel')}>
        <Segmented
          value={wageUnit}
          onChange={(v) => setWageUnit(v as WageUnit)}
          items={[
            { key: 'PER_MONTH', label: m5('wagePerMonth') },
            { key: 'PER_DAY', label: m5('wagePerDay') },
          ]}
        />
      </Field>
      <Row wrap gap={space.md}>
        <Field label={`Salary Min (${job.currency})`} style={cell}>
          <Input keyboardType="numeric" value={salaryMin} onChangeText={setSalaryMin} />
        </Field>
        <Field label={`Salary Max (${job.currency})`} style={cell}>
          <Input keyboardType="numeric" value={salaryMax} onChangeText={setSalaryMax} />
        </Field>
        <Field label={c('victualling')} style={cell}>
          <Input value={victualling} onChangeText={setVictualling} />
        </Field>
        <Field label={isVi ? 'Hình thức tiền ăn' : 'Victualling Mode'} style={cell}>
          <Select
            label={isVi ? 'Hình thức tiền ăn' : 'Victualling Mode'}
            value={victuallingMode}
            onChange={(v) => setVictuallingMode(v as 'ONBOARD_CATERING' | 'CASH_ALLOWANCE')}
            options={[
              {
                value: 'ONBOARD_CATERING',
                label: getVictuallingModeLabel('ONBOARD_CATERING', language),
              },
              {
                value: 'CASH_ALLOWANCE',
                label: getVictuallingModeLabel('CASH_ALLOWANCE', language),
              },
            ]}
          />
        </Field>
        <Field label={dict.employer.signOnDateLabel} style={cell}>
          <DateField label={dict.employer.signOnDateLabel} value={signOnDate} onChange={setSignOnDate} />
        </Field>
        <Field label={dict.employer.contractMonthsLabel} style={cell}>
          <Input keyboardType="numeric" value={contractMonths} onChangeText={setContractMonths} />
        </Field>
        <Field label={m5('vacanciesLabel')} style={cell}>
          <Input keyboardType="numeric" value={vacanciesCount} onChangeText={setVacanciesCount} />
        </Field>
        <Field label={m5('maxAgeLabel')} style={cell}>
          <Input keyboardType="numeric" value={maxAge} onChangeText={setMaxAge} />
        </Field>
      </Row>
      <Row wrap gap={space.md}>
        <Field label={m5('gearEngineReqLabel')} style={cell}>
          <Input value={cargoGearOrEngineReq} onChangeText={setCargoGearOrEngineReq} />
        </Field>
        <Field label={m5('internetOnboardLabel')} style={cell}>
          <Select
            label={m5('internetOnboardLabel')}
            value={onboardInternet}
            onChange={(v) => setOnboardInternet(v as OnboardInternetMode)}
            options={(
              ['STARLINK_FREE', 'LIMITED_QUOTA', 'PORT_4G_COASTAL', 'NO_WIFI'] as const
            ).map((code) => ({
              value: code,
              label: getOnboardInternetLabel(code, language, false),
            }))}
          />
        </Field>
      </Row>
      <View style={{ gap: 4 }}>
        <Checkbox
          label={clean(dict.employer.toggleUrgent)}
          checked={isUrgent}
          onToggle={() => setIsUrgent((v) => !v)}
        />
        <Checkbox
          label={
            isVi
              ? 'Ẩn tên tàu công khai (Mở khóa ở bước gửi Offer)'
              : 'Hide vessel name publicly (Disclosed at Offer stage)'
          }
          checked={hideVesselName}
          onToggle={() => setHideVesselName((v) => !v)}
        />
        <Checkbox
          label={isVi ? 'Nhận Thực tập sinh / Cadet' : 'Accepts Cadets'}
          checked={acceptsCadet}
          onToggle={() => setAcceptsCadet((v) => !v)}
        />
        <Checkbox
          label={
            isVi
              ? 'Nhận sĩ quan mới nâng bằng lần đầu giữ chức danh (First-in-Rank)'
              : 'Accepts First-in-Rank'
          }
          checked={acceptsFirstInRank}
          onToggle={() => setAcceptsFirstInRank((v) => !v)}
        />
      </View>
      <Field label={dict.employer.descriptionLabel}>
        <Input multiline value={description} onChangeText={setDescription} />
      </Field>
    </Dialog>
  );
}

