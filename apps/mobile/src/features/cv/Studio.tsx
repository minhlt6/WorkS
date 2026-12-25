import { useEffect, useState } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import {
  localizeCvDocumentForDisplay,
  type AppLanguage,
  type SeafarerCvDocument,
} from '@crewlink/maritime-constants';
import { useI18n } from '../../store/language.store';
import { useSeafarerStore } from '../../store/seafarer.store';
import { bp, Button, Card, clean, Field, Input, Row, Segmented, Select, space, useCopy } from '../../ui';
import { CvContentEditor, CvStructureEditor } from './CvEditor';
import { CvPreview } from './CvPreview';
import { DesignControls } from './DesignControls';
import { backupCvJson, printCv } from './exportCv';

type Pane = 'CONTENT' | 'DESIGN' | 'PREVIEW';

const SHARED_PDF_NOTICE: Record<AppLanguage, string> = {
  vi: '✓ Đã tạo file PDF CV chuẩn A4 và mở bảng Chia sẻ / Lưu tệp trên thiết bị!',
  en: '✓ Generated A4 CV PDF and opened the system Share / Save sheet!',
  zh: '✓ 已生成 A4 简历 PDF 并打开系统分享/保存面板！',
  ja: '✓ A4 履歴書 PDF を生成し、共有・保存シートを開きました！',
  ko: '✓ A4 이력서 PDF를 생성하여 공유/저장 시트를 열었습니다!',
};

const SHARED_JSON_NOTICE: Record<AppLanguage, string> = {
  vi: '✓ Đã xuất file sao lưu CV (.json) — bạn có thể chia sẻ hoặc lưu lại để khôi phục bất cứ lúc nào!',
  en: '✓ Exported CV backup (.json) — share or save it to re-import anytime!',
  zh: '✓ 已导出简历备份（.json）— 可随时保存并在智能导入中恢复！',
  ja: '✓ CV バックアップ（.json）を書き出しました — いつでも再インポートできます！',
  ko: '✓ 이력서 백업(.json)을 내보냈습니다 — 언제든지 다시 가져올 수 있습니다!',
};

export function Studio({
  cv,
  startInPreview,
  onNotice,
  onImport,
}: {
  cv: SeafarerCvDocument;
  startInPreview: boolean;
  onNotice: (text: string) => void;
  onImport: () => void;
}) {
  const wide = useWindowDimensions().width >= bp.desktop;
  const { language, cvDict, fmt } = useI18n();
  const st = cvDict.studio;
  const c = useCopy();
  const savedCvs = useSeafarerStore((s) => s.savedCvs);
  const setActiveCv = useSeafarerStore((s) => s.setActiveCv);
  const updateCvDocument = useSeafarerStore((s) => s.updateCvDocument);
  const commitSaveCv = useSeafarerStore((s) => s.commitSaveCv);
  const [pane, setPane] = useState<Pane>(startInPreview ? 'PREVIEW' : 'CONTENT');
  const [saving, setSaving] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [backingUp, setBackingUp] = useState(false);

  useEffect(() => setPane(startInPreview ? 'PREVIEW' : 'CONTENT'), [startInPreview]);

  const update = (fn: (prev: SeafarerCvDocument) => SeafarerCvDocument) => updateCvDocument(cv.id, fn);
  const titleOf = (d: SeafarerCvDocument) => localizeCvDocumentForDisplay(d, language).cvTitle;

  const save = async (setAsDefault?: boolean) => {
    setSaving(true);
    try {
      const result = await commitSaveCv(cv.id, { setAsDefault });
      onNotice(fmt(result === 'SERVER' ? st.noticeSavedServer : st.noticeSavedOffline, { title: titleOf(cv) }));
    } finally {
      setSaving(false);
    }
  };

  const print = async () => {
    setPrinting(true);
    try {
      const r = await printCv(cv, language);
      onNotice(
        r === 'PRINTED'
          ? st.noticePrintOpened
          : r === 'DOWNLOADED'
            ? st.noticeHtmlDownloaded
            : (SHARED_PDF_NOTICE[language] ?? SHARED_PDF_NOTICE.vi),
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : st.noticePrintWebOnly);
    } finally {
      setPrinting(false);
    }
  };

  const exportJson = async () => {
    setBackingUp(true);
    try {
      const ok = await backupCvJson(cv);
      if (!ok) {
        onNotice(st.noticeJsonWebOnly);
        return;
      }
      onNotice(
        Platform.OS === 'web'
          ? st.noticeJsonDownloaded
          : (SHARED_JSON_NOTICE[language] ?? SHARED_JSON_NOTICE.vi),
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : st.noticeJsonWebOnly);
    } finally {
      setBackingUp(false);
    }
  };

  // Màn rộng luôn thấy tờ CV bên cạnh; màn hẹp xem qua tab "Xem trước".
  const editPane = wide && pane === 'PREVIEW' && !startInPreview ? 'CONTENT' : pane;
  const showEditor = editPane !== 'PREVIEW';

  return (
    <View style={{ gap: space.lg }}>
      <Card style={{ padding: space.lg }}>
        <Row wrap gap={space.md} style={{ alignItems: 'flex-end' }}>
          {savedCvs.length > 1 && (
            <Field label={clean(st.switchCvLabel).replace(/:$/, '')} style={{ flexGrow: 1, flexBasis: 220 }}>
              <Select
                label={st.switchCvLabel}
                value={cv.id}
                onChange={setActiveCv}
                options={savedCvs.map((d) => ({ value: d.id, label: titleOf(d) }))}
              />
            </Field>
          )}
          <Field label={st.openCvTitleLabel.replace(/:$/, '')} style={{ flexGrow: 2, flexBasis: 260 }}>
            <Input
              accessibilityLabel={st.openCvTitleLabel}
              value={cv.cvTitle}
              onChangeText={(cvTitle) => update((prev) => ({ ...prev, cvTitle }))}
              placeholder={st.cvTitlePlaceholder}
            />
          </Field>
          <Button icon="save" loading={saving} label={clean(st.saveCvBtn)} onPress={() => void save()} />
        </Row>
        <Row wrap>
          <Button
            kind="secondary"
            size="sm"
            icon="printer"
            loading={printing}
            label={c('print')}
            onPress={() => void print()}
          />
          <Button kind="secondary" size="sm" icon="upload" label={c('importCv')} onPress={onImport} />
          <Button
            kind="secondary"
            size="sm"
            icon="download"
            loading={backingUp}
            label={c('exportJson')}
            onPress={() => void exportJson()}
          />
          {!cv.isDefaultForApply && (
            <Button kind="ghost" size="sm" icon="star" label={clean(st.setPrimaryBtn)} onPress={() => void save(true)} />
          )}
        </Row>
      </Card>

      <Segmented
        value={editPane}
        onChange={setPane}
        items={[
          { key: 'CONTENT', label: c('studioContent') },
          { key: 'DESIGN', label: c('studioDesign') },
          ...(!wide || startInPreview ? [{ key: 'PREVIEW' as const, label: c('studioPreview') }] : []),
        ]}
      />

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: space.xl, alignItems: 'flex-start' }}>
        {showEditor && (
          <View style={wide ? { flex: 1, minWidth: 0 } : { width: '100%' }}>
            {editPane === 'CONTENT' ? (
              <CvContentEditor cv={cv} update={update} />
            ) : (
              <Card>
                <DesignControls value={cv} onChange={(patch) => update((prev) => ({ ...prev, ...patch }))} />
                <CvStructureEditor cv={cv} update={update} />
              </Card>
            )}
          </View>
        )}
        {(wide || !showEditor) && (
          <View style={wide && showEditor ? { flex: 1.15, minWidth: 0 } : { width: '100%' }}>
            <CvPreview cv={cv} />
          </View>
        )}
      </View>
    </View>
  );
}
