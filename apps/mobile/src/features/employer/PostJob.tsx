import { useEffect, useState } from 'react';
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
  getVisaRequirementLabel,
  localizeJobContent,
  MARITIME_PORTS,
  MARITIME_RANKS,
  VESSEL_TYPES,
  WORKPLACE_COUNTRIES,
  type CrewNationalityMode,
  type OnboardInternetMode,
  type RouteScope,
  type VisaRequirementMode,
  type WageUnit,
} from '@crewlink/maritime-constants';
import type { MaritimeJobListingDto, VesselSpecDto } from '@crewlink/shared-types';
import { apiRequest } from '../../services/api-client';
import { useM5Copy } from '../../constants/m5-i18n';
import { useI18n } from '../../store/language.store';
import {
  Button,
  Card,
  Checkbox,
  Chip,
  clean,
  color,
  DateField,
  Fact,
  Field,
  Input,
  Notice,
  Row,
  Segmented,
  Select,
  space,
  T,
  Tap,
  useCopy,
} from '../../ui';

const isoInDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

const initialForm = () => ({
  companyName: '',
  vesselId: '',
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
  acceptsNew: false,
  highlight1: '',
  highlight2: '',
  description: '',
  welfare: '',
});

export function PostJob({ fleet, defaultCompany }: { fleet: VesselSpecDto[]; defaultCompany: string }) {
  const queryClient = useQueryClient();
  const { language, dict, cvDict, fmt } = useI18n();
  const m5 = useM5Copy();
  const t = dict.employer;
  const c = useCopy();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(initialForm);
  const [certs, setCerts] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState<MaritimeJobListingDto | null>(null);
  const set = (patch: Partial<ReturnType<typeof initialForm>>) => setForm((f) => ({ ...f, ...patch }));

  const vessel = fleet.find((v) => v.id === form.vesselId);
  const vesselTypeCode = vessel?.vesselTypeCode ?? form.vesselTypeCode;
  const routeScope = (vessel?.routeScope ?? form.routeScope) as RouteScope;
  const company = form.companyName || defaultCompany;

  useEffect(() => {
    setCerts(getRecommendedCertsForJob(form.rankCode, vesselTypeCode, routeScope));
  }, [form.rankCode, vesselTypeCode, routeScope]);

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
          acceptsNewOrCadet: form.acceptsNew,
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
        <Row wrap>
          {!isPendingKyc && (
            <Button
              label={clean(t.viewPublishedLink)}
              onPress={() => router.push(`/jobs/${published.id}` as never)}
            />
          )}
          <Button
            kind="secondary"
            label={c('postAnother')}
            onPress={() => {
              setPublished(null);
              setForm({ ...initialForm(), companyName: form.companyName });
              setStep(0);
            }}
          />
        </Row>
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
          <View>
            <Checkbox
              label={clean(t.toggleUrgent)}
              checked={form.isUrgent}
              onToggle={() => set({ isUrgent: !form.isUrgent })}
            />
            <Checkbox
              label={clean(t.toggleCadet)}
              checked={form.acceptsNew}
              onToggle={() => set({ acceptsNew: !form.acceptsNew })}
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
              <Fact label={t.signOnDateLabel} value={form.signOnDate || '—'} />
              <Fact label={t.joiningPortLabel} value={getPortName(form.portCode, language, { short: true })} />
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
  );
}

const styles = StyleSheet.create({
  steps: { flexDirection: 'row', gap: space.sm },
  step: { flex: 1, paddingTop: 10, paddingBottom: 4, borderTopWidth: 3, borderTopColor: color.line },
  summary: { gap: space.md, padding: space.lg, borderRadius: 8, backgroundColor: color.canvas },
});
