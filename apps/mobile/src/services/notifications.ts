import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from './api-client';

let handlerConfigured = false;
let lastRegisteredToken: string | null = null;

export function ensureNotificationHandler(): void {
  if (handlerConfigured || Platform.OS === 'web') return;
  handlerConfigured = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
  } catch {
    // Safe fallback in unsupported environments
  }
}

function isNotificationGranted(
  perm: Notifications.NotificationPermissionsStatus,
): boolean {
  const p = perm as unknown as {
    granted?: boolean;
    status?: string;
    ios?: { status?: number };
  };
  return Boolean(p.granted || p.status === 'granted' || p.ios?.status === 2 || p.ios?.status === 3);
}

export async function registerDevicePushToken(): Promise<string | null> {
  if (Platform.OS === 'web' || !Device.isDevice) {
    return null;
  }

  ensureNotificationHandler();

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'CrewLink VN',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    const existingPerms = await Notifications.getPermissionsAsync();
    let granted = isNotificationGranted(existingPerms);
    if (!granted) {
      const requested = await Notifications.requestPermissionsAsync();
      granted = isNotificationGranted(requested);
    }
    if (!granted) {
      return null;
    }

    const projectId =
      (Constants.expoConfig?.extra?.eas?.projectId as string | undefined) ??
      Constants.easConfig?.projectId;
    const tokenRes = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );
    const expoPushToken = tokenRes.data;
    if (!expoPushToken) return null;

    await api.notifications.registerPushToken({
      expoPushToken,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
    });
    lastRegisteredToken = expoPushToken;
    return expoPushToken;
  } catch {
    // Expo Go / missing FCM/APNs projectId safely falls back to in-app notifications
    return null;
  }
}

export async function unregisterDevicePushToken(): Promise<void> {
  if (!lastRegisteredToken) return;
  const token = lastRegisteredToken;
  lastRegisteredToken = null;
  try {
    await api.notifications.removePushToken(token);
  } catch {
    // Ignore cleanup failures
  }
}
