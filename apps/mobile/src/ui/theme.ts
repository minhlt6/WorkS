import { Platform, useWindowDimensions, type TextStyle, type ViewStyle } from 'react-native';
import {
  THEME_PALETTES,
  useThemeStore,
  type ColorPalette,
  type ThemeMode,
} from '../store/theme.store';

export { THEME_PALETTES, useThemeStore, type ColorPalette, type ThemeMode };

/**
 * Bảng màu động 3 chế độ (Sáng hải đồ Admiralty / Tối cabin / Ánh sáng thấp ca đêm trên biển).
 * Đối tượng `color` đọc trực tiếp từ palette đang kích hoạt qua getter, đồng thời các component
 * đăng ký `useTheme()` để tự động render lại tức thì khi chuyển chế độ mà không cần tải lại trang.
 */
const liveColor = {} as Record<keyof ColorPalette, string>;
for (const key of Object.keys(THEME_PALETTES.LIGHT) as (keyof ColorPalette)[]) {
  Object.defineProperty(liveColor, key, {
    enumerable: true,
    configurable: false,
    get() {
      return useThemeStore.getState().palette[key];
    },
  });
}

export const color: ColorPalette = liveColor;

export function getThemeElevation(mode: ThemeMode = useThemeStore.getState().mode): ViewStyle {
  const isDark = mode !== 'LIGHT';
  if (Platform.OS === 'web') {
    return {
      boxShadow: isDark
        ? '0 14px 36px rgba(0, 0, 0, 0.52)'
        : '0 12px 32px rgba(15, 31, 46, 0.16)',
    } as ViewStyle;
  }
  return {
    elevation: 8,
    shadowColor: isDark ? '#000000' : '#0F1F2E',
    shadowOpacity: isDark ? 0.42 : 0.16,
    shadowRadius: 20,
  };
}

export function useTheme() {
  const mode = useThemeStore((s) => s.mode);
  const palette = useThemeStore((s) => s.palette);
  const setThemeMode = useThemeStore((s) => s.setThemeMode);
  const cycleThemeMode = useThemeStore((s) => s.cycleThemeMode);
  return {
    mode,
    color: palette,
    isDark: mode !== 'LIGHT',
    isLowLightSea: mode === 'LOW_LIGHT_SEA',
    elevation: getThemeElevation(mode),
    setThemeMode,
    cycleThemeMode,
  };
}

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
