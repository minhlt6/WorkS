import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as SQLite from 'expo-sqlite';
import { and, count, desc, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { SeafarerCvDocument } from '@crewlink/maritime-constants';
import type { SyncConflictItemDto, VerificationStatus } from '@crewlink/shared-types';

// Drizzle SQLite Schema trên điện thoại Thuyền viên (scoped by userId)
export const localCertificatesTable = sqliteTable('local_certificates', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().default(''),
  certTypeCode: text('cert_type_code').notNull(),
  certNumber: text('cert_number').notNull(),
  issuingAuthority: text('issuing_authority'),
  issueDate: text('issue_date'),
  expiryDate: text('expiry_date'),
  localPrivateUri: text('local_private_uri'),
  remotePrivateKey: text('remote_private_key'),
  fileSizeBytes: integer('file_size_bytes'),
  verifyStatus: text('verify_status').default('PENDING').notNull(),
  rejectionReason: text('rejection_reason'),
  syncState: text('sync_state').default('SYNCED').notNull(),
  version: integer('version'),
  baseSnapshotJson: text('base_snapshot_json'),
  updatedAt: text('updated_at').notNull(),
});

export const localSavedJobsTable = sqliteTable('local_saved_jobs', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  companyName: text('company_name').notNull(),
  rankCode: text('rank_code').notNull(),
  vesselTypeCode: text('vessel_type_code').notNull(),
  salaryText: text('salary_text').notNull(),
  savedAt: text('saved_at').notNull(),
});

export const syncOutboxTable = sqliteTable('sync_outbox', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: text('user_id').notNull().default(''),
  entityType: text('entity_type').notNull(),
  action: text('action').notNull(),
  payloadJson: text('payload_json').notNull(),
  createdAt: text('created_at').notNull(),
});

export const localProfileKvTable = sqliteTable('local_profile_kv', {
  key: text('key').primaryKey(),
  valueJson: text('value_json').notNull(),
});

export interface LocalCertificateRecord {
  id: string;
  userId: string;
  certTypeCode: string;
  certNumber: string;
  issuingAuthority: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  localPrivateUri: string | null;
  remotePrivateKey: string | null;
  fileSizeBytes?: number | null;
  verifyStatus: string;
  rejectionReason: string | null;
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
  seaStatus?: 'ONBOARD' | 'SHORE_LEAVE' | 'READY_TO_JOIN';
  estimatedSignOffDate?: string;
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

function sqliteProfileKey(userId: string): string {
  return `${userId}::basic_profile`;
}

function sqliteSavedCvsKey(userId: string): string {
  return `${userId}::saved_cvs_v2`;
}

function sqliteSyncConflictsKey(userId: string): string {
  return `${userId}::sync_conflicts`;
}

let activeVaultUserId: string | null = null;

function resolveVaultUserId(userId?: string | null): string | null {
  const id = (userId ?? activeVaultUserId)?.trim();
  return id ? id : null;
}

const sqliteConnection =
  Platform.OS === 'web' ? null : SQLite.openDatabaseSync('crewlink_offline_vault.db');
const nativeDb = sqliteConnection ? drizzle(sqliteConnection) : null;

export const PRIVATE_DOCUMENT_VAULT_DIR = `${FileSystem.documentDirectory ?? ''}private_certificate_vault/`;

export async function initializeOfflineVault(userId?: string): Promise<void> {
  if (userId) {
    activeVaultUserId = userId;
  }

  if (Platform.OS === 'web') {
    return;
  }

  sqliteConnection?.execSync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS local_certificates (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL DEFAULT '',
      cert_type_code TEXT NOT NULL,
      cert_number TEXT NOT NULL,
      issuing_authority TEXT,
      issue_date TEXT,
      expiry_date TEXT,
      local_private_uri TEXT,
      remote_private_key TEXT,
      file_size_bytes INTEGER,
      verify_status TEXT NOT NULL DEFAULT 'PENDING',
      rejection_reason TEXT,
      sync_state TEXT NOT NULL DEFAULT 'SYNCED',
      version INTEGER,
      base_snapshot_json TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS local_saved_jobs (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      company_name TEXT NOT NULL,
      rank_code TEXT NOT NULL,
      vessel_type_code TEXT NOT NULL,
      salary_text TEXT NOT NULL,
      saved_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sync_outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL DEFAULT '',
      entity_type TEXT NOT NULL,
      action TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS local_profile_kv (
      key TEXT PRIMARY KEY NOT NULL,
      value_json TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS local_certs_user_updated_idx ON local_certificates (user_id, updated_at DESC);
    CREATE INDEX IF NOT EXISTS sync_outbox_user_idx ON sync_outbox (user_id);
  `);

  for (const alterSql of [
    `ALTER TABLE local_certificates ADD COLUMN user_id TEXT NOT NULL DEFAULT '';`,
    `ALTER TABLE local_certificates ADD COLUMN file_size_bytes INTEGER;`,
    `ALTER TABLE local_certificates ADD COLUMN verify_status TEXT NOT NULL DEFAULT 'PENDING';`,
    `ALTER TABLE local_certificates ADD COLUMN rejection_reason TEXT;`,
    `ALTER TABLE local_certificates ADD COLUMN version INTEGER;`,
    `ALTER TABLE local_certificates ADD COLUMN base_snapshot_json TEXT;`,
    `ALTER TABLE sync_outbox ADD COLUMN user_id TEXT NOT NULL DEFAULT '';`,
  ]) {
    try {
      sqliteConnection?.execSync(alterSql);
    } catch {
      // Column already exists
    }
  }

  if (FileSystem.documentDirectory) {
    const dirInfo = await FileSystem.getInfoAsync(PRIVATE_DOCUMENT_VAULT_DIR);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(PRIVATE_DOCUMENT_VAULT_DIR, { intermediates: true });
    }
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

  if (Platform.OS === 'web') {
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

  if (!nativeDb) {
    return { certs: [], pendingSyncCount: 0 };
  }

  const [certs, outboxCountRows] = await Promise.all([
    nativeDb
      .select()
      .from(localCertificatesTable)
      .where(eq(localCertificatesTable.userId, uid))
      .orderBy(desc(localCertificatesTable.updatedAt)),
    nativeDb
      .select({ total: count() })
      .from(syncOutboxTable)
      .where(eq(syncOutboxTable.userId, uid)),
  ]);
  return { certs, pendingSyncCount: Number(outboxCountRows[0]?.total ?? 0) };
}

export async function addOfflineCertificate(
  input: {
    certTypeCode: string;
    certNumber: string;
    expiryDate: string | null;
    issuingAuthority?: string | null;
    issueDate?: string | null;
    privateFileKey?: string | null;
    fileSizeBytes?: number | null;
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
    fileSizeBytes: input.fileSizeBytes ?? null,
    verifyStatus: 'PENDING',
    rejectionReason: null,
    syncState: 'PENDING_UPLOAD',
    updatedAt: nowIso,
  };

  if (Platform.OS === 'web') {
    const { certs } = await listOfflineCertificates(uid);
    const nextCerts = [record, ...certs];
    const rawOutbox = globalThis.localStorage?.getItem(vaultKey(uid, 'outbox'));
    const outbox = rawOutbox ? (JSON.parse(rawOutbox) as unknown[]) : [];
    outbox.push({ entityType: 'CERTIFICATE', action: 'UPSERT', record, createdAt: nowIso });
    globalThis.localStorage?.setItem(vaultKey(uid, 'certs'), JSON.stringify(nextCerts));
    globalThis.localStorage?.setItem(vaultKey(uid, 'outbox'), JSON.stringify(outbox));
    return record;
  }

  if (!nativeDb || !sqliteConnection) return null;

  sqliteConnection.withTransactionSync(() => {
    nativeDb
      .insert(localCertificatesTable)
      .values({
        ...record,
        fileSizeBytes: record.fileSizeBytes ?? null,
        version: record.version ?? null,
        baseSnapshotJson: record.baseSnapshotJson ?? null,
      })
      .run();
    nativeDb
      .insert(syncOutboxTable)
      .values({
        userId: uid,
        entityType: 'CERTIFICATE',
        action: 'UPSERT',
        payloadJson: JSON.stringify(record),
        createdAt: nowIso,
      })
      .run();
  });
  return record;
}

export async function updateOfflineCertificateFileKey(
  certId: string,
  remotePrivateKey: string,
  userId?: string,
  fileSizeBytes?: number | null,
): Promise<void> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return;
  const nowIso = new Date().toISOString();

  const buildPreEditSnapshot = (c: LocalCertificateRecord): string | null => {
    if (c.baseSnapshotJson) return c.baseSnapshotJson;
    if (typeof c.version !== 'number') return null;
    return JSON.stringify({
      certTypeCode: c.certTypeCode,
      certNumber: c.certNumber,
      issuingAuthority: c.issuingAuthority ?? null,
      issueDate: c.issueDate ?? null,
      expiryDate: c.expiryDate ?? null,
      privateFileKey: c.remotePrivateKey ?? null,
    });
  };

  if (Platform.OS === 'web') {
    const { certs } = await listOfflineCertificates(uid);
    const nextCerts = certs.map((c) =>
      c.id === certId
        ? {
            ...c,
            baseSnapshotJson: buildPreEditSnapshot(c),
            remotePrivateKey,
            fileSizeBytes: fileSizeBytes !== undefined ? fileSizeBytes : (c.fileSizeBytes ?? null),
            syncState: 'PENDING_UPLOAD',
            updatedAt: nowIso,
          }
        : c,
    );
    globalThis.localStorage?.setItem(vaultKey(uid, 'certs'), JSON.stringify(nextCerts));
    return;
  }

  if (!nativeDb) return;
  const existingRows = await nativeDb
    .select()
    .from(localCertificatesTable)
    .where(and(eq(localCertificatesTable.id, certId), eq(localCertificatesTable.userId, uid)));
  const existing = existingRows[0];
  const baseSnapshotJson = existing ? buildPreEditSnapshot(existing) : null;

  await nativeDb
    .update(localCertificatesTable)
    .set({
      remotePrivateKey,
      ...(fileSizeBytes !== undefined ? { fileSizeBytes } : {}),
      ...(baseSnapshotJson ? { baseSnapshotJson } : {}),
      syncState: 'PENDING_UPLOAD',
      updatedAt: nowIso,
    })
    .where(and(eq(localCertificatesTable.id, certId), eq(localCertificatesTable.userId, uid)));
}

export async function replaceOfflineCertificates(
  records: LocalCertificateRecord[],
  userId?: string,
): Promise<void> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return;

  const normalized = records.map((r) => ({
    ...r,
    userId: uid,
    fileSizeBytes: r.fileSizeBytes ?? null,
    verifyStatus: r.verifyStatus ?? 'PENDING',
    rejectionReason: r.rejectionReason ?? null,
    syncState: r.syncState || 'SYNCED',
    version: r.version ?? null,
    baseSnapshotJson: r.baseSnapshotJson ?? null,
  }));
  const allSynced = !normalized.some((c) => c.syncState !== 'SYNCED');

  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(vaultKey(uid, 'certs'), JSON.stringify(normalized));
    if (allSynced) {
      globalThis.localStorage?.removeItem(vaultKey(uid, 'outbox'));
    }
    return;
  }

  if (!nativeDb || !sqliteConnection) return;
  sqliteConnection.withTransactionSync(() => {
    nativeDb.delete(localCertificatesTable).where(eq(localCertificatesTable.userId, uid)).run();
    if (normalized.length > 0) {
      nativeDb.insert(localCertificatesTable).values(normalized).run();
    }
    if (allSynced) {
      nativeDb.delete(syncOutboxTable).where(eq(syncOutboxTable.userId, uid)).run();
    }
  });
}

export async function removeOfflineCertificate(certId: string, userId?: string): Promise<void> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return;

  if (Platform.OS === 'web') {
    const { certs } = await listOfflineCertificates(uid);
    const nextCerts = certs.filter((c) => c.id !== certId);
    globalThis.localStorage?.setItem(vaultKey(uid, 'certs'), JSON.stringify(nextCerts));
    return;
  }

  if (!nativeDb) return;
  await nativeDb
    .delete(localCertificatesTable)
    .where(and(eq(localCertificatesTable.id, certId), eq(localCertificatesTable.userId, uid)));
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

  if (Platform.OS === 'web') {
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
    return;
  }

  if (!nativeDb || !sqliteConnection) return;

  const existing = await nativeDb
    .select()
    .from(localCertificatesTable)
    .where(eq(localCertificatesTable.userId, uid));
  const existingCodes = new Set(existing.map((c) => c.certTypeCode));

  const toInsert =
    mode === 'REPLACE' ? seeds : seeds.filter((s) => !existingCodes.has(s.certTypeCode));

  const records: LocalCertificateRecord[] = toInsert.map((s, idx) => ({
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

  sqliteConnection.withTransactionSync(() => {
    if (mode === 'REPLACE') {
      nativeDb.delete(localCertificatesTable).where(eq(localCertificatesTable.userId, uid)).run();
    }

    if (records.length > 0) {
      nativeDb
        .insert(localCertificatesTable)
        .values(
          records.map((r) => ({
            ...r,
            version: r.version ?? null,
            baseSnapshotJson: r.baseSnapshotJson ?? null,
          })),
        )
        .run();
      nativeDb
        .insert(syncOutboxTable)
        .values({
          userId: uid,
          entityType: 'CERTIFICATE_BATCH',
          action: mode,
          payloadJson: JSON.stringify({ count: records.length }),
          createdAt: nowIso,
        })
        .run();
    }
  });
}

export async function loadOfflineBasicProfile(
  userId?: string,
): Promise<StoredBasicProfileData | null> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return null;

  if (Platform.OS === 'web') {
    const raw = globalThis.localStorage?.getItem(vaultKey(uid, 'profile'));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as StoredBasicProfileData;
    } catch {
      return null;
    }
  }

  if (!nativeDb) return null;
  const rows = await nativeDb
    .select()
    .from(localProfileKvTable)
    .where(eq(localProfileKvTable.key, sqliteProfileKey(uid)));
  if (!rows[0]) return null;
  try {
    return JSON.parse(rows[0].valueJson) as StoredBasicProfileData;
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

  const serialized = JSON.stringify(profile);
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(vaultKey(uid, 'profile'), serialized);
    return;
  }

  if (!nativeDb) return;
  await nativeDb
    .insert(localProfileKvTable)
    .values({ key: sqliteProfileKey(uid), valueJson: serialized })
    .onConflictDoUpdate({
      target: localProfileKvTable.key,
      set: { valueJson: serialized },
    });
}

export async function loadOfflineSavedCvs(
  userId?: string,
): Promise<SeafarerCvDocument[] | null> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return null;

  if (Platform.OS === 'web') {
    const raw = globalThis.localStorage?.getItem(vaultKey(uid, 'cvs'));
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SeafarerCvDocument[]) : null;
    } catch {
      return null;
    }
  }

  if (!nativeDb) return null;
  const rows = await nativeDb
    .select()
    .from(localProfileKvTable)
    .where(eq(localProfileKvTable.key, sqliteSavedCvsKey(uid)));
  if (!rows[0]) return null;
  try {
    const parsed = JSON.parse(rows[0].valueJson);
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

  const serialized = JSON.stringify(cvs);
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(vaultKey(uid, 'cvs'), serialized);
    return;
  }

  if (!nativeDb) return;
  await nativeDb
    .insert(localProfileKvTable)
    .values({ key: sqliteSavedCvsKey(uid), valueJson: serialized })
    .onConflictDoUpdate({
      target: localProfileKvTable.key,
      set: { valueJson: serialized },
    });
}

export async function loadOfflineSyncConflicts(
  userId?: string,
): Promise<SyncConflictItemDto[]> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return [];

  if (Platform.OS === 'web') {
    const raw = globalThis.localStorage?.getItem(vaultKey(uid, 'conflicts'));
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SyncConflictItemDto[]) : [];
    } catch {
      return [];
    }
  }

  if (!nativeDb) return [];
  const rows = await nativeDb
    .select()
    .from(localProfileKvTable)
    .where(eq(localProfileKvTable.key, sqliteSyncConflictsKey(uid)));
  if (!rows[0]) return [];
  try {
    const parsed = JSON.parse(rows[0].valueJson);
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

  const serialized = JSON.stringify(conflicts);
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(vaultKey(uid, 'conflicts'), serialized);
    return;
  }

  if (!nativeDb) return;
  await nativeDb
    .insert(localProfileKvTable)
    .values({ key: sqliteSyncConflictsKey(uid), valueJson: serialized })
    .onConflictDoUpdate({
      target: localProfileKvTable.key,
      set: { valueJson: serialized },
    });
}

export async function clearOfflineOutboxSynced(userId?: string): Promise<void> {
  const uid = resolveVaultUserId(userId);
  if (!uid) return;

  if (Platform.OS === 'web') {
    const { certs } = await listOfflineCertificates(uid);
    const synced = certs.map((c) => ({ ...c, syncState: 'SYNCED' }));
    globalThis.localStorage?.setItem(vaultKey(uid, 'certs'), JSON.stringify(synced));
    globalThis.localStorage?.removeItem(vaultKey(uid, 'outbox'));
    return;
  }

  if (!nativeDb || !sqliteConnection) return;
  sqliteConnection.withTransactionSync(() => {
    nativeDb
      .update(localCertificatesTable)
      .set({ syncState: 'SYNCED' })
      .where(eq(localCertificatesTable.userId, uid))
      .run();
    nativeDb.delete(syncOutboxTable).where(eq(syncOutboxTable.userId, uid)).run();
  });
}

export async function wipePrivateOfflineVaultOnLogout(userId?: string): Promise<void> {
  activeVaultUserId = null;

  if (Platform.OS === 'web') {
    const ls = globalThis.localStorage;
    if (ls) {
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
    return;
  }

  sqliteConnection?.execSync(`
    DELETE FROM local_certificates;
    DELETE FROM local_saved_jobs;
    DELETE FROM sync_outbox;
    DELETE FROM local_profile_kv;
  `);
  if (FileSystem.documentDirectory) {
    await FileSystem.deleteAsync(PRIVATE_DOCUMENT_VAULT_DIR, { idempotent: true });
    await FileSystem.makeDirectoryAsync(PRIVATE_DOCUMENT_VAULT_DIR, { intermediates: true });
  }
}
