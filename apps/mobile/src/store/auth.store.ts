import { create } from 'zustand';
import type {
  AuthSessionResponse,
  AuthUserDto,
  LoginInput,
  RegisterInput,
} from '@crewlink/shared-types';
import { api, apiRequest, registerSessionClearedListener } from '../services/api-client';
import { registerDevicePushToken, unregisterDevicePushToken } from '../services/notifications';
import { queryClient } from '../services/query-client';
import { wipePrivateOfflineVaultOnLogout } from '../storage/offline-db';
import {
  clearSecureSession,
  loadSecureSession,
  saveSecureSession,
} from '../storage/secure-session';
import { useSeafarerStore } from './seafarer.store';

interface AuthState {
  user: AuthUserDto | null;
  isHydrated: boolean;
  isSubmitting: boolean;
  hydrate: () => Promise<void>;
  refreshMe: () => Promise<AuthUserDto | null>;
  login: (input: LoginInput) => Promise<AuthUserDto>;
  register: (input: RegisterInput) => Promise<AuthUserDto>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => {
  registerSessionClearedListener(() => {
    const prevUserId = get().user?.id;
    queryClient.clear();
    useSeafarerStore.getState().resetSessionData({ wipeAllStoredRecents: true });
    void wipePrivateOfflineVaultOnLogout(prevUserId);
    set({ user: null });
  });

  return {
    user: null,
    isHydrated: false,
    isSubmitting: false,

    hydrate: async () => {
      const stored = await loadSecureSession();
      set({ user: stored?.user ?? null, isHydrated: true });
      if (stored?.user) {
        void registerDevicePushToken();
      }
    },

    refreshMe: async () => {
      try {
        const freshUser = await api.auth.me();
        const stored = await loadSecureSession();
        if (stored) {
          await saveSecureSession({ ...stored, user: freshUser });
        }
        set({ user: freshUser });
        return freshUser;
      } catch {
        return get().user;
      }
    },

    login: async (input) => {
      set({ isSubmitting: true });
      try {
        const session = await apiRequest<AuthSessionResponse>('/auth/login', {
          method: 'POST',
          body: JSON.stringify(input),
        });

        queryClient.clear();
        useSeafarerStore.getState().resetSessionData({ wipeAllStoredRecents: false });

        await saveSecureSession({
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
          user: session.user,
        });

        if (session.user.role === 'SEAFARER') {
          useSeafarerStore.getState().syncAuthIdentity(session.user);
          void useSeafarerStore.getState().loadVault(session.user.id);
        }

        void registerDevicePushToken();
        set({ user: session.user, isSubmitting: false });
        return session.user;
      } catch (err) {
        set({ isSubmitting: false });
        throw err;
      }
    },

    register: async (input) => {
      set({ isSubmitting: true });
      try {
        const session = await apiRequest<AuthSessionResponse>('/auth/register', {
          method: 'POST',
          body: JSON.stringify(input),
        });

        queryClient.clear();
        useSeafarerStore.getState().resetSessionData({ wipeAllStoredRecents: false });

        await saveSecureSession({
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
          user: session.user,
        });

        if (session.user.role === 'SEAFARER') {
          useSeafarerStore.getState().syncAuthIdentity(session.user);
          void useSeafarerStore.getState().loadVault(session.user.id);
        }

        void registerDevicePushToken();
        set({ user: session.user, isSubmitting: false });
        return session.user;
      } catch (err) {
        set({ isSubmitting: false });
        throw err;
      }
    },

    logout: async () => {
      const prevUserId = get().user?.id;
      await unregisterDevicePushToken();
      try {
        await apiRequest('/auth/logout', { method: 'POST', authenticated: true });
      } catch {
        // Allow local offline logout even when disconnected
      }
      await clearSecureSession();
      await wipePrivateOfflineVaultOnLogout(prevUserId);
      queryClient.clear();
      useSeafarerStore.getState().resetSessionData({ wipeAllStoredRecents: true });
      set({ user: null });
    },
  };
});
