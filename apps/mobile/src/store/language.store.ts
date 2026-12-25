import { create } from 'zustand';
import {
  AppLanguage,
  BRAND_CONFIG,
  DEFAULT_LANGUAGE,
  formatText,
  getCvUiDictionary,
  getExtraUiDictionary,
  getLanguageOption,
  getUiDictionary,
  SUPPORTED_LANGUAGES,
} from '@crewlink/maritime-constants';
import {
  loadStoredLanguage,
  readStoredLanguageSync,
  saveStoredLanguage,
} from '../storage/language-storage';

function syncDocumentLang(lang: AppLanguage) {
  if (typeof document !== 'undefined') {
    if (document.documentElement) {
      document.documentElement.lang = getLanguageOption(lang).htmlLang;
    }
    document.title = `${BRAND_CONFIG.appName} — ${getUiDictionary(lang).header.brandSub}`;
  }
}

interface LanguageState {
  language: AppLanguage;
  isHydrated: boolean;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  hydrateLanguage: () => Promise<void>;
}

const initialLanguage: AppLanguage = readStoredLanguageSync() ?? DEFAULT_LANGUAGE;
syncDocumentLang(initialLanguage);

export const useLanguageStore = create<LanguageState>((set) => ({
  language: initialLanguage,
  isHydrated: false,

  setLanguage: async (lang) => {
    set({ language: lang });
    syncDocumentLang(lang);
    await saveStoredLanguage(lang);
  },

  hydrateLanguage: async () => {
    const stored = await loadStoredLanguage();
    const resolved = stored ?? DEFAULT_LANGUAGE;
    syncDocumentLang(resolved);
    set({ language: resolved, isHydrated: true });
  },
}));

export function useI18n() {
  const language = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);

  return {
    language,
    setLanguage,
    dict: getUiDictionary(language),
    extra: getExtraUiDictionary(language),
    cvDict: getCvUiDictionary(language),
    fmt: formatText,
    langOption: getLanguageOption(language),
    languages: SUPPORTED_LANGUAGES,
  };
}
