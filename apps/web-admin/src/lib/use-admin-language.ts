'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  type AppLanguage,
  DEFAULT_LANGUAGE,
  getLanguageOption,
  getUiDictionary,
  isSupportedLanguage,
  LANGUAGE_STORAGE_KEY,
} from '@crewlink/maritime-constants';

export function useAdminLanguage() {
  const [language, setLanguage] = useState<AppLanguage>(DEFAULT_LANGUAGE);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isSupportedLanguage(stored)) setLanguage(stored);
    } catch {
      // Trình duyệt chặn storage: dùng ngôn ngữ mặc định.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = getLanguageOption(language).htmlLang;
  }, [language]);

  const selectLanguage = useCallback((next: AppLanguage) => {
    setLanguage(next);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // Không lưu được thì chỉ áp dụng cho phiên này.
    }
  }, []);

  return { language, selectLanguage, dict: getUiDictionary(language) };
}
