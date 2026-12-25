import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';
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

/**
 * Kiểm tra song song:
 * 1) Chính sách phiên bản Native tối thiểu từ Backend (khi có thay đổi thư viện phần cứng).
 * 2) Gói cập nhật OTA ngầm qua expo-updates (cập nhật tính năng/UI mới mà không cần tải lại file cài đặt).
 */
export async function checkAppAndOtaUpdates(): Promise<OtaCheckOutcome> {
  const nativeVersion = Constants.expoConfig?.version ?? BRAND_CONFIG.defaultNativeVersion;
  const platform = Platform.OS === 'ios' ? 'ios' : 'android';

  try {
    const policy = await apiRequest<AppVersionPolicyResponse>(
      `/system/app-version?platform=${platform}&currentNativeVersion=${encodeURIComponent(nativeVersion)}`,
    );

    if (policy.requiresStoreUpgrade) {
      return {
        status: 'REQUIRES_NATIVE_UPGRADE',
        messageVi: `Phiên bản cài đặt hiện tại (${nativeVersion}) cần nâng cấp lên bản ${policy.minNativeVersion}.`,
        storeOrApkUrl: policy.storeOrApkUrl,
      };
    }
  } catch {
    // Đang đi biển mất mạng -> bỏ qua bước kiểm tra mạng, giữ nguyên trải nghiệm Offline
  }

  if (__DEV__ || !Updates.isEnabled) {
    return {
      status: 'DEV_MODE',
      messageVi: `Đang chạy chế độ phát triển (Runtime ${Updates.runtimeVersion ?? nativeVersion}). Khi đóng gói APK/IPA độc lập, OTA sẽ tự kích hoạt.`,
    };
  }

  try {
    const update = await Updates.checkForUpdateAsync();
    if (update.isAvailable) {
      await Updates.fetchUpdateAsync();
      return {
        status: 'OTA_DOWNLOADED_READY',
        messageVi: 'Đã tải xong bản cập nhật tính năng mới (OTA). Khởi động lại nhanh để áp dụng!',
      };
    }
    return {
      status: 'UP_TO_DATE',
      messageVi: 'Ứng dụng đang ở phiên bản mới nhất.',
    };
  } catch {
    return {
      status: 'OFFLINE_OR_SKIPPED',
      messageVi: 'Không thể kiểm tra bản cập nhật khi sóng yếu, tiếp tục sử dụng dữ liệu trên máy.',
    };
  }
}

export async function reloadToApplyOtaUpdate(): Promise<void> {
  if (!__DEV__ && Updates.isEnabled) {
    await Updates.reloadAsync();
  }
}
