import type { AuthUserDto } from '@crewlink/shared-types';

const ACCESS_TOKEN_KEY = 'crewlink_access_token';
const REFRESH_TOKEN_KEY = 'crewlink_refresh_token';
const USER_PROFILE_KEY = 'crewlink_auth_user';

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  user: AuthUserDto;
}

// In-memory session cache synced via saveSecureSession / clearSecureSession
let cachedSession: StoredSession | null | undefined = undefined;

export function getCachedSecureSession(): StoredSession | null | undefined {
  return cachedSession;
}

export async function saveSecureSession(session: StoredSession): Promise<void> {
  cachedSession = session;
  globalThis.localStorage?.setItem(ACCESS_TOKEN_KEY, session.accessToken);
  globalThis.localStorage?.setItem(REFRESH_TOKEN_KEY, session.refreshToken);
  globalThis.localStorage?.setItem(USER_PROFILE_KEY, JSON.stringify(session.user));
}

export async function loadSecureSession(): Promise<StoredSession | null> {
  if (cachedSession !== undefined) {
    return cachedSession;
  }

  const accessToken = globalThis.localStorage?.getItem(ACCESS_TOKEN_KEY) ?? null;
  const refreshToken = globalThis.localStorage?.getItem(REFRESH_TOKEN_KEY) ?? null;
  const rawUser = globalThis.localStorage?.getItem(USER_PROFILE_KEY) ?? null;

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
  globalThis.localStorage?.removeItem(ACCESS_TOKEN_KEY);
  globalThis.localStorage?.removeItem(REFRESH_TOKEN_KEY);
  globalThis.localStorage?.removeItem(USER_PROFILE_KEY);
}
