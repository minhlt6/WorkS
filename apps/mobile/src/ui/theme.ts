import { Platform, useWindowDimensions, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Bảng màu lấy từ hải đồ: xanh Admiralty cho thao tác chính, xanh nước nông cho vùng đang chọn,
 * vàng cát cho lưu ý. Màu cam phao cứu sinh chỉ dùng cho việc gấp (thay ca, hết hạn gần).
 */
export const color = {
  ink: '#0F1F2E',
  inkSoft: '#43566A',
  inkMuted: '#5E7083',
  line: '#DCE3EA',
  lineStrong: '#BCC8D4',
  canvas: '#F4F6F8',
  surface: '#FFFFFF',
  sunken: '#EDF1F5',

  primary: '#0B4F8A',
  primaryHover: '#093F6E',
  primaryDeep: '#0A2C4A',
  shoal: '#E4EFF8',
  shoalLine: '#B7D3E8',

  urgent: '#B8400F',
  urgentBg: '#FDEEE6',
  ok: '#176B49',
  okBg: '#E5F3EC',
  sand: '#7A5307',
  sandBg: '#FBF2DC',
  danger: '#B3261E',
  dangerBg: '#FCEBEA',
  onDark: '#FFFFFF',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 6, md: 8, lg: 12, pill: 999 } as const;

export const bp = { compact: 480, tablet: 720, desktop: 1024 } as const;

export function useScreenSize() {
  const { width, height } = useWindowDimensions();
  return {
    width,
    height,
    compact: width < bp.compact,
    tablet: width >= bp.tablet,
    desktop: width >= bp.desktop,
  };
}

export type Weight = 400 | 500 | 600 | 700;

const FACES: Record<Weight, string> = {
  400: 'BeVietnamPro_400Regular',
  500: 'BeVietnamPro_500Medium',
  600: 'BeVietnamPro_600SemiBold',
  700: 'BeVietnamPro_700Bold',
};

/** Be Vietnam Pro không có chữ CJK, nên tiếng Trung/Nhật/Hàn dùng font hệ thống với đúng độ đậm. */
export function fontFor(weight: Weight, language: string): TextStyle {
  if (language === 'zh' || language === 'ja' || language === 'ko') {
    return { fontWeight: String(weight) as TextStyle['fontWeight'] };
  }
  return {
    fontFamily: Platform.OS === 'web' ? `${FACES[weight]}, system-ui, sans-serif` : FACES[weight],
  };
}

export const elevation: ViewStyle =
  Platform.OS === 'web'
    ? ({ boxShadow: '0 12px 32px rgba(15,31,46,0.16)' } as ViewStyle)
    : { elevation: 8, shadowColor: '#0F1F2E', shadowOpacity: 0.16, shadowRadius: 20 };
