import { useMemo, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../store/language.store';
import { IconButton, Row, T } from './primitives';
import { bp, radius, space, useTheme } from './theme';

/** Hộp thoại dùng chung: giữa màn hình trên máy tính, tấm trượt sát đáy trên điện thoại. */
export function Dialog({
  visible,
  title,
  sub,
  onClose,
  children,
  toolbar,
  footer,
  width = 640,
  padded = true,
}: {
  visible: boolean;
  title: string;
  sub?: string;
  onClose: () => void;
  children: ReactNode;
  toolbar?: ReactNode;
  footer?: ReactNode;
  width?: number;
  padded?: boolean;
}) {
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { dict } = useI18n();
  const { color, elevation, isDark } = useTheme();
  const sheet = win.width < bp.tablet;
  const padH = sheet ? space.lg : space.xl;

  const styles = useMemo(
    () =>
      StyleSheet.create({
        root: { flex: 1, alignItems: 'center', justifyContent: 'center' },
        scrim: { backgroundColor: isDark ? 'rgba(0,0,0,0.82)' : 'rgba(15,31,46,0.52)' },
        panel: {
          backgroundColor: color.surface,
          borderRadius: radius.lg,
          borderWidth: isDark ? 1 : 0,
          borderColor: color.line,
          overflow: 'hidden',
          opacity: 1,
        },
        head: {
          paddingHorizontal: space.xl,
          paddingVertical: space.lg,
          borderBottomWidth: 1,
          borderBottomColor: color.line,
        },
        toolbar: {
          paddingHorizontal: space.xl,
          paddingVertical: space.md,
          borderBottomWidth: 1,
          borderBottomColor: color.line,
        },
        foot: {
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: space.sm,
          paddingHorizontal: space.xl,
          paddingVertical: space.md,
          borderTopWidth: 1,
          borderTopColor: color.line,
        },
      }),
    [color, isDark],
  );

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType={Platform.OS === 'web' ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      <View style={[styles.root, sheet ? { justifyContent: 'flex-end' } : { padding: space.lg }]}>
        <Pressable
          accessibilityLabel={dict.header.close}
          tabIndex={-1}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, styles.scrim]}
        />
        <View
          role="dialog"
          aria-modal
          aria-label={title}
          style={[
            styles.panel,
            { backgroundColor: color.surface, borderColor: color.line },
            elevation,
            sheet
              ? {
                  width: '100%',
                  maxHeight: win.height * 0.92,
                  borderBottomLeftRadius: 0,
                  borderBottomRightRadius: 0,
                  paddingBottom: insets.bottom,
                }
              : { width: '100%', maxWidth: width, maxHeight: win.height - 48 },
          ]}
        >
          <Row style={[styles.head, { paddingHorizontal: padH }]} gap={space.md}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <T variant="h2">{title}</T>
              {sub ? (
                <T variant="small" tone="inkMuted">
                  {sub}
                </T>
              ) : null}
            </View>
            <IconButton icon="x" label={dict.header.close} onPress={onClose} />
          </Row>
          {toolbar ? (
            <View style={[styles.toolbar, { paddingHorizontal: padH }]}>{toolbar}</View>
          ) : null}
          <ScrollView
            style={{ flexShrink: 1 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={
              padded
                ? { padding: sheet ? space.lg : space.xl, gap: sheet ? space.lg : space.xl }
                : undefined
            }
          >
            {children}
          </ScrollView>
          {footer ? <View style={[styles.foot, { paddingHorizontal: padH }]}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}
