import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { AuthUserDto } from '@crewlink/shared-types';

const ACCESS_TOKEN_KEY = 'crewlink_access_token';
const REFRESH_TOKEN_KEY = 'crewlink_refresh_token';
const USER_PROFILE_KEY = 'crewlink_auth_user';

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  user: AuthUserDto;
}

// In-memory session cache to avoid reading SecureStore/localStorage + JSON.parse on every API call
let cachedSession: StoredSession | null | undefined = undefined;

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return globalThis.localStorage?.getItem(key) ?? null;
  }
  return SecureStore.getItemAsync(key);
}

async function removeItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export function getCachedSecureSession(): StoredSession | null | undefined {
  return cachedSession;
}

export async function saveSecureSession(session: StoredSession): Promise<void> {
  cachedSession = session;
  await Promise.all([
    setItem(ACCESS_TOKEN_KEY, session.accessToken),
    setItem(REFRESH_TOKEN_KEY, session.refreshToken),
    setItem(USER_PROFILE_KEY, JSON.stringify(session.user)),
  ]);
}

export async function loadSecureSession(): Promise<StoredSession | null> {
  if (cachedSession !== undefined) {
    return cachedSession;
  }

  const [accessToken, refreshToken, rawUser] = await Promise.all([
    getItem(ACCESS_TOKEN_KEY),
    getItem(REFRESH_TOKEN_KEY),
    getItem(USER_PROFILE_KEY),
  ]);

  if (!accessToken || !refreshToken || !rawUser) {
    cachedSession = null;
    return null;
  }

  try {
    const user = JSON.parse(rawUser) as AuthUserDto;
    cachedSession = { accessToken, refreshToken, user };
    return cachedSession;
  } catch {
    cachedSession = null;
    return null;
  }
}

export async function clearSecureSession(): Promise<void> {
  cachedSession = null;
  await Promise.all([
    removeItem(ACCESS_TOKEN_KEY),
    removeItem(REFRESH_TOKEN_KEY),
    removeItem(USER_PROFILE_KEY),
  ]);
}
