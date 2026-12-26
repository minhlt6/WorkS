import { useMemo, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  buildCvFromTalentDto,
  formatMaritimeSalary,
  getCertificateName,
  getCountryName,
  getDepartmentFilterLabel,
  getLifecycleDictionary,
  getRankName,
  getVesselTypeName,
  localizeJobContent,
  localizeTalentContent,
  WORKPLACE_COUNTRIES,
  type MaritimeDepartment,
  type SeafarerCvDocument,
} from '@crewlink/maritime-constants';
import type { SeafarerTalentDto, TalentUnlockResponseDto } from '@crewlink/shared-types';
import { getCompactFilterLabels } from '../src/constants/filter-bar-i18n';
import { useM5Copy } from '../src/constants/m5-i18n';
import { CvDialog } from '../src/features/cv/CvDialog';
import { RoleGuard } from '../src/features/shell/guards';
import { Page } from '../src/features/shell/Page';
import { ReviewsListDialog } from '../src/features/trust/TrustDialogs';
import { useDebouncedValue } from '../src/hooks/useDebouncedValue';
import { api, apiRequest } from '../src/services/api-client';
import { useAuthStore } from '../src/store/auth.store';
import { useI18n } from '../src/store/language.store';
import {
  Badge,
  Button,
  Card,
  Chip,
  clean,
  Dialog,
  Empty,
  Fact,
  Field,
  Icon,
  Input,
  Loading,
  Notice,
  radius,
  Row,
  Select,
  space,
  T,
  useCopy,
  useScreenSize,
  useTheme,
} from '../src/ui';

const DEPARTMENTS: readonly ('ALL' | MaritimeDepartment)[] = [
  'ALL',
  'DECK',
  'ENGINE',
  'ELECTRO',
  'GALLEY',
];

export default function TalentsScreen() {
  return (
    <RoleGuard allow={['EMPLOYER', 'ADMIN']}>
      <Talents />
    </RoleGuard>
  );
}

function Talents() {
  const { compact } = useScreenSize();
  const { color: palette } = useTheme();
  const styles = useTalentsStyles(palette);
  const userId = useAuthStore((s) => s.user?.id);
  const role = useAuthStore((s) => s.user?.role);
  const isEmployer = role === 'EMPLOYER';
  const queryClient = useQueryClient();
  const { language, dict, extra, fmt } = useI18n();
  const labels = getCompactFilterLabels(language);
  const t = dict.talents;
  const x = extra.talentsExtra;
  const life = getLifecycleDictionary(language).talentsExtended;
  const m5 = useM5Copy();
  const c = useCopy();

  const [keyword, setKeyword] = useState('');
  const [department, setDepartment] = useState('ALL');
  const [country, setCountry] = useState('ALL');
  const [route, setRoute] = useState('ALL');
  const [advanced, setAdvanced] = useState(false);
  const [viewing, setViewing] = useState<SeafarerTalentDto | null>(null);
  const [customCv, setCustomCv] = useState<{ title: string; cv: SeafarerCvDocument } | null>(null);
  const [inviting, setInviting] = useState<SeafarerTalentDto | null>(null);
  const [unlockedReveal, setUnlockedReveal] = useState<{
    talent: SeafarerTalentDto;
    res: TalentUnlockResponseDto;
  } | null>(null);
  const [reviewsTalent, setReviewsTalent] = useState<SeafarerTalentDto | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  const q = useDebouncedValue(keyword, 250).trim();

  const params = new URLSearchParams();
  if (department !== 'ALL') params.set('department', department);
  if (country !== 'ALL') params.set('country', country);
  if (q) params.set('q', q);
  const qs = params.size > 0 ? `?${params.toString()}` : '';

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['talents-directory', userId, qs],
    queryFn: () => apiRequest<SeafarerTalentDto[]>(`/talents${qs}`, { authenticated: true }),
    placeholderData: (previous) => previous,
  });

  const companyQuery = useQuery({
    queryKey: ['employer-company', userId],
    queryFn: () => api.employer.getCompany(),
    enabled: isEmployer,
  });

  const quotaQuery = useQuery({
    queryKey: ['employer-quota', userId],
    queryFn: () => api.employer.getCompanyQuota(),
    enabled: isEmployer,
  });

  const unlockMutation = useMutation({
    mutationFn: (talent: SeafarerTalentDto) => api.talents.unlockTalent(talent.id),
    onSuccess: (res, talent) => {
      void queryClient.invalidateQueries({ queryKey: ['talents-directory', userId] });
      void queryClient.invalidateQueries({ queryKey: ['employer-quota', userId] });
      setUnlockedReveal({ talent, res });
    },
    onError: (err) => {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : m5('unlockFailed'),
      });
    },
  });

  const talents = (data ?? []).filter(
    (p) => route === 'ALL' || p.preferredRoute === route || p.preferredRoute === 'BOTH',
  );

  const viewingCv = useMemo(
    () =>
      viewing &&
      buildCvFromTalentDto(viewing, {
        layoutStyle: 'maritime-executive-header',
        themeColor: 'CLASSIC_SLATE',
        docLanguage: language === 'vi' ? 'VI' : 'EN',
      }),
    [viewing, language],
  );

  const count = [department, country, route].filter((v) => v !== 'ALL').length;
  const reset = () => {
    setKeyword('');
    setDepartment('ALL');
    setCountry('ALL');
    setRoute('ALL');
  };
  const field = { flexGrow: 1, flexBasis: 220 } as const;
  const credits = quotaQuery.data?.cvUnlockCredits ?? 0;
  const isVerifiedCompany = companyQuery.data?.verifyStatus === 'VERIFIED';

  return (
    <Page title={t.headerTitle} sub={t.headerSub}>
      {isEmployer && quotaQuery.data && (
        <Row wrap gap={space.sm} style={{ justifyContent: 'space-between' }}>
          <Badge
            tone={credits > 0 ? 'primary' : 'sand'}
            icon="unlock"
            label={fmt(life.creditsRemainingLabel, { credits })}
          />
          {!isVerifiedCompany && companyQuery.data && (
            <Notice tone="sand">{life.verifyRequiredHint}</Notice>
          )}
        </Row>
      )}
      {feedback && (
        <Notice tone={feedback.tone} onClose={() => setFeedback(null)}>
          {feedback.text}
        </Notice>
      )}

      <View style={{ gap: space.md }}>
        <Row wrap gap={space.sm}>
          <View style={styles.search}>
            <Icon name="search" size={17} />
            <Input
              bare
              accessibilityLabel={x.searchPlaceholder}
              style={{ flex: 1, minWidth: 0 }}
              value={keyword}
              onChangeText={setKeyword}
              placeholder={x.searchPlaceholder}
              returnKeyType="search"
              onSubmitEditing={() => setAdvanced(false)}
            />
          </View>
          <Button
            testID="talents-advanced-filter-toggle"
            kind="secondary"
            size={compact ? 'md' : 'lg'}
            icon="sliders"
            label={count ? `${labels.advancedFilterBtn} (${count})` : labels.advancedFilterBtn}
            onPress={() => setAdvanced((v) => !v)}
          />
          <Button
            testID="talents-search-submit"
            size={compact ? 'md' : 'lg'}
            label={labels.searchBtnShort}
            onPress={() => {
              setAdvanced(false);
              void refetch();
            }}
          />
        </Row>
        {advanced && (
          <Card testID="talents-advanced-filter-panel" style={{ padding: space.lg }}>
            <Row wrap gap={space.lg}>
              <Field label={x.deptLabel.replace(/[:：]$/, '')} style={field}>
                <Select
                  label={x.deptLabel}
                  value={department}
                  onChange={setDepartment}
                  options={DEPARTMENTS.map((d) => ({
                    value: d,
                    label: getDepartmentFilterLabel(d, language),
                  }))}
                />
              </Field>
              <Field label={x.countryLabel.replace(/[:：]$/, '')} style={field}>
                <Select
                  label={x.countryLabel}
                  value={country}
                  onChange={setCountry}
                  options={[
                    { value: 'ALL', label: clean(x.allCountriesPill) },
                    ...WORKPLACE_COUNTRIES.map((w) => ({
                      value: w.code,
                      label: getCountryName(w.code, language),
                    })),
                  ]}
                />
              </Field>
              <Field label={labels.routeLabel.replace(/[:：]$/, '')} style={field}>
                <Select
                  label={labels.routeLabel}
                  value={route}
                  onChange={setRoute}
                  options={[
                    { value: 'ALL', label: labels.allRoutes },
                    { value: 'INTERNATIONAL', label: dict.jobBoard.quickInternational },
                    { value: 'DOMESTIC_VRSB', label: dict.jobBoard.quickDomestic },
                  ]}
                />
              </Field>
            </Row>
            <Row style={{ justifyContent: 'flex-end' }}>
              <Button kind="ghost" label={x.resetBtn} disabled={!count && !keyword} onPress={reset} />
              <Button
                testID="talents-advanced-apply-search"
                label={labels.applyAndSearchBtn}
                onPress={() => setAdvanced(false)}
              />
            </Row>
          </Card>
        )}
        <Row wrap>
          <T variant="strong" accessibilityLiveRegion="polite">
            {isPending ? x.filteringHint : fmt(x.showingCount, { count: talents.length })}
          </T>
          {!advanced && department !== 'ALL' && (
            <Chip
              selected
              label={getDepartmentFilterLabel(department as MaritimeDepartment, language)}
              onRemove={() => setDepartment('ALL')}
            />
          )}
          {!advanced && country !== 'ALL' && (
            <Chip
              selected
              label={getCountryName(country, language)}
              onRemove={() => setCountry('ALL')}
            />
          )}
          {!advanced && route !== 'ALL' && (
            <Chip
              selected
              label={
                route === 'INTERNATIONAL'
                  ? dict.jobBoard.quickInternational
                  : dict.jobBoard.quickDomestic
              }
              onRemove={() => setRoute('ALL')}
            />
          )}
        </Row>
      </View>

      {isPending ? (
        <Loading />
      ) : isError && !data ? (
        <Empty icon="wifi-off" title={c('resultsLoadError')}>
          <Button kind="secondary" label={c('retry')} onPress={() => void refetch()} />
        </Empty>
      ) : talents.length === 0 ? (
        <Empty icon="users" title={x.emptyTitle}>
          <Button kind="secondary" label={x.resetEmptyBtn} onPress={reset} />
        </Empty>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg }}>
          {talents.map((p) => (
            <TalentCard
              key={p.id}
              talent={p}
              isEmployer={isEmployer}
              isVerifiedCompany={isVerifiedCompany}
              credits={credits}
              unlocking={unlockMutation.isPending && unlockMutation.variables?.id === p.id}
              onView={() => setViewing(p)}
              onInvite={() => setInviting(p)}
              onUnlock={() => {
                setFeedback(null);
                unlockMutation.mutate(p);
              }}
              onViewReviews={() => setReviewsTalent(p)}
            />
          ))}
        </View>
      )}

      <CvDialog
        cv={customCv?.cv ?? viewingCv}
        title={customCv?.title ?? viewing?.fullName ?? ''}
        canChangeLayout
        onClose={() => {
          setViewing(null);
          setCustomCv(null);
        }}
      />

      {inviting && (
        <InviteTalentDialog
          talent={inviting}
          onSent={() => {
            setFeedback({ tone: 'ok', text: m5('inviteSentOk') });
            setInviting(null);
          }}
          onClose={() => setInviting(null)}
        />
      )}

      {unlockedReveal && (
        <Dialog
          visible
          title={life.contactRevealTitle}
          sub={unlockedReveal.talent.fullName}
          width={520}
          onClose={() => setUnlockedReveal(null)}
          footer={<Button label={dict.header.close} onPress={() => setUnlockedReveal(null)} />}
        >
          <Fact
            label={m5('phoneLabel')}
            value={unlockedReveal.res.contactPhone ?? '—'}
          />
          <Fact
            label={m5('emailLabel')}
            value={unlockedReveal.res.contactEmail ?? '—'}
          />
          {unlockedReveal.res.seamanBookNumber && (
            <Fact label={m5('seamanBookMasked')} value={unlockedReveal.res.seamanBookNumber} />
          )}
          {unlockedReveal.res.passportNumber && (
            <Fact label={m5('passportMasked')} value={unlockedReveal.res.passportNumber} />
          )}
          <Row wrap gap={space.sm}>
            {unlockedReveal.res.contactPhone && (
              <>
                <Button
                  kind="secondary"
                  size="sm"
                  icon="phone"
                  label={getLifecycleDictionary(language).chatAndNotifications.callPhoneBtn}
                  onPress={() => void Linking.openURL(`tel:${unlockedReveal.res.contactPhone}`)}
                />
                <Button
                  kind="secondary"
                  size="sm"
                  icon="message-circle"
                  label={getLifecycleDictionary(language).chatAndNotifications.openZaloBtn}
                  onPress={() => {
                    const digits = unlockedReveal.res.contactPhone!.replace(/\D/g, '');
                    const url = `https://zalo.me/${digits}`;
                    if (Platform.OS === 'web' && typeof window !== 'undefined') {
                      window.open(url, '_blank', 'noopener,noreferrer');
                    } else {
                      void Linking.openURL(url);
                    }
                  }}
                />
              </>
            )}
            {unlockedReveal.res.defaultCv && (
              <Button
                size="sm"
                icon="file-text"
                label={life.viewDefaultCvBtn}
                onPress={() => {
                  const cv = unlockedReveal.res.defaultCv!;
                  const title = unlockedReveal.talent.fullName;
                  setUnlockedReveal(null);
                  setCustomCv({ title, cv });
                }}
              />
            )}
          </Row>
        </Dialog>
      )}

      {reviewsTalent && (
        <ReviewsListDialog
          visible
          targetType="TALENT"
          targetId={reviewsTalent.id}
          targetName={reviewsTalent.fullName}
          onClose={() => setReviewsTalent(null)}
        />
      )}
    </Page>
  );
}

function TalentCard({
  talent: p,
  isEmployer,
  isVerifiedCompany,
  credits,
  unlocking,
  onView,
  onInvite,
  onUnlock,
  onViewReviews,
}: {
  talent: SeafarerTalentDto;
  isEmployer: boolean;
  isVerifiedCompany: boolean;
  credits: number;
  unlocking: boolean;
  onView: () => void;
  onInvite: () => void;
  onUnlock: () => void;
  onViewReviews: () => void;
}) {
  const { desktop, compact } = useScreenSize();
  const { language, dict, extra, fmt } = useI18n();
  const t = dict.talents;
  const life = getLifecycleDictionary(language).talentsExtended;
  const m5 = useM5Copy();
  const c = useCopy();
  const loc = localizeTalentContent(p, language);
  const cell = { flexGrow: 1, flexShrink: 1, flexBasis: compact ? '100%' : 150, minWidth: 0 } as const;
  const extraCerts = p.verifiedCertCodes.length - 4;

  return (
    <Card
      style={{
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: desktop ? '48%' : '100%',
        minWidth: 0,
        maxWidth: desktop ? '49%' : '100%',
        padding: compact ? 14 : space.lg,
      }}
    >
      <Row wrap style={{ alignItems: 'flex-start', justifyContent: 'space-between' }} gap={space.sm}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0, gap: 2 }}>
          <T variant="h2">{p.fullName}</T>
          <T variant="small" tone="inkSoft">
            {[getRankName(p.rankCode, language, { withShortCode: true }), loc.certificateGrade]
              .filter(Boolean)
              .join(' • ')}
          </T>
        </View>
        <Badge tone="ok" label={fmt(t.readyPrefix, { date: p.readyToJoinDate })} />
      </Row>
      <Row wrap gap={space.md} style={{ alignItems: 'flex-start' }}>
        <Fact
          style={cell}
          label={t.seaExperienceLabel}
          value={fmt(t.monthsUnit, { months: p.totalSeaMonths })}
        />
        <Fact
          style={cell}
          label={t.expectedSalaryLabel}
          value={formatMaritimeSalary(p.expectedSalaryMin, null, p.expectedCurrency, language)}
        />
        <Fact
          style={cell}
          label={t.preferredVesselsLabel}
          value={p.preferredVesselTypes
            .map((v) => getVesselTypeName(v, language, { short: true }))
            .join(', ')}
        />
        <Fact
          style={cell}
          label={t.languageRegionLabel}
          value={[loc.englishLevel, loc.homeCity].filter(Boolean).join(' • ') || '—'}
        />
        {p.seamanBookMasked ? (
          <Fact style={cell} label={m5('seamanBookMasked')} value={p.seamanBookMasked} />
        ) : null}
        {p.passportMasked ? (
          <Fact style={cell} label={m5('passportMasked')} value={p.passportMasked} />
        ) : null}
        <Fact
          style={{ flexBasis: '100%' }}
          label={extra.talentsExtra.openToWorkIn.replace(/[:：]$/, '')}
          value={(p.preferredCountries ?? ['VN']).map((code) => getCountryName(code, language)).join(', ')}
        />
      </Row>
      <Row wrap gap={6}>
        {p.verifiedCertCodes.slice(0, 4).map((code) => (
          <Badge key={code} label={getCertificateName(code, language).split(' (')[0] ?? code} />
        ))}
        {extraCerts > 0 && <Badge label={`+${extraCerts}`} />}
      </Row>

      {p.isContactUnlocked && (p.contactPhone || p.contactEmail) && (
        <Notice tone="ok" title={life.unlockedBadge}>
          {[p.contactPhone, p.contactEmail].filter(Boolean).join(' • ')}
        </Notice>
      )}

      <Row wrap gap={space.sm} style={{ marginTop: 'auto' }}>
        <Button
          testID={`talent-view-cv-${p.id}`}
          kind="secondary"
          size="sm"
          icon="file-text"
          label={c('viewCv')}
          onPress={onView}
        />
        <Button
          kind="ghost"
          size="sm"
          icon="star"
          label={m5('reviewsTitle')}
          onPress={onViewReviews}
        />
        {isEmployer && p.userId && (
          <>
            <Button
              size="sm"
              icon="send"
              label={life.inviteToJobBtn}
              onPress={onInvite}
            />
            {!p.isContactUnlocked && (
              <Button
                kind="secondary"
                size="sm"
                icon="unlock"
                disabled={!isVerifiedCompany}
                loading={unlocking}
                label={fmt(life.unlockContactBtn, { credits })}
                onPress={onUnlock}
              />
            )}
          </>
        )}
      </Row>
    </Card>
  );
}

function InviteTalentDialog({
  talent,
  onSent,
  onClose,
}: {
  talent: SeafarerTalentDto;
  onSent: () => void;
  onClose: () => void;
}) {
  const userId = useAuthStore((s) => s.user?.id);
  const { language, dict } = useI18n();
  const life = getLifecycleDictionary(language).talentsExtended;
  const m5 = useM5Copy();
  const c = useCopy();

  const jobsQuery = useQuery({
    queryKey: ['employer-jobs', userId],
    queryFn: () => api.employer.getEmployerJobs(),
  });
  const activeJobs = (jobsQuery.data ?? []).filter((j) => j.status === 'ACTIVE');
  const [selectedJobId, setSelectedJobId] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const jobId = selectedJobId || activeJobs[0]?.id || '';

  const invite = useMutation({
    mutationFn: () =>
      api.talents.inviteTalent(talent.id, {
        jobId,
        message: message.trim() || undefined,
      }),
    onSuccess: onSent,
    onError: (err) => setError(err instanceof Error ? err.message : dict.auth.tryAgainFallback),
  });

  return (
    <Dialog
      visible
      title={life.inviteToJobBtn}
      sub={talent.fullName}
      width={540}
      onClose={onClose}
      footer={
        <>
          <Button kind="ghost" label={c('cancel')} onPress={onClose} />
          <Button
            loading={invite.isPending}
            disabled={!jobId}
            label={life.sendInviteBtn}
            onPress={() => {
              setError(null);
              invite.mutate();
            }}
          />
        </>
      }
    >
      {error && <Notice tone="danger">{error}</Notice>}
      {jobsQuery.isPending ? (
        <Loading />
      ) : activeJobs.length === 0 ? (
        <Notice tone="sand">{m5('noOpenJobsToInvite')}</Notice>
      ) : (
        <>
          <Field label={life.selectJobLabel}>
            <Select
              label={life.selectJobLabel}
              value={jobId}
              onChange={setSelectedJobId}
              options={activeJobs.map((j) => ({
                value: j.id,
                label: localizeJobContent(j, language).title,
              }))}
            />
          </Field>
          <Field label={dict.myJobs.notePrefix}>
            <Input
              multiline
              value={message}
              onChangeText={setMessage}
              placeholder={life.inviteMessagePlaceholder}
            />
          </Field>
        </>
      )}
    </Dialog>
  );
}

function useTalentsStyles(c: { lineStrong: string; surface: string }) {
  return useMemo(
    () =>
      StyleSheet.create({
        search: {
          flexGrow: 1,
          flexShrink: 1,
          flexBasis: 240,
          minWidth: 0,
          maxWidth: '100%',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          height: 46,
          paddingHorizontal: 14,
          borderWidth: 1,
          borderColor: c.lineStrong,
          borderRadius: radius.md,
          backgroundColor: c.surface,
        },
      }),
    [c.lineStrong, c.surface],
  );
}

