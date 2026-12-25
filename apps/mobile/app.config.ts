import type { ConfigContext, ExpoConfig } from 'expo/config';
import { BRAND_CONFIG } from '@crewlink/maritime-constants';

/**
 * Cấu hình đóng gói App độc lập (APK / AAB / IPA) kèm cơ chế cập nhật OTA không cần tải lại (expo-updates).
 * Giai đoạn đầu dùng EAS Update; khi mở rộng quy mô chỉ cần trỏ EXPO_PUBLIC_CUSTOM_OTA_URL về NestJS + R2 riêng.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const customOtaUrl = process.env.EXPO_PUBLIC_CUSTOM_OTA_URL;
  const easProjectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;

  return {
    ...config,
    name: BRAND_CONFIG.appName,
    slug: 'crewlink-vn',
    version: BRAND_CONFIG.defaultNativeVersion,
    orientation: 'portrait',
    scheme: BRAND_CONFIG.urlScheme,
    userInterfaceStyle: 'light',
    newArchEnabled: true,
    runtimeVersion: {
      policy: 'appVersion',
    },
    updates: {
      enabled: true,
      checkAutomatically: 'ON_LOAD',
      fallbackToCacheTimeout: 0,
      ...(customOtaUrl
        ? { url: customOtaUrl }
        : easProjectId
          ? { url: `https://u.expo.dev/${easProjectId}` }
          : {}),
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: BRAND_CONFIG.bundleId,
      infoPlist: {
        NSCameraUsageDescription:
          'Ứng dụng cần quyền Máy ảnh để chụp Sổ thuyền viên và các chứng chỉ STCW lưu vào Ví giấy tờ riêng tư.',
      },
    },
    android: {
      package: BRAND_CONFIG.bundleId,
      permissions: ['CAMERA', 'INTERNET', 'ACCESS_NETWORK_STATE'],
    },
    plugins: [
      'expo-router',
      'expo-secure-store',
      'expo-sqlite',
      'expo-notifications',
      'expo-image-picker',
      'expo-document-picker',
    ],
    experiments: {
      typedRoutes: true,
    },
    extra: {
      apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1',
      ...(easProjectId ? { eas: { projectId: easProjectId } } : {}),
    },
  };
};
