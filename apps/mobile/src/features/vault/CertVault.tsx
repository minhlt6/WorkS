import { useMemo, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  buildShoreLeaveDocumentChecklist,
  CERTIFICATE_TYPES,
  evaluateCertificateExpiry,
  formatPlainDateVi,
  getCertificateName,
  getLifecycleDictionary,
  getRankName,
  getRecommendedCertsForJob,
  getVerifyStatusLabel,
  getVesselTypeName,
  MARITIME_RANKS,
  VESSEL_TYPES,
} from '@crewlink/maritime-constants';
import type { BatchCertificateOcrDraftResultItemDto } from '@crewlink/shared-types';
import { useM5Copy } from '../../constants/m5-i18n';
import { api } from '../../services/api-client';
import { pickDocumentOrImage } from '../../services/file-picker';
import { useAuthStore } from '../../store/auth.store';
import { useI18n } from '../../store/language.store';
import { formatFileSizeShort, useNetworkModeStore } from '../../store/network-mode.store';
import { useSeafarerStore } from '../../store/seafarer.store';
import { VoyageSignOffDialog } from '../voyage/VoyageSignOffDialog';
import { SyncConflictDialog } from './SyncConflictDialog';
import {
  Badge,
  Button,
  Card,
  Chip,
  clean,
  DateField,
  Dialog,
  Divider,
  Empty,
  Field,
  IconButton,
  Input,
  Loading,
  Notice,
  radius,
  Row,
  SectionTitle,
  Select,
  space,
  T,
  useCopy,
  useTheme,
} from '../../ui';

type CertFilter = 'ALL' | 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';
const stateOf = (expiry: string | null) => evaluateCertificateExpiry(expiry).state;
const matches = (filter: CertFilter, expiry: string | null) => {
  const state = stateOf(expiry);
  return filter === 'ALL' || state === filter || (filter === 'VALID' && state === 'PERMANENT');
};

export function CertVault({ onNotice }: { onNotice: (text: string) => void }) {
  const s = useSeafarerStore();
  const userId = useAuthStore((st) => st.user?.id);
  const atSeaMode = useNetworkModeStore((st) => st.atSeaMode);
  const { color } = useTheme();
  const queryClient = useQueryClient();
  const { language, dict, cvDict, fmt, langOption } = useI18n();
  const isVi = language === 'vi';
  const t = dict.vault;
  const life = getLifecycleDictionary(language).vaultExtended;
  const m5 = useM5Copy();
  const c = useCopy();

  const [filter, setFilter] = useState<CertFilter>('ALL');
  const [certDraft, setCertDraft] = useState<string | null>(null);
  const [batchOcrOpen, setBatchOcrOpen] = useState(false);
  const [addingService, setAddingService] = useState(false);
  const [signOffTarget, setSignOffTarget] = useState<{
    id: string;
    vesselName: string;
    signOnDate?: string | null;
  } | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [uploadingCertId, setUploadingCertId] = useState<string | null>(null);
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [conflictDialogOpen, setConflictDialogOpen] = useState(false);

  const accessQuery = useQuery({
    queryKey: ['seafarer-document-access', userId],
    queryFn: () => api.vault.getDocumentAccess(),
    enabled: Boolean(userId),
  });

  const revokeMutation = useMutation({
    mutationFn: (grantId: string) => api.vault.revokeDocumentAccess(grantId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['seafarer-document-access', userId] });
      onNotice(m5('revokeConfirm'));
    },
  });

  const handleManualSync = async () => {
    setSyncing(true);
    setVaultError(null);
    try {
      const ok = await s.syncVaultToCloud();
      onNotice(ok ? m5('syncOk') : m5('syncFail'));
    } finally {
      setSyncing(false);
    }
  };

  const handleAttachScanToCert = async (
    certId: string,
    mode: 'DOCUMENT' | 'GALLERY' | 'CAMERA',
  ) => {
    setVaultError(null);
    setUploadingCertId(certId);
    try {
      const file = await pickDocumentOrImage(mode);
      if (!file) return;
      const { fileKey } = await api.storage.uploadAndVerify('certificates', file);
      await s.attachCertScanKey(certId, fileKey, file.fileSizeBytes);
      onNotice(m5('uploadSuccess'));
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : m5('viewScanError'));
    } finally {
      setUploadingCertId(null);
    }
  };

  const handleViewScan = async (privateFileKey: string) => {
    if (!userId) return;
    setVaultError(null);
    try {
      const res = await api.storage.presignView({
        privateFileKey,
        seafarerUserId: userId,
      });
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.open(res.viewUrl, '_blank', 'noopener,noreferrer');
      } else {
        await Linking.openURL(res.viewUrl);
      }
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : m5('viewScanError'));
    }
  };

  const shown = s.certificates.filter((x) => matches(filter, x.expiryDate));
  const seaMonths = s.seaServices.reduce((sum, v) => sum + v.monthsServed, 0);
  const missing = s.currentRankCode
    ? getRecommendedCertsForJob(
        s.currentRankCode,
        s.preferredVesselTypes[0] ?? 'BULK_CARRIER',
        s.preferredRoute,
      ).filter((code) => !s.certificates.some((x) => x.certTypeCode === code))
    : [];
  const hasActiveCv = s.savedCvs.length > 0;

  const shoreLeaveChecklist = useMemo(
    () =>
      buildShoreLeaveDocumentChecklist({
        certificates: s.certificates,
        readyToJoinDate: s.readyToJoinDate || null,
        plannedContractMonths: 6,
      }),
    [s.certificates, s.readyToJoinDate],
  );

  return (
    <View style={{ gap: space.xl }}>
      {s.syncConflicts.length > 0 && (
        <Notice
          tone="danger"
          title={
            isVi
              ? `Phát hiện ${s.syncConflicts.length} xung đột đồng bộ đa thiết bị`
              : `${s.syncConflicts.length} multi-device sync conflict(s) detected`
          }
        >
          <View style={{ gap: space.sm }}>
            <T variant="small">
              {isVi
                ? 'Một số hồ sơ hoặc chứng chỉ vừa được cập nhật trên thiết bị khác khi máy này đang ngoại tuyến. Dữ liệu của bạn được giữ an toàn — hãy chọn phiên bản muốn lưu.'
                : 'Some profile items or certificates were modified on another device while this device was offline. Your local edits are safely preserved — review and choose which version to keep.'}
            </T>
            <Row wrap>
              <Button
                kind="primary"
                size="sm"
                icon="git-merge"
                label={
                  isVi
                    ? `Xem & Giải quyết (${s.syncConflicts.length})`
                    : `Review & Resolve (${s.syncConflicts.length})`
                }
                onPress={() => setConflictDialogOpen(true)}
              />
            </Row>
          </View>
        </Notice>
      )}

      {shoreLeaveChecklist.length > 0 && (
        <Card testID="shore-leave-doc-checklist">
          <SectionTitle
            title={
              isVi
                ? `Checklist giấy tờ cần gia hạn đợt nghỉ bờ (${shoreLeaveChecklist.length})`
                : `Shore-Leave Document Renewal Checklist (${shoreLeaveChecklist.length})`
            }
            sub={
              isVi
                ? 'Tự động rà soát bằng cấp đã hết hạn, dưới 90 ngày hoặc sẽ hết hạn giữa chuyến hợp đồng 6 tháng tới.'
                : 'Automatically flags expired, <90-day, or mid-contract expiring certificates before your next voyage.'
            }
          />
          <View style={{ gap: space.sm }}>
            {shoreLeaveChecklist.map((item) => {
              const badgeTone =
                item.urgency === 'EXPIRED'
                  ? 'danger'
                  : item.urgency === 'EXPIRING_90D'
                    ? 'sand'
                    : 'info';
              const badgeLabel =
                item.urgency === 'EXPIRED'
                  ? isVi
                    ? 'Đã hết hạn'
                    : 'Expired'
                  : item.urgency === 'EXPIRING_90D'
                    ? isVi
                      ? 'Sắp hết hạn ≤90 ngày'
                      : '≤90 days left'
                    : isVi
                      ? 'Hết hạn giữa chuyến tới'
                      : 'Expires mid-contract';

              return (
                <View
                  key={item.certId}
                  style={{
                    padding: space.md,
                    borderRadius: radius.md,
                    backgroundColor: color.sunken,
                    borderWidth: 1,
                    borderColor: item.urgency === 'EXPIRED' ? color.danger : color.line,
                    gap: 6,
                  }}
                >
                  <Row wrap gap={space.sm} style={{ justifyContent: 'space-between' }}>
                    <T variant="strong" style={{ flex: 1 }}>
                      {`${item.certNameVi} (${item.certNumber})`}
                    </T>
                    <Badge tone={badgeTone} label={badgeLabel} />
                  </Row>
                  <T variant="small" tone="inkSoft">
                    {item.actionNoteVi}
                  </T>
                  <Row wrap gap={space.sm}>
                    <Button
                      kind="secondary"
                      size="sm"
                      icon="upload"
                      loading={uploadingCertId === item.certId}
                      label={isVi ? 'Tải bản scan mới' : 'Upload renewed scan'}
                      onPress={() => void handleAttachScanToCert(item.certId, 'DOCUMENT')}
                    />
                    <Button
                      kind="ghost"
                      size="sm"
                      icon="plus"
                      label={isVi ? 'Nhập số bằng mới' : 'Add renewed entry'}
                      onPress={() => setCertDraft(item.certTypeCode)}
                    />
                  </Row>
                </View>
              );
            })}
          </View>
        </Card>
      )}

      <Card>
        <SectionTitle
          title={fmt(t.offlineTitle, { count: s.certificates.length })}
          sub={t.offlineSub.split('. ')[0] + '.'}
          action={
            <Row wrap>
              <Button
                kind="secondary"
                icon="layers"
                label={isVi ? 'Nhập nhiều & Quét OCR nháp' : 'Batch Import & OCR Draft'}
                onPress={() => setBatchOcrOpen(true)}
              />
              <Button
                kind="secondary"
                icon="refresh-cw"
                loading={syncing}
                label={m5('syncNow')}
                onPress={() => void handleManualSync()}
              />
              {hasActiveCv && s.certificates.length + s.seaServices.length > 0 && (
                <Button
                  kind="secondary"
                  label={clean(cvDict.studio.pushVaultToCvBtn)}
                  onPress={() => {
                    s.pullVaultDataIntoActiveCv();
                    onNotice(
                      fmt(cvDict.studio.noticePushedFromVault, {
                        certs: s.certificates.length,
                        trips: s.seaServices.length,
                      }),
                    );
                  }}
                />
              )}
              <Button
                icon="plus"
                label={c('add')}
                onPress={() => setCertDraft(missing[0] ?? CERTIFICATE_TYPES[0]!.code)}
              />
            </Row>
          }
        />
        {vaultError && <Notice tone="danger">{vaultError}</Notice>}
        {atSeaMode && (
          <Notice tone="info">
            {isVi
              ? '📡 Chế độ Mạng biển đang BẬT: Danh sách chứng chỉ được đọc tức thì từ bộ nhớ máy. Tệp PDF/ảnh scan gốc tuyệt đối không tự tải nền — chỉ tải khi bạn chủ động chạm Xem.'
              : '📡 At-Sea Data Saver is ON: Certificates load locally; original scan files never auto-download until tapped.'}
          </Notice>
        )}
        {s.pendingSyncCount > 0 && (
          <Notice tone="sand">{fmt(c('outboxHint'), { pending: s.pendingSyncCount })}</Notice>
        )}
        {s.certificates.length > 0 && (
          <Row wrap>
            {(
              [
                ['ALL', fmt(t.filterAll, { count: s.certificates.length })],
                ['VALID', t.filterValid],
                ['EXPIRING_SOON', t.filterExpiring],
                ['EXPIRED', t.filterExpired],
              ] as [CertFilter, string][]
            ).map(([key, label]) => (
              <Chip key={key} label={label} selected={filter === key} onPress={() => setFilter(key)} />
            ))}
          </Row>
        )}
        {shown.length === 0 ? (
          s.certificates.length === 0 ? (
            <Empty icon="shield" title={c('noCertsTitle')} sub={c('noCertsSub')} />
          ) : (
            <Empty icon="filter" title={c('noCertsFiltered')} />
          )
        ) : (
          <View>
            {shown.map((cert, i) => {
              const { state, daysRemaining } = evaluateCertificateExpiry(cert.expiryDate);
              const days = { days: daysRemaining ?? 0 };
              const [tone, label] =
                state === 'EXPIRED'
                  ? (['danger', t.filterExpired] as const)
                  : state === 'EXPIRING_SOON'
                    ? (['sand', fmt(dict.jobDetail.certExpiringDays, days)] as const)
                    : state === 'PERMANENT'
                      ? (['neutral', t.permanentValue] as const)
                      : (['ok', t.filterValid] as const);
              const name = getCertificateName(cert.certTypeCode, language);
              const verifyStatus = (cert.verifyStatus ?? 'PENDING') as
                | 'UNVERIFIED'
                | 'PENDING'
                | 'VERIFIED'
                | 'REJECTED';
              const verifyTone =
                verifyStatus === 'VERIFIED'
                  ? 'ok'
                  : verifyStatus === 'REJECTED'
                    ? 'danger'
                    : 'sand';

              const sizeText = formatFileSizeShort(cert.fileSizeBytes);
              const viewScanLabel = sizeText
                ? isVi
                  ? `Bản scan (${sizeText}) — Chạm để tải khi cần`
                  : `${life.viewScanBtn} (${sizeText})`
                : isVi
                  ? `${life.viewScanBtn} — Chạm để tải khi cần`
                  : life.viewScanBtn;

              return (
                <View key={cert.id}>
                  {i > 0 && <Divider />}
                  <View style={{ paddingVertical: 12, gap: space.sm }}>
                    <Row gap={space.md} wrap>
                      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0, gap: 2 }}>
                        <T variant="strong">{name}</T>
                        <T variant="small" tone="inkMuted">
                          {fmt(t.certSubLine, {
                            number: cert.certNumber,
                            expiry: cert.expiryDate ?? t.permanentValue,
                          })}
                        </T>
                      </View>
                      <Badge tone={tone} label={clean(label)} />
                      <Badge
                        tone={verifyTone}
                        label={clean(getVerifyStatusLabel(verifyStatus, language))}
                      />
                      <Badge
                        tone={cert.syncState === 'SYNCED' ? 'primary' : 'sand'}
                        label={cert.syncState === 'SYNCED' ? life.cloudSyncedBadge : life.pendingSyncBadge}
                      />
                      <IconButton
                        icon="trash-2"
                        label={`${c('remove')} ${name}`}
                        onPress={() => void s.removeCertFromVault(cert.id)}
                      />
                    </Row>

                    {cert.rejectionReason ? (
                      <Notice tone="danger">{cert.rejectionReason}</Notice>
                    ) : null}

                    <Row wrap gap={space.sm}>
                      {cert.remotePrivateKey ? (
                        <>
                          <Badge
                            tone="ok"
                            icon="paperclip"
                            label={
                              sizeText
                                ? `${life.scanAttachedBadge} • ${sizeText}`
                                : life.scanAttachedBadge
                            }
                          />
                          <Button
                            kind="secondary"
                            size="sm"
                            icon="eye"
                            label={viewScanLabel}
                            onPress={() => void handleViewScan(cert.remotePrivateKey!)}
                          />
                        </>
                      ) : (
                        <T variant="small" tone="inkMuted">
                          {m5('noScanYet')}
                        </T>
                      )}
                      <Button
                        kind="ghost"
                        size="sm"
                        icon="upload"
                        loading={uploadingCertId === cert.id}
                        label={m5('pickPdfOrFile')}
                        onPress={() => void handleAttachScanToCert(cert.id, 'DOCUMENT')}
                      />
                      <Button
                        kind="ghost"
                        size="sm"
                        icon="image"
                        loading={uploadingCertId === cert.id}
                        label={m5('pickFromGallery')}
                        onPress={() => void handleAttachScanToCert(cert.id, 'GALLERY')}
                      />
                      {Platform.OS !== 'web' && (
                        <Button
                          kind="ghost"
                          size="sm"
                          icon="camera"
                          loading={uploadingCertId === cert.id}
                          label={m5('takePhoto')}
                          onPress={() => void handleAttachScanToCert(cert.id, 'CAMERA')}
                        />
                      )}
                    </Row>
                  </View>
                </View>
              );
            })}
          </View>
        )}
        {missing.length > 0 && (
          <View style={{ gap: space.sm }}>
            <T variant="label" tone="inkSoft">
              {c('missingForRank')}
            </T>
            <Row wrap>
              {missing.map((code) => (
                <Chip
                  key={code}
                  icon="plus"
                  label={getCertificateName(code, language)}
                  onPress={() => setCertDraft(code)}
                />
              ))}
            </Row>
          </View>
        )}
      </Card>

      <Card testID="sea-service-logbook-timeline">
        <SectionTitle
          title={
            isVi
              ? `Sổ Hải Trình • ${fmt(t.seaServiceTitle, { trips: s.seaServices.length, months: seaMonths })}`
              : fmt(t.seaServiceTitle, { trips: s.seaServices.length, months: seaMonths })
          }
          sub={
            isVi
              ? 'Dải lịch sử đi biển theo từng chặng tàu. Ghi rõ nguồn xác nhận minh bạch từ công ty quản lý hoặc thuyền viên tự khai.'
              : 'Visual sea service logbook timeline with transparent company endorsement vs self-declared attribution.'
          }
          action={<Button icon="plus" label={c('add')} onPress={() => setAddingService(true)} />}
        />
        {s.seaServices.length === 0 ? (
          <Empty icon="anchor" title={c('noSea')} />
        ) : (
          <View style={{ gap: space.md }}>
            {s.seaServices.map((v) => {
              const isOpenVoyage = !v.signOffDate;
              const isEndorsed = v.endorsementStatus === 'ENDORSED';
              const companyAttribution = isEndorsed
                ? isVi
                  ? `${v.endorsedByCompanyName || v.companyName || 'Công ty quản lý'} xác nhận thời gian & chức danh`
                  : `Endorsed by ${v.endorsedByCompanyName || v.companyName || 'Crewing Company'}`
                : isVi
                  ? 'Thuyền viên tự khai'
                  : 'Self-declared by seafarer';

              return (
                <View
                  key={v.id}
                  style={{
                    padding: space.md,
                    borderRadius: radius.md,
                    backgroundColor: color.sunken,
                    borderWidth: 1,
                    borderColor: isOpenVoyage ? color.primary : color.line,
                    borderLeftWidth: 4,
                    borderLeftColor: isEndorsed
                      ? color.ok
                      : isOpenVoyage
                        ? color.primary
                        : color.lineStrong,
                    gap: space.sm,
                  }}
                >
                  <Row gap={space.md} wrap style={{ justifyContent: 'space-between' }}>
                    <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0, gap: 3 }}>
                      <Row wrap gap={space.sm} style={{ alignItems: 'center' }}>
                        <T variant="strong">{v.vesselName}</T>
                        {v.imoOrVrNumber ? (
                          <Badge tone="neutral" label={v.imoOrVrNumber} />
                        ) : null}
                        {isOpenVoyage && (
                          <Badge
                            tone="primary"
                            icon="anchor"
                            label={isVi ? 'Đang đi dưới tàu' : 'Currently onboard'}
                          />
                        )}
                      </Row>
                      <T variant="small" tone="inkSoft">
                        {`${getRankName(v.rankCode, language, { withShortCode: true })} • ${getVesselTypeName(v.vesselTypeCode, language, { short: true })}${v.dwt ? ` • ${v.dwt.toLocaleString()} DWT` : ''}${v.engineKw ? ` • ${v.engineKw.toLocaleString()} kW` : ''}`}
                      </T>
                      <T variant="tiny" tone="inkMuted">
                        {`${isVi ? 'Hải trình' : 'Period'}: ${v.signOnDate ? formatPlainDateVi(v.signOnDate) : '—'} → ${v.signOffDate ? formatPlainDateVi(v.signOffDate) : isVi ? 'Đang trong hợp đồng' : 'Present'}${v.companyName ? ` • ${v.companyName}` : ''}`}
                      </T>
                    </View>

                    <Row wrap gap={space.sm} style={{ alignItems: 'center' }}>
                      <Badge
                        tone={isEndorsed ? 'ok' : 'neutral'}
                        icon={isEndorsed ? 'check-circle' : undefined}
                        label={companyAttribution}
                      />
                      <Badge
                        tone="info"
                        label={fmt(t.monthsTag, { months: v.monthsServed })}
                      />
                      <IconButton
                        icon="trash-2"
                        label={`${c('remove')} ${v.vesselName}`}
                        onPress={() => s.removeSeaService(v.id)}
                      />
                    </Row>
                  </Row>

                  {isOpenVoyage && (
                    <Row wrap gap={space.sm}>
                      <Button
                        size="sm"
                        kind="secondary"
                        icon="anchor"
                        label={
                          isVi
                            ? 'Hoàn tất chuyến / Rời tàu (Sign-off)'
                            : 'Complete Voyage / Sign-off'
                        }
                        onPress={() =>
                          setSignOffTarget({
                            id: v.id,
                            vesselName: v.vesselName,
                            signOnDate: v.signOnDate,
                          })
                        }
                      />
                    </Row>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </Card>

      <Card>
        <SectionTitle title={life.accessHistoryTitle} />
        {accessQuery.isPending ? (
          <Loading />
        ) : accessQuery.isError ? (
          <Notice tone="danger">{c('resultsLoadError')}</Notice>
        ) : (
          <View style={{ gap: space.lg }}>
            {(accessQuery.data?.grants ?? []).length === 0 ? (
              <T variant="small" tone="inkMuted">
                {life.accessHistoryEmpty}
              </T>
            ) : (
              <View>
                {(accessQuery.data?.grants ?? []).map((g, i) => (
                  <View key={g.id}>
                    {i > 0 && <Divider />}
                    <Row wrap gap={space.md} style={{ paddingVertical: 10 }}>
                      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0, gap: 2 }}>
                        <T variant="strong">{g.companyName ?? g.companyId}</T>
                        <T variant="small" tone="inkMuted">
                          {`${m5('grantedVia')}: ${g.grantedVia} • ${new Date(g.createdAt).toLocaleDateString(langOption.htmlLang)}`}
                        </T>
                      </View>
                      <Badge
                        tone={g.revokedAt ? 'danger' : 'ok'}
                        label={g.revokedAt ? life.revokedBadge : life.activeGrantBadge}
                      />
                      {!g.revokedAt && (
                        <Button
                          kind="danger"
                          size="sm"
                          loading={revokeMutation.isPending && revokeMutation.variables === g.id}
                          label={life.revokeAccessBtn}
                          onPress={() => revokeMutation.mutate(g.id)}
                        />
                      )}
                    </Row>
                  </View>
                ))}
              </View>
            )}

            {(accessQuery.data?.auditLogs ?? []).length > 0 && (
              <View style={{ gap: space.sm }}>
                <T variant="h3">{life.auditLogsTitle}</T>
                {(accessQuery.data?.auditLogs ?? []).slice(0, 10).map((log) => (
                  <Row key={log.id} wrap gap={space.sm} style={{ paddingVertical: 4 }}>
                    <T variant="small" style={{ flex: 1 }}>
                      {`${log.actorName ?? m5('actor')} (${log.actorRole ?? 'USER'}) • ${log.action} • ${log.privateFileKey.split('/').pop() ?? log.privateFileKey}`}
                    </T>
                    <T variant="tiny" tone="inkMuted">
                      {new Date(log.createdAt).toLocaleString(langOption.htmlLang)}
                    </T>
                  </Row>
                ))}
              </View>
            )}
          </View>
        )}
      </Card>

      {certDraft && (
        <CertDialog
          initialType={certDraft}
          onUploaded={() => onNotice(m5('uploadSuccess'))}
          onClose={() => setCertDraft(null)}
        />
      )}
      {batchOcrOpen && (
        <BatchCertOcrDialog
          onSaved={(count) => {
            setBatchOcrOpen(false);
            onNotice(
              isVi
                ? `Đã lưu ${count} chứng chỉ đã kiểm duyệt vào Kho Giấy Tờ.`
                : `Saved ${count} reviewed certificates into your Vault.`,
            );
          }}
          onClose={() => setBatchOcrOpen(false)}
        />
      )}
      {addingService && <SeaServiceDialog onClose={() => setAddingService(false)} />}
      {signOffTarget && (
        <VoyageSignOffDialog
          visible
          voyageId={signOffTarget.id}
          vesselName={signOffTarget.vesselName}
          signOnDate={signOffTarget.signOnDate}
          onCompleted={(msg) => onNotice(msg)}
          onClose={() => setSignOffTarget(null)}
        />
      )}
      <SyncConflictDialog
        visible={conflictDialogOpen && s.syncConflicts.length > 0}
        onClose={() => setConflictDialogOpen(false)}
        onResolved={(msg) => onNotice(msg)}
      />
    </View>
  );
}

interface EditableBatchCertRow {
  draftId: string;
  fileName: string;
  fileSizeBytes: number | null;
  privateFileKey: string | null;
  rawTextHint: string;
  ocrStatus: BatchCertificateOcrDraftResultItemDto['ocrStatus'] | 'PENDING_SCAN';
  messageVi: string;
  certTypeCode: string;
  certNumber: string;
  issuingAuthority: string;
  expiryDate: string;
}

function BatchCertOcrDialog({
  onSaved,
  onClose,
}: {
  onSaved: (count: number) => void;
  onClose: () => void;
}) {
  const addCertToVault = useSeafarerStore((st) => st.addCertToVault);
  const { language } = useI18n();
  const { color } = useTheme();
  const isVi = language === 'vi';

  const [rows, setRows] = useState<EditableBatchCertRow[]>([]);
  const [picking, setPicking] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addFileItem = async (mode: 'DOCUMENT' | 'GALLERY') => {
    setError(null);
    setPicking(true);
    try {
      const file = await pickDocumentOrImage(mode);
      if (!file) return;
      let uploadedKey: string | null = null;
      try {
        const up = await api.storage.uploadAndVerify('certificates', file);
        uploadedKey = up.fileKey;
      } catch {
        // Offline or storage disabled: allow drafting metadata first!
        uploadedKey = null;
      }
      const draftId = `draft-${Date.now()}-${Math.floor(Math.random() * 999)}`;
      setRows((prev) => [
        ...prev,
        {
          draftId,
          fileName: file.fileName,
          fileSizeBytes: file.fileSizeBytes,
          privateFileKey: uploadedKey,
          rawTextHint: '',
          ocrStatus: 'PENDING_SCAN',
          messageVi: isVi
            ? 'Đã nạp tệp vào hàng đợi — bấm "Quét OCR dựng nháp" hoặc điền trực tiếp'
            : 'Queued — click Run OCR Draft or fill directly',
          certTypeCode: CERTIFICATE_TYPES[0]!.code,
          certNumber: '',
          issuingAuthority: 'Cục Hàng hải VN',
          expiryDate: '',
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể chọn tệp');
    } finally {
      setPicking(false);
    }
  };

  const addTextHintRow = () => {
    const idx = rows.length + 1;
    setRows((prev) => [
      ...prev,
      {
        draftId: `draft-txt-${Date.now()}-${idx}`,
        fileName: `giay_to_${idx}.pdf`,
        fileSizeBytes: null,
        privateFileKey: null,
        rawTextHint: '',
        ocrStatus: 'PENDING_SCAN',
        messageVi: isVi
          ? 'Dán dòng chữ trên bằng (VD: "STCW BST No: VN-2026-8812 Exp: 2029-10-15") rồi bấm Quét OCR dựng nháp'
          : 'Paste certificate text hint then click Run OCR Draft',
        certTypeCode: CERTIFICATE_TYPES[0]!.code,
        certNumber: '',
        issuingAuthority: 'Cục Hàng hải VN',
        expiryDate: '',
      },
    ]);
  };

  const runBatchOcr = async () => {
    if (rows.length === 0) return;
    setError(null);
    setScanning(true);
    try {
      const res = await api.vault.extractBatchCertificateDrafts({
        items: rows.map((r) => ({
          draftId: r.draftId,
          fileName: r.fileName,
          ...(typeof r.fileSizeBytes === 'number' ? { fileSizeBytes: r.fileSizeBytes } : {}),
          privateFileKey: r.privateFileKey,
          ...(r.rawTextHint.trim() ? { rawTextHint: r.rawTextHint.trim() } : {}),
        })),
      });
      const byId = new Map(res.items.map((item) => [item.draftId, item]));
      setRows((prev) =>
        prev.map((row) => {
          const hit = byId.get(row.draftId);
          if (!hit) return row;
          return {
            ...row,
            ocrStatus: hit.ocrStatus,
            messageVi: hit.messageVi,
            certTypeCode: hit.suggestedCertTypeCode || row.certTypeCode,
            certNumber: hit.suggestedCertNumber || row.certNumber,
            issuingAuthority:
              hit.suggestedIssuingAuthority ?? row.issuingAuthority ?? 'Cục Hàng hải VN',
            expiryDate: hit.suggestedExpiryDate ?? row.expiryDate,
          };
        }),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isVi
            ? 'Không thể gọi OCR lúc này — bạn vẫn có thể điền trực tiếp và lưu ngoại tuyến.'
            : 'OCR service unreachable — you can still edit fields manually and save offline.',
      );
    } finally {
      setScanning(false);
    }
  };

  const updateRow = (draftId: string, patch: Partial<EditableBatchCertRow>) => {
    setRows((prev) => prev.map((r) => (r.draftId === draftId ? { ...r, ...patch } : r)));
  };

  const removeRow = (draftId: string) => {
    setRows((prev) => prev.filter((r) => r.draftId !== draftId));
  };

  const validRows = rows.filter((r) => r.certNumber.trim().length >= 2);

  const handleSaveAll = async () => {
    if (validRows.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      for (const r of validRows) {
        await addCertToVault({
          certTypeCode: r.certTypeCode,
          certNumber: r.certNumber.trim(),
          issuingAuthority: r.issuingAuthority.trim() || null,
          expiryDate: r.expiryDate.trim() || null,
          privateFileKey: r.privateFileKey,
          fileSizeBytes: r.fileSizeBytes,
        });
      }
      onSaved(validRows.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu danh sách chứng chỉ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      visible
      title={
        isVi
          ? 'Hàng đợi nhập nhiều chứng chỉ & Quét OCR dựng nháp'
          : 'Batch Certificate Queue & Assisted OCR Draft'
      }
      sub={
        isVi
          ? 'OCR chỉ dựng bản nháp gợi ý — thuyền viên luôn kiểm tra lại Số hiệu & Ngày hết hạn trước khi lưu chính thức.'
          : 'OCR generates editable drafts — always review Certificate No. and Expiry Date before saving.'
      }
      width={680}
      onClose={onClose}
      footer={
        <>
          <Button kind="ghost" label={isVi ? 'Đóng' : 'Cancel'} onPress={onClose} />
          <Button
            disabled={validRows.length === 0 || saving}
            loading={saving}
            icon="check"
            label={
              isVi
                ? `Lưu vào Kho Giấy Tờ (${validRows.length})`
                : `Save Reviewed to Vault (${validRows.length})`
            }
            onPress={() => void handleSaveAll()}
          />
        </>
      }
    >
      {error && <Notice tone="danger">{error}</Notice>}
      <Row wrap gap={space.sm}>
        <Button
          kind="secondary"
          size="sm"
          icon="upload"
          loading={picking}
          label={isVi ? '+ Thêm tệp PDF / Scan' : '+ Add PDF / Scan'}
          onPress={() => void addFileItem('DOCUMENT')}
        />
        <Button
          kind="secondary"
          size="sm"
          icon="image"
          loading={picking}
          label={isVi ? '+ Thêm ảnh chụp bằng' : '+ Add Photo'}
          onPress={() => void addFileItem('GALLERY')}
        />
        <Button
          kind="secondary"
          size="sm"
          icon="file-text"
          label={isVi ? '+ Thêm dòng dán chữ nhanh' : '+ Add Text Hint Row'}
          onPress={addTextHintRow}
        />
        {rows.length > 0 && (
          <Button
            size="sm"
            icon="cpu"
            loading={scanning}
            label={isVi ? 'Quét OCR dựng nháp' : 'Run OCR Draft'}
            onPress={() => void runBatchOcr()}
          />
        )}
      </Row>

      {rows.length === 0 ? (
        <Empty
          icon="layers"
          title={
            isVi
              ? 'Chưa có giấy tờ nào trong hàng đợi nháp'
              : 'No certificates in draft queue yet'
          }
          sub={
            isVi
              ? 'Chọn nhiều ảnh chụp bằng cấp hoặc thêm dòng dán chữ để hệ thống tự nhận diện Tên bằng, Số hiệu & Hạn dùng.'
              : 'Add scan files or text hints to auto-suggest certificate type, number, and expiry date.'
          }
        />
      ) : (
        <View style={{ gap: space.md }}>
          {rows.map((row, idx) => {
            const statusTone =
              row.ocrStatus === 'EXTRACTED'
                ? 'ok'
                : row.ocrStatus === 'HEURISTIC_DRAFT'
                  ? 'info'
                  : row.ocrStatus === 'FAILED'
                    ? 'danger'
                    : 'sand';
            const sizeLabel = formatFileSizeShort(row.fileSizeBytes);

            return (
              <View
                key={row.draftId}
                style={{
                  padding: space.md,
                  borderRadius: radius.md,
                  backgroundColor: color.sunken,
                  borderWidth: 1,
                  borderColor: color.line,
                  gap: space.sm,
                }}
              >
                <Row wrap gap={space.sm} style={{ justifyContent: 'space-between' }}>
                  <T variant="strong">
                    {`#${idx + 1} • ${row.fileName}${sizeLabel ? ` (${sizeLabel})` : ''}`}
                  </T>
                  <Row wrap gap={space.xs} style={{ alignItems: 'center' }}>
                    <Badge tone={statusTone} label={row.ocrStatus} />
                    <IconButton
                      icon="trash-2"
                      label={`Remove ${row.fileName}`}
                      onPress={() => removeRow(row.draftId)}
                    />
                  </Row>
                </Row>

                <T variant="tiny" tone="inkSoft">
                  {row.messageVi}
                </T>

                <Field
                  label={
                    isVi
                      ? 'Gợi ý chữ trên bằng (tùy chọn — hỗ trợ nhận diện nhanh khi ảnh mờ / ngoại tuyến)'
                      : 'Optional raw text hint from certificate'
                  }
                >
                  <Input
                    placeholder="VD: GMDSS GOC No: VN-GOC-2025-991 Exp: 2030-06-30"
                    value={row.rawTextHint}
                    onChangeText={(val) => updateRow(row.draftId, { rawTextHint: val })}
                  />
                </Field>

                <Row wrap gap={space.md}>
                  <Field
                    label={isVi ? 'Loại chứng chỉ' : 'Certificate Type'}
                    style={{ flexGrow: 1, flexBasis: 220 }}
                  >
                    <Select
                      label={isVi ? 'Loại chứng chỉ' : 'Certificate Type'}
                      value={row.certTypeCode}
                      onChange={(val) => updateRow(row.draftId, { certTypeCode: val })}
                      options={CERTIFICATE_TYPES.map((x) => ({
                        value: x.code,
                        label: getCertificateName(x.code, language),
                      }))}
                    />
                  </Field>
                  <Field
                    label={isVi ? 'Số hiệu bằng (bắt buộc kiểm tra)' : 'Certificate No.'}
                    style={{ flexGrow: 1, flexBasis: 160 }}
                  >
                    <Input
                      placeholder="VD: VN-HP-2026-019"
                      value={row.certNumber}
                      onChangeText={(val) => updateRow(row.draftId, { certNumber: val })}
                    />
                  </Field>
                  <Field
                    label={isVi ? 'Ngày hết hạn' : 'Expiry Date'}
                    style={{ flexGrow: 1, flexBasis: 160 }}
                  >
                    <DateField
                      label={isVi ? 'Ngày hết hạn' : 'Expiry Date'}
                      value={row.expiryDate}
                      onChange={(val) => updateRow(row.draftId, { expiryDate: val })}
                    />
                  </Field>
                </Row>
              </View>
            );
          })}
        </View>
      )}
    </Dialog>
  );
}

function CertDialog({
  initialType,
  onUploaded,
  onClose,
}: {
  initialType: string;
  onUploaded: () => void;
  onClose: () => void;
}) {
  const add = useSeafarerStore((s) => s.addCertToVault);
  const { language, dict } = useI18n();
  const life = getLifecycleDictionary(language).vaultExtended;
  const m5 = useM5Copy();
  const c = useCopy();

  const [type, setType] = useState(initialType);
  const [number, setNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [privateFileKey, setPrivateFileKey] = useState<string | null>(null);
  const [fileSizeBytes, setFileSizeBytes] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const pickAndUpload = async (mode: 'DOCUMENT' | 'GALLERY' | 'CAMERA') => {
    setUploadError(null);
    setUploading(true);
    try {
      const file = await pickDocumentOrImage(mode);
      if (!file) return;
      const { fileKey } = await api.storage.uploadAndVerify('certificates', file);
      setPrivateFileKey(fileKey);
      setFileSizeBytes(file.fileSizeBytes);
      onUploaded();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const sizeLabel = formatFileSizeShort(fileSizeBytes);

  return (
    <Dialog
      visible
      title={dict.vault.addCertTitle}
      width={560}
      onClose={onClose}
      footer={
        <>
          <Button kind="ghost" label={c('cancel')} onPress={onClose} />
          <Button
            disabled={!number.trim() || uploading}
            label={clean(dict.vault.saveToVaultBtn)}
            onPress={() =>
              void add({
                certTypeCode: type,
                certNumber: number.trim(),
                expiryDate: expiry || null,
                privateFileKey,
                fileSizeBytes,
              }).then(onClose)
            }
          />
        </>
      }
    >
      {uploadError && <Notice tone="danger">{uploadError}</Notice>}
      <Field label={c('certificate')}>
        <Select
          label={c('certificate')}
          value={type}
          onChange={setType}
          options={CERTIFICATE_TYPES.map((x) => ({
            value: x.code,
            label: getCertificateName(x.code, language),
          }))}
        />
      </Field>
      <Field label={dict.vault.certNumberPlaceholder.split(' (')[0]!}>
        <Input
          accessibilityLabel={dict.vault.certNumberPlaceholder}
          value={number}
          onChangeText={setNumber}
        />
      </Field>
      <Field label={c('expiry')} hint={dict.vault.certExpiryPlaceholder.match(/[(（](.+)[)）]/)?.[1]}>
        <DateField label={c('expiry')} value={expiry} onChange={setExpiry} />
      </Field>
      <Field label={life.uploadScanBtn}>
        {privateFileKey && (
          <Badge
            tone="ok"
            icon="check-circle"
            label={sizeLabel ? `${life.scanAttachedBadge} (${sizeLabel})` : life.scanAttachedBadge}
          />
        )}
        <Row wrap gap={space.sm}>
          <Button
            kind="secondary"
            size="sm"
            icon="upload"
            loading={uploading}
            label={m5('pickPdfOrFile')}
            onPress={() => void pickAndUpload('DOCUMENT')}
          />
          <Button
            kind="secondary"
            size="sm"
            icon="image"
            loading={uploading}
            label={m5('pickFromGallery')}
            onPress={() => void pickAndUpload('GALLERY')}
          />
          {Platform.OS !== 'web' && (
            <Button
              kind="secondary"
              size="sm"
              icon="camera"
              loading={uploading}
              label={m5('takePhoto')}
              onPress={() => void pickAndUpload('CAMERA')}
            />
          )}
        </Row>
      </Field>
    </Dialog>
  );
}

function SeaServiceDialog({ onClose }: { onClose: () => void }) {
  const add = useSeafarerStore((s) => s.addSeaService);
  const currentRank = useSeafarerStore((s) => s.currentRankCode);
  const { language, dict } = useI18n();
  const c = useCopy();
  const [name, setName] = useState('');
  const [imoOrVr, setImoOrVr] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [type, setType] = useState('BULK_CARRIER');
  const [rank, setRank] = useState(currentRank || 'DECK_CADET');
  const [signOnDate, setSignOnDate] = useState('');
  const [signOffDate, setSignOffDate] = useState('');
  const [dwt, setDwt] = useState('');
  const [kw, setKw] = useState('');
  const [months, setMonths] = useState('');
  const num = (v: string) => parseInt(v.replace(/\D/g, ''), 10) || 0;
  const cell = { flexGrow: 1, flexBasis: 140 } as const;
  return (
    <Dialog
      visible
      title={clean(dict.vault.addSeaServiceBtn)}
      width={560}
      onClose={onClose}
      footer={
        <>
          <Button kind="ghost" label={c('cancel')} onPress={onClose} />
          <Button
            disabled={!name.trim() || !num(dwt) || !num(kw) || !num(months)}
            label={c('save')}
            onPress={() => {
              add({
                vesselName: name.trim().toUpperCase(),
                imoOrVrNumber: imoOrVr.trim() || null,
                companyName: companyName.trim() || null,
                vesselTypeCode: type,
                rankCode: rank,
                signOnDate: signOnDate || undefined,
                signOffDate: signOffDate || null,
                dwt: num(dwt),
                engineKw: num(kw),
                monthsServed: num(months),
              });
              onClose();
            }}
          />
        </>
      }
    >
      <Row wrap gap={space.md}>
        <Field label={c('vesselName')} style={{ flexGrow: 1, flexBasis: 200 }}>
          <Input accessibilityLabel={c('vesselName')} value={name} onChangeText={setName} />
        </Field>
        <Field label="IMO / VR-SB" style={{ flexGrow: 1, flexBasis: 150 }}>
          <Input placeholder="IMO 9456123" value={imoOrVr} onChangeText={setImoOrVr} />
        </Field>
      </Row>
      <Field label={language === 'vi' ? 'Công ty quản lý / Chủ tàu' : 'Crewing / Shipping Company'}>
        <Input value={companyName} onChangeText={setCompanyName} />
      </Field>
      <Field label={c('vesselType')}>
        <Select
          label={c('vesselType')}
          value={type}
          onChange={setType}
          options={VESSEL_TYPES.map((v) => ({
            value: v.code,
            label: getVesselTypeName(v.code, language),
          }))}
        />
      </Field>
      <Field label={c('rank')}>
        <Select
          label={c('rank')}
          value={rank}
          onChange={setRank}
          options={MARITIME_RANKS.map((r) => ({
            value: r.code,
            label: getRankName(r.code, language, { withShortCode: true }),
          }))}
        />
      </Field>
      <Row wrap gap={space.md}>
        <Field label="Sign-on" style={cell}>
          <DateField label="Sign-on" value={signOnDate} onChange={setSignOnDate} />
        </Field>
        <Field label="Sign-off" style={cell}>
          <DateField label="Sign-off" value={signOffDate} onChange={setSignOffDate} />
        </Field>
      </Row>
      <Row wrap gap={space.md}>
        <Field label="DWT" style={cell}>
          <Input accessibilityLabel="DWT" keyboardType="number-pad" value={dwt} onChangeText={setDwt} />
        </Field>
        <Field label={c('power')} style={cell}>
          <Input accessibilityLabel={c('power')} keyboardType="number-pad" value={kw} onChangeText={setKw} />
        </Field>
        <Field label={c('months')} style={cell}>
          <Input
            accessibilityLabel={c('months')}
            keyboardType="number-pad"
            value={months}
            onChangeText={setMonths}
          />
        </Field>
      </Row>
    </Dialog>
  );
}

