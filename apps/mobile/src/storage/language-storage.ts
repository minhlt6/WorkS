import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {
  AppLanguage,
  isSupportedLanguage,
  LANGUAGE_STORAGE_KEY,
} from '@crewlink/maritime-constants';

export function readStoredLanguageSync(): AppLanguage | null {
  if (Platform.OS === 'web') {
    const raw = globalThis.localStorage?.getItem(LANGUAGE_STORAGE_KEY);
    return isSupportedLanguage(raw) ? raw : null;
  }
  return null;
}

export async function loadStoredLanguage(): Promise<AppLanguage | null> {
  if (Platform.OS === 'web') {
    return readStoredLanguageSync();
  }
  try {
    const raw = await SecureStore.getItemAsync(LANGUAGE_STORAGE_KEY);
    return isSupportedLanguage(raw) ? raw : null;
  } catch {
    return null;
  }
}

export async function saveStoredLanguage(lang: AppLanguage): Promise<void> {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(LANGUAGE_STORAGE_KEY, lang);
    return;
  }
  try {
    await SecureStore.setItemAsync(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore secure store errors in restricted environments
  }
}
