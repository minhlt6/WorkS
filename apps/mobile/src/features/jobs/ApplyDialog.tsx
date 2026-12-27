import { useState } from 'react';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  calculateProfileCompleteness,
  COVER_NOTE_QUICK_TEMPLATES,
  getRankName,
  localizeCoverNoteQuickTemplate,
  localizeCvDocumentForDisplay,
  localizeFreeSeafarerText,
} from '@crewlink/maritime-constants';
import type { ApplyToJobInput, JobApplicationDto, MaritimeJobListingDto } from '@crewlink/shared-types';
import { api } from '../../services/api-client';
import { useAuthStore } from '../../store/auth.store';
import { useI18n } from '../../store/language.store';
import { useNetworkModeStore } from '../../store/network-mode.store';
import { useSeafarerStore } from '../../store/seafarer.store';
import { Button, Checkbox, Chip, clean, Dialog, Field, Input, Notice, Row, Select, space, T, useCopy } from '../../ui';
import { CvPreview } from '../cv/CvPreview';
import { SubmissionTraceBar } from './SubmissionTraceBar';

function isLikelyOfflineOrTimeoutError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    err.name === 'AbortError' ||
    msg.includes('network') ||
    msg.includes('failed to fetch') ||
    msg.includes('load failed') ||
    msg.includes('abort') ||
    msg.includes('timeout') ||
    msg.includes('offline')
  );
}

export function ApplyDialog({
  job,
  visible,
  onClose,
  onSubmitted,
}: {
  job: MaritimeJobListingDto;
  visible: boolean;
  onClose: () => void;
  onSubmitted: (app: JobApplicationDto) => void;
}) {
  const s = useSeafarerStore();
  const userId = useAuthStore((st) => st.user?.id);
  const queryClient = useQueryClient();
  const { language, dict, extra, cvDict, fmt } = useI18n();
  const isVi = language === 'vi';
  const c = useCopy();
  const t = dict.jobDetail;
  const x = extra.jobDetailApply;

  const trace = useNetworkModeStore((st) => st.submissionTraces[job.id]);
  const setSubmissionTrace = useNetworkModeStore((st) => st.setSubmissionTrace);
  const enqueueOfflineApplication = useNetworkModeStore((st) => st.enqueueOfflineApplication);
  const removeQueuedApplication = useNetworkModeStore((st) => st.removeQueuedApplication);
  const queuedItem = useNetworkModeStore((st) =>
    st.queuedApplications.find((q) => q.jobId === job.id),
  );

  const [editedNote, setEditedNote] = useState<string | null>(null);
  const [shareDocs, setShareDocs] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [queuedSuccessMsg, setQueuedSuccessMsg] = useState<string | null>(null);
  const [pickedCvId, setPickedCvId] = useState('');
  const [showCv, setShowCv] = useState(false);

  const coverNote = editedNote ?? (s.defaultCoverNote?.trim() || t.defaultCoverNote);
  const cv =
    s.savedCvs.find((d) => d.id === pickedCvId) ??
    s.savedCvs.find((d) => d.isDefaultForApply) ??
    s.savedCvs[0] ??
    null;
  const rankCode = s.currentRankCode || 'DECK_CADET';
  const seaMonths = s.seaServices.reduce((sum, v) => sum + v.monthsServed, 0);
  const completeness = calculateProfileCompleteness({
    fullName: s.fullName,
    phone: s.phone,
    email: s.email,
    homeCityVi: s.homeCityVi,
    seamanBookNumber: s.seamanBookNumber,
    currentRankCode: rankCode,
    certificateGradeVi: s.certificateGradeVi,
    readyToJoinDate: s.readyToJoinDate,
    expectedSalaryMin: s.expectedSalaryMin,
    bio: s.bio,
    certificatesCount: s.certificates.length,
    seaServicesCount: s.seaServices.length,
  });

  const buildPayload = (): ApplyToJobInput => ({
    candidateName: s.fullName.trim(),
    candidateEmail: s.email.trim(),
    candidatePhone: s.phone.trim(),
    currentRankCode: rankCode,
    readyToJoinDate: s.readyToJoinDate || null,
    totalSeaMonths: seaMonths,
    homeCityVi: s.homeCityVi.trim() || undefined,
    seamanBookNumber: s.seamanBookNumber.trim() || undefined,
    certificateGradeVi: s.certificateGradeVi.trim() || undefined,
    englishLevelVi: s.englishLevelVi.trim() || undefined,
    bio: (cv?.summaryText || s.bio).trim() || undefined,
    templateIdUsed: cv?.sourceTemplateId ?? s.appliedTemplateId ?? undefined,
    attachedCvId: cv?.id,
    attachedCvTitle: cv?.cvTitle,
    attachedCvSnapshot: cv
      ? {
          ...cv,
          hiddenSections: cv.hiddenSections ?? [],
          sectionOrder: cv.sectionOrder ?? [
            'SUMMARY',
            'EXPERIENCE',
            'CERTIFICATES',
            'EDUCATION',
            'SKILLS',
            'REFERENCES',
          ],
          hiddenPersonalFields: cv.hiddenPersonalFields ?? [],
          customPersonalFields: cv.customPersonalFields ?? [],
          customSections: cv.customSections ?? [],
        }
      : undefined,
    coverNote,
    sharePrivateDocs: shareDocs,
    certificates: s.certificates.map(({ certTypeCode, expiryDate }) => ({ certTypeCode, expiryDate })),
    seaServices: s.seaServices.map((v) => ({
      rankCode: v.rankCode,
      vesselTypeCode: v.vesselTypeCode,
      dwt: v.dwt,
      engineKw: v.engineKw,
      monthsServed: v.monthsServed,
    })),
  });

  const apply = useMutation({
    mutationFn: async () => {
      const payload = buildPayload();
      setSubmissionTrace(job.id, 'SAVED_LOCAL');
      setSubmissionTrace(job.id, 'SENDING');
      try {
        const app = await api.applications.applyToJob(job.id, payload);
        if (queuedItem) {
          await removeQueuedApplication(queuedItem.queueId);
        }
        setSubmissionTrace(job.id, 'SERVER_RECEIVED', { applicationId: app.id });
        return { kind: 'SENT' as const, app };
      } catch (err) {
        if (isLikelyOfflineOrTimeoutError(err)) {
          await enqueueOfflineApplication({
            jobId: job.id,
            jobTitle: job.title,
            companyName: job.company.name,
            payload,
            lastErrorVi:
              language === 'vi'
                ? 'Sóng yếu hoặc mất kết nối mạng vệ tinh'
                : 'Weak signal or offline connection',
          });
          return { kind: 'QUEUED' as const };
        }
        throw err;
      }
    },
    onSuccess: (res) => {
      if (res.kind === 'QUEUED') {
        setQueuedSuccessMsg(
          language === 'vi'
            ? 'Đã lưu đơn ứng tuyển an toàn trên máy! Khi tàu vào vùng có sóng hoặc bật Wi-Fi, bấm "Gửi đơn ngay" trên thanh Mạng Biển để hoàn tất.'
            : 'Application saved safely on your device! Tap "Send queued now" on the top bar when signal returns.',
        );
        return;
      }
      if (userId) {
        queryClient.setQueryData<JobApplicationDto[]>(
          ['marketplace-applications', userId],
          (prev) =>
            prev
              ? [res.app, ...prev.filter((a) => a.id !== res.app.id && a.jobId !== res.app.jobId)]
              : [res.app],
        );
      }
      void queryClient.invalidateQueries({ queryKey: ['marketplace-jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['marketplace-applications'] });
      onSubmitted(res.app);
    },
  });

  const submit = () => {
    setQueuedSuccessMsg(null);
    const problem =
      s.fullName.trim().length < 2
        ? x.errFullName
        : s.phone.trim().length < 8
          ? x.errPhone
          : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email.trim())
            ? x.errEmail
            : null;
    setError(problem);
    if (!problem) apply.mutate();
  };

  const saveOfflineExplicitly = async () => {
    const problem =
      s.fullName.trim().length < 2
        ? x.errFullName
        : s.phone.trim().length < 8
          ? x.errPhone
          : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email.trim())
            ? x.errEmail
            : null;
    setError(problem);
    if (problem) return;
    await enqueueOfflineApplication({
      jobId: job.id,
      jobTitle: job.title,
      companyName: job.company.name,
      payload: buildPayload(),
      lastErrorVi: null,
    });
    setQueuedSuccessMsg(
      language === 'vi'
        ? 'Đã lưu đơn vào hàng đợi trên máy (Chờ gửi khi có sóng).'
        : 'Saved application to offline device queue.',
    );
  };

  const failure =
    error ?? (apply.isError ? (apply.error instanceof Error ? apply.error.message : t.applyErrorFallback) : null);

  return (
    <Dialog
      visible={visible}
      title={t.drawerTitle}
      sub={fmt(t.drawerMeta, {
        name: localizeFreeSeafarerText(s.fullName, language),
        rank: getRankName(rankCode, language, { withShortCode: true }),
        months: seaMonths,
        certs: s.certificates.length,
      })}
      onClose={onClose}
      width={720}
      footer={
        <>
          <Button kind="ghost" label={c('cancel')} onPress={onClose} />
          <Button
            kind="secondary"
            icon="wifi-off"
            label={language === 'vi' ? 'Lưu máy chờ sóng' : 'Queue offline'}
            onPress={() => void saveOfflineExplicitly()}
          />
          <Button loading={apply.isPending} label={t.confirmApplyBtn} onPress={submit} />
        </>
      }
    >
      {trace && <SubmissionTraceBar step={trace.step} errorVi={trace.errorVi} />}
      <T variant="small" weight={600} tone="inkSoft" testID="apply-dialog-company-target">
        {isVi
          ? `Hồ sơ sẽ gửi tới: ${job.company.name}`
          : `Application will be sent to: ${job.company.name}`}
      </T>
      {queuedSuccessMsg && <Notice tone="ok">{queuedSuccessMsg}</Notice>}
      {failure && <Notice tone="danger">{failure}</Notice>}
      {completeness.scorePercent < 100 && (
        <Notice tone="sand" title={fmt(x.completenessPill, { score: completeness.scorePercent })}>
          {extra.vaultTemplates.completenessNeedMore}
        </Notice>
      )}

      {!cv && (
        <Notice tone="info" title={isVi ? 'Bạn chưa có CV' : 'No CV yet'}>
          <T variant="small">
            {isVi
              ? 'Bạn chưa có CV — hồ sơ sẽ gửi kèm thông tin cơ bản và Ví giấy tờ'
              : 'You have no CV yet — your application will include your basic profile and Document Vault'}
          </T>
          <Button
            kind="secondary"
            size="sm"
            style={{ alignSelf: 'flex-start', marginTop: 4 }}
            label={isVi ? 'Tạo CV nhanh' : 'Create CV'}
            onPress={() => {
              onClose();
              router.push('/cv-builder' as never);
            }}
          />
        </Notice>
      )}

      {cv && (
        <View style={{ gap: space.md }}>
          <Field label={fmt(clean(cvDict.jobDetailCv.attachHeader), { count: s.savedCvs.length })}>
            <Select
              label={cvDict.jobDetailCv.attachHeader}
              value={cv.id}
              onChange={setPickedCvId}
              options={s.savedCvs.map((d) => ({
                value: d.id,
                label: localizeCvDocumentForDisplay(d, language).cvTitle + (d.isDefaultForApply ? ` (${c('primaryCv')})` : ''),
              }))}
            />
          </Field>
          <Row wrap>
            <Button
              kind="secondary"
              size="sm"
              icon={showCv ? 'eye-off' : 'eye'}
              label={clean(showCv ? cvDict.jobDetailCv.hidePreviewBtn : cvDict.jobDetailCv.previewCvBtn)}
              onPress={() => setShowCv((v) => !v)}
            />
            <Button
              kind="ghost"
              size="sm"
              icon="edit-2"
              label={clean(cvDict.jobDetailCv.editCvBtn)}
              onPress={() => {
                onClose();
                router.push(`/cv-builder?cvId=${cv.id}` as never);
              }}
            />
          </Row>
          {showCv && <CvPreview cv={cv} />}
        </View>
      )}

      <View style={{ gap: space.md }}>
        <T variant="h3">{x.contactHeading}</T>
        <Row wrap gap={space.md} style={{ alignItems: 'flex-start' }}>
          <Field label={extra.vaultTemplates.fullNameLabel} style={{ flexGrow: 1, flexBasis: 200 }}>
            <Input
              accessibilityLabel={extra.vaultTemplates.fullNameLabel}
              value={s.fullName}
              onChangeText={(fullName) => s.updateProfile({ fullName })}
            />
          </Field>
          <Field label={extra.vaultTemplates.phoneLabel} style={{ flexGrow: 1, flexBasis: 180 }}>
            <Input
              accessibilityLabel={extra.vaultTemplates.phoneLabel}
              keyboardType="phone-pad"
              value={s.phone}
              onChangeText={(phone) => s.updateProfile({ phone })}
            />
          </Field>
          <Field label={cvDict.canvas.emailLabel} style={{ flexGrow: 1, flexBasis: 220 }}>
            <Input
              accessibilityLabel={cvDict.canvas.emailLabel}
              autoCapitalize="none"
              keyboardType="email-address"
              value={s.email}
              onChangeText={(email) => s.updateProfile({ email })}
            />
          </Field>
        </Row>
      </View>

      <Field label={t.coverNoteLabel}>
        <Row wrap style={{ paddingBottom: 4 }}>
          {COVER_NOTE_QUICK_TEMPLATES.map((tpl) => {
            const loc = localizeCoverNoteQuickTemplate(tpl, language);
            return (
              <Chip
                key={tpl.id}
                label={clean(loc.label)}
                selected={coverNote === loc.content}
                onPress={() => setEditedNote(loc.content)}
              />
            );
          })}
        </Row>
        <Input
          multiline
          accessibilityLabel={t.coverNoteLabel}
          value={coverNote}
          onChangeText={setEditedNote}
          placeholder={t.coverNotePlaceholder}
        />
      </Field>

      <Checkbox
        label={fmt(t.consentText, { shortCode: job.company.shortCode })}
        checked={shareDocs}
        onToggle={() => setShareDocs((v) => !v)}
      />
    </Dialog>
  );
}
