import { useEffect } from 'react';
import { Platform } from 'react-native';
import { router, Slot } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import { BeVietnamPro_400Regular } from '@expo-google-fonts/be-vietnam-pro/400Regular';
import { BeVietnamPro_500Medium } from '@expo-google-fonts/be-vietnam-pro/500Medium';
import { BeVietnamPro_600SemiBold } from '@expo-google-fonts/be-vietnam-pro/600SemiBold';
import { BeVietnamPro_700Bold } from '@expo-google-fonts/be-vietnam-pro/700Bold';
import { QueryClientProvider } from '@tanstack/react-query';
import { AppShell } from '../src/features/shell/AppShell';
import { checkAppAndOtaUpdates } from '../src/services/ota-updater';
import { queryClient } from '../src/services/query-client';
import { useAuthStore } from '../src/store/auth.store';
import { useLanguageStore } from '../src/store/language.store';
import { useNetworkModeStore } from '../src/store/network-mode.store';
import { useSeafarerStore } from '../src/store/seafarer.store';
import { useThemeStore } from '../src/store/theme.store';
import { useTheme } from '../src/ui';

export default function RootLayout() {
  const { isDark } = useTheme();
  const [fontsLoaded, fontError] = useFonts({
    ...Feather.font,
    BeVietnamPro_400Regular,
    BeVietnamPro_500Medium,
    BeVietnamPro_600SemiBold,
    BeVietnamPro_700Bold,
  });

  useEffect(() => {
    void (async () => {
      await Promise.all([
        useThemeStore.getState().hydrateTheme(),
        useNetworkModeStore.getState().hydrateNetworkMode(),
        useLanguageStore.getState().hydrateLanguage(),
        useAuthStore.getState().hydrate(),
      ]);
      const user = useAuthStore.getState().user;
      if (user?.role === 'SEAFARER') void useSeafarerStore.getState().loadVault(user.id);
      void checkAppAndOtaUpdates();
    })();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let receivedSub: Notifications.EventSubscription | null = null;
    let responseSub: Notifications.EventSubscription | null = null;
    try {
      receivedSub = Notifications.addNotificationReceivedListener(() => {
        void queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
        void queryClient.invalidateQueries({ queryKey: ['notifications-all'] });
      });
      responseSub = Notifications.addNotificationResponseReceivedListener(() => {
        if (useAuthStore.getState().user) {
          router.push('/notifications' as never);
        }
      });
    } catch {
      // Ignore in unsupported environments
    }
    return () => {
      receivedSub?.remove();
      responseSub?.remove();
    };
  }, []);

  // Trên web chữ hiện ngay bằng font dự phòng; trên điện thoại phải chờ font sẵn sàng.
  if (Platform.OS !== 'web' && !fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AppShell>
          <Slot />
        </AppShell>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
