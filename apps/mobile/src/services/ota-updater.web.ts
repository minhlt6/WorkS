import Constants from 'expo-constants';
import { BRAND_CONFIG } from '@crewlink/maritime-constants';
import type { AppVersionPolicyResponse } from '@crewlink/shared-types';
import { apiRequest } from './api-client';

export interface OtaCheckOutcome {
  status:
    | 'DEV_MODE'
    | 'REQUIRES_NATIVE_UPGRADE'
    | 'OTA_DOWNLOADED_READY'
    | 'UP_TO_DATE'
    | 'OFFLINE_OR_SKIPPED';
  messageVi: string;
  storeOrApkUrl?: string | null;
}

export async function checkAppAndOtaUpdates(): Promise<OtaCheckOutcome> {
  const nativeVersion = Constants.expoConfig?.version ?? BRAND_CONFIG.defaultNativeVersion;

  try {
    const policy = await apiRequest<AppVersionPolicyResponse>(
      `/system/app-version?platform=android&currentNativeVersion=${encodeURIComponent(nativeVersion)}`,
    );

    if (policy.requiresStoreUpgrade) {
      return {
        status: 'REQUIRES_NATIVE_UPGRADE',
        messageVi: `Phiên bản cài đặt (${nativeVersion}) cần nâng cấp lên bản ${policy.minNativeVersion}.`,
        storeOrApkUrl: policy.storeOrApkUrl,
      };
    }

    return {
      status: 'UP_TO_DATE',
      messageVi: `Kết nối Backend API thành công! Phiên bản Native ${nativeVersion} hợp lệ (Kênh OTA: ${policy.otaChannel}). Trên bản cài APK/IPA độc lập, expo-updates sẽ tự tải gói vá ngầm mà không cần tải lại App.`,
    };
  } catch {
    return {
      status: 'OFFLINE_OR_SKIPPED',
      messageVi: 'Đang ở chế độ Offline (mất sóng), ứng dụng tiếp tục dùng dữ liệu lưu trên máy.',
    };
  }
}

export async function reloadToApplyOtaUpdate(): Promise<void> {
  globalThis.location?.reload();
}
