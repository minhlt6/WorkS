import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';
import { BRAND_CONFIG } from '@crewlink/maritime-constants';
import type { AppVersionPolicyResponse } from '@crewlink/shared-types';
import { useNetworkModeStore } from '../store/network-mode.store';
import { apiRequest } from './api-client';

export interface OtaCheckOutcome {
  status:
    | 'DEV_MODE'
    | 'REQUIRES_NATIVE_UPGRADE'
    | 'OTA_DOWNLOADED_READY'
    | 'DEFERRED_AT_SEA'
    | 'UP_TO_DATE'
    | 'OFFLINE_OR_SKIPPED';
  messageVi: string;
  storeOrApkUrl?: string | null;
}

export interface CheckOtaOptions {
  /** Bỏ qua chặn Chế độ Mạng Biển khi quản trị viên hoặc người dùng chủ động bấm tải thủ công */
  forceDownloadEvenAtSea?: boolean;
}

/**
 * Kiểm tra song song:
 * 1) Chính sách phiên bản Native tối thiểu từ Backend (gói JSON siêu nhẹ < 1KB).
 * 2) Gói cập nhật OTA ngầm qua expo-updates — TỰ ĐỘNG TẠM HOÃN tải gói bundle khi bật Chế độ Mạng Biển
 *    để không ngốn dung lượng VSAT / Starlink tính cước theo MB của thuyền viên.
 */
export async function checkAppAndOtaUpdates(options?: CheckOtaOptions): Promise<OtaCheckOutcome> {
  const nativeVersion = Constants.expoConfig?.version ?? BRAND_CONFIG.defaultNativeVersion;
  const platform = Platform.OS === 'ios' ? 'ios' : 'android';
  const netState = useNetworkModeStore.getState();

  if (netState.atSeaMode && !options?.forceDownloadEvenAtSea) {
    netState.setOtaDeferredByAtSea(true);
    return {
      status: 'DEFERRED_AT_SEA',
      messageVi:
        'Đã tạm hoãn tự tải bản cập nhật OTA để tiết kiệm dung lượng mạng vệ tinh trên tàu (Chế độ Mạng Biển đang BẬT).',
    };
  }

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
    netState.setOtaDeferredByAtSea(false);
    return {
      status: 'DEV_MODE',
      messageVi: `Đang chạy chế độ phát triển (Runtime ${Updates.runtimeVersion ?? nativeVersion}). Khi đóng gói APK/IPA độc lập, OTA sẽ tự kích hoạt.`,
    };
  }

  try {
    const update = await Updates.checkForUpdateAsync();
    if (update.isAvailable) {
      if (useNetworkModeStore.getState().atSeaMode && !options?.forceDownloadEvenAtSea) {
        useNetworkModeStore.getState().setOtaDeferredByAtSea(true);
        return {
          status: 'DEFERRED_AT_SEA',
          messageVi:
            'Phát hiện có bản cập nhật OTA mới nhưng đã tạm hoãn tải xuống để tiết kiệm data vệ tinh (Chế độ Mạng Biển).',
        };
      }
      await Updates.fetchUpdateAsync();
      useNetworkModeStore.getState().setOtaDeferredByAtSea(false);
      return {
        status: 'OTA_DOWNLOADED_READY',
        messageVi: 'Đã tải xong bản cập nhật tính năng mới (OTA). Khởi động lại nhanh để áp dụng!',
      };
    }
    useNetworkModeStore.getState().setOtaDeferredByAtSea(false);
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
