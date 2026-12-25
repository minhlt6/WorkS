import type { Config } from 'tailwindcss';

// Cùng bảng màu với apps/mobile/src/ui/theme.ts
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0F1F2E', soft: '#43566A', muted: '#5E7083' },
        line: { DEFAULT: '#DCE3EA', strong: '#BCC8D4' },
        canvas: '#F4F6F8',
        sunken: '#EDF1F5',
        primary: { DEFAULT: '#0B4F8A', hover: '#093F6E', deep: '#0A2C4A' },
        shoal: { DEFAULT: '#E4EFF8', line: '#B7D3E8' },
        urgent: { DEFAULT: '#B8400F', bg: '#FDEEE6' },
        ok: { DEFAULT: '#176B49', bg: '#E5F3EC' },
        sand: { DEFAULT: '#7A5307', bg: '#FBF2DC' },
        danger: { DEFAULT: '#B3261E', bg: '#FCEBEA' },
      },
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', '"Segoe UI"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
