import Constants from 'expo-constants';
import { BRAND_CONFIG } from '@crewlink/maritime-constants';
import type { AppVersionPolicyResponse } from '@crewlink/shared-types';
import { useNetworkModeStore } from '../store/network-mode.store';
import { apiRequest } from './api-client';
import type { CheckOtaOptions, OtaCheckOutcome } from './ota-updater';

export type { CheckOtaOptions, OtaCheckOutcome };

export async function checkAppAndOtaUpdates(options?: CheckOtaOptions): Promise<OtaCheckOutcome> {
  const nativeVersion = Constants.expoConfig?.version ?? BRAND_CONFIG.defaultNativeVersion;
  const netState = useNetworkModeStore.getState();

  if (netState.atSeaMode && !options?.forceDownloadEvenAtSea) {
    netState.setOtaDeferredByAtSea(true);
    return {
      status: 'DEFERRED_AT_SEA',
      messageVi:
        'Đã tạm hoãn kiểm tra & tự tải bản cập nhật OTA để tiết kiệm data vệ tinh trên tàu (Chế độ Mạng Biển đang BẬT).',
    };
  }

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

    netState.setOtaDeferredByAtSea(false);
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
