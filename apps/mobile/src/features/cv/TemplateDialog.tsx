import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  createCvDocumentFromLayoutOption,
  CV_LAYOUT_CATEGORIES,
  CV_LAYOUT_OPTIONS,
  CV_PERSONAL_FIELD_DEFINITIONS,
  DEFAULT_CV_SECTION_ORDER,
  getLocalizedCvSectionLabels,
  localizeCvLayoutCategory,
  localizeCvLayoutOption,
  localizePersonalFieldDef,
  localizeQuickSectionPreset,
  QUICK_CUSTOM_SECTION_PRESETS,
  type CvLayoutCategory,
  type CvLayoutOption,
  type CvPersonalFieldKey,
  type CvSectionKey,
} from '@crewlink/maritime-constants';
import { useI18n } from '../../store/language.store';
import { useSeafarerStore } from '../../store/seafarer.store';
import { bp, Button, Checkbox, Chip, clean, Dialog, radius, Row, sentenceCase, space, T, Tap, useCopy, useTheme } from '../../ui';
import { blankSectionFromPreset, newId } from './blankSection';
import { CvPreview } from './CvPreview';
import { DesignControls, type CvDesign } from './DesignControls';

interface Setup extends CvDesign {
  hiddenSections: CvSectionKey[];
  hiddenPersonalFields: CvPersonalFieldKey[];
  extraIds: string[];
}

const setupOf = (o: CvLayoutOption): Setup => ({
  layoutStyle: o.layoutStyle,
  themeColor: o.themeColor,
  docLanguage: o.docLanguage,
  hiddenSections: [...o.defaultHiddenSections],
  hiddenPersonalFields: [...o.defaultHiddenPersonalFields],
  extraIds: [...(o.defaultCustomSectionPresetIds ?? [])],
});

const toggle = <V,>(list: V[], item: V) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
const EXTRA_PRESETS = QUICK_CUSTOM_SECTION_PRESETS.filter((p) => p.id !== 'preset-sec-blank');

/** Hai bước: chọn mẫu, rồi bật/tắt mục và xem tờ CV trước khi tạo. */
export function TemplateDialog({
  visible,
  initialTemplateId,
  onClose,
  onCreated,
}: {
  visible: boolean;
  initialTemplateId?: string | null;
  onClose: () => void;
  onCreated: (cvTitle: string) => void;
}) {
  const wide = useWindowDimensions().width >= bp.desktop;
  const { language, cvDict } = useI18n();
  const { color } = useTheme();
  const c = useCopy();
  const g = cvDict.galleryModal;
  const s = useSeafarerStore();
  const [category, setCategory] = useState<CvLayoutCategory>('ALL');
  const [option, setOption] = useState<CvLayoutOption | null>(null);
  const [setup, setSetup] = useState<Setup>(() => setupOf(CV_LAYOUT_OPTIONS[0]!));

  const styles = useMemo(
    () =>
      StyleSheet.create({
        option: {
          flexGrow: 1,
          flexBasis: 270,
          gap: 6,
          padding: space.lg,
          borderWidth: 1,
          borderColor: color.line,
          borderRadius: radius.lg,
          justifyContent: 'flex-start',
        },
      }),
    [color.line],
  );

  const open = (o: CvLayoutOption) => {
    setOption(o);
    setSetup(setupOf(o));
  };

  useEffect(() => {
    if (!visible) return;
    const preset = CV_LAYOUT_OPTIONS.find((o) => o.id === initialTemplateId);
    if (preset) open(preset);
    else setOption(null);
  }, [visible, initialTemplateId]);

  const preview = useMemo(() => {
    if (!option) return null;
    return createCvDocumentFromLayoutOption(option.id, {
      id: 'preview',
      ...setup,
      customPersonalFields: [],
      customSections: [],
      rankCode: s.currentRankCode || undefined,
      certificateGradeText: s.certificateGradeVi,
      fullName: s.fullName,
      phone: s.phone,
      email: s.email,
      dateOfBirth: s.dateOfBirth,
      addressText: s.homeCityVi,
      seamanBookNumber: s.seamanBookNumber,
      passportNumber: s.passportNumber,
      readyToJoinDate: s.readyToJoinDate,
      expectedSalaryMin: s.expectedSalaryMin,
      expectedCurrency: s.expectedCurrency,
      summaryText: s.bio,
    });
  }, [option, s, setup]);

  const create = () => {
    if (!option) return;
    const { extraIds, ...design } = setup;
    const created = s.createCvFromPreset({
      templateId: option.id,
      ...design,
      customPersonalFields: (option.defaultCustomPersonalFieldLabels ?? []).map((label) => ({
        id: newId('cf'),
        label,
        value: '',
      })),
      customSections: extraIds.map(blankSectionFromPreset),
      emptyContentSkeleton: true,
      clearExperiences: true,
      autoFillPersonal: true,
      replaceActive: false,
    });
    onCreated(created.cvTitle);
  };

  const sectionLabels = getLocalizedCvSectionLabels('VI', language);
  const options = CV_LAYOUT_OPTIONS.filter((o) => category === 'ALL' || o.category === category);

  return (
    <Dialog
      visible={visible}
      title={option ? localizeCvLayoutOption(option, language).headline : c('cvTemplates')}
      sub={option ? localizeCvLayoutOption(option, language).suitableFor : undefined}
      onClose={onClose}
      width={option ? 1080 : 940}
      toolbar={
        option ? undefined : (
          <Row wrap>
            {CV_LAYOUT_CATEGORIES.map((cat) => (
              <Chip
                key={cat.id}
                label={localizeCvLayoutCategory(cat.id, language)}
                selected={category === cat.id}
                onPress={() => setCategory(cat.id)}
              />
            ))}
          </Row>
        )
      }
      footer={
        option ? (
          <>
            <Button kind="ghost" icon="arrow-left" label={clean(g.footerViewOtherSamplesBtn)} onPress={() => setOption(null)} />
            <Button label={c('createCv')} onPress={create} />
          </>
        ) : undefined
      }
    >
      {!option ? (
        <Row wrap gap={space.md} style={{ alignItems: 'stretch' }}>
          {options.map((o) => {
            const loc = localizeCvLayoutOption(o, language);
            return (
              <Tap
                key={o.id}
                onPress={() => open(o)}
                style={({ hovered }) => [styles.option, hovered && { borderColor: color.primary }]}
              >
                <T variant="h3">{clean(loc.headline)}</T>
                <T variant="small" tone="inkSoft">
                  {clean(loc.description)}
                </T>
                {loc.trimmedByDefault ? (
                  <T variant="small" tone="inkMuted">
                    {clean(loc.trimmedByDefault)}
                  </T>
                ) : null}
              </Tap>
            );
          })}
        </Row>
      ) : (
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: space.xl }}>
          <View style={[{ gap: space.xl }, wide && { width: 330 }]}>
            <DesignControls value={setup} onChange={(patch) => setSetup((x) => ({ ...x, ...patch }))} />
            <View>
              <T variant="h3" style={{ marginBottom: 6 }}>
                {c('sectionsAndOrder')}
              </T>
              {DEFAULT_CV_SECTION_ORDER.map((key) => (
                <Checkbox
                  key={key}
                  label={sentenceCase(sectionLabels[key])}
                  checked={!setup.hiddenSections.includes(key)}
                  onToggle={() => setSetup((x) => ({ ...x, hiddenSections: toggle(x.hiddenSections, key) }))}
                />
              ))}
              {EXTRA_PRESETS.map((p) => (
                <Checkbox
                  key={p.id}
                  label={sentenceCase(localizeQuickSectionPreset(p, language).title)}
                  checked={setup.extraIds.includes(p.id)}
                  onToggle={() => setSetup((x) => ({ ...x, extraIds: toggle(x.extraIds, p.id) }))}
                />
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
                  checked={!setup.hiddenPersonalFields.includes(def.key)}
                  onToggle={() =>
                    setSetup((x) => ({ ...x, hiddenPersonalFields: toggle(x.hiddenPersonalFields, def.key) }))
                  }
                />
              ))}
            </View>
          </View>
          <View style={wide ? { flex: 1 } : undefined}>{preview && <CvPreview cv={preview} />}</View>
        </View>
      )}
    </Dialog>
  );
}
