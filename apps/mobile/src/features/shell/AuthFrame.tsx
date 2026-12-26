import { useMemo, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { BRAND_CONFIG } from '@crewlink/maritime-constants';
import { useI18n } from '../../store/language.store';
import { bp, Icon, Row, space, T, useCopy, useTheme, type IconName } from '../../ui';

const CONTOURS = [260, 420, 580, 760, 960];

/** Khung đăng nhập/đăng ký: biểu mẫu bên phải, giới thiệu trên nền đường đẳng sâu hải đồ bên trái. */
export function AuthFrame({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const c = useCopy();
  const { dict } = useI18n();
  const { color } = useTheme();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        aside: {
          flex: 1,
          justifyContent: 'center',
          paddingHorizontal: 64,
          backgroundColor: color.primaryDeep,
          overflow: 'hidden',
        },
        contour: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(183,211,232,0.2)' },
        formWrap: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
      }),
    [color],
  );

  const points: { icon: IconName; text: string }[] = [
    { icon: 'check-square', text: c('authPitch1') },
    { icon: 'file-text', text: c('authPitch2') },
    { icon: 'wifi-off', text: c('authPitch3') },
  ];
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      {width >= bp.desktop && (
        <View style={styles.aside}>
          {CONTOURS.map((size) => (
            <View
              key={size}
              style={[
                styles.contour,
                { width: size, height: size * 0.82, borderRadius: size, right: -size * 0.32, bottom: -size * 0.3 },
              ]}
            />
          ))}
          <View style={{ gap: space.xxl, maxWidth: 440 }}>
            <View style={{ gap: space.md }}>
              <T variant="display" tone="onDark">
                {BRAND_CONFIG.appName}
              </T>
              <T variant="h2" weight={400} style={{ color: color.shoalLine }}>
                {dict.header.brandSub}
              </T>
            </View>
            <View style={{ gap: space.lg }}>
              {points.map((p) => (
                <Row key={p.icon} gap={space.md}>
                  <Icon name={p.icon} size={18} tone="shoalLine" />
                  <T tone="onDark" style={{ flex: 1 }}>
                    {p.text}
                  </T>
                </Row>
              ))}
            </View>
          </View>
        </View>
      )}
      <ScrollView
        style={{ flex: 1, minWidth: 0, backgroundColor: color.surface }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.formWrap,
          width < bp.compact && { padding: space.lg },
        ]}
      >
        <View style={{ width: '100%', minWidth: 0, maxWidth: 420, gap: space.xl }}>{children}</View>
      </ScrollView>
    </View>
  );
}
