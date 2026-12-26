import { View } from 'react-native';
import {
  CV_LAYOUT_DEFINITIONS,
  CV_THEME_PALETTES,
  localizeCvLayout,
  localizeCvThemeName,
  type CvDocumentLanguage,
  type CvLayoutStyle,
  type CvThemeColorCode,
} from '@crewlink/maritime-constants';
import { useI18n } from '../../store/language.store';
import { Field, Icon, radius, Row, Segmented, Select, space, T, Tap, useCopy, useTheme } from '../../ui';

export interface CvDesign {
  layoutStyle: CvLayoutStyle;
  themeColor: CvThemeColorCode;
  docLanguage: CvDocumentLanguage;
}

export function DesignControls({
  value,
  onChange,
}: {
  value: CvDesign;
  onChange: (patch: Partial<CvDesign>) => void;
}) {
  const { color } = useTheme();
  const { language, cvDict } = useI18n();
  const c = useCopy();
  const layouts = CV_LAYOUT_DEFINITIONS.map((l) => ({ id: l.id, ...localizeCvLayout(l, language) }));
  return (
    <View style={{ gap: space.lg }}>
      <Field label={c('layout')} hint={layouts.find((l) => l.id === value.layoutStyle)?.subtitle}>
        <Select
          label={c('layout')}
          value={value.layoutStyle}
          options={layouts.map((l) => ({ value: l.id, label: l.name }))}
          onChange={(id) => onChange({ layoutStyle: id as CvLayoutStyle })}
        />
      </Field>
      <Field label={c('accent')}>
        <Row wrap>
          {Object.values(CV_THEME_PALETTES).map((p) => {
            const on = p.code === value.themeColor;
            return (
              <Tap
                key={p.code}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={localizeCvThemeName(p.code, language)}
                onPress={() => onChange({ themeColor: p.code })}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: radius.md,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 2,
                  borderColor: on ? color.primary : 'transparent',
                }}
              >
                <View
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 5,
                    backgroundColor: p.primary,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {on && <Icon name="check" size={15} tone="onDark" />}
                </View>
              </Tap>
            );
          })}
        </Row>
        <T variant="small" tone="inkMuted">
          {localizeCvThemeName(value.themeColor, language)}
        </T>
      </Field>
      <Field label={c('headingLanguage')}>
        <Segmented
          full
          value={value.docLanguage}
          onChange={(docLanguage) => onChange({ docLanguage })}
          items={[
            { key: 'VI', label: cvDict.studio.docLangNative },
            { key: 'EN', label: cvDict.studio.docLangEn },
            { key: 'BILINGUAL', label: cvDict.studio.docLangBilingual },
          ]}
        />
      </Field>
    </View>
  );
}
