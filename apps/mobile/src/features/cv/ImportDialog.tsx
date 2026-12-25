import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import {
  localizeExtractedCvFields,
  type AppLanguage,
  type SeafarerCvDocument,
} from '@crewlink/maritime-constants';
import type { ExtractCvDocumentResponseDto } from '@crewlink/shared-types';
import { api } from '../../services/api-client';
import { useI18n } from '../../store/language.store';
import { useSeafarerStore } from '../../store/seafarer.store';
import { Button, clean, Dialog, Field, Input, Notice, Row, T } from '../../ui';

const MAX_CHARS = 12000;

const PICKER_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'application/json',
  'text/plain',
  'text/markdown',
  'text/html',
  'text/csv',
  '*/*',
];

const RESTORED_BACKUP_COPY: Record<AppLanguage, string> = {
  vi: 'Đã khôi phục thành công bản sao lưu CV từ tệp "{name}"!',
  en: 'Successfully restored your CV backup from "{name}"!',
  zh: '已成功从“{name}”恢复海员简历备份！',
  ja: '「{name}」から CV バックアップを復元しました！',
  ko: '"{name}" 파일에서 이력서 백업을 성공적으로 복원했습니다!',
};

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const CHUNK_SIZE = 0x8000;
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
    const sub = bytes.subarray(offset, offset + CHUNK_SIZE);
    for (let i = 0; i < sub.length; i += 1) {
      binary += String.fromCharCode(sub[i]!);
    }
  }
  if (typeof globalThis.btoa === 'function') {
    return globalThis.btoa(binary);
  }
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < binary.length; i += 3) {
    const c1 = binary.charCodeAt(i);
    const hasC2 = i + 1 < binary.length;
    const hasC3 = i + 2 < binary.length;
    const c2 = hasC2 ? binary.charCodeAt(i + 1) : 0;
    const c3 = hasC3 ? binary.charCodeAt(i + 2) : 0;
    out += chars[c1 >> 2];
    out += chars[((c1 & 3) << 4) | (c2 >> 4)];
    out += hasC2 ? chars[((c2 & 15) << 2) | (c3 >> 6)] : '=';
    out += hasC3 ? chars[c3 & 63] : '=';
  }
  return out;
}

function base64ToUtf8(base64: string): string {
  if (typeof globalThis.atob === 'function') {
    const binary = globalThis.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder('utf-8').decode(bytes);
    }
    return binary;
  }
  return '';
}

function stripHtmlTags(rawHtml: string): string {
  return rawHtml
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|li|tr|h1|h2|h3|h4|h5|h6|br|section|header)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function looksLikeCrewLinkCvBackup(obj: Record<string, unknown>): boolean {
  return (
    typeof obj.cvTitle === 'string' ||
    typeof obj.layoutStyle === 'string' ||
    Array.isArray(obj.experiences) ||
    Array.isArray(obj.certificates) ||
    (typeof obj.fullName === 'string' && typeof obj.rankCode === 'string')
  );
}

function extractLocalTextFallback(
  fileName: string,
  rawUtf8: string,
): ExtractCvDocumentResponseDto | null {
  const lower = fileName.toLowerCase();
  const isJson = lower.endsWith('.json');
  const isHtml = lower.endsWith('.html') || lower.endsWith('.htm');
  const isPlainText =
    lower.endsWith('.txt') || lower.endsWith('.md') || lower.endsWith('.csv');

  if (!isJson && !isHtml && !isPlainText) {
    return null;
  }

  if (isJson) {
    try {
      const parsed: unknown = JSON.parse(rawUtf8);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const record = parsed as Record<string, unknown>;
        const nestedDoc =
          record.cvDocument &&
          typeof record.cvDocument === 'object' &&
          !Array.isArray(record.cvDocument)
            ? (record.cvDocument as Record<string, unknown>)
            : record;

        if (looksLikeCrewLinkCvBackup(nestedDoc)) {
          return {
            fileName,
            format: 'JSON',
            extractedText: '',
            charCount: rawUtf8.length,
            isImageScan: false,
            restoredCvDocument: nestedDoc,
          };
        }
      }
    } catch {
      // Fall back to plain text below
    }
  }

  const cleaned = (isHtml ? stripHtmlTags(rawUtf8) : rawUtf8)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]+/g, ' ')
    .trim();

  return {
    fileName,
    format: isJson ? 'JSON' : 'TEXT',
    extractedText: cleaned,
    charCount: cleaned.length,
    isImageScan: cleaned.length < 15,
    restoredCvDocument: null,
  };
}

function restoreCvBackupIntoStore(rawDoc: Record<string, unknown>): void {
  const store = useSeafarerStore.getState();
  const existing =
    store.savedCvs.find((c) => c.id === store.activeCvId) ?? store.savedCvs[0] ?? null;

  const target =
    existing ??
    store.createCvFromPreset({
      templateId: 'deck-officer-intl',
      emptyContentSkeleton: true,
      clearExperiences: true,
      autoFillPersonal: false,
    });

  const patch = rawDoc as Partial<SeafarerCvDocument>;

  store.updateCvDocument(target.id, (prev) => ({
    ...prev,
    ...(typeof patch.cvTitle === 'string' && patch.cvTitle.trim()
      ? { cvTitle: patch.cvTitle.trim() }
      : {}),
    ...(typeof patch.layoutStyle === 'string' ? { layoutStyle: patch.layoutStyle } : {}),
    ...(typeof patch.themeColor === 'string' ? { themeColor: patch.themeColor } : {}),
    ...(typeof patch.docLanguage === 'string' ? { docLanguage: patch.docLanguage } : {}),
    ...(patch.sourceTemplateId !== undefined
      ? { sourceTemplateId: patch.sourceTemplateId }
      : {}),
    ...(Array.isArray(patch.sectionOrder) && patch.sectionOrder.length > 0
      ? { sectionOrder: patch.sectionOrder }
      : {}),
    ...(Array.isArray(patch.hiddenSections) ? { hiddenSections: patch.hiddenSections } : {}),
    ...(Array.isArray(patch.hiddenPersonalFields)
      ? { hiddenPersonalFields: patch.hiddenPersonalFields }
      : {}),
    ...(Array.isArray(patch.customPersonalFields)
      ? { customPersonalFields: patch.customPersonalFields }
      : {}),
    ...(Array.isArray(patch.customSections) ? { customSections: patch.customSections } : {}),
    ...(typeof patch.avatarInitialsOrUrl === 'string'
      ? { avatarInitialsOrUrl: patch.avatarInitialsOrUrl }
      : {}),
    ...(typeof patch.fullName === 'string' ? { fullName: patch.fullName } : {}),
    ...(typeof patch.targetPositionTitle === 'string'
      ? { targetPositionTitle: patch.targetPositionTitle }
      : {}),
    ...(typeof patch.rankCode === 'string' && patch.rankCode
      ? { rankCode: patch.rankCode }
      : {}),
    ...(typeof patch.certificateGradeText === 'string'
      ? { certificateGradeText: patch.certificateGradeText }
      : {}),
    ...(typeof patch.phone === 'string' ? { phone: patch.phone } : {}),
    ...(typeof patch.email === 'string' ? { email: patch.email } : {}),
    ...(typeof patch.dateOfBirth === 'string' ? { dateOfBirth: patch.dateOfBirth } : {}),
    ...(typeof patch.addressText === 'string' ? { addressText: patch.addressText } : {}),
    ...(typeof patch.seamanBookNumber === 'string'
      ? { seamanBookNumber: patch.seamanBookNumber }
      : {}),
    ...(typeof patch.passportNumber === 'string'
      ? { passportNumber: patch.passportNumber }
      : {}),
    ...(typeof patch.availabilityText === 'string'
      ? { availabilityText: patch.availabilityText }
      : {}),
    ...(typeof patch.readyToJoinDate === 'string'
      ? { readyToJoinDate: patch.readyToJoinDate }
      : {}),
    ...(typeof patch.expectedSalaryText === 'string'
      ? { expectedSalaryText: patch.expectedSalaryText }
      : {}),
    ...(typeof patch.expectedSalaryMin === 'number'
      ? { expectedSalaryMin: patch.expectedSalaryMin }
      : {}),
    ...(patch.expectedCurrency === 'USD' || patch.expectedCurrency === 'VND'
      ? { expectedCurrency: patch.expectedCurrency }
      : {}),
    ...(typeof patch.summaryText === 'string' ? { summaryText: patch.summaryText } : {}),
    ...(Array.isArray(patch.experiences) ? { experiences: patch.experiences } : {}),
    ...(Array.isArray(patch.certificates) ? { certificates: patch.certificates } : {}),
    ...(Array.isArray(patch.educations) ? { educations: patch.educations } : {}),
    ...(Array.isArray(patch.skills) ? { skills: patch.skills } : {}),
    ...(Array.isArray(patch.references) ? { references: patch.references } : {}),
  }));

  store.setActiveCv(target.id);
}

export function ImportDialog({
  visible,
  onClose,
  onDone,
}: {
  visible: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const { language, cvDict, fmt } = useI18n();
  const t = cvDict.importModal;
  const importText = useSeafarerStore((s) => s.importRawInfoToActiveCv);
  const pullVault = useSeafarerStore((s) => s.pullVaultDataIntoActiveCv);
  const hasCv = useSeafarerStore((s) => s.savedCvs.length > 0);
  const certs = useSeafarerStore((s) => s.certificates.length);
  const trips = useSeafarerStore((s) => s.seaServices.length);

  const [text, setText] = useState('');
  const [hint, setHint] = useState<string | null>(null);
  const [hintTone, setHintTone] = useState<'primary' | 'ok' | 'sand' | 'danger'>('primary');
  const [readingFile, setReadingFile] = useState(false);
  const [restoredBackup, setRestoredBackup] = useState(false);
  const [result, setResult] = useState<{ fields: string[]; count: number } | null>(null);

  useEffect(() => {
    if (!visible) return;
    setText('');
    setHint(null);
    setHintTone('primary');
    setReadingFile(false);
    setRestoredBackup(false);
    setResult(null);
  }, [visible]);

  const chooseFile = async () => {
    setReadingFile(true);
    setRestoredBackup(false);
    setResult(null);

    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: PICKER_MIME_TYPES,
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (picked.canceled || !picked.assets?.[0]) {
        return;
      }

      const asset = picked.assets[0];
      const fileName = asset.name || 'cv-document.txt';
      let contentBase64 = '';
      let rawBuffer: ArrayBuffer | null = null;

      if (Platform.OS === 'web') {
        if (asset.file) {
          rawBuffer = await asset.file.arrayBuffer();
        } else {
          const fetched = await fetch(asset.uri);
          rawBuffer = await fetched.arrayBuffer();
        }
        contentBase64 = uint8ArrayToBase64(new Uint8Array(rawBuffer));
      } else {
        contentBase64 = await FileSystem.readAsStringAsync(asset.uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
      }

      let res: ExtractCvDocumentResponseDto;
      try {
        res = await api.vault.extractCvDocument({
          fileName,
          mimeType: asset.mimeType ?? undefined,
          contentBase64,
        });
      } catch (apiErr) {
        let localUtf8 = '';
        if (Platform.OS === 'web' && rawBuffer && typeof TextDecoder !== 'undefined') {
          localUtf8 = new TextDecoder('utf-8').decode(new Uint8Array(rawBuffer));
        } else if (Platform.OS !== 'web') {
          localUtf8 = await FileSystem.readAsStringAsync(asset.uri, {
            encoding: FileSystem.EncodingType.UTF8,
          }).catch(() => base64ToUtf8(contentBase64));
        } else {
          localUtf8 = base64ToUtf8(contentBase64);
        }

        const fallback = localUtf8 ? extractLocalTextFallback(fileName, localUtf8) : null;
        if (!fallback) {
          throw apiErr;
        }
        res = fallback;
      }

      if (
        res.restoredCvDocument &&
        typeof res.restoredCvDocument === 'object' &&
        !Array.isArray(res.restoredCvDocument)
      ) {
        restoreCvBackupIntoStore(res.restoredCvDocument);
        setRestoredBackup(true);
        setHintTone('ok');
        setHint(
          fmt(RESTORED_BACKUP_COPY[language] ?? RESTORED_BACKUP_COPY.vi, {
            name: fileName,
          }),
        );
        return;
      }

      if (res.isImageScan) {
        setHintTone('sand');
        setHint(fmt(t.scannedFileHint, { name: fileName }));
        return;
      }

      const cleanedText = (res.extractedText ?? '').slice(0, MAX_CHARS);
      if (cleanedText.trim().length < 15) {
        setHintTone('sand');
        setHint(fmt(t.scannedFileHint, { name: fileName }));
        return;
      }

      setText(cleanedText);
      setHintTone('ok');
      setHint(fmt(t.fileReadSuccessHint, { name: fileName }));
    } catch (err) {
      setHintTone('danger');
      setHint(err instanceof Error ? err.message : cvDict.network.serverErrorFallback);
    } finally {
      setReadingFile(false);
    }
  };

  const run = () => {
    const r = importText(text);
    setHint(null);
    setRestoredBackup(false);
    setResult({
      fields: localizeExtractedCvFields(r.extractedFieldsVi, language),
      count: r.matchedCount,
    });
  };

  return (
    <Dialog
      visible={visible}
      title={t.title}
      onClose={onClose}
      footer={
        restoredBackup || (result && result.count > 0) ? (
          <Button label={clean(t.viewCvNowBtn)} onPress={onDone} />
        ) : (
          <Button
            disabled={text.trim().length < 5 || readingFile}
            label={clean(t.analyzeAndFillBtn)}
            onPress={run}
          />
        )
      }
    >
      {hint && <Notice tone={hintTone}>{clean(hint)}</Notice>}
      {result &&
        (result.count > 0 ? (
          <Notice tone="ok" title={fmt(clean(t.parsedSuccessTitle), { count: result.count })}>
            <View>
              {result.fields.map((f) => (
                <T key={f} variant="small">
                  {f}
                </T>
              ))}
            </View>
          </Notice>
        ) : (
          <Notice tone="sand">{t.parsedEmptyTitle}</Notice>
        ))}
      <Row wrap>
        <Button
          kind="secondary"
          icon="upload"
          loading={readingFile}
          label={t.chooseFileBtn}
          onPress={() => void chooseFile()}
        />
        {hasCv && certs + trips > 0 && (
          <Button
            kind="secondary"
            icon="shield"
            label={fmt(clean(t.pullFromVaultBtn), { certs })}
            onPress={() => {
              pullVault();
              setHintTone('ok');
              setHint(fmt(clean(t.vaultSyncedLine), { certs, trips }));
            }}
          />
        )}
      </Row>
      <Field label={clean(t.section2Title.replace(/^\d+\.\s*/, ''))} hint={t.section2Helper}>
        <Input
          multiline
          accessibilityLabel={t.section2Title}
          style={{ minHeight: 200 }}
          value={text}
          onChangeText={setText}
          placeholder={t.pastePlaceholder}
        />
      </Field>
    </Dialog>
  );
}
