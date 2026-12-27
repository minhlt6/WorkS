import { useEffect, useRef, useState, type ReactNode } from 'react';
import { router } from 'expo-router';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CERTIFICATE_TYPES,
  evaluateCertificateExpiry,
  formatHiringConfirmationFreshnessVi,
  formatJoiningCountdown,
  formatMaritimeSalary,
  getApplicationStageLabel,
  getCertificateName,
  getCountryName,
  getCrewNationalityLabel,
  getLifecycleDictionary,
  getOnboardInternetLabel,
  getPortName,
  getRankName,
  getVesselTypeName,
  getVictuallingModeLabel,
  getVisaRequirementLabel,
  localizeFlagState,
  localizeJobContent,
  type QualificationMatchResult,
} from '@crewlink/maritime-constants';
import type { JobApplicationDto, MaritimeJobListingDto } from '@crewlink/shared-types';
import { useM5Copy } from '../../constants/m5-i18n';
import { api } from '../../services/api-client';
import { useAuthStore } from '../../store/auth.store';
import { useI18n } from '../../store/language.store';
import { useNetworkModeStore } from '../../store/network-mode.store';
import { useSeafarerStore } from '../../store/seafarer.store';
import {
  Badge,
  Button,
  Card,
  clean,
  Divider,
  Fact,
  Icon,
  Meter,
  Notice,
  Row,
  space,
  T,
  Tap,
  useScreenSize,
  useTheme,
} from '../../ui';
import { CompanyInfoCard } from '../company/CompanyInfoCard';
import { MlcReportDialog, ReviewsListDialog } from '../trust/TrustDialogs';
import { FamilyVoyageCardDialog } from '../voyage/FamilyVoyageCardDialog';
import { VesselSafetyLookupBox } from '../voyage/VesselSafetyLookupBox';
import { ZaloJobShareDialog } from '../voyage/ZaloJobShareDialog';
import { ApplyDialog } from './ApplyDialog';
import { SubmissionTraceBar } from './SubmissionTraceBar';

export function JobDetail({
  job,
  match = null,
  style,
  autoOpenApply = false,
  onAutoOpenApplyConsumed,
  applyRequestedAt,
  onSubmitted,
}: {
  job: MaritimeJobListingDto;
  match?: QualificationMatchResult | null;
  style?: StyleProp<ViewStyle>;
  autoOpenApply?: boolean;
  onAutoOpenApplyConsumed?: () => void;
  applyRequestedAt?: number;
  onSubmitted?: (app: JobApplicationDto) => void;
}) {
  const { compact } = useScreenSize();
  const { color } = useTheme();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const role = user?.role;
  const isSaved = useSeafarerStore((s) => s.savedJobIds.includes(job.id));
  const toggleSavedJob = useSeafarerStore((s) => s.toggleSavedJob);
  const submissionTrace = useNetworkModeStore((s) => s.submissionTraces[job.id]);
  const { language, dict, fmt } = useI18n();
  const isVi = language === 'vi';
  const life = getLifecycleDictionary(language).myJobsExtended;
  const m5 = useM5Copy();
  const t = dict.jobDetail;
  const [applying, setApplying] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [submitted, setSubmitted] = useState<JobApplicationDto | null>(null);
  const [reportingMlc, setReportingMlc] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [familyCardOpen, setFamilyCardOpen] = useState(false);

  const isSeafarer = role === 'SEAFARER';
  const applicationsQuery = useQuery({
    queryKey: ['marketplace-applications', user?.id],
    queryFn: () => api.applications.listApplications(),
    enabled: isSeafarer,
  });

  const activeApplication =
    submitted ??
    applicationsQuery.data?.find((a) => a.jobId === job.id && a.stage !== 'WITHDRAWN') ??
    null;

  const consumedAutoOpenRef = useRef(false);

  useEffect(() => {
    consumedAutoOpenRef.current = false;
  }, [job.id]);

  useEffect(() => {
    if (!autoOpenApply) {
      consumedAutoOpenRef.current = false;
    }
  }, [autoOpenApply]);

  useEffect(() => {
    if (
      !autoOpenApply ||
      consumedAutoOpenRef.current ||
      !isSeafarer ||
      applicationsQuery.isPending
    ) {
      return;
    }
    consumedAutoOpenRef.current = true;
    if (!activeApplication) {
      setApplying(true);
    }
    onAutoOpenApplyConsumed?.();
  }, [
    autoOpenApply,
    isSeafarer,
    applicationsQuery.isPending,
    activeApplication,
    onAutoOpenApplyConsumed,
  ]);

  useEffect(() => {
    if (!applyRequestedAt) return;
    if (isSeafarer && !activeApplication) {
      setApplying(true);
    }
  }, [applyRequestedAt, isSeafarer, activeApplication]);
  const loc = localizeJobContent(job, language);
  const joining = formatJoiningCountdown(job.estimatedSignOnDate, language);
  const v = job.vessel;
  const vacancies = job.vacanciesCount ?? 1;

  const victuallingLabel = getVictuallingModeLabel(
    job.victuallingMode ?? 'ONBOARD_CATERING',
    language,
  );
  const freshnessText = isVi
    ? formatHiringConfirmationFreshnessVi(job.lastHiringConfirmedAt, job.createdAt).badgeVi
    : 'Still hiring — Confirmed by crewing desk';

  const entryPolicyParts: string[] = [];
  if (job.acceptsCadet) {
    entryPolicyParts.push(isVi ? 'Nhận Thực tập sinh (Cadet)' : 'Accepts Cadets');
  }
  if (job.acceptsFirstInRank) {
    entryPolicyParts.push(isVi ? 'Nhận Người mới lên chức (First-in-Rank)' : 'Accepts First-in-Rank');
  }
  if (entryPolicyParts.length === 0 && job.acceptsNewOrCadet) {
    entryPolicyParts.push(m5('openToNewRank'));
  }

  const facts: [string, string][] = [
    [
      t.specPortDateLabel,
      `${getPortName(job.joiningPortCode, language)}, ${getCountryName(job.workCountryCode, language)} • ${job.estimatedSignOnDate}`,
    ],
    [t.specRouteEnglishLabel, loc.routeLabel || '—'],
    [
      t.specVesselNameLabel,
      v
        ? `${v.name} (${v.imoOrVrNumber})`
        : job.hideVesselName
          ? isVi
            ? 'Tạm ẩn ngoài sàn (Bắt buộc mở khóa Tên tàu + IMO trước khi chốt Offer)'
            : 'Masked publicly (Mandatory disclosure before Offer acceptance)'
          : t.specVesselFallback,
    ],
    [
      v ? t.specVesselTypeFlagLabel : dict.webAdmin.colPositionVessel,
      getVesselTypeName(job.vesselTypeCode, language) +
        (v ? ` • ${fmt(t.specFlagPrefix, { flag: localizeFlagState(v.flagState, language) })}` : ''),
    ],
    [
      t.specTonnageBuildLabel,
      v
        ? `${v.dwt.toLocaleString()} DWT / ${v.grt.toLocaleString()} GRT (${fmt(t.specBuiltPrefix, { year: v.buildYear })})`
        : fmt(t.specMinDwtPrefix, { dwt: (job.minDwt ?? 0).toLocaleString() }),
    ],
    [t.specEngineLabel, v ? `${v.mainEngineMake} • ${v.engineKw.toLocaleString()} kW` : t.specEngineFallback],
    [m5('internetOnboardLabel'), getOnboardInternetLabel(job.onboardInternet, language, false)],
  ];

  const screeningFacts: [string, string][] = [
    [
      m5('rankExpLabel'),
      entryPolicyParts.length > 0 && job.minRankExperienceMonths <= 0
        ? entryPolicyParts.join(' • ')
        : fmt(m5('monthsMinFmt'), { months: job.minRankExperienceMonths }) +
          (entryPolicyParts.length > 0 ? ` (${entryPolicyParts.join(' • ')})` : ''),
    ],
    [
      m5('vesselExpLabel'),
      (job.minVesselTypeExperienceMonths ?? 0) > 0
        ? fmt(m5('monthsMinFmt'), { months: job.minVesselTypeExperienceMonths ?? 0 })
        : m5('notRequiredSpecific'),
    ],
    [
      m5('maxAgeLabel'),
      job.maxAge ? fmt(m5('maxAgeFmt'), { age: job.maxAge }) : m5('ageFlexible'),
    ],
    [
      m5('marlinsScoreLabel'),
      [
        job.minMarlinsScore ? `Marlins >= ${job.minMarlinsScore}%` : null,
        loc.englishRequirement,
      ]
        .filter(Boolean)
        .join(' • ') || '—',
    ],
    [m5('visaReqLabel'), getVisaRequirementLabel(job.visaRequirement, language, false)],
  ];

  return (
    <Card style={[{ gap: space.xl }, style]}>
      <View style={{ gap: space.md }}>
        <Row wrap gap={6}>
          {job.isUrgent && <Badge tone="urgent" label={clean(dict.jobBoard.quickUrgent)} />}
          <Badge tone="ok" label={`🟢 ${freshnessText}`} />
          <Badge tone={joining.isSoon ? 'sand' : 'neutral'} label={joining.label} />
          <Badge label={clean(getCrewNationalityLabel(job.crewNationalityMode ?? 'OPEN_GLOBAL', language, true))} />
          {job.acceptsCadet && (
            <Badge tone="primary" label={isVi ? 'Nhận Thực tập (Cadet)' : 'Accepts Cadet'} />
          )}
          {job.acceptsFirstInRank && (
            <Badge tone="primary" label={isVi ? 'Nhận Mới lên chức' : 'First-in-Rank OK'} />
          )}
        </Row>
        <T variant="h1">{loc.title}</T>
        <Row wrap gap={6}>
          <Tap
            onPress={() => router.push(`/companies/${job.company.id}` as never)}
            style={({ hovered }) => ({
              flexShrink: 1,
              minWidth: 0,
              maxWidth: '100%',
              opacity: hovered ? 0.8 : 1,
            })}
          >
            <T tone="primary" weight={600}>{`${loc.companyName}, ${loc.companyLocation}`}</T>
          </Tap>
          {job.company.verifyStatus === 'VERIFIED' && (
            <Row gap={4}>
              <Icon name="check-circle" size={14} tone="ok" />
              <T variant="label" tone="ok">
                {clean(dict.jobCard.verifiedTag)}
              </T>
            </Row>
          )}
        </Row>
      </View>

      <Row wrap gap={compact ? space.md : space.xl} style={{ alignItems: 'flex-start' }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: compact ? '100%' : 240, minWidth: 0, gap: 3 }}>
          <T variant="small" tone="inkMuted">
            {t.salaryAndVictuallingLabel}
          </T>
          <T variant="h1" tone="primary">
            {formatMaritimeSalary(
              job.salaryMin,
              job.salaryMax,
              job.currency,
              language,
              job.wageUnit ?? 'PER_MONTH',
            )}
          </T>
          {loc.victuallingAllowance ? (
            <T variant="small" tone={job.victuallingMode === 'CASH_ALLOWANCE' ? 'ok' : 'inkSoft'}>
              {`${victuallingLabel}: ${loc.victuallingAllowance}`}
            </T>
          ) : null}
          {job.rejoiningBonusText ? (
            <T variant="small" tone="ok">{`${m5('rejoiningBonusLabel')}: ${job.rejoiningBonusText}`}</T>
          ) : null}
        </View>
        <Fact
          label={m5('vacanciesLabel')}
          value={fmt(m5('vacanciesValueFmt'), { count: vacancies })}
          style={{ flexGrow: compact ? 1 : 0, flexBasis: compact ? '44%' : 105, minWidth: 0 }}
        />
        <Fact
          label={clean(dict.webAdmin.colApplicants)}
          value={String(job.appliedCount)}
          style={{ flexGrow: compact ? 1 : 0, flexBasis: compact ? '44%' : 80, minWidth: 0 }}
        />
        <Fact
          label={dict.employer.contractMonthsLabel}
          value={loc.contractTolerance}
          style={{ flexGrow: compact ? 1 : 0, flexBasis: compact ? '100%' : 120, minWidth: 0 }}
        />
      </Row>

      <CompanyInfoCard company={job.company} onOpenReviews={() => setReviewsOpen(true)} />

      <Row wrap gap={space.sm}>
        {!role && (
          <Button
            full={compact}
            size="lg"
            label={isVi ? 'Đăng nhập để nộp hồ sơ' : 'Sign in to apply'}
            onPress={() =>
              router.push(`/login?redirect=${encodeURIComponent(`/jobs/${job.id}?apply=1`)}` as never)
            }
          />
        )}
        {isSeafarer && !activeApplication && (
          <Button
            full={compact}
            size="lg"
            label={isVi ? 'Nộp hồ sơ' : 'Apply now'}
            onPress={() => setApplying(true)}
          />
        )}
        {isSeafarer && (
          <Button
            kind="secondary"
            size="sm"
            icon="bookmark"
            label={clean(isSaved ? t.savedBtn : t.saveJobBtn)}
            onPress={() => toggleSavedJob(job.id)}
          />
        )}
        <Button
          testID="job-detail-share-zalo-btn"
          kind="secondary"
          size="sm"
          icon="share-2"
          label={isVi ? 'Gửi anh em (Zalo)' : 'Share Card'}
          onPress={() => setShareOpen(true)}
        />
        <Button
          testID="job-detail-family-card-btn"
          kind="secondary"
          size="sm"
          icon="home"
          label={isVi ? 'Gửi thông tin chuyến cho gia đình' : 'Family Voyage Card'}
          onPress={() => setFamilyCardOpen(true)}
        />
        {role && (
          <Button
            kind="secondary"
            size="sm"
            icon="phone"
            label={t.contactCrewingBtn}
            onPress={() => setShowContact((x) => !x)}
          />
        )}
        <Button
          kind="ghost"
          size="sm"
          icon="star"
          label={`${m5('reviewsTitle')} (${job.company.rating.toFixed(1)} ★)`}
          onPress={() => setReviewsOpen(true)}
        />
        {role && (
          <Button
            kind="ghost"
            size="sm"
            icon="flag"
            label={life.reportMlcBtn}
            onPress={() => setReportingMlc(true)}
          />
        )}
      </Row>

      {isSeafarer && submissionTrace && (
        <SubmissionTraceBar step={submissionTrace.step} errorVi={submissionTrace.errorVi} />
      )}

      {isSeafarer && activeApplication && (
        <Notice
          tone="ok"
          title={
            submitted
              ? `${isVi ? 'Đã nộp hồ sơ · Trạng thái' : 'Applied · Status'}: ${getApplicationStageLabel(activeApplication.stage, language)} (${fmt(clean(t.applySuccessTitle), { score: activeApplication.matchScore })})`
              : `${isVi ? 'Đã nộp hồ sơ · Trạng thái' : 'Applied · Status'}: ${getApplicationStageLabel(activeApplication.stage, language)}`
          }
        >
          {submitted ? (
            <T variant="small">{fmt(t.applySuccessSub, { company: loc.companyName })}</T>
          ) : null}
          <Button
            kind="secondary"
            size="sm"
            style={{ alignSelf: 'flex-start', marginTop: 4 }}
            label={isVi ? 'Xem tiến trình' : 'Track progress'}
            onPress={() => router.push('/my-jobs' as never)}
          />
        </Notice>
      )}
      {role && showContact && (
        <Notice title={fmt(t.contactBoxTitle, { company: loc.companyName })}>
          <T variant="body">
            {fmt(t.contactHotlineLine, {
              contact: job.company.contactZalo ?? job.company.contactPhoneMasked,
              location: loc.companyLocation,
            })}
          </T>
          {isSeafarer && <T variant="small">{t.contactHint}</T>}
        </Notice>
      )}

      {isSeafarer && match && <MatchSection job={job} match={match} />}

      {/* Đợt 1 - Mục 1.5: Nút 1 chạm Sao chép IMO -> Tra cứu Equasis / Tokyo MoU / ITF + Checklist 4 điểm */}
      <VesselSafetyLookupBox
        scopeKey={`job_${job.id}`}
        vessel={v}
        hideVesselName={job.hideVesselName}
      />

      <Section title={t.specSectionHeading}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: compact ? space.md : space.lg, minWidth: 0 }}>
          {facts.map(([label, value]) => (
            <Fact
              key={label}
              label={label}
              value={value}
              style={{ flexGrow: 1, flexShrink: 1, flexBasis: compact ? '100%' : 220, minWidth: 0 }}
            />
          ))}
        </View>
      </Section>

      <Section title={m5('screeningSectionHeading')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: compact ? space.md : space.lg, minWidth: 0 }}>
          {screeningFacts.map(([label, value]) => (
            <Fact
              key={label}
              label={label}
              value={value}
              style={{ flexGrow: 1, flexShrink: 1, flexBasis: compact ? '100%' : 220, minWidth: 0 }}
            />
          ))}
        </View>
        {job.cargoGearOrEngineReqVi ? (
          <View
            style={{
              padding: space.md,
              borderRadius: 10,
              backgroundColor: color.sunken,
              borderWidth: 1,
              borderColor: color.line,
              gap: 4,
            }}
          >
            <T variant="label" tone="inkMuted">
              {m5('gearEngineReqLabel')}
            </T>
            <T variant="strong">{job.cargoGearOrEngineReqVi}</T>
          </View>
        ) : null}
        {!isSeafarer && job.requiredCertCodes.length > 0 && (
          <Row wrap gap={6}>
            {job.requiredCertCodes.map((code) => (
              <Badge key={code} label={getCertificateName(code, language)} />
            ))}
          </Row>
        )}
      </Section>

      <Section title={fmt(t.responsibilitiesHeading, { rank: getRankName(job.rankCode, language) })}>
        <T style={{ maxWidth: 680 }}>{loc.description}</T>
        <BulletList items={[...loc.highlights, ...loc.welfare]} />
      </Section>

      {isSeafarer && (
        <ApplyDialog
          job={job}
          visible={applying}
          onClose={() => setApplying(false)}
          onSubmitted={(app) => {
            setSubmitted(app);
            setApplying(false);
            if (user?.id) {
              queryClient.setQueryData<JobApplicationDto[]>(
                ['marketplace-applications', user.id],
                (prev) =>
                  prev
                    ? [app, ...prev.filter((a) => a.id !== app.id && a.jobId !== app.jobId)]
                    : [app],
              );
            }
            onSubmitted?.(app);
          }}
        />
      )}
      <ZaloJobShareDialog
        job={job}
        visible={shareOpen}
        onClose={() => setShareOpen(false)}
      />
      <FamilyVoyageCardDialog
        visible={familyCardOpen}
        onClose={() => setFamilyCardOpen(false)}
        seed={{
          seafarerName: user?.fullName || (isVi ? 'Thuyền viên' : 'Seafarer'),
          vesselName: v?.name || (job.hideVesselName ? 'Theo lệnh điều động công ty' : ''),
          vesselTypeCode: job.vesselTypeCode,
          routeLabelVi: loc.routeLabel,
          joiningDate: job.estimatedSignOnDate,
          joiningPortCode: job.joiningPortCode,
          contractMonths: job.contractMonths,
          companyName: loc.companyName,
          companySupportPhone: job.company.contactZalo ?? job.company.contactPhoneMasked,
          agreedSalary: job.salaryMin,
          currency: job.currency === 'VND' ? 'VND' : 'USD',
        }}
      />
      <ReviewsListDialog
        visible={reviewsOpen}
        targetType="COMPANY"
        targetId={job.company.id}
        targetName={loc.companyName}
        onClose={() => setReviewsOpen(false)}
      />
      {role && (
        <MlcReportDialog
          visible={reportingMlc}
          jobId={job.id}
          companyId={job.company.id}
          targetLabel={`${loc.title} • ${loc.companyName}`}
          onClose={() => setReportingMlc(false)}
        />
      )}
    </Card>
  );
}

function MatchSection({ job, match }: { job: MaritimeJobListingDto; match: QualificationMatchResult }) {
  const certificates = useSeafarerStore((s) => s.certificates);
  const { language, dict, fmt } = useI18n();
  const isVi = language === 'vi';
  const t = dict.jobDetail;
  const needsVerifySet = new Set(match.needsVerificationCertCodes ?? []);

  return (
    <Section title={t.matchSectionHeading}>
      <View style={{ gap: space.sm }}>
        <Row gap={space.md} wrap>
          <T variant="h1" tone={match.totalScore >= 75 ? 'ok' : 'ink'}>
            {`${match.totalScore}/100`}
          </T>
          <T variant="small" tone="inkSoft" style={{ flexGrow: 1, flexBasis: 240 }}>
            {fmt(t.matchBreakdown, {
              rank: match.rankScore,
              certs: match.certificatesScore,
              exp: match.experienceScore,
              avail: match.availabilityScore,
            })}
          </T>
        </Row>
        <Meter
          value={match.totalScore}
          tone={match.totalScore >= 75 ? 'ok' : 'primary'}
          label={t.matchSectionHeading}
        />
      </View>
      <View>
        {job.requiredCertCodes.map((code, i) => {
          const isNeedsVerify = needsVerifySet.has(code);
          const isMatched = match.matchedCertCodes.includes(code);
          const owned = certificates.find((c) => c.certTypeCode === code);
          const expiry = owned ? evaluateCertificateExpiry(owned.expiryDate) : null;
          const [tone, label] = isNeedsVerify
            ? ([
                'sand',
                isVi
                  ? 'Cần kiểm tra thêm hạng bằng / giới hạn GT-kW'
                  : 'Needs grade/tonnage verification',
              ] as const)
            : isMatched && !owned
              ? (['ok', t.certValid] as const)
              : !expiry
                ? (['neutral', t.certMissing] as const)
                : expiry.state === 'EXPIRED'
                  ? (['danger', t.certExpired] as const)
                  : expiry.state === 'EXPIRING_SOON'
                    ? (['sand', fmt(t.certExpiringDays, { days: expiry.daysRemaining ?? 0 })] as const)
                    : (['ok', t.certValid] as const);
          return (
            <View key={code}>
              {i > 0 && <Divider />}
              <Row wrap gap={space.sm} style={{ paddingVertical: 10 }}>
                <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0 }}>
                  <T weight={500}>{getCertificateName(code, language)}</T>
                  <T variant="small" tone="inkMuted">
                    {CERTIFICATE_TYPES.find((c) => c.code === code)?.stcwRef ?? code}
                  </T>
                </View>
                <Badge tone={tone} label={clean(label)} />
              </Row>
            </View>
          );
        })}
      </View>
      {(match.missingOrExpiredCertCodes.length > 0 || needsVerifySet.size > 0) && (
        <Row wrap gap={space.md}>
          <T variant="small" tone="inkSoft" style={{ flexGrow: 1, flexBasis: 260 }}>
            {t.vaultPromptText}
          </T>
          <Button
            kind="secondary"
            size="sm"
            label={clean(t.vaultLinkBtn)}
            onPress={() => router.push('/vault?mode=VAULT' as never)}
          />
        </Row>
      )}
    </Section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { color } = useTheme();
  return (
    <View style={{ gap: space.lg, paddingTop: space.xl, borderTopWidth: 1, borderTopColor: color.line }}>
      <T variant="h2">{title}</T>
      {children}
    </View>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <View style={{ gap: 8 }}>
      {items.map((item) => (
        <Row key={item} gap={10} style={{ alignItems: 'flex-start' }}>
          <View style={{ paddingTop: 4 }}>
            <Icon name="check" size={14} tone="ok" />
          </View>
          <T style={{ flex: 1, maxWidth: 680 }}>{clean(item)}</T>
        </Row>
      ))}
    </View>
  );
}
