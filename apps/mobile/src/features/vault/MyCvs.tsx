import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  calculateProfileCompleteness,
  computeSeafarerRhythmSummary,
  CV_LAYOUT_DEFINITIONS,
  formatMaritimeSalary,
  getRankName,
  localizeCvDocumentForDisplay,
  localizeCvLayout,
  type AppLanguage,
  type SeafarerCvDocument,
} from '@crewlink/maritime-constants';
import type { SeafarerTalentDto } from '@crewlink/shared-types';
import { apiRequest } from '../../services/api-client';
import { useI18n } from '../../store/language.store';
import { useSeafarerStore } from '../../store/seafarer.store';
import type { ThemePalette } from '../../store/theme.store';
import {
  Badge,
  bp,
  Button,
  Card,
  clean,
  Dialog,
  Divider,
  Empty,
  Fact,
  IconButton,
  Meter,
  Notice,
  radius,
  Row,
  SectionTitle,
  Segmented,
  space,
  Switch,
  T,
  Tap,
  useCopy,
  useTheme,
} from '../../ui';
import { CvPreview } from '../cv/CvPreview';
import { printCv } from '../cv/exportCv';
import { ProfileDialog } from './ProfileDialog';

const SHARED_PDF_NOTICE: Record<AppLanguage, string> = {
  vi: '✓ Đã tạo file PDF CV chuẩn A4 và mở bảng Chia sẻ / Lưu tệp trên thiết bị!',
  en: '✓ Generated A4 CV PDF and opened the system Share / Save sheet!',
  zh: '✓ 已生成 A4 简历 PDF 并打开系统分享/保存面板！',
  ja: '✓ A4 履歴書 PDF を生成し、共有・保存シートを開きました！',
  ko: '✓ A4 이력서 PDF를 생성하여 공유/저장 시트를 열었습니다!',
};

export function MyCvs({
  onNotice,
  onOpenCv,
  onBlank,
  onTemplates,
  onImport,
}: {
  onNotice: (text: string) => void;
  onOpenCv: (id: string) => void;
  onBlank: () => void;
  onTemplates: () => void;
  onImport: () => void;
}) {
  const wide = useWindowDimensions().width >= bp.desktop;
  const { color } = useTheme();
  const styles = useMemo(() => createStyles(color), [color]);
  const { language, cvDict, fmt, langOption } = useI18n();
  const st = cvDict.studio;
  const c = useCopy();
  const savedCvs = useSeafarerStore((s) => s.savedCvs);
  const setDefaultSavedCv = useSeafarerStore((s) => s.setDefaultSavedCv);
  const duplicateSavedCv = useSeafarerStore((s) => s.duplicateSavedCv);
  const deleteSavedCv = useSeafarerStore((s) => s.deleteSavedCv);
  const [deleting, setDeleting] = useState<SeafarerCvDocument | null>(null);
  const titleOf = (cv: SeafarerCvDocument) => localizeCvDocumentForDisplay(cv, language).cvTitle;

  return (
    <View style={{ flexDirection: wide ? 'row' : 'column', gap: space.xl, alignItems: 'flex-start' }}>
      <View style={[{ gap: space.lg, width: '100%' }, wide && { flex: 1, width: undefined, minWidth: 0 }]}>
        <SectionTitle
          title={c('myCvsTitle')}
          action={
            <Row wrap>
              <Button kind="secondary" icon="upload" label={c('importCv')} onPress={onImport} />
              <Button testID="dashboard-create-cv-btn" icon="plus" label={c('createCv')} onPress={onTemplates} />
            </Row>
          }
        />
        {savedCvs.length === 0 ? (
          <Card>
            <Empty icon="file-text" title={c('emptyCvTitle')} sub={c('emptyCvSub')}>
              <Button testID="empty-create-cv-btn" label={c('blankCv')} onPress={onBlank} />
              <Button kind="secondary" label={c('cvTemplates')} onPress={onTemplates} />
            </Empty>
          </Card>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg }}>
            {savedCvs.map((cv) => {
              const layout = CV_LAYOUT_DEFINITIONS.find((l) => l.id === cv.layoutStyle);
              return (
                <View
                  key={cv.id}
                  style={[
                    styles.cv,
                    !wide && { maxWidth: '100%' },
                    cv.isDefaultForApply && { borderColor: color.primary },
                  ]}
                >
                  <Tap accessibilityLabel={titleOf(cv)} onPress={() => onOpenCv(cv.id)} style={styles.thumb}>
                    <CvPreview cv={cv} height={250} />
                  </Tap>
                  <View style={{ padding: space.lg, gap: space.md }}>
                    <View style={{ gap: 3 }}>
                      <T variant="h3" numberOfLines={1}>
                        {titleOf(cv)}
                      </T>
                      <T variant="small" tone="inkMuted" numberOfLines={1}>
                        {`${layout ? localizeCvLayout(layout, language).name : ''} • ${new Date(cv.updatedAt).toLocaleDateString(langOption.htmlLang)}`}
                      </T>
                    </View>
                    <View style={{ minHeight: 34, alignItems: 'flex-start', justifyContent: 'center' }}>
                      {cv.isDefaultForApply ? (
                        <Badge tone="primary" icon="star" label={c('primaryCv')} />
                      ) : (
                        <Button
                          kind="ghost"
                          size="sm"
                          icon="star"
                          style={{ marginLeft: -12 }}
                          label={clean(st.setPrimaryShortBtn)}
                          onPress={() => {
                            setDefaultSavedCv(cv.id);
                            onNotice(fmt(st.noticeSetPrimary, { title: titleOf(cv) }));
                          }}
                        />
                      )}
                    </View>
                    <Row gap={4}>
                      <Button
                        kind="secondary"
                        size="sm"
                        icon="edit-2"
                        style={{ marginRight: 'auto' }}
                        label={clean(st.editBtn)}
                        onPress={() => onOpenCv(cv.id)}
                      />
                      <IconButton
                        icon="printer"
                        label={c('print')}
                        onPress={() => {
                          void printCv(cv, language)
                            .then((r) => {
                              onNotice(
                                r === 'PRINTED'
                                  ? st.noticePrintOpened
                                  : r === 'DOWNLOADED'
                                    ? st.noticeHtmlDownloaded
                                    : (SHARED_PDF_NOTICE[language] ?? SHARED_PDF_NOTICE.vi),
                              );
                            })
                            .catch((err) => {
                              onNotice(
                                err instanceof Error ? err.message : st.noticePrintWebOnly,
                              );
                            });
                        }}
                      />
                      <IconButton
                        icon="copy"
                        label={clean(st.duplicateBtn)}
                        onPress={() => {
                          const copy = duplicateSavedCv(cv.id);
                          if (copy) onNotice(fmt(st.noticeDuplicated, { title: titleOf(copy) }));
                        }}
                      />
                      {savedCvs.length > 1 && (
                        <IconButton icon="trash-2" label={clean(st.deleteBtn)} onPress={() => setDeleting(cv)} />
                      )}
                    </Row>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>

      <View style={wide ? { width: 340 } : { width: '100%' }}>
        <ProfileCard onNotice={onNotice} />
      </View>

      <Dialog
        visible={deleting !== null}
        title={c('deleteCvTitle')}
        width={440}
        onClose={() => setDeleting(null)}
        footer={
          <>
            <Button kind="ghost" label={c('cancel')} onPress={() => setDeleting(null)} />
            <Button
              kind="danger"
              icon="trash-2"
              label={clean(st.deleteBtn)}
              onPress={() => {
                if (deleting) deleteSavedCv(deleting.id);
                setDeleting(null);
              }}
            />
          </>
        }
      >
        <T>{fmt(c('deleteCvBody'), { title: deleting ? titleOf(deleting) : '' })}</T>
      </Dialog>
    </View>
  );
}

function ProfileCard({ onNotice }: { onNotice: (text: string) => void }) {
  const s = useSeafarerStore();
  const { color } = useTheme();
  const queryClient = useQueryClient();
  const { language, dict, extra, fmt } = useI18n();
  const isVi = language === 'vi';
  const c = useCopy();
  const [editing, setEditing] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const seaMonths = s.seaServices.reduce((sum, v) => sum + v.monthsServed, 0);
  const primary = s.savedCvs.find((d) => d.isDefaultForApply) ?? s.savedCvs[0] ?? null;

  const rhythm = useMemo(
    () =>
      computeSeafarerRhythmSummary({
        seaStatus: s.seaStatus,
        isAvailable: s.isAvailable,
        estimatedSignOffDate: s.estimatedSignOffDate || null,
        readyToJoinDate: s.readyToJoinDate || null,
      }),
    [s.estimatedSignOffDate, s.isAvailable, s.readyToJoinDate, s.seaStatus],
  );

  const completeness = calculateProfileCompleteness({
    fullName: s.fullName,
    phone: s.phone,
    email: s.email,
    homeCityVi: s.homeCityVi,
    seamanBookNumber: s.seamanBookNumber,
    currentRankCode: s.currentRankCode,
    certificateGradeVi: s.certificateGradeVi,
    readyToJoinDate: s.readyToJoinDate,
    expectedSalaryMin: s.expectedSalaryMin,
    bio: s.bio,
    certificatesCount: s.certificates.length,
    seaServicesCount: s.seaServices.length,
  });

  const rankCode = s.currentRankCode || primary?.rankCode || '';
  const fullName = s.fullName.trim() || primary?.fullName.trim() || '';
  const readyDate = s.readyToJoinDate.trim() || primary?.readyToJoinDate.trim() || '';
  const salary = s.expectedSalaryMin || primary?.expectedSalaryMin || 0;

  const publish = useMutation({
    mutationFn: () =>
      apiRequest<SeafarerTalentDto>('/talents', {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify({
          fullName,
          rankCode,
          certificateGradeVi: s.certificateGradeVi.trim() || primary?.certificateGradeText.trim() || '',
          totalSeaMonths: seaMonths || (primary?.experiences.reduce((n, e) => n + (e.monthsServed || 0), 0) ?? 0),
          preferredVesselTypes: s.preferredVesselTypes,
          preferredRoute: s.preferredRoute,
          isAvailable: s.isAvailable,
          readyToJoinDate: readyDate,
          expectedSalaryMin: salary,
          expectedCurrency: s.expectedSalaryMin ? s.expectedCurrency : (primary?.expectedCurrency ?? s.expectedCurrency),
          verifiedCertCodes: s.certificates.map((x) => x.certTypeCode),
          homeCityVi: s.homeCityVi.trim() || primary?.addressText.trim() || '',
          englishLevelVi: s.englishLevelVi.trim(),
        }),
      }),
    onSuccess: () => {
      onNotice(fmt(dict.talents.publishedAlert, { name: fullName }));
      void queryClient.invalidateQueries({ queryKey: ['talents-directory'] });
    },
  });

  const tryPublish = () => {
    const gaps = [
      !fullName && extra.vaultTemplates.fullNameLabel,
      !rankCode && c('rank'),
      readyDate.length < 8 && c('readyDate'),
      salary <= 0 && c('minSalary'),
      s.preferredVesselTypes.length === 0 && dict.talents.preferredVesselsLabel,
    ].filter((g): g is string => Boolean(g));
    setMissing(gaps);
    if (gaps.length === 0) publish.mutate();
  };

  return (
    <Card>
      <View style={{ gap: 2 }}>
        <T variant="h2">{fullName || c('profileInfo')}</T>
        <T variant="small" tone="inkSoft">
          {`${rankCode ? getRankName(rankCode, language, { withShortCode: true }) : c('pickRank')} • ${fmt(dict.vault.monthsTag, { months: seaMonths })}`}
        </T>
      </View>

      <View
        testID="profile-sea-rhythm-box"
        style={{
          padding: space.sm,
          borderRadius: radius.md,
          backgroundColor: color.sunken,
          borderWidth: 1,
          borderColor: color.line,
          gap: space.xs,
        }}
      >
        <T variant="tiny" weight={600} tone="inkSoft">
          {isVi ? 'Nhịp nghề biển hiện tại:' : 'Current sea rhythm:'}
        </T>
        <Segmented
          value={rhythm.seaStatus}
          onChange={(nextStatus) =>
            s.updateProfile({
              seaStatus: nextStatus as 'ONBOARD' | 'SHORE_LEAVE' | 'READY_TO_JOIN',
            })
          }
          items={[
            { key: 'ONBOARD', label: isVi ? 'Đi tàu' : 'Onboard' },
            { key: 'SHORE_LEAVE', label: isVi ? 'Nghỉ bờ' : 'Shore' },
            { key: 'READY_TO_JOIN', label: isVi ? 'Sẵn sàng' : 'Ready' },
          ]}
        />
        <T variant="tiny" tone="inkMuted">
          {rhythm.timelineTextVi}
        </T>
      </View>

      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <T variant="small" tone="inkMuted">
            {c('readiness')}
          </T>
          <T variant="strong" tone={s.isAvailable ? 'ok' : 'inkSoft'}>
            {s.isAvailable ? c('readyOn') : c('readyOff')}
          </T>
        </View>
        <Switch
          testID="toggle-ready-to-join"
          label={c('readiness')}
          value={s.isAvailable}
          onToggle={() => s.updateProfile({ isAvailable: !s.isAvailable })}
        />
      </Row>
      <Divider />
      <Row wrap gap={space.lg}>
        <Fact label={c('readyDate')} value={s.readyToJoinDate || '—'} />
        <Fact
          label={c('minSalary')}
          value={
            s.expectedSalaryMin ? formatMaritimeSalary(s.expectedSalaryMin, null, s.expectedCurrency, language) : '—'
          }
        />
      </Row>
      <View style={{ gap: 6 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="small" tone="inkMuted">
            {c('completeness')}
          </T>
          <T variant="label" weight={600}>{`${completeness.scorePercent}%`}</T>
        </Row>
        <Meter
          value={completeness.scorePercent}
          tone={completeness.scorePercent === 100 ? 'ok' : 'primary'}
          label={c('completeness')}
        />
      </View>
      <View style={{ gap: space.sm }}>
        <Button full kind="secondary" icon="edit-2" label={c('editProfile')} onPress={() => setEditing(true)} />
        <Button
          full
          loading={publish.isPending}
          label={c('publishProfile')}
          onPress={tryPublish}
        />
      </View>
      {missing.length > 0 && (
        <Notice tone="sand" title={c('missing')}>
          {missing.join(', ')}
        </Notice>
      )}
      {publish.isError && (
        <Notice tone="danger">
          {publish.error instanceof Error ? publish.error.message : dict.auth.tryAgainFallback}
        </Notice>
      )}
      <T variant="small" tone="inkMuted">
        {dict.talents.headerSub}
      </T>
      <ProfileDialog
        visible={editing}
        onClose={() => {
          setEditing(false);
          setMissing([]);
        }}
      />
    </Card>
  );
}

const createStyles = (color: ThemePalette) =>
  StyleSheet.create({
    cv: {
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 260,
      minWidth: 0,
      maxWidth: 380,
      backgroundColor: color.surface,
      borderWidth: 1,
      borderColor: color.line,
      borderRadius: radius.lg,
      overflow: 'hidden',
    },
    thumb: { padding: space.md, paddingBottom: 0, backgroundColor: color.sunken },
  });

