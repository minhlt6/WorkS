import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import type { AppLanguage } from '@crewlink/maritime-constants';
import { MAX_STORAGE_UPLOAD_BYTES } from '@crewlink/shared-types';
import { useLanguageStore } from '../store/language.store';
import type { PickedUploadFile } from './api-client';

const PICKER_ERRORS: Record<
  'cameraPerm' | 'galleryPerm' | 'sizeLimit' | 'unsupportedFormat',
  Record<AppLanguage, string>
> = {
  cameraPerm: {
    vi: 'Cần cấp quyền Máy ảnh để chụp tài liệu',
    en: 'Camera permission is required to take a photo',
    zh: '需要相机权限才能拍照上传',
    ja: '撮影にはカメラの権限が必要です',
    ko: '사진 촬영을 위해 카메라 권한이 필요합니다',
  },
  galleryPerm: {
    vi: 'Cần cấp quyền Thư viện ảnh để chọn bản scan',
    en: 'Photo library permission is required to pick an image',
    zh: '需要相册权限才能选择扫描件',
    ja: '画像を選択するにはフォトライブラリの権限が必要です',
    ko: '이미지를 선택하려면 사진 보관함 권한이 필요합니다',
  },
  sizeLimit: {
    vi: 'Dung lượng tệp vượt quá giới hạn 10 MB',
    en: 'File size exceeds the 10 MB limit',
    zh: '文件大小超过 10 MB 限制',
    ja: 'ファイルサイズが 10 MB の上限を超えています',
    ko: '파일 크기가 10 MB 제한을 초과했습니다',
  },
  unsupportedFormat: {
    vi: 'Chỉ hỗ trợ định dạng PDF, JPG hoặc PNG',
    en: 'Only PDF, JPG, or PNG files are supported',
    zh: '仅支持 PDF、JPG 或 PNG 格式',
    ja: 'PDF、JPG、PNG 形式のみ対応しています',
    ko: 'PDF, JPG 또는 PNG 형식만 지원됩니다',
  },
};

function getPickerError(
  key: keyof typeof PICKER_ERRORS,
  lang?: AppLanguage,
): string {
  const activeLang = lang ?? useLanguageStore.getState().language;
  return PICKER_ERRORS[key][activeLang] ?? PICKER_ERRORS[key].vi;
}

function normalizeContentType(
  mime?: string | null,
  fileName?: string | null,
): 'application/pdf' | 'image/jpeg' | 'image/png' | null {
  const lowerMime = (mime ?? '').toLowerCase();
  if (lowerMime === 'application/pdf') return 'application/pdf';
  if (lowerMime === 'image/jpeg' || lowerMime === 'image/jpg') return 'image/jpeg';
  if (lowerMime === 'image/png') return 'image/png';

  const lowerName = (fileName ?? '').toLowerCase();
  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerName.endsWith('.png')) return 'image/png';
  return null;
}

function ensureExtension(
  rawName: string | null | undefined,
  contentType: 'application/pdf' | 'image/jpeg' | 'image/png',
): string {
  const base = (rawName?.trim() || `document_${Date.now()}`).replace(/[^a-zA-Z0-9._-]/g, '_');
  const ext =
    contentType === 'application/pdf'
      ? '.pdf'
      : contentType === 'image/png'
        ? '.png'
        : '.jpg';
  return base.toLowerCase().endsWith(ext) ||
    (contentType === 'image/jpeg' && base.toLowerCase().endsWith('.jpeg'))
    ? base
    : `${base}${ext}`;
}

export async function pickDocumentOrImage(
  mode: 'DOCUMENT' | 'GALLERY' | 'CAMERA',
  lang?: AppLanguage,
): Promise<PickedUploadFile | null> {
  if (mode === 'CAMERA') {
    if (Platform.OS !== 'web') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        throw new Error(getPickerError('cameraPerm', lang));
      }
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (res.canceled || !res.assets?.[0]) return null;
    const asset = res.assets[0];
    const contentType =
      normalizeContentType(asset.mimeType, asset.fileName ?? asset.uri) ?? 'image/jpeg';
    const blob = asset.file ?? (await (await fetch(asset.uri)).blob());
    const sizeBytes = asset.fileSize ?? blob.size;
    if (sizeBytes > MAX_STORAGE_UPLOAD_BYTES) {
      throw new Error(getPickerError('sizeLimit', lang));
    }
    return {
      fileName: ensureExtension(asset.fileName, contentType),
      contentType,
      fileSizeBytes: sizeBytes,
      blob,
      uri: asset.uri,
    };
  }

  if (mode === 'GALLERY') {
    if (Platform.OS !== 'web') {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        throw new Error(getPickerError('galleryPerm', lang));
      }
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (res.canceled || !res.assets?.[0]) return null;
    const asset = res.assets[0];
    const contentType =
      normalizeContentType(asset.mimeType, asset.fileName ?? asset.uri) ?? 'image/jpeg';
    const blob = asset.file ?? (await (await fetch(asset.uri)).blob());
    const sizeBytes = asset.fileSize ?? blob.size;
    if (sizeBytes > MAX_STORAGE_UPLOAD_BYTES) {
      throw new Error(getPickerError('sizeLimit', lang));
    }
    return {
      fileName: ensureExtension(asset.fileName, contentType),
      contentType,
      fileSizeBytes: sizeBytes,
      blob,
      uri: asset.uri,
    };
  }

  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'image/jpeg', 'image/png'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  const contentType = normalizeContentType(asset.mimeType, asset.name);
  if (!contentType) {
    throw new Error(getPickerError('unsupportedFormat', lang));
  }
  const blob = asset.file ?? (await (await fetch(asset.uri)).blob());
  const sizeBytes = asset.size ?? blob.size;
  if (sizeBytes > MAX_STORAGE_UPLOAD_BYTES) {
    throw new Error(getPickerError('sizeLimit', lang));
  }
  return {
    fileName: ensureExtension(asset.name, contentType),
    contentType,
    fileSizeBytes: sizeBytes,
    blob,
    uri: asset.uri,
  };
}
