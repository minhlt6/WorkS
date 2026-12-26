import { useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  buildLocalizedJobTitle,
  CERTIFICATE_TYPES,
  CREW_NATIONALITY_MODE_LIST,
  formatMaritimeSalary,
  getCertificateName,
  getCountryName,
  getCrewNationalityLabel,
  getOnboardInternetLabel,
  getPortName,
  getRankName,
  getRecommendedCertsForJob,
  getRouteScopeLabel,
  getVesselTypeName,
  getVictuallingModeLabel,
  getVisaRequirementLabel,
  localizeJobContent,
  MARITIME_PORTS,
  MARITIME_RANKS,
  parseZaloRecruitmentShorthand,
  VESSEL_TYPES,
  WORKPLACE_COUNTRIES,
  type CrewNationalityMode,
  type OnboardInternetMode,
  type ParsedZaloJobDraft,
  type ParsedZaloPositionItem,
  type RouteScope,
  type VisaRequirementMode,
  type WageUnit,
} from '@crewlink/maritime-constants';
import type { MaritimeJobListingDto, VesselSpecDto } from '@crewlink/shared-types';
import { useM5Copy } from '../../constants/m5-i18n';
import { apiRequest } from '../../services/api-client';
import { useI18n } from '../../store/language.store';
import type { ThemePalette } from '../../store/theme.store';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Chip,
  clean,
  DateField,
  Fact,
  Field,
  Input,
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
  useTheme,
} from '../../ui';
import { ZaloJobShareDialog } from '../voyage/ZaloJobShareDialog';

const isoInDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

const initialForm = () => ({
  companyName: '',
  vesselId: '',
  hideVesselName: false,
  rankCode: 'CHIEF_OFFICER',
  vesselTypeCode: 'BULK_CARRIER',
  routeScope: 'INTERNATIONAL' as RouteScope,
  routeLabel: '',
  vacanciesCount: '1',
  minRankExpMonths: '12',
  minVesselExpMonths: '12',
  maxAge: '',
  cargoGearOrEngineReq: '',
  currency: 'USD' as 'USD' | 'VND',
  wageUnit: 'PER_MONTH' as WageUnit,
  salaryMin: '',
  salaryMax: '',
  victualling: '',
  victuallingMode: 'ONBOARD_CATERING' as 'ONBOARD_CATERING' | 'CASH_ALLOWANCE',
  rejoiningBonus: '',
  contractMonths: '6',
  contractTolerance: '',
  countryCode: 'VN',
  portCode: MARITIME_PORTS.find((p) => p.countryCode === 'VN')?.code ?? '',
  nationality: 'OPEN_GLOBAL' as CrewNationalityMode,
  english: '',
  minMarlinsScore: '',
  visaRequirement: 'NONE' as VisaRequirementMode,
  onboardInternet: 'STARLINK_FREE' as OnboardInternetMode,
  signOnDate: isoInDays(30),
  isUrgent: false,
  acceptsCadet: false,
  acceptsFirstInRank: false,
  highlight1: '',
  highlight2: '',
  description: '',
  welfare: '',
});

export function PostJob({ fleet, defaultCompany }: { fleet: VesselSpecDto[]; defaultCompany: string }) {
  const queryClient = useQueryClient();
  const { color } = useTheme();
  const styles = useMemo(() => createStyles(color), [color]);
  const { language, dict, cvDict, fmt } = useI18n();
  const isVi = language === 'vi';
  const m5 = useM5Copy();
  const t = dict.employer;
  const c = useCopy();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(initialForm);
  const [certs, setCerts] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState<MaritimeJobListingDto | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  // Zalo Paste-to-Draft state (Đợt 2 - 2.1)
  const [zaloRaw, setZaloRaw] = useState('');
  const [zaloParsed, setZaloParsed] = useState<ParsedZaloJobDraft | null>(null);

  const set = (patch: Partial<ReturnType<typeof initialForm>>) => setForm((f) => ({ ...f, ...patch }));

  const vessel = fleet.find((v) => v.id === form.vesselId);
  const vesselTypeCode = vessel?.vesselTypeCode ?? form.vesselTypeCode;
  const routeScope = (vessel?.routeScope ?? form.routeScope) as RouteScope;
  const company = form.companyName || defaultCompany;

  useEffect(() => {
    setCerts(getRecommendedCertsForJob(form.rankCode, vesselTypeCode, routeScope));
  }, [form.rankCode, vesselTypeCode, routeScope]);

  const applyParsedDraftToForm = (
    draft: ParsedZaloJobDraft,
    positionOverride?: ParsedZaloPositionItem,
  ) => {
    const pos = positionOverride ?? draft.positions[0];
    const targetRank = pos?.rankCode ?? draft.primaryRankCode;
    const targetVacancies = pos?.vacanciesCount ?? draft.vacanciesCount;
    const targetCurrency = pos?.currency ?? draft.currency;
    const rawMin = pos?.salaryMin ?? draft.salaryMin;
    const rawMax = pos?.salaryMax !== undefined ? pos.salaryMax : draft.salaryMax;
    const divisor = targetCurrency === 'VND' ? 1_000_000 : 1;

    const matchedPort = MARITIME_PORTS.find((p) => p.code === draft.joiningPortCode);
    const nextCountry = matchedPort?.countryCode ?? 'VN';

    setForm((prev) => ({
      ...prev,
      rankCode: targetRank,
      vacanciesCount: String(targetVacancies),
      vesselTypeCode: draft.vesselTypeCode,
      routeScope: draft.routeScope,
      routeLabel: draft.routeLabelVi,
      countryCode: nextCountry,
      portCode: draft.joiningPortCode || prev.portCode,
      signOnDate: draft.estimatedSignOnDate || prev.signOnDate,
      contractMonths: String(draft.contractMonths || 6),
      currency: targetCurrency,
      salaryMin: rawMin ? String(Math.round((rawMin / divisor) * 10) / 10) : prev.salaryMin,
      salaryMax: rawMax ? String(Math.round((rawMax / divisor) * 10) / 10) : '',
      victualling: draft.victuallingAllowanceText || prev.victualling,
      victuallingMode: draft.victuallingMode,
      isUrgent: draft.isUrgent,
      acceptsCadet: draft.acceptsCadet,
      acceptsFirstInRank: draft.acceptsFirstInRank,
      minRankExpMonths: draft.acceptsCadet || draft.acceptsFirstInRank ? '0' : prev.minRankExpMonths,
      description:
        prev.description.trim().length >= 10
          ? prev.description
          : draft.rawText.trim(),
    }));
    setCerts(
      getRecommendedCertsForJob(targetRank, draft.vesselTypeCode, draft.routeScope),
    );
  };

  const handleParseZaloText = () => {
    if (!zaloRaw.trim()) return;
    const parsed = parseZaloRecruitmentShorthand(zaloRaw);
    setZaloParsed(parsed);
    applyParsedDraftToForm(parsed);
    setError(null);
  };

  const unit = form.currency === 'USD' ? 1 : 1_000_000;
  const money = (v: string) => Math.round((parseFloat(v.replace(/,/g, '.')) || 0) * unit);
  const salaryMin = money(form.salaryMin);
  const salaryMax = form.salaryMax.trim() ? money(form.salaryMax) : null;
  const unitLabel =
    form.currency === 'USD'
      ? form.wageUnit === 'PER_DAY'
        ? m5('usdPerDayUnit')
        : t.usdPerMonth
      : form.wageUnit === 'PER_DAY'
        ? m5('vndMillionPerDayUnit')
        : t.vndMillionPerMonth;
  const lines = (...values: string[]) => values.map((v) => v.trim()).filter(Boolean);

  const publish = useMutation({
    mutationFn: () =>
      apiRequest<MaritimeJobListingDto>('/jobs', {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify({
          companyName: company.trim().length >= 2 ? company.trim() : undefined,
          vesselId: form.vesselId || null,
          hideVesselName: form.hideVesselName,
          rankCode: form.rankCode,
          vesselTypeCode,
          routeScope,
          routeLabelVi: form.routeLabel.trim() || getRouteScopeLabel(routeScope, 'vi', 'chip'),
          salaryMin,
          salaryMax,
          currency: form.currency,
          wageUnit: form.wageUnit,
          // Gửi cả khi trống, nếu không API tự điền giá trị mặc định thay nhà tuyển dụng.
          victuallingAllowanceText: form.victualling.trim(),
          victuallingMode: form.victuallingMode,
          rejoiningBonusText: form.rejoiningBonus.trim() || null,
          workCountryCode: form.countryCode,
          joiningPortCode: form.portCode,
          crewNationalityMode: form.nationality,
          englishRequirementVi: form.english.trim(),
          estimatedSignOnDate: form.signOnDate,
          contractMonths: parseInt(form.contractMonths, 10) || 6,
          contractToleranceText: form.contractTolerance.trim() || undefined,
          vacanciesCount: Math.max(1, parseInt(form.vacanciesCount, 10) || 1),
          minRankExperienceMonths: Math.max(0, parseInt(form.minRankExpMonths, 10) || 0),
          minVesselTypeExperienceMonths: Math.max(0, parseInt(form.minVesselExpMonths, 10) || 0),
          maxAge: form.maxAge.trim() ? Math.min(70, Math.max(18, parseInt(form.maxAge, 10) || 55)) : null,
          minMarlinsScore: form.minMarlinsScore.trim()
            ? Math.min(100, Math.max(0, parseInt(form.minMarlinsScore, 10) || 75))
            : null,
          visaRequirement: form.visaRequirement,
          cargoGearOrEngineReqVi: form.cargoGearOrEngineReq.trim() || null,
          onboardInternet: form.onboardInternet,
          isUrgent: form.isUrgent,
          acceptsCadet: form.acceptsCadet,
          acceptsFirstInRank: form.acceptsFirstInRank,
          acceptsNewOrCadet: form.acceptsCadet || form.acceptsFirstInRank,
          requiredCertCodes: certs,
          highlightsVi: lines(form.highlight1, form.highlight2),
          descriptionVi: form.description.trim(),
          welfareVi: lines(...form.welfare.split('\n')),
        }),
      }),
    onSuccess: (job) => {
      setPublished(job);
      void queryClient.invalidateQueries({ queryKey: ['marketplace-jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['employer-jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['employer-quota'] });
    },
  });

  const termsProblem = () =>
    salaryMin <= 0
      ? c('errSalary')
      : salaryMax !== null && salaryMax < salaryMin
        ? c('errSalaryRange')
        : form.signOnDate.length < 8
          ? c('errDate')
          : null;

  const goTo = (next: number) => {
    const problem = next > 1 ? termsProblem() : null;
    setError(problem);
    setStep(problem ? 1 : next);
  };

  const submit = () => {
    const problem = termsProblem();
    if (problem) return goTo(2);
    if (form.description.trim().length < 10) return setError(c('errDescription'));
    setError(null);
    publish.mutate();
  };

  if (published) {
    const isPendingKyc = published.status === 'PENDING_KYC';
    const remainingZaloPositions = (zaloParsed?.positions ?? []).filter(
      (p) => p.rankCode !== published.rankCode,
    );

    return (
      <Card>
        {isPendingKyc ? (
          <Notice
            tone="sand"
            title={`${m5('pendingKycNoticeTitle')} — ${localizeJobContent(published, language).title}`}
          >
            {m5('pendingKycNoticeBody')}
          </Notice>
        ) : (
          <Notice
            tone="ok"
            title={fmt(clean(t.publishedSuccessTitle), { title: localizeJobContent(published, language).title })}
          >
            {t.publishedSuccessSub}
          </Notice>
        )}

        {remainingZaloPositions.length > 0 && zaloParsed && (
          <View style={styles.zaloBox}>
            <T variant="small" weight={600}>
              {isVi
                ? '⚡ Tin Zalo vừa dán còn các chức danh khác — chạm để dựng nháp & đăng tiếp ngay:'
                : '⚡ Remaining positions from your pasted Zalo message — tap to prefill & publish next:'}
            </T>
            <Row wrap gap={space.sm}>
              {remainingZaloPositions.map((pos) => (
                <Button
                  key={pos.rankCode}
                  size="sm"
                  kind="secondary"
                  icon="plus"
                  label={`${pos.rankNameVi} (x${pos.vacanciesCount})`}
                  onPress={() => {
                    setPublished(null);
                    applyParsedDraftToForm(zaloParsed, pos);
                    setStep(0);
                  }}
                />
              ))}
            </Row>
          </View>
        )}

        <Row wrap gap={space.sm}>
          {!isPendingKyc && (
            <>
              <Button
                icon="share-2"
                label={isVi ? 'Xuất Thẻ Tin Zalo & Link Web nhẹ' : 'Export Zalo Card & Light Link'}
                onPress={() => setShareOpen(true)}
              />
              <Button
                kind="secondary"
                label={clean(t.viewPublishedLink)}
                onPress={() => router.push(`/jobs/${published.id}` as never)}
              />
            </>
          )}
          <Button
            kind="secondary"
            label={c('postAnother')}
            onPress={() => {
              setPublished(null);
              setZaloParsed(null);
              setZaloRaw('');
              setForm({ ...initialForm(), companyName: form.companyName });
              setStep(0);
            }}
          />
        </Row>

        <ZaloJobShareDialog
          job={published}
          visible={shareOpen}
          onClose={() => setShareOpen(false)}
        />
      </Card>
    );
  }

  const cell = { flexGrow: 1, flexBasis: 240 } as const;
  const text = (
    key:
      | 'companyName'
      | 'routeLabel'
      | 'victualling'
      | 'rejoiningBonus'
      | 'contractTolerance'
      | 'cargoGearOrEngineReq'
      | 'english'
      | 'highlight1'
      | 'highlight2',
    label: string,
    placeholder?: string,
  ) => (
    <Field label={label} style={cell}>
      <Input
        accessibilityLabel={label}
        value={key === 'companyName' ? company : form[key]}
        onChangeText={(v) => set({ [key]: v })}
        placeholder={placeholder}
      />
    </Field>
  );
  const number = (
    key:
      | 'salaryMin'
      | 'salaryMax'
      | 'contractMonths'
      | 'vacanciesCount'
      | 'minRankExpMonths'
      | 'minVesselExpMonths'
      | 'maxAge'
      | 'minMarlinsScore',
    label: string,
    placeholder?: string,
  ) => (
    <Field label={label} style={{ flexGrow: 1, flexBasis: 155 }}>
      <Input
        accessibilityLabel={label}
        keyboardType="numeric"
        value={form[key]}
        onChangeText={(v) => set({ [key]: v })}
        placeholder={placeholder}
      />
    </Field>
  );
  const extraCerts = CERTIFICATE_TYPES.filter((x) => !certs.includes(x.code));

  return (
    <View style={{ gap: space.lg }}>
      <Card testID="zalo-paste-to-draft-box">
        <SectionTitle
          title={
            isVi
              ? 'Dán tin tuyển Zalo viết tắt → Tự dựng nháp tin đăng'
              : 'Paste Zalo Recruitment Shorthand → Auto-Build Job Draft'
          }
          sub={
            isVi
              ? 'Nhận diện viết tắt hàng hải VN (ĐP, M2, TTT, AB, tàu hàng rời, VR-SB, lương USD/triệu, tiền ăn, cảng nhận...). Luôn cho kiểm tra lại trước khi đăng.'
              : 'Parses Vietnamese maritime shorthand into structured fields for review before publishing.'
          }
        />
        <Input
          multiline
          testID="zalo-shorthand-input"
          style={{ minHeight: 74 }}
          placeholder={
            isVi
              ? 'VD: Cần gấp 01 ĐP + 01 M2 tàu hàng rời 28k DWT tuyến ĐNÁ, lương ĐP 4200 USD, ăn 11$/ngày cấp bếp, nhận tàu Hải Phòng 20/06, HĐ 6+-1 tháng, nhận SQ mới nâng bằng...'
              : 'Paste raw Zalo recruitment message here...'
          }
          value={zaloRaw}
          onChangeText={setZaloRaw}
        />
        <Row wrap gap={space.sm} style={{ alignItems: 'center' }}>
          <Button
            size="sm"
            icon="zap"
            disabled={zaloRaw.trim().length < 6}
            label={isVi ? 'Tự dựng nháp từ tin Zalo' : 'Build Draft from Zalo Text'}
            onPress={handleParseZaloText}
          />
          {zaloRaw.trim().length > 0 && (
            <Button
              size="sm"
              kind="ghost"
              label={isVi ? 'Xóa ô dán' : 'Clear'}
              onPress={() => {
                setZaloRaw('');
                setZaloParsed(null);
              }}
            />
          )}
        </Row>

        {zaloParsed && zaloParsed.positions.length > 1 && (
          <View testID="zalo-multi-position-pills" style={{ gap: space.xs }}>
            <T variant="tiny" weight={600} tone="primary">
              {isVi
                ? `Phát hiện ${zaloParsed.positions.length} chức danh trong cùng tin Zalo — chọn từng chức danh để kiểm tra & đăng:`
                : `Detected ${zaloParsed.positions.length} positions — select a position to review & publish:`}
            </T>
            <Row wrap gap={space.xs}>
              {zaloParsed.positions.map((pos) => (
                <Chip
                  key={pos.rankCode}
                  selected={form.rankCode === pos.rankCode}
                  label={`${pos.rankNameVi} (x${pos.vacanciesCount})`}
                  onPress={() => applyParsedDraftToForm(zaloParsed, pos)}
                />
              ))}
            </Row>
          </View>
        )}

        {zaloParsed && zaloParsed.ambiguitiesVi.length > 0 && (
          <Notice
            tone="sand"
            title={
              isVi
                ? 'Điểm cần Crewing xác nhận lại trước khi đăng:'
                : 'Please double-check before publishing:'
            }
          >
            {zaloParsed.ambiguitiesVi.map((item) => `• ${item}`).join('\n')}
          </Notice>
        )}
      </Card>

      <Card>
        <View role="list" style={styles.steps}>
          {[c('stepVessel'), c('stepTerms'), c('stepReview')].map((label, i) => (
            <Tap
              key={label}
              aria-current={i === step ? 'step' : undefined}
              onPress={() => goTo(i)}
              style={[styles.step, i <= step && { borderTopColor: color.primary }]}
            >
              <T variant="label" weight={i === step ? 600 : 500} tone={i <= step ? 'primary' : 'inkMuted'}>
                {`${i + 1}. ${label}`}
              </T>
            </Tap>
          ))}
        </View>

        {error && <Notice tone="danger">{error}</Notice>}
        {publish.isError && !error && (
          <Notice tone="danger">
            {publish.error instanceof Error ? publish.error.message : dict.auth.tryAgainFallback}
          </Notice>
        )}

        {step === 0 && (
          <>
            <Row wrap gap={space.lg} style={{ alignItems: 'flex-start' }}>
              {text('companyName', t.companyNameLabel)}
              <Field label={c('vesselName')} hint={fleet.length ? undefined : c('noFleet')} style={cell}>
                <Select
                  label={c('vesselName')}
                  value={form.vesselId}
                  onChange={(vesselId) => set({ vesselId })}
                  options={[
                    { value: '', label: c('noVessel') },
                    ...fleet.map((v) => ({ value: v.id, label: `${v.name} (${v.dwt.toLocaleString()} DWT)` })),
                  ]}
                />
              </Field>
              <Field label={c('rank')} style={cell}>
                <Select
                  label={c('rank')}
                  value={form.rankCode}
                  onChange={(rankCode) => set({ rankCode })}
                  options={MARITIME_RANKS.map((r) => ({
                    value: r.code,
                    label: getRankName(r.code, language, { withShortCode: true }),
                  }))}
                />
              </Field>
              {!vessel && (
                <>
                  <Field label={c('vesselType')} style={cell}>
                    <Select
                      label={c('vesselType')}
                      value={form.vesselTypeCode}
                      onChange={(code) => set({ vesselTypeCode: code })}
                      options={VESSEL_TYPES.map((v) => ({ value: v.code, label: getVesselTypeName(v.code, language) }))}
                    />
                  </Field>
                  <Field label={c('route')} style={cell}>
                    <Select
                      label={c('route')}
                      value={form.routeScope}
                      onChange={(scope) => set({ routeScope: scope as RouteScope })}
                      options={(['INTERNATIONAL', 'DOMESTIC_VRSB'] as const).map((scope) => ({
                        value: scope,
                        label: getRouteScopeLabel(scope, language, 'chip'),
                      }))}
                    />
                  </Field>
                </>
              )}
              {text('routeLabel', t.routeLabelField, t.defaultRouteLabel)}
              {number('vacanciesCount', m5('vacanciesLabel'), '1')}
            </Row>

            <Checkbox
              checked={form.hideVesselName}
              onToggle={() => set({ hideVesselName: !form.hideVesselName })}
              label={
                isVi
                  ? 'Ẩn tên tàu trên sàn công khai (Bắt buộc mở khóa Tên tàu thật & Số IMO/VR khi gửi Offer cho ứng viên)'
                  : 'Hide vessel name on public board (Mandatory real Vessel Name & IMO/VR disclosure at Offer stage)'
              }
            />

            <Row wrap gap={space.lg} style={{ alignItems: 'flex-start' }}>
              {number('minRankExpMonths', `${m5('rankExpLabel')} (${c('months')})`, '12')}
              {number('minVesselExpMonths', `${m5('vesselExpLabel')} (${c('months')})`, '12')}
              {number('maxAge', m5('maxAgeLabel'), '52')}
              {text(
                'cargoGearOrEngineReq',
                m5('gearEngineReqLabel'),
                'VD: Máy MAN B&W ME-C, Cẩu Geared 4x30T, SIRE 2.0...',
              )}
            </Row>
            <Field label={fmt(t.requiredCertsLabel, { count: certs.length })}>
              <Row wrap>
                {certs.map((code) => (
                  <Chip
                    key={code}
                    selected
                    label={getCertificateName(code, language)}
                    onRemove={() => setCerts((list) => list.filter((x) => x !== code))}
                  />
                ))}
              </Row>
              <View style={{ maxWidth: 420, paddingTop: 4 }}>
                <Select
                  label={`${c('add')}: ${c('certificate')}`}
                  value=""
                  placeholder={`+ ${c('add')} ${c('certificate').toLowerCase()}`}
                  onChange={(code) => setCerts((list) => [...list, code])}
                  options={extraCerts.map((x) => ({ value: x.code, label: getCertificateName(x.code, language) }))}
                />
              </View>
            </Field>
          </>
        )}

        {step === 1 && (
          <>
            <Row wrap gap={space.lg} style={{ alignItems: 'flex-end' }}>
              <Field label={t.currencyLabel}>
                <Segmented
                  value={form.currency}
                  onChange={(currency) => set({ currency, salaryMin: '', salaryMax: '' })}
                  items={[
                    { key: 'USD', label: 'USD' },
                    { key: 'VND', label: 'VNĐ' },
                  ]}
                />
              </Field>
              <Field label={m5('wageUnitLabel')}>
                <Segmented
                  value={form.wageUnit}
                  onChange={(wageUnit) => set({ wageUnit: wageUnit as WageUnit })}
                  items={[
                    { key: 'PER_MONTH', label: m5('wagePerMonth') },
                    { key: 'PER_DAY', label: m5('wagePerDay') },
                  ]}
                />
              </Field>
              {number('salaryMin', fmt(t.salaryMinLabel, { unit: unitLabel }))}
              {number('salaryMax', fmt(t.salaryMaxLabel, { unit: unitLabel }))}
            </Row>
            <Row wrap gap={space.lg} style={{ alignItems: 'flex-start' }}>
              <Field label={t.signOnDateLabel} style={cell}>
                <DateField label={t.signOnDateLabel} value={form.signOnDate} onChange={(signOnDate) => set({ signOnDate })} />
              </Field>
              {number('contractMonths', t.contractMonthsLabel)}
              {text('contractTolerance', m5('contractRotationField'), '6 tháng (±1) hoặc 6 tuần on / 6 tuần off')}
              {text('victualling', c('victualling'), '11 USD/ngày')}
              <Field
                label={
                  isVi
                    ? 'Hình thức tiền ăn (Hiển thị rõ ràng, không gây hiểu nhầm)'
                    : 'Victualling Mode'
                }
                style={cell}
              >
                <Select
                  label={isVi ? 'Hình thức tiền ăn' : 'Victualling Mode'}
                  value={form.victuallingMode}
                  onChange={(v) =>
                    set({ victuallingMode: v as 'ONBOARD_CATERING' | 'CASH_ALLOWANCE' })
                  }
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
              {text('rejoiningBonus', m5('rejoiningBonusLabel'), 'Thưởng tái ký 300 USD/tháng')}
            </Row>
            <Row wrap gap={space.lg} style={{ alignItems: 'flex-start' }}>
              <Field label={cvDict.employerExtra.workCountryLabel} style={cell}>
                <Select
                  label={cvDict.employerExtra.workCountryLabel}
                  value={form.countryCode}
                  onChange={(countryCode) =>
                    set({ countryCode, portCode: MARITIME_PORTS.find((p) => p.countryCode === countryCode)?.code ?? '' })
                  }
                  options={WORKPLACE_COUNTRIES.filter((w) => MARITIME_PORTS.some((p) => p.countryCode === w.code)).map(
                    (w) => ({ value: w.code, label: getCountryName(w.code, language) }),
                  )}
                />
              </Field>
              <Field label={t.joiningPortLabel} style={cell}>
                <Select
                  label={t.joiningPortLabel}
                  value={form.portCode}
                  onChange={(portCode) => set({ portCode })}
                  options={MARITIME_PORTS.filter((p) => p.countryCode === form.countryCode).map((p) => ({
                    value: p.code,
                    label: getPortName(p.code, language),
                  }))}
                />
              </Field>
              <Field label={cvDict.employerExtra.crewNationalityPolicyLabel} style={cell}>
                <Select
                  label={cvDict.employerExtra.crewNationalityPolicyLabel}
                  value={form.nationality}
                  onChange={(v) => set({ nationality: v as CrewNationalityMode })}
                  options={CREW_NATIONALITY_MODE_LIST.map((m) => ({
                    value: m.code,
                    label: clean(getCrewNationalityLabel(m.code, language, false)),
                  }))}
                />
              </Field>
              {text('english', c('english'))}
              {number('minMarlinsScore', m5('minMarlinsFieldLabel'), '75')}
              <Field label={m5('visaReqLabel')} style={cell}>
                <Select
                  label={m5('visaReqLabel')}
                  value={form.visaRequirement}
                  onChange={(v) => set({ visaRequirement: v as VisaRequirementMode })}
                  options={(
                    [
                      'NONE',
                      'US_C1D_REQUIRED',
                      'US_C1D_PREFERRED',
                      'SCHENGEN_SUPPORTED',
                      'MCV_AUSTRALIA_SUPPORTED',
                    ] as const
                  ).map((code) => ({
                    value: code,
                    label: getVisaRequirementLabel(code, language, false),
                  }))}
                />
              </Field>
              <Field label={m5('internetOnboardLabel')} style={cell}>
                <Select
                  label={m5('internetOnboardLabel')}
                  value={form.onboardInternet}
                  onChange={(v) => set({ onboardInternet: v as OnboardInternetMode })}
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
                label={clean(t.toggleUrgent)}
                checked={form.isUrgent}
                onToggle={() => set({ isUrgent: !form.isUrgent })}
              />
              <Checkbox
                label={
                  isVi
                    ? 'Nhận Thực tập sinh / Cadet mới ra trường chưa có giờ biển'
                    : 'Accepts Cadets / Trainees without sea time'
                }
                checked={form.acceptsCadet}
                onToggle={() => set({ acceptsCadet: !form.acceptsCadet })}
              />
              <Checkbox
                label={
                  isVi
                    ? 'Nhận sĩ quan / thuyền viên mới nâng bằng lần đầu giữ chức danh (First-in-Rank)'
                    : 'Accepts newly promoted First-in-Rank officers/ratings'
                }
                checked={form.acceptsFirstInRank}
                onToggle={() => set({ acceptsFirstInRank: !form.acceptsFirstInRank })}
              />
            </View>
          </>
        )}

        {step === 2 && (
          <>
            <Field label={t.descriptionLabel}>
              <Input
                multiline
                accessibilityLabel={t.descriptionLabel}
                style={{ minHeight: 130 }}
                value={form.description}
                onChangeText={(description) => set({ description })}
                placeholder={t.defaultDescription}
              />
            </Field>
            <Row wrap gap={space.lg} style={{ alignItems: 'flex-start' }}>
              {text('highlight1', t.highlight1Label, t.defaultHighlight1)}
              {text('highlight2', t.highlight2Label, t.defaultHighlight2)}
            </Row>
            <Field label={c('welfare')}>
              <Input
                multiline
                accessibilityLabel={c('welfare')}
                value={form.welfare}
                onChangeText={(welfare) => set({ welfare })}
                placeholder={t.defaultWelfare}
              />
            </Field>
            <View style={styles.summary}>
              <T variant="h3">{buildLocalizedJobTitle(form.rankCode, vesselTypeCode, vessel?.dwt, language)}</T>
              <Row wrap gap={space.xl} style={{ alignItems: 'flex-start' }}>
                <Fact label={c('company')} value={company || '—'} />
                <Fact
                  label={dict.webAdmin.colSalary}
                  value={
                    salaryMin
                      ? formatMaritimeSalary(
                          salaryMin,
                          salaryMax,
                          form.currency,
                          language,
                          form.wageUnit,
                        )
                      : '—'
                  }
                />
                <Fact
                  label={c('victualling')}
                  value={`${getVictuallingModeLabel(form.victuallingMode, language)}: ${form.victualling || '—'}`}
                />
                <Fact label={t.signOnDateLabel} value={form.signOnDate || '—'} />
                <Fact label={t.joiningPortLabel} value={getPortName(form.portCode, language, { short: true })} />
              </Row>
              <Row wrap gap={space.xs}>
                {form.hideVesselName && (
                  <Badge
                    tone="info"
                    label={isVi ? 'Ẩn tên tàu công khai • Mở khóa ở bước Offer' : 'Staged Vessel Disclosure'}
                  />
                )}
                {form.acceptsCadet && (
                  <Badge tone="ok" label={isVi ? 'Nhận Cadet / Thực tập' : 'Accepts Cadet'} />
                )}
                {form.acceptsFirstInRank && (
                  <Badge
                    tone="primary"
                    label={isVi ? 'Nhận mới nâng bằng (First-in-Rank)' : 'Accepts First-in-Rank'}
                  />
                )}
              </Row>
            </View>
          </>
        )}

        <Row wrap style={{ justifyContent: 'space-between' }}>
          {step > 0 ? <Button kind="ghost" icon="arrow-left" label={c('back')} onPress={() => goTo(step - 1)} /> : <View />}
          {step < 2 ? (
            <Button label={c('next')} onPress={() => goTo(step + 1)} />
          ) : (
            <Button loading={publish.isPending} label={clean(t.publishCtaBtn)} onPress={submit} />
          )}
        </Row>
      </Card>
    </View>
  );
}

const createStyles = (color: ThemePalette) =>
  StyleSheet.create({
    steps: { flexDirection: 'row', gap: space.sm },
    step: {
      flex: 1,
      paddingTop: 10,
      paddingBottom: 4,
      borderTopWidth: 3,
      borderTopColor: color.line,
    },
    summary: {
      gap: space.md,
      padding: space.lg,
      borderRadius: radius.md,
      backgroundColor: color.canvas,
      borderWidth: 1,
      borderColor: color.line,
    },
    zaloBox: {
      gap: space.sm,
      padding: space.md,
      borderRadius: radius.md,
      backgroundColor: color.sunken,
      borderWidth: 1,
      borderColor: color.line,
    },
  });

