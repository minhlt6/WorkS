import type { ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { bp, Row, space, T } from '../../ui';

/** Trang cuộn dọc với tiêu đề; dùng cho mọi màn hình trừ sàn việc hai khung. */
export function Page({
  title,
  sub,
  action,
  children,
  maxWidth = 1180,
}: {
  title?: string;
  sub?: string;
  action?: ReactNode;
  children: ReactNode;
  maxWidth?: number;
}) {
  const { width } = useWindowDimensions();
  const compact = width < bp.compact;
  const wide = width >= bp.tablet;
  return (
    <ScrollView style={{ flex: 1, width: '100%' }} keyboardShouldPersistTaps="handled">
      <View
        style={{
          width: '100%',
          minWidth: 0,
          maxWidth,
          alignSelf: 'center',
          paddingHorizontal: compact ? space.md : wide ? space.xl : space.lg,
          paddingTop: compact ? space.lg : wide ? space.xxl : space.xl,
          paddingBottom: compact ? 44 : 64,
          gap: compact ? space.lg : space.xl,
        }}
      >
        {title ? (
          <Row wrap gap={space.md} style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0, gap: 4 }}>
              <T variant="h1">{title}</T>
              {sub ? (
                <T tone="inkMuted" style={{ maxWidth: 680 }}>
                  {sub}
                </T>
              ) : null}
            </View>
            {action ? <View style={{ maxWidth: '100%', flexShrink: 1 }}>{action}</View> : null}
          </Row>
        ) : null}
        {children}
      </View>
    </ScrollView>
  );
}
