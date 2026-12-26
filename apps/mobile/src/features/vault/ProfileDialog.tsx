import { View } from 'react-native';
import {
  getRankName,
  getVesselTypeName,
  MARITIME_RANKS,
  VESSEL_TYPES,
  type RouteScope,
} from '@crewlink/maritime-constants';
import { useI18n } from '../../store/language.store';
import { useSeafarerStore } from '../../store/seafarer.store';
import { Button, Chip, clean, DateField, Dialog, Field, Input, Row, Segmented, Select, space, useCopy } from '../../ui';

export function ProfileDialog({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const s = useSeafarerStore();
  const { language, dict, extra, cvDict } = useI18n();
  const c = useCopy();
  const x = extra.vaultTemplates;
  const set = s.updateProfile;
  const cell = { flexGrow: 1, flexBasis: 240 } as const;
  const vnd = s.expectedCurrency === 'VND';
  const salary = s.expectedSalaryMin ? String(vnd ? s.expectedSalaryMin / 1_000_000 : s.expectedSalaryMin) : '';

  const text = (label: string, value: string, onChangeText: (v: string) => void) => (
    <Field label={label} style={cell}>
      <Input accessibilityLabel={label} value={value} onChangeText={onChangeText} />
    </Field>
  );

  return (
    <Dialog
      visible={visible}
      title={c('profileInfo')}
      sub={c('autosaved')}
      onClose={onClose}
      width={720}
      footer={<Button label={dict.header.close} onPress={onClose} />}
    >
      <Row wrap gap={space.lg} style={{ alignItems: 'flex-start' }}>
        {text(x.fullNameLabel, s.fullName, (fullName) => set({ fullName }))}
        <Field label={c('rank')} style={cell}>
          <Select
            label={c('rank')}
            value={s.currentRankCode}
            placeholder={c('pickRank')}
            onChange={(currentRankCode) => set({ currentRankCode })}
            options={MARITIME_RANKS.map((r) => ({
              value: r.code,
              label: getRankName(r.code, language, { withShortCode: true }),
            }))}
          />
        </Field>
        {text(x.phoneLabel, s.phone, (phone) => set({ phone }))}
        {text(cvDict.canvas.emailLabel, s.email, (email) => set({ email }))}
        <Field label={c('dob')} style={cell}>
          <DateField label={c('dob')} value={s.dateOfBirth} onChange={(dateOfBirth) => set({ dateOfBirth })} />
        </Field>
        {text(x.homeCityLabel, s.homeCityVi, (homeCityVi) => set({ homeCityVi }))}
        {text(x.seamanBookLabel, s.seamanBookNumber, (seamanBookNumber) => set({ seamanBookNumber }))}
        {text(c('passport'), s.passportNumber, (passportNumber) => set({ passportNumber }))}
        {text(x.certGradeLabel, s.certificateGradeVi, (certificateGradeVi) => set({ certificateGradeVi }))}
        {text(x.englishLevelLabel, s.englishLevelVi, (englishLevelVi) => set({ englishLevelVi }))}
        <Field
          label={
            language === 'vi'
              ? 'Ngày dự kiến rời tàu (Sign-off)'
              : 'Estimated Sign-off Date'
          }
          style={cell}
        >
          <DateField
            label={language === 'vi' ? 'Dự kiến rời tàu' : 'Estimated Sign-off'}
            value={s.estimatedSignOffDate}
            onChange={(estimatedSignOffDate) => set({ estimatedSignOffDate })}
          />
        </Field>
        <Field label={c('readyDate')} style={cell}>
          <DateField
            label={c('readyDate')}
            value={s.readyToJoinDate}
            onChange={(readyToJoinDate) => set({ readyToJoinDate })}
          />
        </Field>
        <Field label={`${c('minSalary')} (${vnd ? c('vndMillion') : 'USD'})`} style={cell}>
          <Row>
            <Input
              style={{ flex: 1, minWidth: 0 }}
              accessibilityLabel={c('minSalary')}
              keyboardType="numeric"
              value={salary}
              onChangeText={(v) => {
                const n = parseFloat(v.replace(/[^\d.]/g, '')) || 0;
                set({ expectedSalaryMin: Math.round(vnd ? n * 1_000_000 : n) });
              }}
            />
            <Segmented
              value={s.expectedCurrency}
              onChange={(expectedCurrency) => {
                if (expectedCurrency !== s.expectedCurrency) set({ expectedCurrency, expectedSalaryMin: 0 });
              }}
              items={[
                { key: 'USD', label: 'USD' },
                { key: 'VND', label: 'VND' },
              ]}
            />
          </Row>
        </Field>
      </Row>
      <Field label={language === 'vi' ? 'Nhịp nghề biển (Trạng thái hiện tại)' : 'Current Sea Rhythm'}>
        <Segmented
          value={s.seaStatus}
          onChange={(seaStatus) =>
            set({ seaStatus: seaStatus as 'ONBOARD' | 'SHORE_LEAVE' | 'READY_TO_JOIN' })
          }
          items={[
            {
              key: 'ONBOARD',
              label: language === 'vi' ? 'Đang đi tàu' : 'Onboard',
            },
            {
              key: 'SHORE_LEAVE',
              label: language === 'vi' ? 'Đang nghỉ bờ' : 'Shore Leave',
            },
            {
              key: 'READY_TO_JOIN',
              label: language === 'vi' ? 'Sẵn sàng nhận tàu' : 'Ready to Join',
            },
          ]}
        />
      </Field>
      <Field label={c('route')}>
        <Segmented
          value={s.preferredRoute === 'DOMESTIC_VRSB' ? 'DOMESTIC_VRSB' : 'INTERNATIONAL'}
          onChange={(route) => set({ preferredRoute: route as RouteScope })}
          items={[
            { key: 'INTERNATIONAL', label: dict.jobBoard.quickInternational },
            { key: 'DOMESTIC_VRSB', label: dict.jobBoard.quickDomestic },
          ]}
        />
      </Field>
      <Field label={dict.talents.preferredVesselsLabel}>
        <Row wrap>
          {VESSEL_TYPES.map((v) => {
            const on = s.preferredVesselTypes.includes(v.code);
            return (
              <Chip
                key={v.code}
                label={getVesselTypeName(v.code, language, { short: true })}
                selected={on}
                onPress={() =>
                  set({
                    preferredVesselTypes: on
                      ? s.preferredVesselTypes.filter((code) => code !== v.code)
                      : [...s.preferredVesselTypes, v.code],
                  })
                }
              />
            );
          })}
        </Row>
      </Field>
      <Field label={x.bioLabel}>
        <Input multiline accessibilityLabel={x.bioLabel} value={s.bio} onChangeText={(bio) => set({ bio })} />
        <View style={{ alignItems: 'flex-start' }}>
          <Button kind="ghost" size="sm" label={clean(x.autoBioBtn)} onPress={s.autoGenerateBio} />
        </View>
      </Field>
      <Field label={dict.jobDetail.coverNoteLabel}>
        <Input
          multiline
          accessibilityLabel={dict.jobDetail.coverNoteLabel}
          value={s.defaultCoverNote}
          onChangeText={(defaultCoverNote) => set({ defaultCoverNote })}
          placeholder={dict.jobDetail.coverNotePlaceholder}
        />
      </Field>
    </Dialog>
  );
}
