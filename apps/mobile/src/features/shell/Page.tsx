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
  const wide = useWindowDimensions().width >= bp.tablet;
  return (
    <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
      <View
        style={{
          width: '100%',
          maxWidth,
          alignSelf: 'center',
          paddingHorizontal: wide ? space.xl : space.lg,
          paddingTop: wide ? space.xxl : space.xl,
          paddingBottom: 64,
          gap: space.xl,
        }}
      >
        {title ? (
          <Row wrap gap={space.lg} style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 280, gap: 4 }}>
              <T variant="h1">{title}</T>
              {sub ? (
                <T tone="inkMuted" style={{ maxWidth: 680 }}>
                  {sub}
                </T>
              ) : null}
            </View>
            {action}
          </Row>
        ) : null}
        {children}
      </View>
    </ScrollView>
  );
}
