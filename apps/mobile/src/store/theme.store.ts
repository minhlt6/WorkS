import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

export type ThemeMode = 'LIGHT' | 'DARK' | 'LOW_LIGHT_SEA';

export interface ColorPalette {
  ink: string;
  inkSoft: string;
  inkMuted: string;
  line: string;
  lineStrong: string;
  canvas: string;
  surface: string;
  sunken: string;
  primary: string;
  primaryHover: string;
  primaryDeep: string;
  shoal: string;
  shoalLine: string;
  urgent: string;
  urgentBg: string;
  ok: string;
  okBg: string;
  sand: string;
  sandBg: string;
  danger: string;
  dangerBg: string;
  onDark: string;
}

export type ThemePalette = ColorPalette;

export const THEME_STORAGE_KEY = 'crewlink_theme_mode_v1';

export const THEME_PALETTES: Record<ThemeMode, ColorPalette> = {
  /** Sáng ban ngày — Hải đồ Admiralty chuẩn */
  LIGHT: {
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
  },
  /** Tối trong cabin — Nền xanh đen sâu, độ tương phản cao */
  DARK: {
    ink: '#E6EEF6',
    inkSoft: '#B4C5D6',
    inkMuted: '#889EB3',
    line: '#233446',
    lineStrong: '#354C63',
    canvas: '#0B141E',
    surface: '#12202E',
    sunken: '#192B3D',
    primary: '#2D82D6',
    primaryHover: '#3E93E6',
    primaryDeep: '#081829',
    shoal: '#17324C',
    shoalLine: '#2A547D',
    urgent: '#FF8D5C',
    urgentBg: '#3A1F15',
    ok: '#4AD295',
    okBg: '#123325',
    sand: '#F2C14E',
    sandBg: '#352910',
    danger: '#FF7B73',
    dangerBg: '#3B1819',
    onDark: '#FFFFFF',
  },
  /** Ánh sáng thấp trên biển (Ca trực đêm / Buồng lái) — Khử tia xanh chói mắt, tông hổ phách ấm */
  LOW_LIGHT_SEA: {
    ink: '#F2C7A2',
    inkSoft: '#CFA17C',
    inkMuted: '#A57B5B',
    line: '#3A241C',
    lineStrong: '#56362A',
    canvas: '#120B09',
    surface: '#1B110E',
    sunken: '#261813',
    primary: '#C45525',
    primaryHover: '#D66330',
    primaryDeep: '#26110A',
    shoal: '#331B12',
    shoalLine: '#5D3221',
    urgent: '#E8853D',
    urgentBg: '#381D0E',
    ok: '#8FBF7A',
    okBg: '#1D2918',
    sand: '#E2AC4B',
    sandBg: '#33250F',
    danger: '#E56B61',
    dangerBg: '#381615',
    onDark: '#FFF0E0',
  },
};

function isValidThemeMode(raw: string | null | undefined): raw is ThemeMode {
  return raw === 'LIGHT' || raw === 'DARK' || raw === 'LOW_LIGHT_SEA';
}

function readStoredThemeSync(): ThemeMode {
  if (Platform.OS === 'web') {
    try {
      const raw = globalThis.localStorage?.getItem(THEME_STORAGE_KEY);
      if (isValidThemeMode(raw)) return raw;
    } catch {
      // Ignore storage access errors
    }
  }
  return 'LIGHT';
}

function applyWebDocumentTheme(mode: ThemeMode) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const palette = THEME_PALETTES[mode];
  if (document.documentElement) {
    document.documentElement.dataset.theme = mode.toLowerCase();
    document.documentElement.style.colorScheme = mode === 'LIGHT' ? 'light' : 'dark';
    document.documentElement.style.backgroundColor = palette.canvas;
  }
  if (document.body) {
    document.body.style.backgroundColor = palette.canvas;
    document.body.style.color = palette.ink;
  }
}

interface ThemeState {
  mode: ThemeMode;
  palette: ColorPalette;
  isHydrated: boolean;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  cycleThemeMode: () => Promise<void>;
  hydrateTheme: () => Promise<void>;
}

const initialMode = readStoredThemeSync();
applyWebDocumentTheme(initialMode);

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: initialMode,
  palette: THEME_PALETTES[initialMode],
  isHydrated: Platform.OS === 'web',

  setThemeMode: async (mode) => {
    const palette = THEME_PALETTES[mode];
    applyWebDocumentTheme(mode);
    set({ mode, palette });
    if (Platform.OS === 'web') {
      try {
        globalThis.localStorage?.setItem(THEME_STORAGE_KEY, mode);
      } catch {
        // Ignore storage errors
      }
      return;
    }
    try {
      await SecureStore.setItemAsync(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore SecureStore errors
    }
  },

  cycleThemeMode: async () => {
    const current = get().mode;
    const next: ThemeMode =
      current === 'LIGHT' ? 'DARK' : current === 'DARK' ? 'LOW_LIGHT_SEA' : 'LIGHT';
    await get().setThemeMode(next);
  },

  hydrateTheme: async () => {
    if (Platform.OS === 'web') {
      const mode = readStoredThemeSync();
      applyWebDocumentTheme(mode);
      set({ mode, palette: THEME_PALETTES[mode], isHydrated: true });
      return;
    }
    try {
      const raw = await SecureStore.getItemAsync(THEME_STORAGE_KEY);
      const mode = isValidThemeMode(raw) ? raw : 'LIGHT';
      set({ mode, palette: THEME_PALETTES[mode], isHydrated: true });
    } catch {
      set({ isHydrated: true });
    }
  },
}));
