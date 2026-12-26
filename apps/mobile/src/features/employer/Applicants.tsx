import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Linking, Platform, ScrollView, View } from 'react-native';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  computeOfferVersionDiff,
  evaluateCertificateExpiry,
  getApplicationStageLabel,
  getCertificateName,
  getLifecycleDictionary,
  getOfferStatusLabel,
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
import { formatFileSizeShort, useNetworkModeStore } from '../../store/network-mode.store';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Chip,
  clean,
  DateField,
  Dialog,
  Divider,
  Empty,
  Fact,
  Field,
  Input,
  Loading,
  Notice,
  radius,
  Row,
  SectionTitle,
  Segmented,
  Select,
  space,
  T,
  Tap,
  useCopy,
  useScreenSize,
  useTheme,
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
  const isVi = language === 'vi';
  const c = useCopy();
  const [stage, setStage] = useState<ApplicationStage | 'ALL'>('ALL');
  const [cv, setCv] = useState<SeafarerCvDocument | null>(null);
  const [comparedIds, setComparedIds] = useState<string[]>([]);
  const [quickInterviewApp, setQuickInterviewApp] = useState<JobApplicationDto | null>(null);
  const [quickScansData, setQuickScansData] = useState<{
    name: string;
    certs: ApplicantCertificateDto[];
  } | null>(null);

  const toggleCompare = (id: string) => {
    setComparedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const comparedApps = useMemo(
    () =>
      comparedIds
        .map((id) => applications.find((a) => a.id === id))
        .filter((a): a is JobApplicationDto => Boolean(a)),
    [applications, comparedIds],
  );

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
      <Row wrap style={{ justifyContent: 'space-between' }} gap={space.sm}>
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

        {applications.length >= 2 && (
          <Row wrap gap={6}>
            <Badge
              tone={comparedIds.length >= 2 ? 'ok' : 'primary'}
              icon="columns"
              label={
                isVi
                  ? `So nhanh 2–3 ứng viên (${comparedIds.length}/3)`
                  : `Quick Compare (${comparedIds.length}/3)`
              }
            />
            {comparedIds.length > 0 && (
              <Button
                kind="ghost"
                size="sm"
                label={isVi ? 'Bỏ chọn' : 'Clear'}
                onPress={() => setComparedIds([])}
              />
            )}
          </Row>
        )}
      </Row>

      {/* Đợt 1 - Mục 1.4: Khung "So Nhanh 2–3 Ứng Viên" trên đúng 4 dòng chốt ca trong 15 giây */}
      {comparedApps.length >= 2 && (
        <CandidateComparisonMatrix
          candidates={comparedApps}
          onClear={() => setComparedIds([])}
          onInviteInterview={(app) => setQuickInterviewApp(app)}
          onViewDocs={(name, certs) => setQuickScansData({ name, certs })}
        />
      )}

      {shown.map((app) => (
        <ApplicantCard
          key={app.id}
          app={app}
          isCompared={comparedIds.includes(app.id)}
          canCompare={applications.length >= 2}
          onToggleCompare={() => toggleCompare(app.id)}
          onOpenCv={setCv}
        />
      ))}

      <CvDialog
        cv={cv}
        title={cv ? localizeCvDocumentForDisplay(cv, language).cvTitle : ''}
        onClose={() => setCv(null)}
      />

      {quickInterviewApp && (
        <ScheduleInterviewDialog
          applicationId={quickInterviewApp.id}
          candidateName={quickInterviewApp.candidateName}
          onDone={() => {}}
          onClose={() => setQuickInterviewApp(null)}
        />
      )}

      {quickScansData && (
        <ApplicantScansDialog
          candidateName={quickScansData.name}
          certs={quickScansData.certs}
          onClose={() => setQuickScansData(null)}
        />
      )}
    </View>
  );
}

function CandidateComparisonMatrix({
  candidates,
  onClear,
  onInviteInterview,
  onViewDocs,
}: {
  candidates: JobApplicationDto[];
  onClear: () => void;
  onInviteInterview: (app: JobApplicationDto) => void;
  onViewDocs: (candidateName: string, certs: ApplicantCertificateDto[]) => void;
}) {
  const { language } = useI18n();
  const { color } = useTheme();
  const isVi = language === 'vi';

  const detailQueries = useQueries({
    queries: candidates.map((app) => ({
      queryKey: ['application-detail', app.id],
      queryFn: () => api.applications.getApplicationDetail(app.id),
    })),
  });

  const enriched = candidates.map((app, idx) => ({
    app,
    detail: detailQueries[idx]?.data ?? app,
    loading: detailQueries[idx]?.isPending ?? false,
  }));

  const summarizeDocs = (detail: JobApplicationDto): { text: string; tone: 'ok' | 'sand' | 'danger' } => {
    const missing = detail.matchResult?.missingOrExpiredCertCodes?.length ?? 0;
    const needsVerify = detail.matchResult?.needsVerificationCertCodes?.length ?? 0;
    const certs = detail.applicantCertificates ?? [];
    const expiringSoon = certs.filter((c) => {
      const st = evaluateCertificateExpiry(c.expiryDate);
      return st.state === 'EXPIRING_SOON';
    });

    if (missing > 0) {
      return {
        text: isVi ? `Thiếu/hết hạn ${missing} giấy tờ bắt buộc` : `${missing} missing/expired cert(s)`,
        tone: 'danger',
      };
    }
    if (needsVerify > 0 || expiringSoon.length > 0) {
      const firstSoon = expiringSoon[0];
      if (firstSoon) {
        return {
          text: isVi
            ? `${getCertificateName(firstSoon.certTypeCode, language).split(' (')[0]} sắp hết hạn (${firstSoon.expiryDate})`
            : `${firstSoon.certTypeCode} expiring (${firstSoon.expiryDate})`,
          tone: 'sand',
        };
      }
      return {
        text: isVi ? `${needsVerify} bằng cần đối chiếu hạng GT/kW` : `${needsVerify} CoC needs grade check`,
        tone: 'sand',
      };
    }
    return {
      text: isVi ? 'Đủ giấy tờ còn hạn cho hợp đồng' : 'All required certs valid',
      tone: 'ok',
    };
  };

  const summarizeRightExperience = (detail: JobApplicationDto): string => {
    const logs = detail.applicantSeaServices ?? [];
    const sameRankLogs = logs.filter((l) => l.rankCode === detail.rankCode);
    const rankMonths =
      detail.matchResult?.rankExperienceMonths ??
      sameRankLogs.reduce((s, l) => s + l.monthsServed, 0);
    const maxDwt = sameRankLogs.reduce((m, l) => Math.max(m, l.dwt ?? 0), 0);
    const rankShort = getRankName(detail.rankCode, language, { withShortCode: true });
    if (rankMonths > 0) {
      return isVi
        ? `${rankMonths} tháng đúng chức danh (${rankShort})${maxDwt > 0 ? ` • tàu tới ${(maxDwt / 1000).toFixed(0)}k DWT` : ''}`
        : `${rankMonths} mo in rank${maxDwt > 0 ? ` • up to ${(maxDwt / 1000).toFixed(0)}k DWT` : ''}`;
    }
    return isVi
      ? `Tổng ${detail.totalSeaMonths} tháng đi biển (${getRankName(detail.currentRankCode, language)})`
      : `${detail.totalSeaMonths} total sea months`;
  };

  const summarizeVerificationSource = (detail: JobApplicationDto): { text: string; endorsed: boolean } => {
    const logs = detail.applicantSeaServices ?? [];
    const endorsedLogs = logs.filter((l) => l.endorsementStatus === 'ENDORSED');
    const scansCount = (detail.applicantCertificates ?? []).filter((c) => Boolean(c.privateFileKey)).length;
    const verifiedCertCount = (detail.verifiedCertCodes ?? []).length;

    if (endorsedLogs.length > 0) {
      const companies = Array.from(
        new Set(
          endorsedLogs
            .map((l) => l.endorsedByCompanyName || l.companyName)
            .filter((x): x is string => Boolean(x)),
        ),
      );
      return {
        text: isVi
          ? `${endorsedLogs.length} chuyến Cty xác nhận${companies[0] ? ` (${companies[0]})` : ''}${verifiedCertCount > 0 ? ` • ${verifiedCertCount} bằng đã duyệt` : ''}`
          : `${endorsedLogs.length} company-endorsed voyage(s)`,
        endorsed: true,
      };
    }
    if (scansCount > 0 || verifiedCertCount > 0) {
      return {
        text: isVi
          ? `Tự khai (kèm ${scansCount} bản scan / ${verifiedCertCount} bằng xác thực)`
          : `Self-declared (${scansCount} scans / ${verifiedCertCount} verified certs)`,
        endorsed: false,
      };
    }
    return {
      text: isVi ? 'Thuyền viên tự khai (chưa đính kèm scan)' : 'Self-declared (no scans yet)',
      endorsed: false,
    };
  };

  const criteriaRows: {
    key: string;
    label: string;
    render: (item: (typeof enriched)[number]) => React.ReactNode;
  }[] = [
    {
      key: 'schedule',
      label: isVi ? '1. Lịch nhận tàu' : '1. Joining availability',
      render: ({ app }) => (
        <T variant="small" weight={600} tone={app.readyToJoinDate ? 'ok' : 'inkSoft'}>
          {app.readyToJoinDate
            ? isVi
              ? `Sẵn sàng từ ${app.readyToJoinDate}`
              : `Ready from ${app.readyToJoinDate}`
            : isVi
              ? 'Chưa chốt ngày cụ thể'
              : 'Date not specified'}
        </T>
      ),
    },
    {
      key: 'docs',
      label: isVi ? '2. Giấy tờ chuyến' : '2. Voyage documents',
      render: ({ detail }) => {
        const res = summarizeDocs(detail);
        return <Badge tone={res.tone} label={res.text} />;
      },
    },
    {
      key: 'experience',
      label: isVi ? '3. Kinh nghiệm đúng' : '3. Relevant rank experience',
      render: ({ detail }) => <T variant="small">{summarizeRightExperience(detail)}</T>,
    },
    {
      key: 'source',
      label: isVi ? '4. Nguồn kiểm chứng' : '4. Verification source',
      render: ({ detail }) => {
        const src = summarizeVerificationSource(detail);
        return (
          <T variant="small" weight={src.endorsed ? 600 : 400} tone={src.endorsed ? 'ok' : 'inkSoft'}>
            {src.text}
          </T>
        );
      },
    },
  ];

  return (
    <Card
      testID="applicant-comparison-matrix"
      style={{
        padding: space.lg,
        borderColor: color.primary,
        backgroundColor: color.surface,
        gap: space.md,
      }}
    >
      <SectionTitle
        title={
          isVi
            ? `So Nhanh ${candidates.length} Ứng Viên Chốt Ca (15 giây)`
            : `Quick ${candidates.length}-Candidate Shift Comparison`
        }
        sub={
          isVi
            ? 'Đối chiếu ngang 4 tiêu chí sống còn để chốt người thay ca mà không cần mở từng hồ sơ rời rạc.'
            : 'Side-by-side comparison across the 4 decisive relief-closing criteria.'
        }
        action={
          <Button
            kind="ghost"
            size="sm"
            label={isVi ? 'Đóng bảng so' : 'Close matrix'}
            onPress={onClear}
          />
        }
      />

      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View style={{ minWidth: 660, gap: 0, borderWidth: 1, borderColor: color.line, borderRadius: radius.md, overflow: 'hidden' }}>
          {/* Header Row */}
          <Row style={{ backgroundColor: color.shoal, borderBottomWidth: 1, borderBottomColor: color.line, alignItems: 'stretch' }} gap={0}>
            <View style={{ width: 165, padding: space.md, borderRightWidth: 1, borderRightColor: color.line }}>
              <T variant="label" weight={700} tone="primary">
                {isVi ? 'Tiêu chí chốt ca' : 'Relief Criteria'}
              </T>
            </View>
            {enriched.map(({ app }) => (
              <View
                key={app.id}
                style={{
                  flex: 1,
                  minWidth: 230,
                  padding: space.md,
                  borderRightWidth: 1,
                  borderRightColor: color.line,
                  gap: 4,
                }}
              >
                <Row wrap gap={6} style={{ justifyContent: 'space-between' }}>
                  <T variant="strong" weight={700}>
                    {app.candidateName}
                  </T>
                  <Badge
                    tone={app.matchScore >= 75 ? 'ok' : 'primary'}
                    label={`${app.matchScore}/100`}
                  />
                </Row>
                <T variant="tiny" tone="inkSoft">
                  {getRankName(app.currentRankCode, language, { withShortCode: true })}
                </T>
              </View>
            ))}
          </Row>

          {/* 4 Criteria Rows */}
          {criteriaRows.map((row) => (
            <Row
              key={row.key}
              gap={0}
              style={{ borderBottomWidth: 1, borderBottomColor: color.line, alignItems: 'stretch' }}
            >
              <View
                style={{
                  width: 165,
                  padding: space.md,
                  backgroundColor: color.sunken,
                  borderRightWidth: 1,
                  borderRightColor: color.line,
                  justifyContent: 'center',
                }}
              >
                <T variant="label" weight={600}>
                  {row.label}
                </T>
              </View>
              {enriched.map((item) => (
                <View
                  key={`${row.key}-${item.app.id}`}
                  style={{
                    flex: 1,
                    minWidth: 230,
                    padding: space.md,
                    borderRightWidth: 1,
                    borderRightColor: color.line,
                    justifyContent: 'center',
                  }}
                >
                  {row.render(item)}
                </View>
              ))}
            </Row>
          ))}

          {/* Action Row */}
          <Row gap={0} style={{ backgroundColor: color.canvas, alignItems: 'stretch' }}>
            <View
              style={{
                width: 165,
                padding: space.md,
                borderRightWidth: 1,
                borderRightColor: color.line,
                justifyContent: 'center',
              }}
            >
              <T variant="label" tone="inkMuted">
                {isVi ? 'Thao tác nhanh' : 'Quick actions'}
              </T>
            </View>
            {enriched.map(({ app, detail }) => (
              <View
                key={`act-${app.id}`}
                style={{
                  flex: 1,
                  minWidth: 230,
                  padding: space.md,
                  borderRightWidth: 1,
                  borderRightColor: color.line,
                }}
              >
                <Row wrap gap={6}>
                  <Button
                    size="sm"
                    icon="calendar"
                    label={isVi ? 'Mời xác nhận lịch' : 'Schedule interview'}
                    onPress={() => onInviteInterview(app)}
                  />
                  {app.sharePrivateDocs && (
                    <Button
                      size="sm"
                      kind="secondary"
                      icon="eye"
                      label={isVi ? 'Xem giấy tờ' : 'View scans'}
                      onPress={() =>
                        onViewDocs(app.candidateName, detail.applicantCertificates ?? [])
                      }
                    />
                  )}
                </Row>
              </View>
            ))}
          </Row>
        </View>
      </ScrollView>
    </Card>
  );
}

function ApplicantCard({
  app,
  isCompared,
  canCompare,
  onToggleCompare,
  onOpenCv,
}: {
  app: JobApplicationDto;
  isCompared: boolean;
  canCompare: boolean;
  onToggleCompare: () => void;
  onOpenCv: (cv: SeafarerCvDocument) => void;
}) {
  const { compact } = useScreenSize();
  const { color } = useTheme();
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const { language, dict, extra, cvDict, fmt } = useI18n();
  const isVi = language === 'vi';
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
  const offerHistory = app.offerHistory ?? (app.offer ? [app.offer] : []);
  const latestOffer = app.offer ?? (offerHistory.length > 0 ? offerHistory[offerHistory.length - 1] : null);

  return (
    <Card
      style={[
        { padding: space.lg },
        isCompared && { borderColor: color.primary, borderWidth: 1.5 },
      ]}
    >
      <Row wrap gap={space.md} style={{ alignItems: 'flex-start' }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 240, minWidth: 0, gap: 2 }}>
          <Row wrap>
            <T variant="h2">{app.candidateName}</T>
            <Badge
              tone={app.matchScore >= 75 ? 'ok' : app.matchScore >= 50 ? 'primary' : 'neutral'}
              label={fmt(t.atsMatchScore, { score: app.matchScore })}
            />
            {app.source === 'JOB_INVITATION' && <Badge tone="primary" label="INVITED" />}
            {latestOffer && (
              <Badge
                tone={latestOffer.status === 'ACCEPTED' ? 'ok' : 'sand'}
                label={`Offer v${latestOffer.versionNumber ?? 1} • ${getOfferStatusLabel(latestOffer.status, language)}`}
              />
            )}
          </Row>
          <T tone="inkSoft">
            {`${getRankName(app.currentRankCode, language, { withShortCode: true })} • ${fmt(t.atsCandidateMonths, { months: app.totalSeaMonths })}`}
          </T>
          <T variant="small" tone="inkMuted">
            {fmt(t.atsAppliedFor, { title: loc.jobTitle })}
          </T>
        </View>
        <Row wrap gap={space.sm} style={{ alignItems: 'flex-end' }}>
          {canCompare && (
            <Checkbox
              testID={`compare-applicant-toggle-${app.id}`}
              checked={isCompared}
              onToggle={onToggleCompare}
              label={isVi ? 'So nhanh' : 'Compare'}
            />
          )}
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
      </Row>

      <Row wrap gap={space.lg} style={{ alignItems: 'flex-start' }}>
        <Fact
          style={cell}
          label={c('viewContact')}
          value={`${app.candidatePhone}\n${app.candidateEmail}`}
        />
        {app.readyToJoinDate ? (
          <Fact
            style={cell}
            label={isVi ? 'Sẵn sàng nhận tàu' : 'Ready to join'}
            value={app.readyToJoinDate}
          />
        ) : null}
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
          disabled={app.stage === 'WITHDRAWN' || app.stage === 'SIGNED_ON'}
          label={
            latestOffer
              ? isVi
                ? `Phát hành Offer v${(latestOffer.versionNumber ?? 1) + 1}`
                : `Issue Offer v${(latestOffer.versionNumber ?? 1) + 1}`
              : life.sendOfferBtn
          }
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
          app={app}
          onDone={() => {
            void queryClient.invalidateQueries({ queryKey: ['marketplace-applications', userId] });
            void queryClient.invalidateQueries({ queryKey: ['application-detail', app.id] });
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
  const isVi = language === 'vi';
  const atSeaMode = useNetworkModeStore((s) => s.atSeaMode);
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
      width={620}
      onClose={onClose}
      footer={<Button label={dict.header.close} onPress={onClose} />}
    >
      {atSeaMode && (
        <Notice tone="sand">
          {isVi
            ? 'Chế độ Mạng Biển đang BẬT: Các tệp bản chụp scan không tự tải trước — chỉ tải đúng tệp bạn chạm chọn.'
            : 'At-Sea Data Saver is ON: Certificate scans are only fetched when explicitly tapped.'}
        </Notice>
      )}
      {error && <Notice tone="danger">{error}</Notice>}
      {certs.length === 0 ? (
        <T tone="inkMuted">{m5('noScanYet')}</T>
      ) : (
        <View>
          {certs.map((cert, idx) => {
            const sizeLabel = formatFileSizeShort(cert.fileSizeBytes);
            return (
              <View key={cert.id}>
                {idx > 0 && <Divider />}
                <Row wrap gap={space.sm} style={{ paddingVertical: 10 }}>
                  <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0 }}>
                    <T variant="strong">{getCertificateName(cert.certTypeCode, language)}</T>
                    <T variant="small" tone="inkMuted">
                      {[
                        cert.certNumber,
                        cert.expiryDate,
                        sizeLabel ? `📄 ${sizeLabel}` : null,
                      ]
                        .filter(Boolean)
                        .join(' • ')}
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
                      icon="download"
                      loading={openingId === cert.id}
                      label={
                        sizeLabel
                          ? isVi
                            ? `Tải xem (${sizeLabel})`
                            : `Open (${sizeLabel})`
                          : vaultLife.viewScanBtn
                      }
                      onPress={() => void openScan(cert)}
                    />
                  ) : (
                    <T variant="tiny" tone="inkMuted">
                      {m5('noScanYet')}
                    </T>
                  )}
                </Row>
              </View>
            );
          })}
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
  app,
  onDone,
  onClose,
}: {
  app: JobApplicationDto;
  onDone: () => void;
  onClose: () => void;
}) {
  const userId = useAuthStore((s) => s.user?.id);
  const { language, dict } = useI18n();
  const isVi = language === 'vi';
  const life = getLifecycleDictionary(language).myJobsExtended;
  const m5 = useM5Copy();
  const c = useCopy();

  const jobsQuery = useQuery({
    queryKey: ['employer-jobs', userId],
    queryFn: () => api.employer.getEmployerJobs(),
  });
  const targetJob = (jobsQuery.data ?? []).find((j) => j.id === app.jobId) ?? null;

  const prevOffer = app.offer ?? null;
  const nextVersionNumber = (prevOffer?.versionNumber ?? 0) + 1;

  const [agreedSalary, setAgreedSalary] = useState(
    String(prevOffer?.agreedSalary ?? targetJob?.salaryMin ?? 5000),
  );
  const [currency, setCurrency] = useState<CurrencyCode>(
    prevOffer?.currency ?? targetJob?.currency ?? 'USD',
  );
  const [victuallingAllowance, setVictuallingAllowance] = useState(
    prevOffer?.victuallingAllowance ?? targetJob?.victuallingAllowanceText ?? '11 USD/ngày',
  );
  const [joiningPortCode, setJoiningPortCode] = useState(
    prevOffer?.joiningPortCode ?? app.joiningPortCode ?? MARITIME_PORTS[0]?.code ?? 'VN_HPH',
  );
  const [portAgentName, setPortAgentName] = useState(prevOffer?.portAgentName ?? '');
  const [portAgentContact, setPortAgentContact] = useState(prevOffer?.portAgentContact ?? '');
  const [expectedFlightDate, setExpectedFlightDate] = useState(
    prevOffer?.expectedFlightDate ??
      targetJob?.estimatedSignOnDate ??
      new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10),
  );
  const [contractMonths, setContractMonths] = useState(
    String(prevOffer?.contractMonths ?? targetJob?.contractMonths ?? 6),
  );
  const [vesselDisclosedName, setVesselDisclosedName] = useState(
    prevOffer?.vesselDisclosedName ??
      app.disclosedVessel?.name ??
      targetJob?.vessel?.name ??
      '',
  );
  const [vesselDisclosedImoOrVr, setVesselDisclosedImoOrVr] = useState(
    prevOffer?.vesselDisclosedImoOrVr ??
      app.disclosedVessel?.imoOrVrNumber ??
      targetJob?.vessel?.imoOrVrNumber ??
      '',
  );
  const [notes, setNotes] = useState(prevOffer?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  const requiresExplicitVesselDisclosure = Boolean(
    targetJob?.hideVesselName && !targetJob.vessel,
  );

  const draftDiff = useMemo(() => {
    if (!prevOffer) return [];
    return computeOfferVersionDiff(prevOffer, {
      agreedSalary: parseInt(agreedSalary.replace(/\D/g, ''), 10) || 1000,
      currency,
      victuallingAllowance: victuallingAllowance.trim() || null,
      joiningPortCode,
      expectedFlightDate: expectedFlightDate.trim() || null,
      contractMonths: parseInt(contractMonths.replace(/\D/g, ''), 10) || 6,
      portAgentName: portAgentName.trim() || null,
      portAgentContact: portAgentContact.trim() || null,
      vesselDisclosedName: vesselDisclosedName.trim() || null,
      vesselDisclosedImoOrVr: vesselDisclosedImoOrVr.trim() || null,
      notes: notes.trim() || null,
    });
  }, [
    agreedSalary,
    contractMonths,
    currency,
    expectedFlightDate,
    joiningPortCode,
    notes,
    portAgentContact,
    portAgentName,
    prevOffer,
    vesselDisclosedImoOrVr,
    vesselDisclosedName,
    victuallingAllowance,
  ]);

  const save = useMutation({
    mutationFn: () =>
      api.applications.createOffer(app.id, {
        agreedSalary: parseInt(agreedSalary.replace(/\D/g, ''), 10) || 1000,
        currency,
        victuallingAllowance: victuallingAllowance.trim() || undefined,
        joiningPortCode,
        portAgentName: portAgentName.trim() || undefined,
        portAgentContact: portAgentContact.trim() || undefined,
        expectedFlightDate: expectedFlightDate.trim() || undefined,
        contractMonths: parseInt(contractMonths.replace(/\D/g, ''), 10) || 6,
        vesselDisclosedName: vesselDisclosedName.trim() || undefined,
        vesselDisclosedImoOrVr: vesselDisclosedImoOrVr.trim() || undefined,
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
      title={
        prevOffer
          ? isVi
            ? `Phát hành Offer Phiên bản mới (v${nextVersionNumber})`
            : `Issue Revised Offer (v${nextVersionNumber})`
          : m5('offerTitle')
      }
      sub={app.candidateName}
      width={660}
      onClose={onClose}
      footer={
        <>
          <Button kind="ghost" label={c('cancel')} onPress={onClose} />
          <Button
            testID="send-offer-submit-btn"
            loading={save.isPending}
            label={
              prevOffer
                ? isVi
                  ? `Phát hành Offer v${nextVersionNumber}`
                  : `Publish Offer v${nextVersionNumber}`
                : c('save')
            }
            onPress={() => {
              setError(null);
              save.mutate();
            }}
          />
        </>
      }
    >
      {error && <Notice tone="danger">{error}</Notice>}

      {prevOffer && (
        <Notice
          tone="sand"
          title={
            isVi
              ? `Bảo chứng Versioned Offer Diff: Offer v${prevOffer.versionNumber ?? 1} sẽ chuyển sang trạng thái "Đã thay thế"`
              : `Versioned Offer Diff: Offer v${prevOffer.versionNumber ?? 1} will be marked Superseded`
          }
        >
          {draftDiff.length > 0
            ? isVi
              ? `Hệ thống sẽ tô sáng ${draftDiff.length} điều khoản thay đổi (${draftDiff.map((d) => d.labelVi).join(', ')}) để thuyền viên kiểm tra minh bạch trước khi chốt.`
              : `${draftDiff.length} modified term(s) will be highlighted to the seafarer.`
            : isVi
              ? 'Hãy chỉnh các điều khoản thay đổi bên dưới để phát hành phiên bản Offer mới.'
              : 'Modify any terms below to issue a new immutable offer version.'}
        </Notice>
      )}

      <Notice
        tone={requiresExplicitVesselDisclosure ? 'sand' : 'primary'}
        title={
          isVi
            ? 'Mở khóa Danh tính Tàu bắt buộc trước khi chốt Offer (Staged Vessel Disclosure)'
            : 'Mandatory Vessel Disclosure Before Offer Acceptance'
        }
      >
        {isVi
          ? 'Thuyền viên cần nhận đủ Tên tàu thật & Số IMO/VR để tra cứu Equasis / PSC trước khi bấm đồng ý Offer.'
          : 'Seafarers receive real Vessel Name & IMO/VR to verify PSC/Equasis records before accepting.'}
      </Notice>

      <Row wrap gap={space.md}>
        <Field
          label={
            isVi
              ? `Tên tàu thực tế nhận thuyền viên${requiresExplicitVesselDisclosure ? ' *' : ''}`
              : 'Disclosed Vessel Name'
          }
          style={cell}
        >
          <Input
            testID="offer-vessel-name-input"
            value={vesselDisclosedName}
            onChangeText={setVesselDisclosedName}
            placeholder="VD: MV DONG HAI STAR"
          />
        </Field>
        <Field
          label={
            isVi
              ? `Số IMO hoặc Đăng kiểm VR${requiresExplicitVesselDisclosure ? ' *' : ''}`
              : 'Vessel IMO / VR Number'
          }
          style={cell}
        >
          <Input
            testID="offer-vessel-imo-input"
            value={vesselDisclosedImoOrVr}
            onChangeText={setVesselDisclosedImoOrVr}
            placeholder="VD: IMO 9581234 / VR190456"
          />
        </Field>
      </Row>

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
  const { color } = useTheme();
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
