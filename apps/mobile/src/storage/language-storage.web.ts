import {
  AppLanguage,
  isSupportedLanguage,
  LANGUAGE_STORAGE_KEY,
} from '@crewlink/maritime-constants';

export function readStoredLanguageSync(): AppLanguage | null {
  try {
    const raw = globalThis.localStorage?.getItem(LANGUAGE_STORAGE_KEY);
    return isSupportedLanguage(raw) ? raw : null;
  } catch {
    return null;
  }
}

export async function loadStoredLanguage(): Promise<AppLanguage | null> {
  return readStoredLanguageSync();
}

export async function saveStoredLanguage(lang: AppLanguage): Promise<void> {
  try {
    globalThis.localStorage?.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota / private mode errors
  }
}
