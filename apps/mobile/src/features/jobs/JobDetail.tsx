import { useState, type ReactNode } from 'react';
import { router } from 'expo-router';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import {
  CERTIFICATE_TYPES,
  evaluateCertificateExpiry,
  formatJoiningCountdown,
  formatMaritimeSalary,
  getCertificateName,
  getCountryName,
  getCrewNationalityLabel,
  getLifecycleDictionary,
  getOnboardInternetLabel,
  getPortName,
  getRankName,
  getVesselTypeName,
  getVisaRequirementLabel,
  localizeFlagState,
  localizeJobContent,
  type QualificationMatchResult,
} from '@crewlink/maritime-constants';
import type { JobApplicationDto, MaritimeJobListingDto } from '@crewlink/shared-types';
import { useM5Copy } from '../../constants/m5-i18n';
import { useAuthStore } from '../../store/auth.store';
import { useI18n } from '../../store/language.store';
import { useSeafarerStore } from '../../store/seafarer.store';
import {
  Badge,
  Button,
  Card,
  clean,
  color,
  Divider,
  Fact,
  Icon,
  Meter,
  Notice,
  Row,
  space,
  T,
  useScreenSize,
} from '../../ui';
import { MlcReportDialog, ReviewsListDialog } from '../trust/TrustDialogs';
import { ApplyDialog } from './ApplyDialog';

export function JobDetail({
  job,
  match = null,
  style,
}: {
  job: MaritimeJobListingDto;
  match?: QualificationMatchResult | null;
  style?: StyleProp<ViewStyle>;
}) {
  const { compact } = useScreenSize();
  const role = useAuthStore((s) => s.user?.role);
  const isSaved = useSeafarerStore((s) => s.savedJobIds.includes(job.id));
  const toggleSavedJob = useSeafarerStore((s) => s.toggleSavedJob);
  const { language, dict, fmt } = useI18n();
  const life = getLifecycleDictionary(language).myJobsExtended;
  const m5 = useM5Copy();
  const t = dict.jobDetail;
  const [applying, setApplying] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [submitted, setSubmitted] = useState<JobApplicationDto | null>(null);
  const [reportingMlc, setReportingMlc] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);

  const isSeafarer = role === 'SEAFARER';
  const loc = localizeJobContent(job, language);
  const joining = formatJoiningCountdown(job.estimatedSignOnDate, language);
  const v = job.vessel;
  const vacancies = job.vacanciesCount ?? 1;

  const facts: [string, string][] = [
    [
      t.specPortDateLabel,
      `${getPortName(job.joiningPortCode, language)}, ${getCountryName(job.workCountryCode, language)} • ${job.estimatedSignOnDate}`,
    ],
    [t.specRouteEnglishLabel, loc.routeLabel || '—'],
    [t.specVesselNameLabel, v ? `${v.name} (${v.imoOrVrNumber})` : t.specVesselFallback],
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
      job.acceptsNewOrCadet && job.minRankExperienceMonths <= 0
        ? m5('openToNewRank')
        : fmt(m5('monthsMinFmt'), { months: job.minRankExperienceMonths }) +
          (job.acceptsNewOrCadet ? ` (${m5('openToNewRank')})` : ''),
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
          <Badge tone={joining.isSoon ? 'sand' : 'neutral'} label={joining.label} />
          <Badge label={clean(getCrewNationalityLabel(job.crewNationalityMode ?? 'OPEN_GLOBAL', language, true))} />
        </Row>
        <T variant="h1">{loc.title}</T>
        <Row wrap gap={6}>
          <T tone="inkSoft">{`${loc.companyName}, ${loc.companyLocation}`}</T>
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
            <T variant="small" tone="inkSoft">{`${t.mealAllowancePrefix}: ${loc.victuallingAllowance}`}</T>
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

      <Row wrap gap={space.sm}>
        {!role && (
          <Button
            full={compact}
            size={compact ? 'md' : 'lg'}
            label={`${dict.header.login} • ${clean(t.applyPrimaryBtn)}`}
            onPress={() => router.push('/login')}
          />
        )}
        {isSeafarer && (
          <Button
            full={compact}
            size={compact ? 'md' : 'lg'}
            label={clean(submitted ? t.reapplyPrimaryBtn : t.applyPrimaryBtn)}
            onPress={() => setApplying(true)}
          />
        )}
        {isSeafarer && (
          <Button
            kind="secondary"
            size={compact ? 'md' : 'lg'}
            icon="bookmark"
            label={clean(isSaved ? t.savedBtn : t.saveJobBtn)}
            onPress={() => toggleSavedJob(job.id)}
          />
        )}
        {role && (
          <Button
            kind="secondary"
            size={compact ? 'md' : 'lg'}
            icon="phone"
            label={t.contactCrewingBtn}
            onPress={() => setShowContact((x) => !x)}
          />
        )}
        <Button
          kind="ghost"
          size={compact ? 'md' : 'lg'}
          icon="star"
          label={`${m5('reviewsTitle')} (${job.company.rating.toFixed(1)} ★)`}
          onPress={() => setReviewsOpen(true)}
        />
        {role && (
          <Button
            kind="ghost"
            size={compact ? 'md' : 'lg'}
            icon="flag"
            label={life.reportMlcBtn}
            onPress={() => setReportingMlc(true)}
          />
        )}
      </Row>

      {isSeafarer && submitted && (
        <Notice tone="ok" title={fmt(clean(t.applySuccessTitle), { score: submitted.matchScore })}>
          <T variant="small">{fmt(t.applySuccessSub, { company: loc.companyName })}</T>
          <Button
            kind="ghost"
            size="sm"
            style={{ alignSelf: 'flex-start', marginLeft: -12 }}
            label={clean(t.trackApplicationLink)}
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
          }}
        />
      )}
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
  const t = dict.jobDetail;
  return (
    <Section title={t.matchSectionHeading}>
      <View style={{ gap: space.sm }}>
        <Row gap={space.md} wrap>
          <T variant="h1" tone={match.totalScore >= 75 ? 'ok' : 'ink'}>
            {`${match.totalScore}%`}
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
          const owned = certificates.find((c) => c.certTypeCode === code);
          const expiry = owned ? evaluateCertificateExpiry(owned.expiryDate) : null;
          const [tone, label] = !expiry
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
      {match.missingOrExpiredCertCodes.length > 0 && (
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
