import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {
  localizeCvDocumentForDisplay,
  renderLocalizedCvToPrintableHtml,
  type AppLanguage,
  type SeafarerCvDocument,
} from '@crewlink/maritime-constants';

function download(content: string, type: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function sanitizeFileSegment(raw: string, fallback: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9\u00C0-\u1EF9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || fallback;
}

/**
 * Web: mở bản in A4 hoặc tải file HTML nếu trình duyệt chặn cửa sổ mới.
 * Android / iOS: kết xuất PDF A4 qua expo-print và mở bảng Chia sẻ hệ thống (expo-sharing).
 */
export async function printCv(
  cv: SeafarerCvDocument,
  language: AppLanguage,
): Promise<'PRINTED' | 'DOWNLOADED' | 'SHARED_PDF'> {
  const html = renderLocalizedCvToPrintableHtml(cv, language);
  const title =
    localizeCvDocumentForDisplay(cv, language).cvTitle || cv.cvTitle || 'CrewLink_CV';
  const safeTitle = sanitizeFileSegment(title, 'CrewLink_CV');

  if (Platform.OS === 'web') {
    const win =
      typeof window !== 'undefined'
        ? window.open('', '_blank', 'width=920,height=1100')
        : null;
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      setTimeout(() => {
        win.focus();
        win.print();
      }, 250);
      return 'PRINTED';
    }
    download(html, 'text/html', `${safeTitle}.html`);
    return 'DOWNLOADED';
  }

  const { uri } = await Print.printToFileAsync({ html });
  let targetUri = uri;

  if (FileSystem.cacheDirectory) {
    const destUri = `${FileSystem.cacheDirectory}${safeTitle}.pdf`;
    if (destUri !== uri) {
      await FileSystem.deleteAsync(destUri, { idempotent: true }).catch(() => {});
      try {
        await FileSystem.moveAsync({ from: uri, to: destUri });
        targetUri = destUri;
      } catch {
        try {
          await FileSystem.copyAsync({ from: uri, to: destUri });
          targetUri = destUri;
        } catch {
          targetUri = uri;
        }
      }
    }
  }

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(targetUri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: title,
    });
  } else {
    await Print.printAsync({ uri: targetUri });
  }

  return 'SHARED_PDF';
}

export async function backupCvJson(cv: SeafarerCvDocument): Promise<boolean> {
  const jsonText = JSON.stringify(cv, null, 2);

  if (Platform.OS === 'web') {
    download(jsonText, 'application/json', `${cv.id}.crewlink-cv.json`);
    return true;
  }

  const safeId = sanitizeFileSegment(cv.id || 'crewlink-cv', 'crewlink-cv');
  const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? '';
  const fileUri = `${baseDir}${safeId}.crewlink-cv.json`;

  await FileSystem.writeAsStringAsync(fileUri, jsonText, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/json',
      UTI: 'public.json',
    });
  }

  return true;
}
