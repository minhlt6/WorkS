import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  CV_PERSONAL_FIELD_DEFINITIONS,
  DEFAULT_CV_SECTION_ORDER,
  getLocalizedCvSectionLabels,
  getRankName,
  localizePersonalFieldDef,
  localizeQuickPersonalPreset,
  localizeQuickSectionPreset,
  MARITIME_RANKS,
  QUICK_CUSTOM_PERSONAL_FIELD_PRESETS,
  QUICK_CUSTOM_SECTION_PRESETS,
  type CvPersonalFieldKey,
  type CvSectionKey,
  type SeafarerCvDocument,
} from '@crewlink/maritime-constants';
import { useI18n } from '../../store/language.store';
import {
  Button,
  Checkbox,
  Chip,
  clean,
  Field,
  Icon,
  IconButton,
  Input,
  radius,
  Row,
  Select,
  sentenceCase,
  space,
  T,
  Tap,
  useCopy,
  useTheme,
  type ColorPalette,
} from '../../ui';
import { blankEntry, blankSectionFromPreset, newId } from './blankSection';

type Update = (updater: (prev: SeafarerCvDocument) => SeafarerCvDocument) => void;
type FieldSpec<I> = { key: keyof I & string; label: string; multiline?: boolean; basis?: number };

export function CvContentEditor({ cv, update }: { cv: SeafarerCvDocument; update: Update }) {
  const { language, extra, cvDict } = useI18n();
  const { color } = useTheme();
  const styles = useCvEditorStyles(color);
  const c = useCopy();
  const t = cvDict.canvas;
  const labels = getLocalizedCvSectionLabels('VI', language);
  const [open, setOpen] = useState<string>('PERSONAL');
  const patch = (p: Partial<SeafarerCvDocument>) => update((prev) => ({ ...prev, ...p }));
  const group = (id: string) => ({ open: open === id, onToggle: () => setOpen(open === id ? '' : id) });

  const personal: FieldSpec<SeafarerCvDocument>[] = [
    { key: 'fullName', label: extra.vaultTemplates.fullNameLabel },
    { key: 'targetPositionTitle', label: t.targetPositionPlaceholder },
    { key: 'certificateGradeText', label: t.certGradePlaceholder },
    { key: 'phone', label: t.phoneLabel },
    { key: 'email', label: t.emailLabel },
    { key: 'dateOfBirth', label: t.dobLabel },
    { key: 'addressText', label: t.addressLabel },
    { key: 'seamanBookNumber', label: t.seamanBookLabel },
    { key: 'passportNumber', label: t.passportLabel },
    { key: 'expectedSalaryText', label: t.expectedSalaryLabel },
    { key: 'availabilityText', label: t.availabilityLabel },
  ];
  const customFields = cv.customPersonalFields ?? [];

  const bodies: Record<CvSectionKey, ReactNode> = {
    SUMMARY: (
      <Input
        multiline
        accessibilityLabel={labels.SUMMARY}
        style={{ minHeight: 140 }}
        value={cv.summaryText}
        onChangeText={(summaryText) => patch({ summaryText })}
        placeholder={t.summaryPlaceholder}
      />
    ),
    EXPERIENCE: (
      <ListEditor
        items={cv.experiences}
        onChange={(experiences) => patch({ experiences })}
        create={() => ({
          id: newId('exp'),
          vesselOrCompany: '',
          roleTitle: '',
          vesselSpecs: '',
          periodText: '',
          monthsServed: 0,
          vesselTypeCode: 'BULK_CARRIER',
          rankCode: cv.rankCode,
          dwt: 0,
          engineKw: 0,
          achievementsText: '',
        })}
        fields={[
          { key: 'vesselOrCompany', label: t.vesselOrCompanyPlaceholder },
          { key: 'roleTitle', label: t.roleTitlePlaceholder },
          { key: 'periodText', label: t.periodPlaceholder },
          { key: 'monthsServed', label: c('months'), basis: 110 },
          { key: 'vesselSpecs', label: t.vesselSpecsPlaceholder, basis: 400 },
          { key: 'achievementsText', label: t.achievementsPlaceholder.replace(/\.+$/, ''), multiline: true },
        ]}
      />
    ),
    CERTIFICATES: (
      <ListEditor
        items={cv.certificates}
        onChange={(certificates) => patch({ certificates })}
        create={() => ({ id: newId('cert'), certTypeCode: '', title: '', certNumber: '', issuer: '', expiryText: '' })}
        fields={[
          { key: 'title', label: t.certTitlePlaceholder, basis: 400 },
          { key: 'certNumber', label: t.certNumberPlaceholder },
          { key: 'issuer', label: t.certIssuerPlaceholder },
          { key: 'expiryText', label: c('expiry') },
        ]}
      />
    ),
    EDUCATION: (
      <ListEditor
        items={cv.educations}
        onChange={(educations) => patch({ educations })}
        create={() => ({ id: newId('edu'), schoolName: '', majorTitle: '', periodText: '', detailsText: '' })}
        fields={[
          { key: 'schoolName', label: t.schoolNamePlaceholder, basis: 400 },
          { key: 'majorTitle', label: t.majorTitlePlaceholder },
          { key: 'periodText', label: t.schoolPeriodPlaceholder },
          { key: 'detailsText', label: t.eduDetailsPlaceholder.replace(/\.+$/, ''), multiline: true },
        ]}
      />
    ),
    SKILLS: (
      <ListEditor
        items={cv.skills}
        onChange={(skills) => patch({ skills })}
        create={() => ({ id: newId('skill'), categoryLabel: '', contentText: '' })}
        fields={[
          { key: 'categoryLabel', label: t.skillCategoryPlaceholder },
          { key: 'contentText', label: t.skillDetailsPlaceholder.replace(/\.+$/, ''), basis: 260 },
        ]}
      />
    ),
    REFERENCES: (
      <ListEditor
        items={cv.references}
        onChange={(references) => patch({ references })}
        create={() => ({ id: newId('ref'), contactName: '', roleAndCompany: '', contactInfo: '' })}
        fields={[
          { key: 'contactName', label: t.refNamePlaceholder },
          { key: 'roleAndCompany', label: t.refRoleCompanyPlaceholder },
          { key: 'contactInfo', label: t.refContactPlaceholder },
        ]}
      />
    ),
  };

  return (
    <View style={{ gap: space.sm }}>
      <Group title={c('personal')} {...group('PERSONAL')}>
        <Field label={c('rank')}>
          <Select
            label={c('rank')}
            value={cv.rankCode}
            onChange={(rankCode) => {
              const rank = MARITIME_RANKS.find((r) => r.code === rankCode);
              patch({ rankCode, targetPositionTitle: rank ? `${rank.nameVi} / ${rank.nameEn}` : cv.targetPositionTitle });
            }}
            options={MARITIME_RANKS.map((r) => ({
              value: r.code,
              label: getRankName(r.code, language, { withShortCode: true }),
            }))}
          />
        </Field>
        <Row wrap gap={space.md} style={{ alignItems: 'flex-start' }}>
          {personal.map((f) => (
            <Field key={f.key} label={f.label} style={styles.cell}>
              <Input
                accessibilityLabel={f.label}
                value={String(cv[f.key] ?? '')}
                onChangeText={(v) => patch({ [f.key]: v })}
              />
            </Field>
          ))}
        </Row>
        {customFields.map((f) => {
          const set = (p: { label?: string; value?: string }) =>
            patch({ customPersonalFields: customFields.map((x) => (x.id === f.id ? { ...x, ...p } : x)) });
          return (
            <Row key={f.id}>
              <Input
                style={{ flex: 1, minWidth: 0 }}
                accessibilityLabel={t.customFieldLabelPlaceholder}
                placeholder={t.customFieldLabelPlaceholder}
                value={f.label}
                onChangeText={(label) => set({ label })}
              />
              <Input
                style={{ flex: 1.4, minWidth: 0 }}
                accessibilityLabel={f.label || t.customFieldValuePlaceholder}
                placeholder={t.customFieldValuePlaceholder}
                value={f.value}
                onChangeText={(value) => set({ value })}
              />
              <IconButton
                icon="trash-2"
                label={`${c('remove')} ${f.label}`}
                onPress={() => patch({ customPersonalFields: customFields.filter((x) => x.id !== f.id) })}
              />
            </Row>
          );
        })}
        <Row wrap>
          {QUICK_CUSTOM_PERSONAL_FIELD_PRESETS.filter((p) => !customFields.some((f) => f.label === p.label)).map((p) => {
            const label = localizeQuickPersonalPreset(p, language).label;
            return (
              <Chip
                key={p.id}
                icon="plus"
                label={label}
                onPress={() => patch({ customPersonalFields: [...customFields, { id: newId('cf'), label, value: '' }] })}
              />
            );
          })}
          <Chip
            icon="plus"
            label={clean(t.addCustomFieldChip)}
            onPress={() => patch({ customPersonalFields: [...customFields, { id: newId('cf'), label: '', value: '' }] })}
          />
        </Row>
      </Group>

      {cv.sectionOrder.map((key) => (
        <Group key={key} title={sentenceCase(labels[key])} muted={cv.hiddenSections.includes(key)} {...group(key)}>
          {bodies[key]}
        </Group>
      ))}

      {(cv.customSections ?? []).map((sec) => {
        const set = (p: Partial<typeof sec>) =>
          update((prev) => ({
            ...prev,
            customSections: (prev.customSections ?? []).map((x) => (x.id === sec.id ? { ...x, ...p } : x)),
          }));
        return (
          <Group key={sec.id} title={sentenceCase(sec.title) || t.customSectionTitlePlaceholder} {...group(sec.id)}>
            <Field label={t.customSectionTitlePlaceholder}>
              <Input
                accessibilityLabel={t.customSectionTitlePlaceholder}
                value={sec.title}
                onChangeText={(title) => set({ title })}
              />
            </Field>
            <ListEditor
              items={sec.items}
              onChange={(items) => set({ items })}
              create={blankEntry}
              fields={[
                { key: 'title', label: t.customItemTitlePlaceholder, basis: 400 },
                { key: 'subtitle', label: t.customItemSubtitlePlaceholder },
                { key: 'periodText', label: t.periodPlaceholder },
                { key: 'descriptionText', label: t.customItemDescPlaceholder.replace(/\.+$/, ''), multiline: true },
              ]}
            />
            <Button
              kind="danger"
              size="sm"
              icon="trash-2"
              style={{ alignSelf: 'flex-start' }}
              label={clean(t.deleteSectionBtn)}
              onPress={() =>
                update((prev) => ({
                  ...prev,
                  customSections: (prev.customSections ?? []).filter((x) => x.id !== sec.id),
                }))
              }
            />
          </Group>
        );
      })}

      <View style={{ gap: space.sm, paddingTop: space.sm }}>
        <T variant="label" tone="inkMuted">
          {c('extraSections')}
        </T>
        <Row wrap>
          {QUICK_CUSTOM_SECTION_PRESETS.map((p) => {
            const loc = localizeQuickSectionPreset(p, language);
            return (
              <Chip
                key={p.id}
                icon="plus"
                label={loc.shortLabel}
                onPress={() => {
                  const created = { ...blankSectionFromPreset(p.id), title: loc.title };
                  update((prev) => ({ ...prev, customSections: [...(prev.customSections ?? []), created] }));
                  setOpen(created.id);
                }}
              />
            );
          })}
        </Row>
      </View>
    </View>
  );
}

export function CvStructureEditor({ cv, update }: { cv: SeafarerCvDocument; update: Update }) {
  const { language } = useI18n();
  const c = useCopy();
  const labels = getLocalizedCvSectionLabels('VI', language);
  const order = cv.sectionOrder.length ? cv.sectionOrder : [...DEFAULT_CV_SECTION_ORDER];
  const hiddenFields = cv.hiddenPersonalFields ?? [];

  const move = (index: number, delta: number) => {
    const next = [...order];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item!);
    update((prev) => ({ ...prev, sectionOrder: next }));
  };
  const flip = <K extends CvSectionKey | CvPersonalFieldKey>(list: K[], key: K) =>
    list.includes(key) ? list.filter((k) => k !== key) : [...list, key];

  return (
    <View style={{ gap: space.xl }}>
      <View>
        <T variant="h3" style={{ marginBottom: 6 }}>
          {c('sectionsAndOrder')}
        </T>
        {order.map((key, i) => (
          <Row key={key} gap={2}>
            <Checkbox
              style={{ flex: 1 }}
              label={sentenceCase(labels[key])}
              checked={!cv.hiddenSections.includes(key)}
              onToggle={() => update((prev) => ({ ...prev, hiddenSections: flip(prev.hiddenSections, key) }))}
            />
            <IconButton
              icon="arrow-up"
              label={`${c('moveUp')}: ${labels[key]}`}
              disabled={i === 0}
              onPress={() => move(i, -1)}
            />
            <IconButton
              icon="arrow-down"
              label={`${c('moveDown')}: ${labels[key]}`}
              disabled={i === order.length - 1}
              onPress={() => move(i, 1)}
            />
          </Row>
        ))}
      </View>
      <View>
        <T variant="h3" style={{ marginBottom: 6 }}>
          {c('shownFields')}
        </T>
        {CV_PERSONAL_FIELD_DEFINITIONS.map((def) => (
          <Checkbox
            key={def.key}
            label={localizePersonalFieldDef(def, language)}
            checked={!hiddenFields.includes(def.key)}
            onToggle={() =>
              update((prev) => ({ ...prev, hiddenPersonalFields: flip(prev.hiddenPersonalFields ?? [], def.key) }))
            }
          />
        ))}
      </View>
    </View>
  );
}

function ListEditor<I extends { id: string }>({
  items,
  fields,
  create,
  onChange,
}: {
  items: I[];
  fields: FieldSpec<I>[];
  create: () => I;
  onChange: (items: I[]) => void;
}) {
  const c = useCopy();
  const { color } = useTheme();
  const styles = useCvEditorStyles(color);
  const set = (id: string, key: keyof I, text: string) =>
    onChange(
      items.map((item) =>
        item.id === id
          ? { ...item, [key]: typeof item[key] === 'number' ? parseInt(text.replace(/\D/g, ''), 10) || 0 : text }
          : item,
      ),
    );
  return (
    <View style={{ gap: space.md }}>
      {items.map((item, i) => (
        <View key={item.id} style={styles.item}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="label" tone="inkMuted">{`${i + 1}`}</T>
            <IconButton
              icon="trash-2"
              label={`${c('remove')} ${i + 1}`}
              onPress={() => onChange(items.filter((x) => x.id !== item.id))}
            />
          </Row>
          <Row wrap gap={space.md} style={{ alignItems: 'flex-start' }}>
            {fields.map((f) => (
              <Field
                key={f.key}
                label={f.label}
                style={[styles.cell, f.basis ? { flexBasis: f.basis } : null, f.multiline && { flexBasis: '100%' }]}
              >
                <Input
                  accessibilityLabel={f.label}
                  multiline={f.multiline}
                  keyboardType={typeof item[f.key] === 'number' ? 'number-pad' : undefined}
                  value={item[f.key] === 0 ? '' : String(item[f.key] ?? '')}
                  onChangeText={(text) => set(item.id, f.key, text)}
                />
              </Field>
            ))}
          </Row>
        </View>
      ))}
      <Button
        kind="secondary"
        size="sm"
        icon="plus"
        style={{ alignSelf: 'flex-start' }}
        label={c('add')}
        onPress={() => onChange([...items, create()])}
      />
    </View>
  );
}

function Group({
  title,
  open,
  onToggle,
  muted,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  muted?: boolean;
  children: ReactNode;
}) {
  const { color } = useTheme();
  const styles = useCvEditorStyles(color);
  return (
    <View style={styles.group}>
      <Tap
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={onToggle}
        style={({ hovered }) => [styles.groupHead, hovered && { backgroundColor: color.canvas }]}
      >
        <T variant="strong" tone={muted ? 'inkMuted' : 'ink'} style={{ flex: 1 }}>
          {title}
        </T>
        {muted && <Icon name="eye-off" size={15} tone="inkMuted" />}
        <Icon name={open ? 'chevron-up' : 'chevron-down'} />
      </Tap>
      {open && <View style={{ padding: space.lg, paddingTop: 4, gap: space.lg }}>{children}</View>}
    </View>
  );
}

function useCvEditorStyles(color: ColorPalette) {
  return useMemo(
    () =>
      StyleSheet.create({
        cell: { flexGrow: 1, flexBasis: 180, minWidth: 0 },
        item: { gap: space.sm, paddingBottom: space.lg, borderBottomWidth: 1, borderBottomColor: color.line },
        group: { borderWidth: 1, borderColor: color.line, borderRadius: radius.md, overflow: 'hidden', backgroundColor: color.surface },
        groupHead: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: space.lg, paddingVertical: 8 },
      }),
    [color],
  );
}
