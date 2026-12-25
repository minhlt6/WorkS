export type AppLanguage = 'vi' | 'en' | 'zh' | 'ja' | 'ko';

export const DEFAULT_LANGUAGE: AppLanguage = 'vi';

export const LANGUAGE_STORAGE_KEY = 'crewlink_app_language';

export interface LanguageOption {
  code: AppLanguage;
  shortLabel: string;
  nativeName: string;
  englishName: string;
  flag: string;
  htmlLang: string;
}

export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  {
    code: 'vi',
    shortLabel: 'VI',
    nativeName: 'Tiếng Việt',
    englishName: 'Vietnamese',
    flag: '🇻🇳',
    htmlLang: 'vi',
  },
  {
    code: 'en',
    shortLabel: 'EN',
    nativeName: 'English',
    englishName: 'English',
    flag: '🇬🇧',
    htmlLang: 'en',
  },
  {
    code: 'zh',
    shortLabel: 'ZH',
    nativeName: '中文 (简体)',
    englishName: 'Chinese',
    flag: '🇨🇳',
    htmlLang: 'zh-CN',
  },
  {
    code: 'ja',
    shortLabel: 'JA',
    nativeName: '日本語',
    englishName: 'Japanese',
    flag: '🇯🇵',
    htmlLang: 'ja',
  },
  {
    code: 'ko',
    shortLabel: 'KO',
    nativeName: '한국어',
    englishName: 'Korean',
    flag: '🇰🇷',
    htmlLang: 'ko',
  },
] as const;

export function isSupportedLanguage(val: unknown): val is AppLanguage {
  return val === 'vi' || val === 'en' || val === 'zh' || val === 'ja' || val === 'ko';
}

export function getLanguageOption(lang: AppLanguage): LanguageOption {
  return SUPPORTED_LANGUAGES.find((item) => item.code === lang) ?? SUPPORTED_LANGUAGES[0]!;
}
