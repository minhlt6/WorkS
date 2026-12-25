import { useState } from 'react';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  formatMaritimeSalary,
  getLifecycleDictionary,
  getPortName,
  localizeJobContent,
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
  space,
  T,
  useCopy,
} from '../../ui';

export function ManageJobs() {
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const { language, dict, fmt } = useI18n();
  const life = getLifecycleDictionary(language).employerExtended;
  const m5 = useM5Copy();
  const c = useCopy();

  const [editing, setEditing] = useState<MaritimeJobListingDto | null>(null);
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
            return (
              <View key={job.id}>
                {idx > 0 && <Divider />}
                <View style={{ paddingVertical: space.lg, gap: space.sm }}>
                  <Row wrap gap={space.sm} style={{ justifyContent: 'space-between' }}>
                    <View style={{ flex: 1, minWidth: 240, gap: 2 }}>
                      <T variant="h3">{loc.title}</T>
                      <T variant="small" tone="inkMuted">
                        {`${formatMaritimeSalary(job.salaryMin, job.salaryMax, job.currency, language)} • ${getPortName(job.joiningPortCode, language, { short: true })} • ${job.estimatedSignOnDate}`}
                      </T>
                    </View>
                    <Row wrap gap={6}>
                      {job.isUrgent && (
                        <Badge tone="urgent" label={clean(dict.jobBoard.quickUrgent)} />
                      )}
                      <Badge tone={statusTone} label={job.status} />
                      <Badge
                        tone="primary"
                        label={fmt(dict.employer.tabAts, { count: job.appliedCount })}
                      />
                    </Row>
                  </Row>

                  <Row wrap gap={space.sm}>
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
  const { dict } = useI18n();
  const c = useCopy();

  const [title, setTitle] = useState(job.title);
  const [salaryMin, setSalaryMin] = useState(String(job.salaryMin));
  const [salaryMax, setSalaryMax] = useState(job.salaryMax ? String(job.salaryMax) : '');
  const [signOnDate, setSignOnDate] = useState(job.estimatedSignOnDate);
  const [contractMonths, setContractMonths] = useState(String(job.contractMonths));
  const [description, setDescription] = useState(job.descriptionVi);
  const [isUrgent, setIsUrgent] = useState(job.isUrgent);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () =>
      api.employer.updateJob(job.id, {
        title: title.trim(),
        salaryMin: parseInt(salaryMin.replace(/\D/g, ''), 10) || job.salaryMin,
        salaryMax: salaryMax.trim() ? parseInt(salaryMax.replace(/\D/g, ''), 10) || null : null,
        estimatedSignOnDate: signOnDate,
        contractMonths: parseInt(contractMonths.replace(/\D/g, ''), 10) || job.contractMonths,
        descriptionVi: description.trim(),
        isUrgent,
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
      width={620}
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
      <Row wrap gap={space.md}>
        <Field label={`Salary Min (${job.currency})`} style={cell}>
          <Input keyboardType="numeric" value={salaryMin} onChangeText={setSalaryMin} />
        </Field>
        <Field label={`Salary Max (${job.currency})`} style={cell}>
          <Input keyboardType="numeric" value={salaryMax} onChangeText={setSalaryMax} />
        </Field>
        <Field label={dict.employer.signOnDateLabel} style={cell}>
          <DateField label={dict.employer.signOnDateLabel} value={signOnDate} onChange={setSignOnDate} />
        </Field>
        <Field label={dict.employer.contractMonthsLabel} style={cell}>
          <Input keyboardType="numeric" value={contractMonths} onChangeText={setContractMonths} />
        </Field>
      </Row>
      <Checkbox
        label={clean(dict.employer.toggleUrgent)}
        checked={isUrgent}
        onToggle={() => setIsUrgent((v) => !v)}
      />
      <Field label={dict.employer.descriptionLabel}>
        <Input multiline value={description} onChangeText={setDescription} />
      </Field>
    </Dialog>
  );
}
