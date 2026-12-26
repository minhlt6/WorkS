import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CERTIFICATE_TYPES,
  evaluateCertificateExpiry,
  getCertificateName,
  getLifecycleDictionary,
  getRankName,
  getRecommendedCertsForJob,
  getVerifyStatusLabel,
  getVesselTypeName,
  MARITIME_RANKS,
  VESSEL_TYPES,
} from '@crewlink/maritime-constants';
import { useM5Copy } from '../../constants/m5-i18n';
import { api } from '../../services/api-client';
import { pickDocumentOrImage } from '../../services/file-picker';
import { useAuthStore } from '../../store/auth.store';
import { useI18n } from '../../store/language.store';
import { useSeafarerStore } from '../../store/seafarer.store';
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
  Loading,
  Notice,
  Row,
  SectionTitle,
  Select,
  space,
  T,
  useCopy,
  Input,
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
  const queryClient = useQueryClient();
  const { language, dict, cvDict, fmt, langOption } = useI18n();
  const t = dict.vault;
  const life = getLifecycleDictionary(language).vaultExtended;
  const m5 = useM5Copy();
  const c = useCopy();

  const [filter, setFilter] = useState<CertFilter>('ALL');
  const [certDraft, setCertDraft] = useState<string | null>(null);
  const [addingService, setAddingService] = useState(false);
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
      await s.attachCertScanKey(certId, fileKey);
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

  return (
    <View style={{ gap: space.xl }}>
      {s.syncConflicts.length > 0 && (
        <Notice
          tone="danger"
          title={
            language === 'vi'
              ? `Phát hiện ${s.syncConflicts.length} xung đột đồng bộ đa thiết bị`
              : `${s.syncConflicts.length} multi-device sync conflict(s) detected`
          }
        >
          <View style={{ gap: space.sm }}>
            <T variant="small">
              {language === 'vi'
                ? 'Một số hồ sơ hoặc chứng chỉ vừa được cập nhật trên thiết bị khác khi máy này đang ngoại tuyến. Dữ liệu của bạn được giữ an toàn — hãy chọn phiên bản muốn lưu.'
                : 'Some profile items or certificates were modified on another device while this device was offline. Your local edits are safely preserved — review and choose which version to keep.'}
            </T>
            <Row wrap>
              <Button
                kind="primary"
                size="sm"
                icon="git-merge"
                label={
                  language === 'vi'
                    ? `Xem & Giải quyết (${s.syncConflicts.length})`
                    : `Review & Resolve (${s.syncConflicts.length})`
                }
                onPress={() => setConflictDialogOpen(true)}
              />
            </Row>
          </View>
        </Notice>
      )}
      <Card>
        <SectionTitle
          title={fmt(t.offlineTitle, { count: s.certificates.length })}
          sub={t.offlineSub.split('. ')[0] + '.'}
          action={
            <Row wrap>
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
                          <Badge tone="ok" icon="paperclip" label={life.scanAttachedBadge} />
                          <Button
                            kind="secondary"
                            size="sm"
                            icon="eye"
                            label={life.viewScanBtn}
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

      <Card>
        <SectionTitle
          title={fmt(t.seaServiceTitle, { trips: s.seaServices.length, months: seaMonths })}
          action={<Button icon="plus" label={c('add')} onPress={() => setAddingService(true)} />}
        />
        {s.seaServices.length === 0 ? (
          <Empty icon="anchor" title={c('noSea')} />
        ) : (
          <View>
            {s.seaServices.map((v, i) => (
              <View key={v.id}>
                {i > 0 && <Divider />}
                <Row gap={space.md} wrap style={{ paddingVertical: 12 }}>
                  <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0, gap: 2 }}>
                    <T variant="strong">{v.vesselName}</T>
                    <T variant="small" tone="inkMuted">
                      {`${getRankName(v.rankCode, language, { withShortCode: true })} • ${getVesselTypeName(v.vesselTypeCode, language, { short: true })} • ${v.dwt.toLocaleString()} DWT`}
                    </T>
                  </View>
                  <Badge
                    tone={v.endorsementStatus === 'ENDORSED' ? 'ok' : 'neutral'}
                    label={
                      v.endorsementStatus === 'ENDORSED'
                        ? v.endorsedByCompanyName
                          ? `${life.endorsedBadge} (${v.endorsedByCompanyName})`
                          : life.endorsedBadge
                        : life.unverifiedBadge
                    }
                  />
                  <T variant="strong">{fmt(t.monthsTag, { months: v.monthsServed })}</T>
                  <IconButton
                    icon="trash-2"
                    label={`${c('remove')} ${v.vesselName}`}
                    onPress={() => s.removeSeaService(v.id)}
                  />
                </Row>
              </View>
            ))}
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
      {addingService && <SeaServiceDialog onClose={() => setAddingService(false)} />}
      <SyncConflictDialog
        visible={conflictDialogOpen && s.syncConflicts.length > 0}
        onClose={() => setConflictDialogOpen(false)}
        onResolved={(msg) => onNotice(msg)}
      />
    </View>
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
      onUploaded();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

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
          <Badge tone="ok" icon="check-circle" label={life.scanAttachedBadge} />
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
  const [type, setType] = useState('BULK_CARRIER');
  const [rank, setRank] = useState(currentRank || 'DECK_CADET');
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
                vesselTypeCode: type,
                rankCode: rank,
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
      <Field label={c('vesselName')}>
        <Input accessibilityLabel={c('vesselName')} value={name} onChangeText={setName} />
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
