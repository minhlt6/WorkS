import type { SeafarerCvDocument } from '@crewlink/maritime-constants';
import type { SyncConflictItemDto, VerificationStatus } from '@crewlink/shared-types';

export interface LocalCertificateRecord {
  id: string;
  userId?: string;
  certTypeCode: string;
  certNumber: string;
  issuingAuthority: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  localPrivateUri: string | null;
  remotePrivateKey: string | null;
  verifyStatus?: string;
  rejectionReason?: string | null;
  syncState: string;
  version?: number | null;
  baseSnapshotJson?: string | null;
  updatedAt: string;
}

export interface OfflineSeaServiceRecord {
  id: string;
  vesselName: string;
  vesselTypeCode: string;
  rankCode: string;
  dwt: number;
  grt?: number | null;
  engineKw: number;
  mainEngineMake?: string | null;
  monthsServed: number;
  signOnDate?: string;
  signOffDate?: string | null;
  companyName?: string | null;
  imoOrVrNumber?: string | null;
  flagState?: string | null;
  endorsementStatus?: 'UNVERIFIED' | 'ENDORSED' | 'REJECTED';
  endorsedByCompanyName?: string | null;
  version?: number;
  baseSnapshot?: Record<string, unknown> | null;
  syncState?: 'SYNCED' | 'PENDING_UPLOAD';
}

export interface StoredBasicProfileData {
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  homeCityVi: string;
  nearestPortCode: string;
  seamanBookNumber: string;
  passportNumber: string;
  currentRankCode: string;
  certificateGradeVi: string;
  englishLevelVi: string;
  preferredRoute: 'DOMESTIC_VRSB' | 'INTERNATIONAL' | 'BOTH';
  preferredVesselTypes: string[];
  isAvailable: boolean;
  readyToJoinDate: string;
  expectedSalaryMin: number;
  expectedCurrency: 'USD' | 'VND';
  bio: string;
  defaultCoverNote: string;
  appliedTemplateId: string | null;
  bilingualMode: 'VI' | 'VI_EN';
  seaServices: OfflineSeaServiceRecord[];
  savedJobIds: string[];
  profileVersion?: number;
  profileBaseSnapshot?: Record<string, unknown> | null;
  pendingProfileDirty?: boolean;
  pendingDeletedCertIds?: string[];
  pendingDeletedSeaIds?: string[];
  deletedCertBaseVersions?: Record<string, number>;
  deletedSeaBaseVersions?: Record<string, number>;
  dirtyCvIds?: string[];
  deletedCvIds?: string[];
  cvBaseSnapshots?: Record<string, Record<string, unknown>>;
}

export interface TemplateCertificateInput {
  certTypeCode: string;
  certNumber: string;
  issuingAuthority: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  privateFileKey?: string | null;
  verifyStatus?: VerificationStatus;
  rejectionReason?: string | null;
}

const LEGACY_WEB_KEYS = [
  'crewlink_web_offline_certs',
  'crewlink_web_sync_outbox',
  'crewlink_web_basic_profile',
  'crewlink_web_saved_cvs_v2',
];

function vaultKey(
  userId: string,
  suffix: 'certs' | 'outbox' | 'profile' | 'cvs' | 'conflicts',
): string {
  return `crewlink_vault_${userId}_${suffix}`;
}

let activeVaultUserId: string | null = null;

function resolveVaultUserId(userId?: string | null): string | null {
  const id = (userId ?? activeVaultUserId)?.trim();
  return id ? id : null;
}

export async function initializeOfflineVault(userId?: string): Promise<void> {
  if (userId) {
    activeVaultUserId = userId;
  }
}

export async function listOfflineCertificates(userId?: string): Promise<{
  certs: LocalCertificateRecord[];
  pendingSyncCount: number;
}> {
  const uid = resolveVaultUserId(userId);
  if (!uid) {
    return { certs: [], pendingSyncCount: 0 };
  }

  const rawCerts = globalThis.localStorage?.getItem(vaultKey(uid, 'certs'));
  const rawOutbox = globalThis.localStorage?.getItem(vaultKey(uid, 'outbox'));
  try {
    const certs = rawCerts ? (JSON.parse(rawCerts) as LocalCertificateRecord[]) : [];
    const outbox = rawOutbox ? (JSON.parse(rawOutbox) as unknown[]) : [];
    return {
      certs: Array.isArray(certs) ? certs : [],
      pendingSyncCount: Array.isArray(outbox) ? outbox.length : 0,
    };
  } catch {
    return { certs: [], pendingSyncCount: 0 };
  }
}

export async function addOfflineCertificate(
  input: {
    certTypeCode: string;
    certNumber: string;
    expiryDate: string | null;
    issuingAuthority?: string | null;
    issueDate?: string | null;
    privateFileKey?: string | null;
  },
  userId?: string,
): Promise<LocalCertificateRecord | null> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return null;

  const id = `local_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const nowIso = new Date().toISOString();
  const record: LocalCertificateRecord = {
    id,
    userId: uid,
    certTypeCode: input.certTypeCode,
    certNumber: input.certNumber,
    issuingAuthority: input.issuingAuthority ?? null,
    issueDate: input.issueDate ?? null,
    expiryDate: input.expiryDate,
    localPrivateUri: null,
    remotePrivateKey: input.privateFileKey ?? null,
    verifyStatus: 'PENDING',
    rejectionReason: null,
    syncState: 'PENDING_UPLOAD',
    updatedAt: nowIso,
  };

  const { certs } = await listOfflineCertificates(uid);
  const nextCerts = [record, ...certs];
  const rawOutbox = globalThis.localStorage?.getItem(vaultKey(uid, 'outbox'));
  const outbox = rawOutbox ? (JSON.parse(rawOutbox) as unknown[]) : [];
  outbox.push({ entityType: 'CERTIFICATE', action: 'UPSERT', record, createdAt: nowIso });
  globalThis.localStorage?.setItem(vaultKey(uid, 'certs'), JSON.stringify(nextCerts));
  globalThis.localStorage?.setItem(vaultKey(uid, 'outbox'), JSON.stringify(outbox));
  return record;
}

export async function updateOfflineCertificateFileKey(
  certId: string,
  remotePrivateKey: string,
  userId?: string,
): Promise<void> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return;
  const nowIso = new Date().toISOString();
  const { certs } = await listOfflineCertificates(uid);
  const nextCerts = certs.map((c) => {
    if (c.id !== certId) return c;
    const baseSnapshotJson =
      c.baseSnapshotJson ??
      (typeof c.version === 'number'
        ? JSON.stringify({
            certTypeCode: c.certTypeCode,
            certNumber: c.certNumber,
            issuingAuthority: c.issuingAuthority ?? null,
            issueDate: c.issueDate ?? null,
            expiryDate: c.expiryDate ?? null,
            privateFileKey: c.remotePrivateKey ?? null,
          })
        : null);
    return {
      ...c,
      baseSnapshotJson,
      remotePrivateKey,
      syncState: 'PENDING_UPLOAD',
      updatedAt: nowIso,
    };
  });
  globalThis.localStorage?.setItem(vaultKey(uid, 'certs'), JSON.stringify(nextCerts));
}

export async function replaceOfflineCertificates(
  records: LocalCertificateRecord[],
  userId?: string,
): Promise<void> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return;

  const normalized: LocalCertificateRecord[] = records.map((r) => ({
    ...r,
    userId: uid,
    verifyStatus: r.verifyStatus ?? 'PENDING',
    rejectionReason: r.rejectionReason ?? null,
    syncState: r.syncState || 'SYNCED',
    version: r.version ?? null,
    baseSnapshotJson: r.baseSnapshotJson ?? null,
  }));
  globalThis.localStorage?.setItem(vaultKey(uid, 'certs'), JSON.stringify(normalized));
  if (!normalized.some((c) => c.syncState !== 'SYNCED')) {
    globalThis.localStorage?.removeItem(vaultKey(uid, 'outbox'));
  }
}

export async function removeOfflineCertificate(certId: string, userId?: string): Promise<void> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return;

  const { certs } = await listOfflineCertificates(uid);
  const nextCerts = certs.filter((c) => c.id !== certId);
  globalThis.localStorage?.setItem(vaultKey(uid, 'certs'), JSON.stringify(nextCerts));
}

export async function applyTemplateCertificatesOffline(
  seeds: TemplateCertificateInput[],
  mode: 'REPLACE' | 'MERGE_MISSING',
  userId?: string,
): Promise<void> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return;

  const nowIso = new Date().toISOString();
  const baseTs = Date.now();
  const { certs } = await listOfflineCertificates(uid);
  const existingCodes = new Set(certs.map((c) => c.certTypeCode));
  const toInsert =
    mode === 'REPLACE' ? seeds : seeds.filter((s) => !existingCodes.has(s.certTypeCode));

  const created: LocalCertificateRecord[] = toInsert.map((s, idx) => ({
    id: `tpl_cert_${baseTs}_${idx}`,
    userId: uid,
    certTypeCode: s.certTypeCode,
    certNumber: s.certNumber,
    issuingAuthority: s.issuingAuthority,
    issueDate: s.issueDate,
    expiryDate: s.expiryDate,
    localPrivateUri: null,
    remotePrivateKey: s.privateFileKey ?? null,
    verifyStatus: s.verifyStatus ?? 'PENDING',
    rejectionReason: s.rejectionReason ?? null,
    syncState: 'PENDING_UPLOAD',
    updatedAt: nowIso,
  }));

  const nextCerts = mode === 'REPLACE' ? created : [...created, ...certs];
  const rawOutbox = globalThis.localStorage?.getItem(vaultKey(uid, 'outbox'));
  const outbox = rawOutbox ? (JSON.parse(rawOutbox) as unknown[]) : [];
  if (created.length > 0) {
    outbox.push({
      entityType: 'CERTIFICATE_BATCH',
      action: mode,
      count: created.length,
      createdAt: nowIso,
    });
  }
  globalThis.localStorage?.setItem(vaultKey(uid, 'certs'), JSON.stringify(nextCerts));
  globalThis.localStorage?.setItem(vaultKey(uid, 'outbox'), JSON.stringify(outbox));
}

export async function loadOfflineBasicProfile(
  userId?: string,
): Promise<StoredBasicProfileData | null> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return null;

  const raw = globalThis.localStorage?.getItem(vaultKey(uid, 'profile'));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredBasicProfileData;
  } catch {
    return null;
  }
}

export async function saveOfflineBasicProfile(
  profile: StoredBasicProfileData,
  userId?: string,
): Promise<void> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return;

  globalThis.localStorage?.setItem(vaultKey(uid, 'profile'), JSON.stringify(profile));
}

export async function loadOfflineSavedCvs(
  userId?: string,
): Promise<SeafarerCvDocument[] | null> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return null;

  const raw = globalThis.localStorage?.getItem(vaultKey(uid, 'cvs'));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SeafarerCvDocument[]) : null;
  } catch {
    return null;
  }
}

export async function saveOfflineSavedCvs(
  cvs: SeafarerCvDocument[],
  userId?: string,
): Promise<void> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return;

  globalThis.localStorage?.setItem(vaultKey(uid, 'cvs'), JSON.stringify(cvs));
}

export async function loadOfflineSyncConflicts(
  userId?: string,
): Promise<SyncConflictItemDto[]> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return [];

  const raw = globalThis.localStorage?.getItem(vaultKey(uid, 'conflicts'));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SyncConflictItemDto[]) : [];
  } catch {
    return [];
  }
}

export async function saveOfflineSyncConflicts(
  conflicts: SyncConflictItemDto[],
  userId?: string,
): Promise<void> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return;

  globalThis.localStorage?.setItem(vaultKey(uid, 'conflicts'), JSON.stringify(conflicts));
}

export async function clearOfflineOutboxSynced(userId?: string): Promise<void> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return;

  const { certs } = await listOfflineCertificates(uid);
  const synced = certs.map((c) => ({ ...c, syncState: 'SYNCED' }));
  globalThis.localStorage?.setItem(vaultKey(uid, 'certs'), JSON.stringify(synced));
  globalThis.localStorage?.removeItem(vaultKey(uid, 'outbox'));
}

export async function wipePrivateOfflineVaultOnLogout(userId?: string): Promise<void> {
  activeVaultUserId = null;

  const ls = globalThis.localStorage;
  if (!ls) return;

  if (userId) {
    ls.removeItem(vaultKey(userId, 'certs'));
    ls.removeItem(vaultKey(userId, 'outbox'));
    ls.removeItem(vaultKey(userId, 'profile'));
    ls.removeItem(vaultKey(userId, 'cvs'));
    ls.removeItem(vaultKey(userId, 'conflicts'));
  }

  for (let i = ls.length - 1; i >= 0; i--) {
    const k = ls.key(i);
    if (k && (k.startsWith('crewlink_vault_') || LEGACY_WEB_KEYS.includes(k))) {
      ls.removeItem(k);
    }
  }
}
