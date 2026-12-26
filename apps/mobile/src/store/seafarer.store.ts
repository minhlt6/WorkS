import { AppState } from 'react-native';
import { create } from 'zustand';
import {
  CERTIFICATE_TYPES,
  createBlankCvDocument,
  createCvDocumentFromLayoutOption,
  type CvCustomFieldItem,
  type CvCustomSection,
  type CvDocumentLanguage,
  type CvLayoutStyle,
  type CvPersonalFieldKey,
  type CvSectionKey,
  type CvThemeColorCode,
  DEFAULT_CV_SECTION_ORDER,
  generateAutoSeafarerBioVi,
  getRecommendedCertsForJob,
  getWorkplaceCountry,
  getWorkRegion,
  MARITIME_DEPARTMENTS,
  MARITIME_PORTS,
  MARITIME_RANKS,
  parseRawInformationToCv,
  type RouteScope,
  type SeafarerCvDocument,
  VESSEL_TYPES,
} from '@crewlink/maritime-constants';
import type {
  SeafarerBasicProfileDto,
  SeafarerCertificateDto,
  SeaServiceLogDto,
  SyncConflictItemDto,
} from '@crewlink/shared-types';
import { api, apiRequest } from '../services/api-client';
import {
  addOfflineCertificate,
  applyTemplateCertificatesOffline,
  clearOfflineOutboxSynced,
  initializeOfflineVault,
  listOfflineCertificates,
  loadOfflineBasicProfile,
  loadOfflineSavedCvs,
  loadOfflineSyncConflicts,
  LocalCertificateRecord,
  removeOfflineCertificate,
  replaceOfflineCertificates,
  saveOfflineBasicProfile,
  saveOfflineSavedCvs,
  saveOfflineSyncConflicts,
  StoredBasicProfileData,
  TemplateCertificateInput,
  updateOfflineCertificateFileKey,
} from '../storage/offline-db';

export interface LocalSeaServiceEntry {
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

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (id?: string | null): id is string => Boolean(id && UUID_REGEX.test(id));

function buildCertBaseSnapshot(c: {
  certTypeCode: string;
  certNumber: string;
  issuingAuthority?: string | null;
  issueDate?: string | null;
  expiryDate?: string | null;
  privateFileKey?: string | null;
  remotePrivateKey?: string | null;
}): Record<string, unknown> {
  const fileKey = c.privateFileKey !== undefined ? c.privateFileKey : c.remotePrivateKey;
  return {
    certTypeCode: c.certTypeCode.trim(),
    certNumber: c.certNumber.trim(),
    issuingAuthority: c.issuingAuthority?.trim() || null,
    issueDate: c.issueDate ? String(c.issueDate).slice(0, 10) : null,
    expiryDate: c.expiryDate ? String(c.expiryDate).slice(0, 10) : null,
    privateFileKey: fileKey?.trim() || null,
  };
}

function buildSeaBaseSnapshot(s: {
  vesselName: string;
  vesselTypeCode: string;
  imoOrVrNumber?: string | null;
  flagState?: string | null;
  dwt?: number | null;
  grt?: number | null;
  engineKw?: number | null;
  mainEngineMake?: string | null;
  rankCode: string;
  companyName?: string | null;
  signOnDate?: string | null;
  signOffDate?: string | null;
  monthsServed: number;
}): Record<string, unknown> {
  return {
    vesselName: s.vesselName.trim(),
    vesselTypeCode: s.vesselTypeCode.trim(),
    imoOrVrNumber: s.imoOrVrNumber?.trim() || null,
    flagState: s.flagState?.trim() || null,
    dwt: s.dwt ?? null,
    grt: s.grt ?? null,
    engineKw: s.engineKw ?? null,
    mainEngineMake: s.mainEngineMake?.trim() || null,
    rankCode: s.rankCode.trim(),
    companyName: s.companyName?.trim() || null,
    signOnDate: s.signOnDate ? String(s.signOnDate).slice(0, 10) : '',
    signOffDate: s.signOffDate ? String(s.signOffDate).slice(0, 10) : null,
    monthsServed: s.monthsServed,
  };
}

function buildProfileSnapshotFromDto(p: SeafarerBasicProfileDto): Record<string, unknown> {
  return {
    fullName: p.fullName,
    email: p.email,
    phone: p.phone,
    dateOfBirth: p.dateOfBirth ?? null,
    homeCityVi: p.homeCityVi,
    nearestPortCode: p.nearestPortCode,
    seamanBookNumber: p.seamanBookNumber ?? null,
    passportNumber: p.passportNumber ?? null,
    currentRankCode: p.currentRankCode,
    certificateGradeVi: p.certificateGradeVi,
    englishLevelVi: p.englishLevelVi,
    isAvailable: p.isAvailable,
    seaStatus: p.seaStatus ?? (p.isAvailable ? 'READY_TO_JOIN' : 'SHORE_LEAVE'),
    estimatedSignOffDate: p.estimatedSignOffDate ?? null,
    readyToJoinDate: p.readyToJoinDate ?? null,
    preferredRoute: p.preferredRoute,
    preferredVesselTypes: p.preferredVesselTypes,
    expectedSalaryMin: p.expectedSalaryMin ?? null,
    expectedCurrency: p.expectedCurrency,
    bio: p.bio ?? null,
    defaultCoverNote: p.defaultCoverNote ?? null,
    appliedTemplateId: p.appliedTemplateId ?? null,
  };
}

function buildCvSnapshotFromDoc(cv: SeafarerCvDocument): Record<string, unknown> {
  const clone = JSON.parse(JSON.stringify(cv)) as Record<string, unknown>;
  delete clone.updatedAt;
  delete clone.version;
  delete clone.conflict;
  return clone;
}

function parseJsonObjectSafe(raw?: string | null): Record<string, unknown> | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Ignore malformed snapshot JSON
  }
  return undefined;
}

function mapServerCertToLocal(c: SeafarerCertificateDto, userId: string): LocalCertificateRecord {
  return {
    id: c.id,
    userId,
    certTypeCode: c.certTypeCode,
    certNumber: c.certNumber,
    issuingAuthority: c.issuingAuthority,
    issueDate: c.issueDate,
    expiryDate: c.expiryDate,
    localPrivateUri: null,
    remotePrivateKey: c.privateFileKey,
    fileSizeBytes: c.fileSizeBytes ?? null,
    verifyStatus: c.verifyStatus,
    rejectionReason: c.rejectionReason,
    syncState: 'SYNCED',
    version: c.version ?? 1,
    baseSnapshotJson: JSON.stringify(buildCertBaseSnapshot(c)),
    updatedAt: c.updatedAt,
  };
}

function mapServerSeaToLocal(s: SeaServiceLogDto): LocalSeaServiceEntry {
  return {
    id: s.id,
    vesselName: s.vesselName,
    vesselTypeCode: s.vesselTypeCode,
    rankCode: s.rankCode,
    dwt: s.dwt ?? 0,
    grt: s.grt ?? null,
    engineKw: s.engineKw ?? 0,
    mainEngineMake: s.mainEngineMake ?? null,
    monthsServed: s.monthsServed,
    signOnDate: s.signOnDate,
    signOffDate: s.signOffDate,
    companyName: s.companyName,
    imoOrVrNumber: s.imoOrVrNumber,
    flagState: s.flagState,
    endorsementStatus: s.endorsementStatus,
    endorsedByCompanyName: s.endorsedByCompanyName,
    version: s.version ?? 1,
    baseSnapshot: buildSeaBaseSnapshot(s),
    syncState: 'SYNCED',
  };
}

export interface RecentJobSearchItem {
  id: string;
  label: string;
  positionSummary: string;
  locationSummary: string;
  keyword: string;
  department: string;
  rankCode: string;
  vesselTypeCode: string;
  workRegion: string;
  workCountry: string;
  joiningPortCode: string;
  locationQuery: string;
  searchedAt: string;
}

export interface RecordSearchInput {
  keyword?: string;
  department?: string;
  rankCode?: string;
  vesselTypeCode?: string;
  workRegion?: string;
  workCountry?: string;
  joiningPortCode?: string;
  locationQuery?: string;
}

export type BasicProfilePatch = Partial<{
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
  preferredRoute: RouteScope;
  preferredVesselTypes: string[];
  isAvailable: boolean;
  seaStatus: 'ONBOARD' | 'SHORE_LEAVE' | 'READY_TO_JOIN';
  estimatedSignOffDate: string;
  readyToJoinDate: string;
  expectedSalaryMin: number;
  expectedCurrency: 'USD' | 'VND';
  bio: string;
  defaultCoverNote: string;
  appliedTemplateId: string | null;
  bilingualMode: 'VI' | 'VI_EN';
}>;

interface SeafarerWorkspaceState {
  activeUserId: string | null;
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
  preferredRoute: RouteScope;
  preferredVesselTypes: string[];
  isAvailable: boolean;
  seaStatus: 'ONBOARD' | 'SHORE_LEAVE' | 'READY_TO_JOIN';
  estimatedSignOffDate: string;
  readyToJoinDate: string;
  expectedSalaryMin: number;
  expectedCurrency: 'USD' | 'VND';
  bio: string;
  defaultCoverNote: string;
  appliedTemplateId: string | null;
  bilingualMode: 'VI' | 'VI_EN';
  seaServices: LocalSeaServiceEntry[];
  certificates: LocalCertificateRecord[];
  pendingSyncCount: number;
  savedJobIds: string[];
  isVaultLoaded: boolean;

  // Offline Sync Outbox, Versioning & Multi-Device Conflict State
  profileVersion?: number;
  profileBaseSnapshot: Record<string, unknown> | null;
  pendingProfileDirty: boolean;
  pendingDeletedCertIds: string[];
  pendingDeletedSeaIds: string[];
  deletedCertBaseVersions: Record<string, number>;
  deletedSeaBaseVersions: Record<string, number>;
  dirtyCvIds: string[];
  deletedCvIds: string[];
  cvBaseSnapshots: Record<string, Record<string, unknown>>;
  syncConflicts: SyncConflictItemDto[];

  // Global workplace filter state (shared between AppShellHeader, HeroSearchConsole & Job Board)
  selectedWorkRegion: string;
  selectedWorkCountry: string;
  selectedJoiningPortCode: string;
  locationQuery: string;
  isLocationModalOpen: boolean;

  // Multi-CV Builder State
  savedCvs: SeafarerCvDocument[];
  activeCvId: string;

  // User-scoped Recent Searches & Viewed Jobs
  recentSearches: RecentJobSearchItem[];
  recentViewedJobIds: string[];

  loadVault: (userId: string) => Promise<void>;
  resetSessionData: (options?: { wipeAllStoredRecents?: boolean }) => void;
  setActiveCv: (cvId: string) => void;
  updateCvDocument: (
    cvId: string,
    updater: (prev: SeafarerCvDocument) => SeafarerCvDocument,
  ) => void;
  createCvFromPreset: (params: {
    templateId: string;
    layoutStyle?: CvLayoutStyle;
    themeColor?: CvThemeColorCode;
    docLanguage?: CvDocumentLanguage;
    hiddenSections?: CvSectionKey[];
    hiddenPersonalFields?: CvPersonalFieldKey[];
    customPersonalFields?: CvCustomFieldItem[];
    customSections?: CvCustomSection[];
    emptyContentSkeleton?: boolean;
    clearExperiences?: boolean;
    cvTitleOverride?: string;
    autoFillPersonal?: boolean;
    replaceActive?: boolean;
  }) => SeafarerCvDocument;
  importRawInfoToActiveCv: (rawText: string) => {
    extractedFieldsVi: string[];
    matchedCount: number;
  };
  pullVaultDataIntoActiveCv: () => void;
  commitSaveCv: (
    cvId: string,
    options?: { setAsDefault?: boolean },
  ) => Promise<'SERVER' | 'OFFLINE'>;
  duplicateSavedCv: (cvId: string) => SeafarerCvDocument | null;
  deleteSavedCv: (cvId: string) => void;
  setDefaultSavedCv: (cvId: string) => void;
  updateProfile: (patch: BasicProfilePatch) => void;
  syncRecommendedCertsForCurrentRank: () => Promise<number>;
  autoGenerateBio: () => void;
  syncAuthIdentity: (user: {
    id?: string;
    fullName: string;
    email: string;
    phone: string | null;
  }) => void;
  addSeaService: (entry: Omit<LocalSeaServiceEntry, 'id'>) => void;
  removeSeaService: (serviceId: string) => void;
  completeVoyageSignOff: (
    voyageId: string,
    input: {
      signOffDate: string;
      restDays?: number;
      readyToJoinDate?: string;
      syncToDefaultCv?: boolean;
    },
  ) => Promise<boolean>;
  addCertToVault: (input: {
    certTypeCode: string;
    certNumber: string;
    expiryDate: string | null;
    issuingAuthority?: string | null;
    issueDate?: string | null;
    privateFileKey?: string | null;
    fileSizeBytes?: number | null;
  }) => Promise<void>;
  attachCertScanKey: (
    certId: string,
    privateFileKey: string,
    fileSizeBytes?: number | null,
  ) => Promise<void>;
  removeCertFromVault: (certId: string) => Promise<void>;
  syncVaultToCloud: () => Promise<boolean>;
  markOutboxSynced: () => Promise<void>;
  resolveSyncConflict: (
    conflictId: string,
    choice: 'KEEP_LOCAL' | 'KEEP_SERVER',
  ) => Promise<void>;
  toggleSavedJob: (jobId: string) => void;
  setWorkplaceFilter: (
    patch: Partial<{
      workRegion: string;
      workCountry: string;
      joiningPortCode: string;
      locationQuery: string;
    }>,
  ) => void;
  setLocationModalOpen: (open: boolean) => void;
  recordRecentSearch: (input: RecordSearchInput) => void;
  removeRecentSearch: (id: string) => void;
  clearRecentSearches: () => void;
  recordViewedJob: (jobId: string) => void;
}

const LEGACY_RECENT_SEARCHES_KEY = 'crewlink_recent_searches_v1';
const LEGACY_RECENT_VIEWED_KEY = 'crewlink_recent_viewed_v1';
const STORAGE_DEBOUNCE_MS = 350;

function recentSearchesKey(userId: string | null): string | null {
  return userId ? `crewlink_recent_searches_v2_${userId}` : null;
}

function recentViewedKey(userId: string | null): string | null {
  return userId ? `crewlink_recent_viewed_v2_${userId}` : null;
}

function safeReadStoredRecentSearches(userId: string | null): RecentJobSearchItem[] {
  const key = recentSearchesKey(userId);
  if (!key) return [];
  try {
    if (typeof globalThis.localStorage === 'undefined') {
      return [];
    }
    const raw = globalThis.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Partial<RecentJobSearchItem> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => ({
        id: typeof item.id === 'string' && item.id ? item.id : `rs-restored-${idx}`,
        label: typeof item.label === 'string' ? item.label : '',
        positionSummary: typeof item.positionSummary === 'string' ? item.positionSummary : '',
        locationSummary: typeof item.locationSummary === 'string' ? item.locationSummary : '',
        keyword: typeof item.keyword === 'string' ? item.keyword : '',
        department: typeof item.department === 'string' && item.department ? item.department : 'ALL',
        rankCode: typeof item.rankCode === 'string' && item.rankCode ? item.rankCode : 'ALL',
        vesselTypeCode:
          typeof item.vesselTypeCode === 'string' && item.vesselTypeCode
            ? item.vesselTypeCode
            : 'ALL',
        workRegion: typeof item.workRegion === 'string' && item.workRegion ? item.workRegion : 'ALL',
        workCountry:
          typeof item.workCountry === 'string' && item.workCountry ? item.workCountry : 'ALL',
        joiningPortCode:
          typeof item.joiningPortCode === 'string' && item.joiningPortCode
            ? item.joiningPortCode
            : 'ALL',
        locationQuery: typeof item.locationQuery === 'string' ? item.locationQuery : '',
        searchedAt:
          typeof item.searchedAt === 'string' && item.searchedAt
            ? item.searchedAt
            : new Date().toISOString(),
      }));
  } catch {
    return [];
  }
}

function safeSaveRecentSearches(userId: string | null, items: RecentJobSearchItem[]) {
  const key = recentSearchesKey(userId);
  if (!key) return;
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem(key, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function safeReadRecentViewed(userId: string | null): string[] {
  const key = recentViewedKey(userId);
  if (!key) return [];
  try {
    if (typeof globalThis.localStorage === 'undefined') return [];
    const raw = globalThis.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

function safeSaveRecentViewed(userId: string | null, ids: string[]) {
  const key = recentViewedKey(userId);
  if (!key) return;
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem(key, JSON.stringify(ids));
    }
  } catch {
    // Ignore
  }
}

function wipeStoredRecents(userId?: string | null) {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return;
    ls.removeItem(LEGACY_RECENT_SEARCHES_KEY);
    ls.removeItem(LEGACY_RECENT_VIEWED_KEY);
    if (userId) {
      ls.removeItem(`crewlink_recent_searches_v2_${userId}`);
      ls.removeItem(`crewlink_recent_viewed_v2_${userId}`);
      return;
    }
    for (let i = ls.length - 1; i >= 0; i--) {
      const k = ls.key(i);
      if (
        k &&
        (k.startsWith('crewlink_recent_searches_') || k.startsWith('crewlink_recent_viewed_'))
      ) {
        ls.removeItem(k);
      }
    }
  } catch {
    // Ignore
  }
}

function buildSearchSummaries(input: {
  keyword: string;
  department: string;
  rankCode: string;
  vesselTypeCode: string;
  workRegion: string;
  workCountry: string;
  joiningPortCode: string;
  locationQuery: string;
}): { label: string; positionSummary: string; locationSummary: string } {
  const posParts: string[] = [];
  if (input.keyword) {
    posParts.push(input.keyword);
  }
  if (input.rankCode !== 'ALL') {
    const rank = MARITIME_RANKS.find((r) => r.code === input.rankCode);
    posParts.push(rank ? `${rank.nameVi} (${rank.shortCode})` : input.rankCode);
  } else if (input.department !== 'ALL' && !input.keyword) {
    const dep =
      MARITIME_DEPARTMENTS[input.department as keyof typeof MARITIME_DEPARTMENTS];
    posParts.push(dep ? dep.nameVi : input.department);
  }
  if (input.vesselTypeCode !== 'ALL') {
    const vt = VESSEL_TYPES.find((v) => v.code === input.vesselTypeCode);
    posParts.push(vt ? vt.nameVi.split(' (')[0]! : input.vesselTypeCode);
  }

  let locationSummary = '';
  if (input.joiningPortCode !== 'ALL') {
    const port = MARITIME_PORTS.find((p) => p.code === input.joiningPortCode);
    const country = getWorkplaceCountry(port?.countryCode ?? input.workCountry);
    const portShort = port?.nameVi.replace(/^Cảng\s+/, '') ?? input.joiningPortCode;
    locationSummary = country ? `${country.flag} ${portShort}` : portShort;
  } else if (input.workCountry !== 'ALL') {
    const country = getWorkplaceCountry(input.workCountry);
    locationSummary = country ? `${country.flag} ${country.nameVi}` : input.workCountry;
  } else if (input.workRegion !== 'ALL') {
    const region = getWorkRegion(input.workRegion);
    locationSummary = region ? `${region.icon} ${region.nameVi}` : input.workRegion;
  } else if (input.locationQuery) {
    locationSummary = `📍 ${input.locationQuery}`;
  }

  const positionSummary = posParts.join(' • ');
  const labelParts = [positionSummary, locationSummary].filter(Boolean);
  const label = labelParts.join(' • ');

  return { label, positionSummary, locationSummary };
}

function addMonthsToIsoDate(months: number | null): string | null {
  if (months === null) return null;
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

function extractPersistableProfile(state: SeafarerWorkspaceState): StoredBasicProfileData {
  return {
    fullName: state.fullName,
    email: state.email,
    phone: state.phone,
    dateOfBirth: state.dateOfBirth,
    homeCityVi: state.homeCityVi,
    nearestPortCode: state.nearestPortCode,
    seamanBookNumber: state.seamanBookNumber,
    passportNumber: state.passportNumber,
    currentRankCode: state.currentRankCode,
    certificateGradeVi: state.certificateGradeVi,
    englishLevelVi: state.englishLevelVi,
    preferredRoute: state.preferredRoute,
    preferredVesselTypes: state.preferredVesselTypes,
    isAvailable: state.isAvailable,
    seaStatus: state.seaStatus,
    estimatedSignOffDate: state.estimatedSignOffDate,
    readyToJoinDate: state.readyToJoinDate,
    expectedSalaryMin: state.expectedSalaryMin,
    expectedCurrency: state.expectedCurrency,
    bio: state.bio,
    defaultCoverNote: state.defaultCoverNote,
    appliedTemplateId: state.appliedTemplateId,
    bilingualMode: state.bilingualMode,
    seaServices: state.seaServices,
    savedJobIds: state.savedJobIds,
    profileVersion: state.profileVersion,
    profileBaseSnapshot: state.profileBaseSnapshot,
    pendingProfileDirty: state.pendingProfileDirty,
    pendingDeletedCertIds: state.pendingDeletedCertIds,
    pendingDeletedSeaIds: state.pendingDeletedSeaIds,
    deletedCertBaseVersions: state.deletedCertBaseVersions,
    deletedSeaBaseVersions: state.deletedSeaBaseVersions,
    dirtyCvIds: state.dirtyCvIds,
    deletedCvIds: state.deletedCvIds,
    cvBaseSnapshots: state.cvBaseSnapshots,
  };
}

function computePendingSyncCount(params: {
  certificates: LocalCertificateRecord[];
  seaServices: LocalSeaServiceEntry[];
  pendingDeletedCertIds: string[];
  pendingDeletedSeaIds: string[];
  pendingProfileDirty?: boolean;
  dirtyCvIds?: string[];
  deletedCvIds?: string[];
}): number {
  const dirtyCerts = params.certificates.filter(
    (c) => !isUuid(c.id) || c.syncState !== 'SYNCED',
  ).length;
  const dirtySea = params.seaServices.filter(
    (s) => !isUuid(s.id) || s.syncState === 'PENDING_UPLOAD',
  ).length;
  return (
    dirtyCerts +
    dirtySea +
    params.pendingDeletedCertIds.length +
    params.pendingDeletedSeaIds.length +
    (params.pendingProfileDirty ? 1 : 0) +
    (params.dirtyCvIds?.length ?? 0) +
    (params.deletedCvIds?.length ?? 0)
  );
}

function upsertConflictsList(
  existing: SyncConflictItemDto[],
  incoming: SyncConflictItemDto[],
): SyncConflictItemDto[] {
  if (incoming.length === 0) return existing;
  const byEntityKey = new Map<string, SyncConflictItemDto>();
  for (const item of existing) {
    byEntityKey.set(`${item.entityType}::${item.entityId}`, item);
  }
  for (const item of incoming) {
    byEntityKey.set(`${item.entityType}::${item.entityId}`, item);
  }
  return Array.from(byEntityKey.values());
}

function createEmptyCvDocumentSkeleton(overrides?: {
  id?: string;
  cvTitle?: string;
  isDefaultForApply?: boolean;
  fullName?: string;
  phone?: string;
  email?: string;
  dateOfBirth?: string;
  addressText?: string;
  seamanBookNumber?: string;
  passportNumber?: string;
  readyToJoinDate?: string;
}): SeafarerCvDocument {
  return createBlankCvDocument({
    id: overrides?.id ?? `cv-${Date.now()}`,
    cvTitle: overrides?.cvTitle ?? 'CV Hàng hải',
    isDefaultForApply: overrides?.isDefaultForApply ?? false,
    layoutStyle: 'maritime-executive-header',
    themeColor: 'CLASSIC_SLATE',
    docLanguage: 'BILINGUAL',
    fullName: overrides?.fullName ?? '',
    phone: overrides?.phone ?? '',
    email: overrides?.email ?? '',
    dateOfBirth: overrides?.dateOfBirth ?? '',
    addressText: overrides?.addressText ?? '',
    seamanBookNumber: overrides?.seamanBookNumber ?? '',
    passportNumber: overrides?.passportNumber ?? '',
    readyToJoinDate: overrides?.readyToJoinDate ?? '',
  });
}

function normalizeStoredCvDocument(raw: SeafarerCvDocument): SeafarerCvDocument {
  const base = createEmptyCvDocumentSkeleton({
    id: typeof raw.id === 'string' && raw.id ? raw.id : `cv-${Date.now()}`,
    cvTitle: typeof raw.cvTitle === 'string' && raw.cvTitle ? raw.cvTitle : 'CV Hàng hải',
  });
  return {
    ...base,
    ...raw,
    cvTitle: typeof raw.cvTitle === 'string' ? raw.cvTitle : base.cvTitle,
    fullName: typeof raw.fullName === 'string' ? raw.fullName : '',
    phone: typeof raw.phone === 'string' ? raw.phone : '',
    email: typeof raw.email === 'string' ? raw.email : '',
    dateOfBirth: typeof raw.dateOfBirth === 'string' ? raw.dateOfBirth : '',
    addressText: typeof raw.addressText === 'string' ? raw.addressText : '',
    seamanBookNumber: typeof raw.seamanBookNumber === 'string' ? raw.seamanBookNumber : '',
    passportNumber: typeof raw.passportNumber === 'string' ? raw.passportNumber : '',
    certificateGradeText:
      typeof raw.certificateGradeText === 'string' ? raw.certificateGradeText : '',
    targetPositionTitle:
      typeof raw.targetPositionTitle === 'string' ? raw.targetPositionTitle : '',
    summaryText: typeof raw.summaryText === 'string' ? raw.summaryText : '',
    availabilityText: typeof raw.availabilityText === 'string' ? raw.availabilityText : '',
    expectedSalaryText: typeof raw.expectedSalaryText === 'string' ? raw.expectedSalaryText : '',
    readyToJoinDate: typeof raw.readyToJoinDate === 'string' ? raw.readyToJoinDate : '',
    sectionOrder:
      Array.isArray(raw.sectionOrder) && raw.sectionOrder.length > 0
        ? raw.sectionOrder
        : [...DEFAULT_CV_SECTION_ORDER],
    hiddenSections: Array.isArray(raw.hiddenSections) ? raw.hiddenSections : [],
    hiddenPersonalFields: Array.isArray(raw.hiddenPersonalFields) ? raw.hiddenPersonalFields : [],
    customPersonalFields: Array.isArray(raw.customPersonalFields) ? raw.customPersonalFields : [],
    customSections: Array.isArray(raw.customSections)
      ? raw.customSections.map((sec) => ({
          ...sec,
          title: typeof sec.title === 'string' ? sec.title : '',
          items: Array.isArray(sec.items) ? sec.items : [],
        }))
      : [],
    experiences: Array.isArray(raw.experiences) ? raw.experiences : [],
    certificates: Array.isArray(raw.certificates) ? raw.certificates : [],
    educations: Array.isArray(raw.educations) ? raw.educations : [],
    skills: Array.isArray(raw.skills) ? raw.skills : [],
    references: Array.isArray(raw.references) ? raw.references : [],
  };
}

let saveCvsTimer: ReturnType<typeof setTimeout> | null = null;
let saveProfileTimer: ReturnType<typeof setTimeout> | null = null;
let syncProfileRemoteTimer: ReturnType<typeof setTimeout> | null = null;
let loadingVaultPromise: Promise<void> | null = null;
let loadingVaultUserId: string | null = null;
let syncVaultPromise: Promise<boolean> | null = null;
let syncVaultQueued = false;
let mutationEpoch = 0;
let profileMutationEpoch = 0;
let autoSyncListenersRegistered = false;
let flushingOfflineExtras = false;

function clearPersistenceTimers() {
  if (saveCvsTimer) {
    clearTimeout(saveCvsTimer);
    saveCvsTimer = null;
  }
  if (saveProfileTimer) {
    clearTimeout(saveProfileTimer);
    saveProfileTimer = null;
  }
  if (syncProfileRemoteTimer) {
    clearTimeout(syncProfileRemoteTimer);
    syncProfileRemoteTimer = null;
  }
}

function scheduleSaveCvs(cvs: SeafarerCvDocument[], userId: string | null) {
  if (!userId) return;
  if (saveCvsTimer) clearTimeout(saveCvsTimer);
  saveCvsTimer = setTimeout(() => {
    saveCvsTimer = null;
    void saveOfflineSavedCvs(cvs, userId);
  }, STORAGE_DEBOUNCE_MS);
}

async function pushProfileToServer(
  state: SeafarerWorkspaceState,
  options?: { forceResolution?: 'CLIENT_WINS' | 'SERVER_WINS' },
): Promise<SeafarerBasicProfileDto | null> {
  const uid = state.activeUserId;
  if (!uid) return null;
  const epochAtStart = profileMutationEpoch;

  const payload: Record<string, unknown> = {
    dateOfBirth: state.dateOfBirth.trim() || null,
    homeCityVi: state.homeCityVi.trim() || 'Hải Phòng',
    nearestPortCode: state.nearestPortCode.trim() || 'VN_HPH',
    seamanBookNumber: state.seamanBookNumber.trim() || null,
    passportNumber: state.passportNumber.trim() || null,
    currentRankCode:
      state.currentRankCode.trim().length >= 2 ? state.currentRankCode.trim() : 'DECK_CADET',
    certificateGradeVi: state.certificateGradeVi.trim() || 'GCNKNCM Chuẩn STCW',
    englishLevelVi: state.englishLevelVi.trim() || 'Giao tiếp Hàng hải cơ bản',
    isAvailable: state.isAvailable,
    seaStatus: state.seaStatus,
    estimatedSignOffDate: state.estimatedSignOffDate.trim() || null,
    readyToJoinDate: state.readyToJoinDate.trim() || null,
    preferredRoute: state.preferredRoute,
    preferredVesselTypes:
      state.preferredVesselTypes.length > 0 ? state.preferredVesselTypes : ['BULK_CARRIER'],
    expectedSalaryMin: Math.max(0, Math.round(state.expectedSalaryMin || 0)),
    expectedCurrency: state.expectedCurrency,
    bio: state.bio.trim() || null,
    defaultCoverNote: state.defaultCoverNote.trim() || null,
    appliedTemplateId: state.appliedTemplateId ?? null,
  };

  if (state.fullName.trim().length >= 2) {
    payload.fullName = state.fullName.trim();
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.email.trim())) {
    payload.email = state.email.trim();
  }
  if (state.phone.trim().length >= 8) {
    payload.phone = state.phone.trim();
  }
  if (typeof state.profileVersion === 'number') {
    payload.baseVersion = state.profileVersion;
  }
  if (state.profileBaseSnapshot) {
    payload.baseSnapshot = state.profileBaseSnapshot;
  }
  if (options?.forceResolution) {
    payload.forceResolution = options.forceResolution;
  }

  const res = await apiRequest<SeafarerBasicProfileDto>('/seafarer/profile', {
    method: 'PUT',
    authenticated: true,
    body: JSON.stringify(payload),
  });

  if (useSeafarerStore.getState().activeUserId !== uid) {
    return res;
  }

  if (res.conflict) {
    const conflictItem = res.conflict;
    let nextConflictsSnap: SyncConflictItemDto[] = [];
    let nextStateSnap: SeafarerWorkspaceState | null = null;
    useSeafarerStore.setState((prev) => {
      if (prev.activeUserId !== uid) return prev;
      const nextConflicts = upsertConflictsList(prev.syncConflicts, [conflictItem]);
      nextConflictsSnap = nextConflicts;
      const nextState: SeafarerWorkspaceState = {
        ...prev,
        pendingProfileDirty: false,
        syncConflicts: nextConflicts,
        pendingSyncCount: computePendingSyncCount({
          certificates: prev.certificates,
          seaServices: prev.seaServices,
          pendingDeletedCertIds: prev.pendingDeletedCertIds,
          pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
          pendingProfileDirty: false,
          dirtyCvIds: prev.dirtyCvIds,
          deletedCvIds: prev.deletedCvIds,
        }),
      };
      nextStateSnap = nextState;
      return nextState;
    });
    await saveOfflineSyncConflicts(nextConflictsSnap, uid);
    if (nextStateSnap) {
      await saveOfflineBasicProfile(extractPersistableProfile(nextStateSnap), uid);
    }
    return res;
  }

  let clearedConflictsSnap: SyncConflictItemDto[] | null = null;
  let updatedStateSnap: SeafarerWorkspaceState | null = null;
  useSeafarerStore.setState((prev) => {
    if (prev.activeUserId !== uid) return prev;
    const nextConflicts = prev.syncConflicts.filter((c) => c.entityType !== 'PROFILE');
    if (nextConflicts.length !== prev.syncConflicts.length) {
      clearedConflictsSnap = nextConflicts;
    }
    const noNewerLocalEdits = profileMutationEpoch === epochAtStart;
    const nextProfileDirty = noNewerLocalEdits ? false : prev.pendingProfileDirty;
    const nextState: SeafarerWorkspaceState = {
      ...prev,
      ...(noNewerLocalEdits
        ? {
            fullName: res.fullName || prev.fullName,
            email: res.email || prev.email,
            phone: res.phone || prev.phone,
            dateOfBirth: res.dateOfBirth ?? '',
            homeCityVi: res.homeCityVi ?? prev.homeCityVi,
            nearestPortCode: res.nearestPortCode ?? prev.nearestPortCode,
            seamanBookNumber: res.seamanBookNumber ?? '',
            passportNumber: res.passportNumber ?? '',
            currentRankCode: res.currentRankCode || prev.currentRankCode,
            certificateGradeVi: res.certificateGradeVi ?? prev.certificateGradeVi,
            englishLevelVi: res.englishLevelVi ?? prev.englishLevelVi,
            preferredRoute: res.preferredRoute ?? prev.preferredRoute,
            preferredVesselTypes:
              Array.isArray(res.preferredVesselTypes) && res.preferredVesselTypes.length > 0
                ? res.preferredVesselTypes
                : prev.preferredVesselTypes,
            isAvailable: res.isAvailable ?? prev.isAvailable,
            seaStatus:
              res.seaStatus ??
              (res.isAvailable ? 'READY_TO_JOIN' : prev.seaStatus || 'SHORE_LEAVE'),
            estimatedSignOffDate: res.estimatedSignOffDate ?? '',
            readyToJoinDate: res.readyToJoinDate ?? '',
            expectedSalaryMin: res.expectedSalaryMin ?? prev.expectedSalaryMin,
            expectedCurrency: res.expectedCurrency ?? prev.expectedCurrency,
            bio: res.bio ?? '',
            defaultCoverNote: res.defaultCoverNote ?? '',
            appliedTemplateId: res.appliedTemplateId ?? null,
          }
        : {}),
      profileVersion: res.version ?? (prev.profileVersion ?? 0) + 1,
      profileBaseSnapshot: buildProfileSnapshotFromDto(res),
      pendingProfileDirty: nextProfileDirty,
      syncConflicts: nextConflicts,
      pendingSyncCount: computePendingSyncCount({
        certificates: prev.certificates,
        seaServices: prev.seaServices,
        pendingDeletedCertIds: prev.pendingDeletedCertIds,
        pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
        pendingProfileDirty: nextProfileDirty,
        dirtyCvIds: prev.dirtyCvIds,
        deletedCvIds: prev.deletedCvIds,
      }),
    };
    updatedStateSnap = nextState;
    return nextState;
  });

  if (clearedConflictsSnap) {
    await saveOfflineSyncConflicts(clearedConflictsSnap, uid);
  }
  if (updatedStateSnap) {
    await saveOfflineBasicProfile(extractPersistableProfile(updatedStateSnap), uid);
  }
  return res;
}

function scheduleSaveAndSyncProfile(
  nextState: SeafarerWorkspaceState,
  options?: { syncRemote?: boolean },
) {
  const userId = nextState.activeUserId;
  if (!userId) return;

  if (saveProfileTimer) clearTimeout(saveProfileTimer);
  saveProfileTimer = setTimeout(() => {
    saveProfileTimer = null;
    void saveOfflineBasicProfile(extractPersistableProfile(nextState), userId);
  }, STORAGE_DEBOUNCE_MS);

  if (options?.syncRemote) {
    if (syncProfileRemoteTimer) clearTimeout(syncProfileRemoteTimer);
    syncProfileRemoteTimer = setTimeout(() => {
      syncProfileRemoteTimer = null;
      const latest = useSeafarerStore.getState();
      if (latest.activeUserId === userId) {
        void pushProfileToServer(latest).catch(() => {
          // Offline / transient network errors keep pendingProfileDirty intact
        });
      }
    }, STORAGE_DEBOUNCE_MS);
  }
}

async function flushPendingCvsAndProfile(): Promise<void> {
  if (flushingOfflineExtras) return;
  flushingOfflineExtras = true;
  try {
    const st = useSeafarerStore.getState();
    const uid = st.activeUserId;
    if (!uid || !st.isVaultLoaded) return;

    const openProfileConflict = st.syncConflicts.some((c) => c.entityType === 'PROFILE');
    if (st.pendingProfileDirty && !openProfileConflict) {
      await pushProfileToServer(st).catch(() => {});
    }

    const latestAfterProf = useSeafarerStore.getState();
    if (latestAfterProf.activeUserId !== uid) return;

    // Retry pending CV deletions
    if (latestAfterProf.deletedCvIds.length > 0) {
      const succeededDeletes: string[] = [];
      for (const delId of latestAfterProf.deletedCvIds) {
        try {
          await apiRequest(`/seafarer/cvs/${delId}`, {
            method: 'DELETE',
            authenticated: true,
          });
          succeededDeletes.push(delId);
        } catch (err) {
          // If 404/already deleted on server, consider it synced
          if (err instanceof Error && err.message.includes('404')) {
            succeededDeletes.push(delId);
          }
        }
      }
      if (succeededDeletes.length > 0 && useSeafarerStore.getState().activeUserId === uid) {
        let nextSnap: SeafarerWorkspaceState | null = null;
        useSeafarerStore.setState((prev) => {
          const nextDeletedCvIds = prev.deletedCvIds.filter(
            (id) => !succeededDeletes.includes(id),
          );
          const nextSnapshots = { ...prev.cvBaseSnapshots };
          for (const id of succeededDeletes) {
            delete nextSnapshots[id];
          }
          const nextState: SeafarerWorkspaceState = {
            ...prev,
            deletedCvIds: nextDeletedCvIds,
            cvBaseSnapshots: nextSnapshots,
            pendingSyncCount: computePendingSyncCount({
              certificates: prev.certificates,
              seaServices: prev.seaServices,
              pendingDeletedCertIds: prev.pendingDeletedCertIds,
              pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
              pendingProfileDirty: prev.pendingProfileDirty,
              dirtyCvIds: prev.dirtyCvIds,
              deletedCvIds: nextDeletedCvIds,
            }),
          };
          nextSnap = nextState;
          return nextState;
        });
        if (nextSnap) {
          await saveOfflineBasicProfile(extractPersistableProfile(nextSnap), uid);
        }
      }
    }

    // Retry dirty CVs
    const latestForCvs = useSeafarerStore.getState();
    if (latestForCvs.activeUserId !== uid || latestForCvs.dirtyCvIds.length === 0) return;

    const conflictedCvIds = new Set(
      latestForCvs.syncConflicts.filter((c) => c.entityType === 'CV').map((c) => c.entityId),
    );
    for (const cvId of [...latestForCvs.dirtyCvIds]) {
      if (conflictedCvIds.has(cvId)) continue;
      const cur = useSeafarerStore.getState();
      if (cur.activeUserId !== uid) break;
      const doc = cur.savedCvs.find((c) => c.id === cvId);
      if (!doc) continue;

      const baseSnap = cur.cvBaseSnapshots[cvId];
      try {
        const res = await apiRequest<
          SeafarerCvDocument & { conflict?: SyncConflictItemDto | null }
        >('/seafarer/cvs', {
          method: 'POST',
          authenticated: true,
          body: JSON.stringify({
            ...doc,
            ...(typeof doc.version === 'number' ? { baseVersion: doc.version } : {}),
            ...(baseSnap ? { baseSnapshot: baseSnap } : {}),
          }),
        });
        if (useSeafarerStore.getState().activeUserId !== uid) break;

        if (res.conflict) {
          const conflictItem = res.conflict;
          let nextConflictsSnap: SyncConflictItemDto[] = [];
          useSeafarerStore.setState((prev) => {
            const nextConflicts = upsertConflictsList(prev.syncConflicts, [conflictItem]);
            nextConflictsSnap = nextConflicts;
            return { ...prev, syncConflicts: nextConflicts };
          });
          await saveOfflineSyncConflicts(nextConflictsSnap, uid);
        } else {
          const normCv = normalizeStoredCvDocument(res);
          let nextCvsSnap: SeafarerCvDocument[] = [];
          let nextStateSnap: SeafarerWorkspaceState | null = null;
          useSeafarerStore.setState((prev) => {
            const nextCvs = prev.savedCvs.map((c) => (c.id === cvId ? normCv : c));
            const nextDirtyCvIds = prev.dirtyCvIds.filter((id) => id !== cvId);
            const nextCvSnaps = {
              ...prev.cvBaseSnapshots,
              [cvId]: buildCvSnapshotFromDoc(normCv),
            };
            nextCvsSnap = nextCvs;
            const nextState: SeafarerWorkspaceState = {
              ...prev,
              savedCvs: nextCvs,
              dirtyCvIds: nextDirtyCvIds,
              cvBaseSnapshots: nextCvSnaps,
              pendingSyncCount: computePendingSyncCount({
                certificates: prev.certificates,
                seaServices: prev.seaServices,
                pendingDeletedCertIds: prev.pendingDeletedCertIds,
                pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
                pendingProfileDirty: prev.pendingProfileDirty,
                dirtyCvIds: nextDirtyCvIds,
                deletedCvIds: prev.deletedCvIds,
              }),
            };
            nextStateSnap = nextState;
            return nextState;
          });
          await saveOfflineSavedCvs(nextCvsSnap, uid);
          if (nextStateSnap) {
            await saveOfflineBasicProfile(extractPersistableProfile(nextStateSnap), uid);
          }
        }
      } catch {
        // Still offline; retain in dirtyCvIds
      }
    }
  } finally {
    flushingOfflineExtras = false;
  }
}

async function flushAllPendingOfflineWork(): Promise<void> {
  const st = useSeafarerStore.getState();
  if (!st.activeUserId || !st.isVaultLoaded) return;

  const conflictedCertIds = new Set(
    st.syncConflicts.filter((c) => c.entityType === 'CERTIFICATE').map((c) => c.entityId),
  );
  const conflictedSeaIds = new Set(
    st.syncConflicts.filter((c) => c.entityType === 'SEA_SERVICE').map((c) => c.entityId),
  );

  const hasPendingVaultWork =
    st.certificates.some(
      (c) => (!isUuid(c.id) || c.syncState !== 'SYNCED') && !conflictedCertIds.has(c.id),
    ) ||
    st.seaServices.some(
      (s) => (!isUuid(s.id) || s.syncState === 'PENDING_UPLOAD') && !conflictedSeaIds.has(s.id),
    ) ||
    st.pendingDeletedCertIds.some((id) => !conflictedCertIds.has(id)) ||
    st.pendingDeletedSeaIds.some((id) => !conflictedSeaIds.has(id));

  if (hasPendingVaultWork) {
    void st.syncVaultToCloud();
  }
  if (st.pendingProfileDirty || st.dirtyCvIds.length > 0 || st.deletedCvIds.length > 0) {
    void flushPendingCvsAndProfile();
  }
}

function ensureAutoSyncListenersRegistered(): void {
  if (autoSyncListenersRegistered) return;
  autoSyncListenersRegistered = true;

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('online', () => {
      void flushAllPendingOfflineWork();
    });
  }

  if (AppState && typeof AppState.addEventListener === 'function') {
    AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void flushAllPendingOfflineWork();
      }
    });
  }
}

const CLEAN_INITIAL_DATA = {
  activeUserId: null as string | null,
  fullName: '',
  email: '',
  phone: '',
  dateOfBirth: '',
  homeCityVi: '',
  nearestPortCode: 'VN_HPH',
  seamanBookNumber: '',
  passportNumber: '',
  currentRankCode: '',
  certificateGradeVi: '',
  englishLevelVi: '',
  preferredRoute: 'BOTH' as RouteScope,
  preferredVesselTypes: [] as string[],
  isAvailable: false,
  seaStatus: 'SHORE_LEAVE' as 'ONBOARD' | 'SHORE_LEAVE' | 'READY_TO_JOIN',
  estimatedSignOffDate: '',
  readyToJoinDate: '',
  expectedSalaryMin: 0,
  expectedCurrency: 'USD' as 'USD' | 'VND',
  bio: '',
  defaultCoverNote: '',
  appliedTemplateId: null as string | null,
  bilingualMode: 'VI_EN' as 'VI' | 'VI_EN',
  seaServices: [] as LocalSeaServiceEntry[],
  certificates: [] as LocalCertificateRecord[],
  pendingSyncCount: 0,
  savedJobIds: [] as string[],
  isVaultLoaded: false,
  profileVersion: undefined as number | undefined,
  profileBaseSnapshot: null as Record<string, unknown> | null,
  pendingProfileDirty: false,
  pendingDeletedCertIds: [] as string[],
  pendingDeletedSeaIds: [] as string[],
  deletedCertBaseVersions: {} as Record<string, number>,
  deletedSeaBaseVersions: {} as Record<string, number>,
  dirtyCvIds: [] as string[],
  deletedCvIds: [] as string[],
  cvBaseSnapshots: {} as Record<string, Record<string, unknown>>,
  syncConflicts: [] as SyncConflictItemDto[],
  selectedWorkRegion: 'ALL',
  selectedWorkCountry: 'ALL',
  selectedJoiningPortCode: 'ALL',
  locationQuery: '',
  isLocationModalOpen: false,
  savedCvs: [] as SeafarerCvDocument[],
  activeCvId: '',
  recentSearches: [] as RecentJobSearchItem[],
  recentViewedJobIds: [] as string[],
};

export const useSeafarerStore = create<SeafarerWorkspaceState>((set, get) => ({
  ...CLEAN_INITIAL_DATA,

  resetSessionData: (options) => {
    const prevUserId = get().activeUserId;
    clearPersistenceTimers();
    loadingVaultPromise = null;
    loadingVaultUserId = null;
    syncVaultPromise = null;
    syncVaultQueued = false;
    mutationEpoch = 0;
    profileMutationEpoch = 0;
    if (options?.wipeAllStoredRecents) {
      wipeStoredRecents(null);
    } else if (prevUserId) {
      wipeStoredRecents(prevUserId);
    }
    set({ ...CLEAN_INITIAL_DATA });
  },

  loadVault: async (userId) => {
    if (!userId) return;
    ensureAutoSyncListenersRegistered();
    if (loadingVaultPromise && loadingVaultUserId === userId) {
      return loadingVaultPromise;
    }

    loadingVaultUserId = userId;
    let runPromise: Promise<void> | null = null;
    runPromise = (async () => {
      try {
        set({ activeUserId: userId });

        await initializeOfflineVault(userId);

        // 1. Load offline outbox, profile, CVs, certificates, and persisted conflicts FIRST
        const [{ certs }, offlineProfile, offlineCvs, offlineConflicts] = await Promise.all([
          listOfflineCertificates(userId),
          loadOfflineBasicProfile(userId),
          loadOfflineSavedCvs(userId),
          loadOfflineSyncConflicts(userId),
        ]);

        if (get().activeUserId !== userId) return;

        // 2. Fetch remote data without clobbering offline pending edits/deletions
        const [remoteProfile, remoteCvs, remoteCerts, remoteSeaServices, remoteSaved] =
          await Promise.all([
            apiRequest<SeafarerBasicProfileDto>('/seafarer/profile', {
              authenticated: true,
            }).catch(() => null),
            apiRequest<SeafarerCvDocument[]>('/seafarer/cvs', {
              authenticated: true,
            }).catch(() => null),
            api.vault.getCertificates().catch(() => null),
            api.vault.getSeaServices().catch(() => null),
            api.vault.getSavedJobs().catch(() => null),
          ]);

        // Guard against user logout/switch while async load was in flight
        if (get().activeUserId !== userId) return;

        const storedSearches = safeReadStoredRecentSearches(userId);
        const storedViewed = safeReadRecentViewed(userId);

        const pendingDeletedCertIds = Array.isArray(offlineProfile?.pendingDeletedCertIds)
          ? offlineProfile.pendingDeletedCertIds
          : [];
        const pendingDeletedCertSet = new Set(pendingDeletedCertIds);

        const pendingDeletedSeaIds = Array.isArray(offlineProfile?.pendingDeletedSeaIds)
          ? offlineProfile.pendingDeletedSeaIds
          : [];
        const pendingDeletedSeaSet = new Set(pendingDeletedSeaIds);

        const deletedCertBaseVersions: Record<string, number> = {
          ...(offlineProfile?.deletedCertBaseVersions ?? {}),
        };
        const deletedSeaBaseVersions: Record<string, number> = {
          ...(offlineProfile?.deletedSeaBaseVersions ?? {}),
        };

        const dirtyCvIds = Array.isArray(offlineProfile?.dirtyCvIds)
          ? offlineProfile.dirtyCvIds
          : [];
        const dirtyCvSet = new Set(dirtyCvIds);

        const deletedCvIds = Array.isArray(offlineProfile?.deletedCvIds)
          ? offlineProfile.deletedCvIds
          : [];
        const deletedCvSet = new Set(deletedCvIds);

        const cvBaseSnapshots: Record<string, Record<string, unknown>> = {
          ...(offlineProfile?.cvBaseSnapshots ?? {}),
        };

        // Merge CVs protecting offline edits & pending deletions
        const localNormalizedCvs = Array.isArray(offlineCvs)
          ? offlineCvs
              .filter((c) => !deletedCvSet.has(c.id))
              .map(normalizeStoredCvDocument)
          : [];
        const localCvById = new Map(localNormalizedCvs.map((c) => [c.id, c]));

        let normalizedCvs: SeafarerCvDocument[] = localNormalizedCvs;
        if (Array.isArray(remoteCvs)) {
          const remoteFiltered = remoteCvs.filter((rc) => !deletedCvSet.has(rc.id));
          const remoteIdSet = new Set(remoteFiltered.map((rc) => rc.id));

          // Preserve local-only / dirty CVs not yet on server
          const localOnlyOrDirtyMissingOnServer = localNormalizedCvs.filter(
            (lc) => !remoteIdSet.has(lc.id) && (dirtyCvSet.has(lc.id) || lc.version === undefined),
          );

          const mergedRemoteCvs = remoteFiltered.map((rc) => {
            const normRemote = normalizeStoredCvDocument(rc);
            if (dirtyCvSet.has(rc.id) && localCvById.has(rc.id)) {
              if (!cvBaseSnapshots[rc.id]) {
                cvBaseSnapshots[rc.id] = buildCvSnapshotFromDoc(normRemote);
              }
              return localCvById.get(rc.id)!;
            }
            cvBaseSnapshots[normRemote.id] = buildCvSnapshotFromDoc(normRemote);
            return normRemote;
          });

          normalizedCvs = [...localOnlyOrDirtyMissingOnServer, ...mergedRemoteCvs];
          void saveOfflineSavedCvs(normalizedCvs, userId);
        }

        // Merge Certificates protecting pendingDeletedCertIds & local dirty/conflicted copies
        const conflictedCertIdSet = new Set(
          offlineConflicts.filter((c) => c.entityType === 'CERTIFICATE').map((c) => c.entityId),
        );
        const localCertFiltered = certs.filter((c) => !pendingDeletedCertSet.has(c.id));
        let mergedCerts: LocalCertificateRecord[] = localCertFiltered;

        if (Array.isArray(remoteCerts)) {
          const remoteFiltered = remoteCerts.filter((rc) => !pendingDeletedCertSet.has(rc.id));
          const remoteCertIds = new Set(remoteFiltered.map((rc) => rc.id));
          const localDirtyUuidById = new Map(
            localCertFiltered
              .filter(
                (c) =>
                  isUuid(c.id) && (c.syncState !== 'SYNCED' || conflictedCertIdSet.has(c.id)),
              )
              .map((c) => [c.id, c]),
          );

          const localTempOrDirtyDeletedRemotely = localCertFiltered.filter(
            (c) =>
              !isUuid(c.id) ||
              (!remoteCertIds.has(c.id) &&
                (c.syncState !== 'SYNCED' || conflictedCertIdSet.has(c.id))),
          );

          mergedCerts = [
            ...localTempOrDirtyDeletedRemotely,
            ...remoteFiltered.map((rc) =>
              localDirtyUuidById.has(rc.id)
                ? localDirtyUuidById.get(rc.id)!
                : mapServerCertToLocal(rc, userId),
            ),
          ];
          await replaceOfflineCertificates(mergedCerts, userId);
        }

        // Merge Sea Services protecting pendingDeletedSeaIds & local dirty/conflicted copies
        const conflictedSeaIdSet = new Set(
          offlineConflicts.filter((c) => c.entityType === 'SEA_SERVICE').map((c) => c.entityId),
        );
        const offlineSea: LocalSeaServiceEntry[] = Array.isArray(offlineProfile?.seaServices)
          ? offlineProfile.seaServices.filter((s) => !pendingDeletedSeaSet.has(s.id))
          : [];
        let mergedSea: LocalSeaServiceEntry[] = offlineSea;

        if (Array.isArray(remoteSeaServices)) {
          const remoteSeaFiltered = remoteSeaServices.filter(
            (rs) => !pendingDeletedSeaSet.has(rs.id),
          );
          const remoteSeaIds = new Set(remoteSeaFiltered.map((rs) => rs.id));
          const localDirtySeaById = new Map(
            offlineSea
              .filter(
                (s) =>
                  isUuid(s.id) &&
                  (s.syncState === 'PENDING_UPLOAD' || conflictedSeaIdSet.has(s.id)),
              )
              .map((s) => [s.id, s]),
          );

          const localTempOrDirtySeaMissingRemotely = offlineSea.filter(
            (s) =>
              !isUuid(s.id) ||
              (!remoteSeaIds.has(s.id) &&
                (s.syncState === 'PENDING_UPLOAD' || conflictedSeaIdSet.has(s.id))),
          );

          mergedSea = [
            ...localTempOrDirtySeaMissingRemotely,
            ...remoteSeaFiltered.map((rs) =>
              localDirtySeaById.has(rs.id)
                ? localDirtySeaById.get(rs.id)!
                : mapServerSeaToLocal(rs),
            ),
          ];
        }

        const offlineSaved = Array.isArray(offlineProfile?.savedJobIds)
          ? offlineProfile.savedJobIds
          : [];
        const mergedSavedIds = remoteSaved
          ? Array.from(new Set([...remoteSaved.savedJobIds, ...offlineSaved]))
          : offlineSaved;

        const isProfileDirtyLocally =
          Boolean(offlineProfile?.pendingProfileDirty) ||
          offlineConflicts.some((c) => c.entityType === 'PROFILE');
        const useRemoteProf = Boolean(remoteProfile && !isProfileDirtyLocally);

        const resolvedProfileVersion = useRemoteProf
          ? (remoteProfile!.version ?? 1)
          : (offlineProfile?.profileVersion ?? remoteProfile?.version);
        const resolvedProfileBaseSnap = useRemoteProf
          ? buildProfileSnapshotFromDto(remoteProfile!)
          : (offlineProfile?.profileBaseSnapshot ??
            (remoteProfile ? buildProfileSnapshotFromDto(remoteProfile) : null));
        const resolvedPendingProfileDirty = Boolean(offlineProfile?.pendingProfileDirty);

        set((state) => {
          if (state.activeUserId !== userId) return state;

          const defaultCv =
            normalizedCvs.find((c) => c.isDefaultForApply) ?? normalizedCvs[0] ?? null;

          const nextState: SeafarerWorkspaceState = {
            ...state,
            fullName: useRemoteProf
              ? (remoteProfile?.fullName ?? offlineProfile?.fullName ?? state.fullName)
              : (offlineProfile?.fullName ?? remoteProfile?.fullName ?? state.fullName),
            email: useRemoteProf
              ? (remoteProfile?.email ?? offlineProfile?.email ?? state.email)
              : (offlineProfile?.email ?? remoteProfile?.email ?? state.email),
            phone: useRemoteProf
              ? (remoteProfile?.phone ?? offlineProfile?.phone ?? state.phone)
              : (offlineProfile?.phone ?? remoteProfile?.phone ?? state.phone),
            dateOfBirth: useRemoteProf
              ? (remoteProfile?.dateOfBirth ?? offlineProfile?.dateOfBirth ?? state.dateOfBirth)
              : (offlineProfile?.dateOfBirth ?? remoteProfile?.dateOfBirth ?? state.dateOfBirth),
            homeCityVi: useRemoteProf
              ? (remoteProfile?.homeCityVi ?? offlineProfile?.homeCityVi ?? state.homeCityVi)
              : (offlineProfile?.homeCityVi ?? remoteProfile?.homeCityVi ?? state.homeCityVi),
            nearestPortCode: useRemoteProf
              ? (remoteProfile?.nearestPortCode ??
                offlineProfile?.nearestPortCode ??
                state.nearestPortCode)
              : (offlineProfile?.nearestPortCode ??
                remoteProfile?.nearestPortCode ??
                state.nearestPortCode),
            seamanBookNumber: useRemoteProf
              ? (remoteProfile?.seamanBookNumber ??
                offlineProfile?.seamanBookNumber ??
                state.seamanBookNumber)
              : (offlineProfile?.seamanBookNumber ??
                remoteProfile?.seamanBookNumber ??
                state.seamanBookNumber),
            passportNumber: useRemoteProf
              ? (remoteProfile?.passportNumber ??
                offlineProfile?.passportNumber ??
                state.passportNumber)
              : (offlineProfile?.passportNumber ??
                remoteProfile?.passportNumber ??
                state.passportNumber),
            currentRankCode: useRemoteProf
              ? (remoteProfile?.currentRankCode ??
                offlineProfile?.currentRankCode ??
                state.currentRankCode)
              : (offlineProfile?.currentRankCode ??
                remoteProfile?.currentRankCode ??
                state.currentRankCode),
            certificateGradeVi: useRemoteProf
              ? (remoteProfile?.certificateGradeVi ??
                offlineProfile?.certificateGradeVi ??
                state.certificateGradeVi)
              : (offlineProfile?.certificateGradeVi ??
                remoteProfile?.certificateGradeVi ??
                state.certificateGradeVi),
            englishLevelVi: useRemoteProf
              ? (remoteProfile?.englishLevelVi ??
                offlineProfile?.englishLevelVi ??
                state.englishLevelVi)
              : (offlineProfile?.englishLevelVi ??
                remoteProfile?.englishLevelVi ??
                state.englishLevelVi),
            preferredRoute: useRemoteProf
              ? (remoteProfile?.preferredRoute ??
                offlineProfile?.preferredRoute ??
                state.preferredRoute)
              : (offlineProfile?.preferredRoute ??
                remoteProfile?.preferredRoute ??
                state.preferredRoute),
            preferredVesselTypes: useRemoteProf
              ? (remoteProfile?.preferredVesselTypes ??
                offlineProfile?.preferredVesselTypes ??
                state.preferredVesselTypes)
              : (offlineProfile?.preferredVesselTypes ??
                remoteProfile?.preferredVesselTypes ??
                state.preferredVesselTypes),
            isAvailable: useRemoteProf
              ? (remoteProfile?.isAvailable ?? offlineProfile?.isAvailable ?? state.isAvailable)
              : (offlineProfile?.isAvailable ?? remoteProfile?.isAvailable ?? state.isAvailable),
            seaStatus: useRemoteProf
              ? (remoteProfile?.seaStatus ??
                offlineProfile?.seaStatus ??
                (remoteProfile?.isAvailable ? 'READY_TO_JOIN' : state.seaStatus))
              : (offlineProfile?.seaStatus ??
                remoteProfile?.seaStatus ??
                state.seaStatus),
            estimatedSignOffDate: useRemoteProf
              ? (remoteProfile?.estimatedSignOffDate ??
                offlineProfile?.estimatedSignOffDate ??
                state.estimatedSignOffDate)
              : (offlineProfile?.estimatedSignOffDate ??
                remoteProfile?.estimatedSignOffDate ??
                state.estimatedSignOffDate),
            readyToJoinDate: useRemoteProf
              ? (remoteProfile?.readyToJoinDate ??
                offlineProfile?.readyToJoinDate ??
                state.readyToJoinDate)
              : (offlineProfile?.readyToJoinDate ??
                remoteProfile?.readyToJoinDate ??
                state.readyToJoinDate),
            expectedSalaryMin: useRemoteProf
              ? (remoteProfile?.expectedSalaryMin ??
                offlineProfile?.expectedSalaryMin ??
                state.expectedSalaryMin)
              : (offlineProfile?.expectedSalaryMin ??
                remoteProfile?.expectedSalaryMin ??
                state.expectedSalaryMin),
            expectedCurrency: useRemoteProf
              ? (remoteProfile?.expectedCurrency ??
                offlineProfile?.expectedCurrency ??
                state.expectedCurrency)
              : (offlineProfile?.expectedCurrency ??
                remoteProfile?.expectedCurrency ??
                state.expectedCurrency),
            bio: useRemoteProf
              ? (remoteProfile?.bio ?? offlineProfile?.bio ?? state.bio)
              : (offlineProfile?.bio ?? remoteProfile?.bio ?? state.bio),
            defaultCoverNote: useRemoteProf
              ? (remoteProfile?.defaultCoverNote ??
                offlineProfile?.defaultCoverNote ??
                state.defaultCoverNote)
              : (offlineProfile?.defaultCoverNote ??
                remoteProfile?.defaultCoverNote ??
                state.defaultCoverNote),
            appliedTemplateId: useRemoteProf
              ? (remoteProfile?.appliedTemplateId ??
                offlineProfile?.appliedTemplateId ??
                state.appliedTemplateId)
              : (offlineProfile?.appliedTemplateId ??
                remoteProfile?.appliedTemplateId ??
                state.appliedTemplateId),
            bilingualMode: offlineProfile?.bilingualMode ?? state.bilingualMode,
            seaServices: mergedSea,
            savedJobIds: mergedSavedIds,
            savedCvs: normalizedCvs,
            activeCvId: normalizedCvs.some((c) => c.id === state.activeCvId)
              ? state.activeCvId
              : (defaultCv?.id ?? ''),
            certificates: mergedCerts,
            profileVersion: resolvedProfileVersion,
            profileBaseSnapshot: resolvedProfileBaseSnap,
            pendingProfileDirty: resolvedPendingProfileDirty,
            pendingDeletedCertIds,
            pendingDeletedSeaIds,
            deletedCertBaseVersions,
            deletedSeaBaseVersions,
            dirtyCvIds,
            deletedCvIds,
            cvBaseSnapshots,
            syncConflicts: offlineConflicts,
            pendingSyncCount: computePendingSyncCount({
              certificates: mergedCerts,
              seaServices: mergedSea,
              pendingDeletedCertIds,
              pendingDeletedSeaIds,
              pendingProfileDirty: resolvedPendingProfileDirty,
              dirtyCvIds,
              deletedCvIds,
            }),
            recentSearches: storedSearches,
            recentViewedJobIds: storedViewed,
            isVaultLoaded: true,
          };

          void saveOfflineBasicProfile(extractPersistableProfile(nextState), userId);
          return nextState;
        });

        // Push any pending offline edits/deletions (vault, dirty profile, dirty/deleted CVs)
        void flushAllPendingOfflineWork();
      } finally {
        if (loadingVaultPromise === runPromise) {
          loadingVaultPromise = null;
          loadingVaultUserId = null;
        }
      }
    })();

    loadingVaultPromise = runPromise;
    return runPromise;
  },

  setActiveCv: (cvId) => {
    set((state) => ({
      activeCvId: state.savedCvs.some((c) => c.id === cvId) ? cvId : state.activeCvId,
    }));
  },

  updateCvDocument: (cvId, updater) => {
    set((state) => {
      const nextCvs = state.savedCvs.map((cv) =>
        cv.id === cvId ? { ...updater(cv), updatedAt: new Date().toISOString() } : cv,
      );
      const nextDirtyCvIds = state.dirtyCvIds.includes(cvId)
        ? state.dirtyCvIds
        : [...state.dirtyCvIds, cvId];
      scheduleSaveCvs(nextCvs, state.activeUserId);
      const nextState: SeafarerWorkspaceState = {
        ...state,
        savedCvs: nextCvs,
        dirtyCvIds: nextDirtyCvIds,
        pendingSyncCount: computePendingSyncCount({
          certificates: state.certificates,
          seaServices: state.seaServices,
          pendingDeletedCertIds: state.pendingDeletedCertIds,
          pendingDeletedSeaIds: state.pendingDeletedSeaIds,
          pendingProfileDirty: state.pendingProfileDirty,
          dirtyCvIds: nextDirtyCvIds,
          deletedCvIds: state.deletedCvIds,
        }),
      };
      scheduleSaveAndSyncProfile(nextState, { syncRemote: false });
      return nextState;
    });
  },

  createCvFromPreset: (params) => {
    const state = get();
    const activeCv = state.savedCvs.find((c) => c.id === state.activeCvId) ?? state.savedCvs[0];
    const autoFill = params.autoFillPersonal !== false;

    const built = createCvDocumentFromLayoutOption(params.templateId, {
      id: params.replaceActive && activeCv ? activeCv.id : `cv-${Date.now()}`,
      cvTitle: params.cvTitleOverride,
      isDefaultForApply:
        params.replaceActive && activeCv
          ? activeCv.isDefaultForApply
          : state.savedCvs.length === 0,
      layoutStyle: params.layoutStyle,
      themeColor: params.themeColor,
      docLanguage: params.docLanguage,
      hiddenSections: params.hiddenSections,
      hiddenPersonalFields: params.hiddenPersonalFields,
      customPersonalFields: params.customPersonalFields,
      customSections: params.customSections,
      rankCode: state.currentRankCode || undefined,
      certificateGradeText: state.certificateGradeVi || undefined,
      expectedSalaryMin: state.expectedSalaryMin || undefined,
      expectedCurrency: state.expectedCurrency,
      summaryText: state.bio || undefined,
      fullName: autoFill ? activeCv?.fullName || state.fullName : undefined,
      phone: autoFill ? activeCv?.phone || state.phone : undefined,
      email: autoFill ? activeCv?.email || state.email : undefined,
      dateOfBirth: autoFill ? activeCv?.dateOfBirth || state.dateOfBirth : undefined,
      addressText: autoFill ? activeCv?.addressText || state.homeCityVi : undefined,
      seamanBookNumber: autoFill
        ? activeCv?.seamanBookNumber || state.seamanBookNumber
        : undefined,
      passportNumber: autoFill ? activeCv?.passportNumber || state.passportNumber : undefined,
      readyToJoinDate: autoFill ? activeCv?.readyToJoinDate || state.readyToJoinDate : undefined,
    });

    if (params.clearExperiences || params.emptyContentSkeleton !== false) {
      built.experiences = [];
    }

    if (params.replaceActive && activeCv && typeof activeCv.version === 'number') {
      built.version = activeCv.version;
    }

    const nextCvs =
      params.replaceActive && activeCv
        ? state.savedCvs.map((c) => (c.id === activeCv.id ? built : c))
        : [built, ...state.savedCvs];
    const nextDirtyCvIds = state.dirtyCvIds.includes(built.id)
      ? state.dirtyCvIds
      : [...state.dirtyCvIds, built.id];

    scheduleSaveCvs(nextCvs, state.activeUserId);
    set((prev) => {
      const nextState: SeafarerWorkspaceState = {
        ...prev,
        savedCvs: nextCvs,
        activeCvId: built.id,
        dirtyCvIds: nextDirtyCvIds,
        pendingSyncCount: computePendingSyncCount({
          certificates: prev.certificates,
          seaServices: prev.seaServices,
          pendingDeletedCertIds: prev.pendingDeletedCertIds,
          pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
          pendingProfileDirty: prev.pendingProfileDirty,
          dirtyCvIds: nextDirtyCvIds,
          deletedCvIds: prev.deletedCvIds,
        }),
      };
      scheduleSaveAndSyncProfile(nextState, { syncRemote: false });
      return nextState;
    });

    return built;
  },

  importRawInfoToActiveCv: (rawText) => {
    const state = get();
    const existingActive =
      state.savedCvs.find((c) => c.id === state.activeCvId) ?? state.savedCvs[0] ?? null;
    const baseCv =
      existingActive ??
      createEmptyCvDocumentSkeleton({
        isDefaultForApply: state.savedCvs.length === 0,
        fullName: state.fullName,
        phone: state.phone,
        email: state.email,
        dateOfBirth: state.dateOfBirth,
        addressText: state.homeCityVi,
        seamanBookNumber: state.seamanBookNumber,
        passportNumber: state.passportNumber,
        readyToJoinDate: state.readyToJoinDate,
      });

    const result = parseRawInformationToCv(rawText, baseCv);
    if (result.matchedCount > 0) {
      const nextCvs = existingActive
        ? state.savedCvs.map((c) => (c.id === baseCv.id ? result.updatedCv : c))
        : [result.updatedCv, ...state.savedCvs];
      const nextDirtyCvIds = state.dirtyCvIds.includes(result.updatedCv.id)
        ? state.dirtyCvIds
        : [...state.dirtyCvIds, result.updatedCv.id];
      scheduleSaveCvs(nextCvs, state.activeUserId);
      set((prev) => {
        const nextState: SeafarerWorkspaceState = {
          ...prev,
          savedCvs: nextCvs,
          activeCvId: result.updatedCv.id,
          dirtyCvIds: nextDirtyCvIds,
          pendingSyncCount: computePendingSyncCount({
            certificates: prev.certificates,
            seaServices: prev.seaServices,
            pendingDeletedCertIds: prev.pendingDeletedCertIds,
            pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
            pendingProfileDirty: prev.pendingProfileDirty,
            dirtyCvIds: nextDirtyCvIds,
            deletedCvIds: prev.deletedCvIds,
          }),
        };
        scheduleSaveAndSyncProfile(nextState, { syncRemote: false });
        return nextState;
      });
    }
    return {
      extractedFieldsVi: result.extractedFieldsVi,
      matchedCount: result.matchedCount,
    };
  },

  pullVaultDataIntoActiveCv: () => {
    set((state) => {
      const activeCv = state.savedCvs.find((c) => c.id === state.activeCvId);
      if (!activeCv) return state;

      const mappedCerts =
        state.certificates.length > 0
          ? state.certificates.map((c) => {
              const meta = CERTIFICATE_TYPES.find((t) => t.code === c.certTypeCode);
              return {
                id: c.id,
                certTypeCode: c.certTypeCode,
                title: meta?.nameVi ?? c.certTypeCode,
                certNumber: c.certNumber,
                issuer: c.issuingAuthority ?? 'Cục Hàng hải VN / Trung tâm HL STCW',
                expiryText: c.expiryDate ?? 'Vô thời hạn',
              };
            })
          : activeCv.certificates;

      const mappedExps =
        state.seaServices.length > 0
          ? state.seaServices.map((s) => {
              const rMeta = MARITIME_RANKS.find((r) => r.code === s.rankCode);
              const vtMeta = VESSEL_TYPES.find((v) => v.code === s.vesselTypeCode);
              return {
                id: s.id,
                vesselOrCompany: s.vesselName,
                roleTitle: rMeta ? `${rMeta.nameVi} (${rMeta.shortCode})` : s.rankCode,
                vesselSpecs: `${vtMeta?.nameEn ?? s.vesselTypeCode} • ${s.dwt.toLocaleString()} DWT • ${s.engineKw.toLocaleString()} kW`,
                periodText: `${s.monthsServed} tháng`,
                monthsServed: s.monthsServed,
                vesselTypeCode: s.vesselTypeCode,
                rankCode: s.rankCode,
                dwt: s.dwt,
                engineKw: s.engineKw,
                achievementsText:
                  'Hoàn thành tốt hợp đồng đi biển, đảm bảo an toàn hàng hải & tuân thủ ISM/PSC.',
              };
            })
          : activeCv.experiences;

      const updated: SeafarerCvDocument = {
        ...activeCv,
        certificates: mappedCerts,
        experiences: mappedExps,
        updatedAt: new Date().toISOString(),
      };
      const nextCvs = state.savedCvs.map((c) => (c.id === activeCv.id ? updated : c));
      const nextDirtyCvIds = state.dirtyCvIds.includes(activeCv.id)
        ? state.dirtyCvIds
        : [...state.dirtyCvIds, activeCv.id];
      scheduleSaveCvs(nextCvs, state.activeUserId);
      const nextState: SeafarerWorkspaceState = {
        ...state,
        savedCvs: nextCvs,
        dirtyCvIds: nextDirtyCvIds,
        pendingSyncCount: computePendingSyncCount({
          certificates: state.certificates,
          seaServices: state.seaServices,
          pendingDeletedCertIds: state.pendingDeletedCertIds,
          pendingDeletedSeaIds: state.pendingDeletedSeaIds,
          pendingProfileDirty: state.pendingProfileDirty,
          dirtyCvIds: nextDirtyCvIds,
          deletedCvIds: state.deletedCvIds,
        }),
      };
      scheduleSaveAndSyncProfile(nextState, { syncRemote: false });
      return nextState;
    });
  },

  commitSaveCv: async (cvId, options) => {
    const state = get();
    const uid = state.activeUserId;
    const target = state.savedCvs.find((c) => c.id === cvId);
    if (!target) return 'OFFLINE';

    // Flush any pending debounced CV/profile writes before explicit save
    if (saveCvsTimer) {
      clearTimeout(saveCvsTimer);
      saveCvsTimer = null;
    }
    if (saveProfileTimer) {
      clearTimeout(saveProfileTimer);
      saveProfileTimer = null;
    }
    if (syncProfileRemoteTimer) {
      clearTimeout(syncProfileRemoteTimer);
      syncProfileRemoteTimer = null;
    }

    const shouldBeDefault = options?.setAsDefault ?? target.isDefaultForApply;
    const savedRecord: SeafarerCvDocument = {
      ...target,
      isDefaultForApply: shouldBeDefault,
      updatedAt: new Date().toISOString(),
    };

    const nextCvs = state.savedCvs.map((c) => {
      if (c.id === cvId) return savedRecord;
      return shouldBeDefault ? { ...c, isDefaultForApply: false } : c;
    });
    const nextDirtyCvIds = state.dirtyCvIds.includes(cvId)
      ? state.dirtyCvIds
      : [...state.dirtyCvIds, cvId];

    await saveOfflineSavedCvs(nextCvs, uid ?? undefined);

    if (shouldBeDefault || nextCvs.length === 1) {
      const hasVisibleExperience = !savedRecord.hiddenSections.includes('EXPERIENCE');
      const existingSeaMap = new Map(state.seaServices.map((s) => [s.id, s]));
      const syncedSeaServices: LocalSeaServiceEntry[] = hasVisibleExperience
        ? savedRecord.experiences.map((e) => {
            const prevSea = existingSeaMap.get(e.id);
            return {
              ...prevSea,
              id: e.id,
              vesselName: e.vesselOrCompany || 'MV VESSEL',
              vesselTypeCode: e.vesselTypeCode || 'BULK_CARRIER',
              rankCode: e.rankCode || savedRecord.rankCode,
              dwt: e.dwt || 15000,
              engineKw: e.engineKw || 5000,
              monthsServed: e.monthsServed || 6,
              syncState: 'PENDING_UPLOAD',
            };
          })
        : [];

      if (syncedSeaServices.length > 0) {
        mutationEpoch += 1;
      }
      profileMutationEpoch += 1;

      let nextStateSnapshot: SeafarerWorkspaceState | null = null;
      set((prev) => {
        const nextSea = syncedSeaServices.length > 0 ? syncedSeaServices : prev.seaServices;
        const nextState: SeafarerWorkspaceState = {
          ...prev,
          savedCvs: nextCvs,
          dirtyCvIds: nextDirtyCvIds,
          pendingProfileDirty: true,
          fullName: savedRecord.fullName.trim() || prev.fullName,
          phone: savedRecord.phone.trim() || prev.phone,
          email: savedRecord.email.trim() || prev.email,
          dateOfBirth: savedRecord.dateOfBirth.trim() || prev.dateOfBirth,
          homeCityVi: savedRecord.addressText.split(',')[0]?.trim() || prev.homeCityVi,
          seamanBookNumber: savedRecord.seamanBookNumber.trim() || prev.seamanBookNumber,
          passportNumber: savedRecord.passportNumber.trim() || prev.passportNumber,
          currentRankCode: savedRecord.rankCode || prev.currentRankCode,
          certificateGradeVi: savedRecord.certificateGradeText.trim() || prev.certificateGradeVi,
          readyToJoinDate: savedRecord.readyToJoinDate.trim() || prev.readyToJoinDate,
          expectedSalaryMin: savedRecord.expectedSalaryMin || prev.expectedSalaryMin,
          expectedCurrency: savedRecord.expectedCurrency || prev.expectedCurrency,
          bio: savedRecord.summaryText.trim() || prev.bio,
          appliedTemplateId: savedRecord.sourceTemplateId ?? prev.appliedTemplateId,
          seaServices: nextSea,
          pendingSyncCount: computePendingSyncCount({
            certificates: prev.certificates,
            seaServices: nextSea,
            pendingDeletedCertIds: prev.pendingDeletedCertIds,
            pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
            pendingProfileDirty: true,
            dirtyCvIds: nextDirtyCvIds,
            deletedCvIds: prev.deletedCvIds,
          }),
        };
        nextStateSnapshot = nextState;
        return nextState;
      });

      if (nextStateSnapshot) {
        await saveOfflineBasicProfile(
          extractPersistableProfile(nextStateSnapshot),
          uid ?? undefined,
        );
        void pushProfileToServer(nextStateSnapshot).catch(() => {});
      }

      if (savedRecord.certificates.length > 0 && uid) {
        mutationEpoch += 1;
        const todayIso = new Date().toISOString().slice(0, 10);
        const seeds: TemplateCertificateInput[] = savedRecord.certificates.map((c) => ({
          certTypeCode: c.certTypeCode || 'STCW_BST',
          certNumber: c.certNumber || 'CV-SYNC',
          issuingAuthority: c.issuer || null,
          issueDate: todayIso,
          expiryDate: /^\d{4}-\d{2}-\d{2}$/.test(c.expiryText) ? c.expiryText : null,
        }));
        await applyTemplateCertificatesOffline(seeds, 'MERGE_MISSING', uid);
        const { certs } = await listOfflineCertificates(uid);
        set((prev) => ({
          certificates: certs,
          pendingSyncCount: computePendingSyncCount({
            certificates: certs,
            seaServices: prev.seaServices,
            pendingDeletedCertIds: prev.pendingDeletedCertIds,
            pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
            pendingProfileDirty: prev.pendingProfileDirty,
            dirtyCvIds: prev.dirtyCvIds,
            deletedCvIds: prev.deletedCvIds,
          }),
        }));
      }
    } else {
      let nextStateSnapshot: SeafarerWorkspaceState | null = null;
      set((prev) => {
        const nextState: SeafarerWorkspaceState = {
          ...prev,
          savedCvs: nextCvs,
          dirtyCvIds: nextDirtyCvIds,
          pendingSyncCount: computePendingSyncCount({
            certificates: prev.certificates,
            seaServices: prev.seaServices,
            pendingDeletedCertIds: prev.pendingDeletedCertIds,
            pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
            pendingProfileDirty: prev.pendingProfileDirty,
            dirtyCvIds: nextDirtyCvIds,
            deletedCvIds: prev.deletedCvIds,
          }),
        };
        nextStateSnapshot = nextState;
        return nextState;
      });
      if (nextStateSnapshot && uid) {
        await saveOfflineBasicProfile(extractPersistableProfile(nextStateSnapshot), uid);
      }
    }

    const cvBaseSnap = get().cvBaseSnapshots[cvId];
    try {
      const serverCv = await apiRequest<
        SeafarerCvDocument & { conflict?: SyncConflictItemDto | null }
      >('/seafarer/cvs', {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify({
          ...savedRecord,
          ...(typeof savedRecord.version === 'number' ? { baseVersion: savedRecord.version } : {}),
          ...(cvBaseSnap ? { baseSnapshot: cvBaseSnap } : {}),
        }),
      });

      if (uid && get().activeUserId === uid) {
        if (serverCv.conflict) {
          const conflictItem = serverCv.conflict;
          let nextConflictsSnap: SyncConflictItemDto[] = [];
          set((prev) => {
            const nextConflicts = upsertConflictsList(prev.syncConflicts, [conflictItem]);
            nextConflictsSnap = nextConflicts;
            return { ...prev, syncConflicts: nextConflicts };
          });
          await saveOfflineSyncConflicts(nextConflictsSnap, uid);
        } else {
          const normServerCv = normalizeStoredCvDocument(serverCv);
          let syncedCvsSnap: SeafarerCvDocument[] = [];
          let syncedStateSnap: SeafarerWorkspaceState | null = null;
          set((prev) => {
            const syncedCvs = prev.savedCvs.map((c) => (c.id === cvId ? normServerCv : c));
            const cleanedDirtyIds = prev.dirtyCvIds.filter((id) => id !== cvId);
            const nextCvSnaps = {
              ...prev.cvBaseSnapshots,
              [cvId]: buildCvSnapshotFromDoc(normServerCv),
            };
            const cleanedConflicts = prev.syncConflicts.filter(
              (c) => !(c.entityType === 'CV' && c.entityId === cvId),
            );
            syncedCvsSnap = syncedCvs;
            const nextState: SeafarerWorkspaceState = {
              ...prev,
              savedCvs: syncedCvs,
              dirtyCvIds: cleanedDirtyIds,
              cvBaseSnapshots: nextCvSnaps,
              syncConflicts: cleanedConflicts,
              pendingSyncCount: computePendingSyncCount({
                certificates: prev.certificates,
                seaServices: prev.seaServices,
                pendingDeletedCertIds: prev.pendingDeletedCertIds,
                pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
                pendingProfileDirty: prev.pendingProfileDirty,
                dirtyCvIds: cleanedDirtyIds,
                deletedCvIds: prev.deletedCvIds,
              }),
            };
            syncedStateSnap = nextState;
            return nextState;
          });
          await saveOfflineSavedCvs(syncedCvsSnap, uid);
          if (syncedStateSnap) {
            await saveOfflineBasicProfile(extractPersistableProfile(syncedStateSnap), uid);
            await saveOfflineSyncConflicts((syncedStateSnap as SeafarerWorkspaceState).syncConflicts, uid);
          }
        }
      }
      return 'SERVER';
    } catch {
      return 'OFFLINE';
    }
  },

  duplicateSavedCv: (cvId) => {
    const state = get();
    const source = state.savedCvs.find((c) => c.id === cvId) ?? state.savedCvs[0];
    if (!source) return null;
    const copy: SeafarerCvDocument = {
      ...source,
      id: `cv-copy-${Date.now()}`,
      cvTitle: `${source.cvTitle} (Bản sao)`,
      isDefaultForApply: false,
      version: undefined,
      updatedAt: new Date().toISOString(),
    };
    const nextCvs = [copy, ...state.savedCvs];
    const nextDirtyCvIds = [...state.dirtyCvIds, copy.id];
    scheduleSaveCvs(nextCvs, state.activeUserId);
    set((prev) => {
      const nextState: SeafarerWorkspaceState = {
        ...prev,
        savedCvs: nextCvs,
        activeCvId: copy.id,
        dirtyCvIds: nextDirtyCvIds,
        pendingSyncCount: computePendingSyncCount({
          certificates: prev.certificates,
          seaServices: prev.seaServices,
          pendingDeletedCertIds: prev.pendingDeletedCertIds,
          pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
          pendingProfileDirty: prev.pendingProfileDirty,
          dirtyCvIds: nextDirtyCvIds,
          deletedCvIds: prev.deletedCvIds,
        }),
      };
      scheduleSaveAndSyncProfile(nextState, { syncRemote: false });
      return nextState;
    });
    return copy;
  },

  deleteSavedCv: (cvId) => {
    const uid = get().activeUserId;
    set((state) => {
      const filtered = state.savedCvs.filter((c) => c.id !== cvId);
      const nextCvs =
        filtered.length === 0
          ? []
          : filtered.some((c) => c.isDefaultForApply)
            ? filtered
            : filtered.map((c, i) => (i === 0 ? { ...c, isDefaultForApply: true } : c));
      scheduleSaveCvs(nextCvs, state.activeUserId);
      const nextActiveId =
        state.activeCvId === cvId ? (nextCvs[0]?.id ?? '') : state.activeCvId;
      const nextDirtyCvIds = state.dirtyCvIds.filter((id) => id !== cvId);
      const nextDeletedCvIds = state.deletedCvIds.includes(cvId)
        ? state.deletedCvIds
        : [...state.deletedCvIds, cvId];

      const nextState: SeafarerWorkspaceState = {
        ...state,
        savedCvs: nextCvs,
        activeCvId: nextActiveId,
        dirtyCvIds: nextDirtyCvIds,
        deletedCvIds: nextDeletedCvIds,
        pendingSyncCount: computePendingSyncCount({
          certificates: state.certificates,
          seaServices: state.seaServices,
          pendingDeletedCertIds: state.pendingDeletedCertIds,
          pendingDeletedSeaIds: state.pendingDeletedSeaIds,
          pendingProfileDirty: state.pendingProfileDirty,
          dirtyCvIds: nextDirtyCvIds,
          deletedCvIds: nextDeletedCvIds,
        }),
      };
      scheduleSaveAndSyncProfile(nextState, { syncRemote: false });
      return nextState;
    });

    void apiRequest(`/seafarer/cvs/${cvId}`, {
      method: 'DELETE',
      authenticated: true,
    })
      .then(() => {
        if (!uid || get().activeUserId !== uid) return;
        set((prev) => {
          const nextDeletedCvIds = prev.deletedCvIds.filter((id) => id !== cvId);
          const nextCvSnaps = { ...prev.cvBaseSnapshots };
          delete nextCvSnaps[cvId];
          const nextState: SeafarerWorkspaceState = {
            ...prev,
            deletedCvIds: nextDeletedCvIds,
            cvBaseSnapshots: nextCvSnaps,
            pendingSyncCount: computePendingSyncCount({
              certificates: prev.certificates,
              seaServices: prev.seaServices,
              pendingDeletedCertIds: prev.pendingDeletedCertIds,
              pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
              pendingProfileDirty: prev.pendingProfileDirty,
              dirtyCvIds: prev.dirtyCvIds,
              deletedCvIds: nextDeletedCvIds,
            }),
          };
          scheduleSaveAndSyncProfile(nextState, { syncRemote: false });
          return nextState;
        });
      })
      .catch(() => {
        // Offline: cvId stays in deletedCvIds and will be flushed when back online
      });
  },

  setDefaultSavedCv: (cvId) => {
    void get().commitSaveCv(cvId, { setAsDefault: true });
  },

  updateProfile: (patch) => {
    profileMutationEpoch += 1;
    set((state) => {
      const normalizedPatch: BasicProfilePatch = { ...patch };

      if (
        normalizedPatch.expectedCurrency &&
        normalizedPatch.expectedCurrency !== state.expectedCurrency &&
        normalizedPatch.expectedSalaryMin === undefined
      ) {
        if (normalizedPatch.expectedCurrency === 'VND' && state.expectedSalaryMin < 100000) {
          normalizedPatch.expectedSalaryMin = 19000000;
        } else if (
          normalizedPatch.expectedCurrency === 'USD' &&
          state.expectedSalaryMin >= 100000
        ) {
          normalizedPatch.expectedSalaryMin = 2500;
        }
      }

      if (
        normalizedPatch.preferredVesselTypes &&
        normalizedPatch.preferredVesselTypes.length === 0
      ) {
        normalizedPatch.preferredVesselTypes = ['BULK_CARRIER'];
      }

      if (normalizedPatch.seaStatus !== undefined && normalizedPatch.isAvailable === undefined) {
        normalizedPatch.isAvailable = normalizedPatch.seaStatus === 'READY_TO_JOIN';
      } else if (
        normalizedPatch.isAvailable !== undefined &&
        normalizedPatch.seaStatus === undefined
      ) {
        normalizedPatch.seaStatus = normalizedPatch.isAvailable
          ? 'READY_TO_JOIN'
          : state.seaStatus === 'ONBOARD'
            ? 'ONBOARD'
            : 'SHORE_LEAVE';
      }

      const nextState: SeafarerWorkspaceState = {
        ...state,
        ...normalizedPatch,
        pendingProfileDirty: true,
        pendingSyncCount: computePendingSyncCount({
          certificates: state.certificates,
          seaServices: state.seaServices,
          pendingDeletedCertIds: state.pendingDeletedCertIds,
          pendingDeletedSeaIds: state.pendingDeletedSeaIds,
          pendingProfileDirty: true,
          dirtyCvIds: state.dirtyCvIds,
          deletedCvIds: state.deletedCvIds,
        }),
      };
      scheduleSaveAndSyncProfile(nextState, { syncRemote: true });
      return nextState;
    });
  },

  syncRecommendedCertsForCurrentRank: async () => {
    const state = get();
    const uid = state.activeUserId;
    if (!uid) return 0;

    const vesselType = state.preferredVesselTypes[0] ?? 'BULK_CARRIER';
    const rankCode = state.currentRankCode || 'DECK_CADET';
    const recommendedCodes = getRecommendedCertsForJob(
      rankCode,
      vesselType,
      state.preferredRoute,
    );
    const existingCodes = new Set(state.certificates.map((c) => c.certTypeCode));
    const missingCodes = recommendedCodes.filter((code) => !existingCodes.has(code));
    if (missingCodes.length === 0) return 0;

    mutationEpoch += 1;
    const todayIso = new Date().toISOString().slice(0, 10);
    const seeds: TemplateCertificateInput[] = missingCodes.map((code, idx) => {
      const meta = CERTIFICATE_TYPES.find((c) => c.code === code);
      return {
        certTypeCode: code,
        certNumber: `${code.replace(/_/g, '-')}-${new Date().getFullYear()}-${100 + idx}`,
        issuingAuthority: 'Cục Hàng hải VN / Trung tâm HL STCW',
        issueDate: todayIso,
        expiryDate: meta?.hasExpiry === false ? null : addMonthsToIsoDate(30),
      };
    });

    await applyTemplateCertificatesOffline(seeds, 'MERGE_MISSING', uid);
    const { certs } = await listOfflineCertificates(uid);
    set((prev) => ({
      certificates: certs,
      pendingSyncCount: computePendingSyncCount({
        certificates: certs,
        seaServices: prev.seaServices,
        pendingDeletedCertIds: prev.pendingDeletedCertIds,
        pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
        pendingProfileDirty: prev.pendingProfileDirty,
        dirtyCvIds: prev.dirtyCvIds,
        deletedCvIds: prev.deletedCvIds,
      }),
    }));
    void get().syncVaultToCloud();
    return missingCodes.length;
  },

  autoGenerateBio: () => {
    profileMutationEpoch += 1;
    set((state) => {
      const totalSeaMonths = state.seaServices.reduce((sum, s) => sum + s.monthsServed, 0);
      const generated = generateAutoSeafarerBioVi({
        fullName: state.fullName,
        currentRankCode: state.currentRankCode || 'DECK_CADET',
        totalSeaMonths,
        certificateGradeVi: state.certificateGradeVi,
        preferredVesselTypes: state.preferredVesselTypes,
        englishLevelVi: state.englishLevelVi,
        homeCityVi: state.homeCityVi,
      });
      const nextState: SeafarerWorkspaceState = {
        ...state,
        bio: generated,
        pendingProfileDirty: true,
        pendingSyncCount: computePendingSyncCount({
          certificates: state.certificates,
          seaServices: state.seaServices,
          pendingDeletedCertIds: state.pendingDeletedCertIds,
          pendingDeletedSeaIds: state.pendingDeletedSeaIds,
          pendingProfileDirty: true,
          dirtyCvIds: state.dirtyCvIds,
          deletedCvIds: state.deletedCvIds,
        }),
      };
      scheduleSaveAndSyncProfile(nextState, { syncRemote: true });
      return nextState;
    });
  },

  syncAuthIdentity: (user) => {
    set((state) => {
      const nextUserId = user.id ?? state.activeUserId;
      const nextState = {
        ...state,
        activeUserId: nextUserId,
        fullName: user.fullName || state.fullName,
        email: user.email || state.email,
        phone: user.phone || state.phone,
      };
      if (nextUserId) {
        scheduleSaveAndSyncProfile(nextState, { syncRemote: false });
      }
      return nextState;
    });
  },

  addSeaService: (entry) => {
    mutationEpoch += 1;
    const tempId = `sea-${Date.now()}`;
    const todayIso = new Date().toISOString().slice(0, 10);
    const enriched: LocalSeaServiceEntry = {
      ...entry,
      id: tempId,
      signOnDate: entry.signOnDate ?? todayIso,
      endorsementStatus: 'UNVERIFIED',
      syncState: 'PENDING_UPLOAD',
    };
    set((state) => {
      const nextSea = [enriched, ...state.seaServices];
      const nextState: SeafarerWorkspaceState = {
        ...state,
        seaServices: nextSea,
        pendingSyncCount: computePendingSyncCount({
          certificates: state.certificates,
          seaServices: nextSea,
          pendingDeletedCertIds: state.pendingDeletedCertIds,
          pendingDeletedSeaIds: state.pendingDeletedSeaIds,
          pendingProfileDirty: state.pendingProfileDirty,
          dirtyCvIds: state.dirtyCvIds,
          deletedCvIds: state.deletedCvIds,
        }),
      };
      scheduleSaveAndSyncProfile(nextState, { syncRemote: false });
      return nextState;
    });
    void get().syncVaultToCloud();
  },

  removeSeaService: (serviceId) => {
    mutationEpoch += 1;
    const uid = get().activeUserId;
    let nextStateSnap: SeafarerWorkspaceState | null = null;
    set((state) => {
      const removed = state.seaServices.find((s) => s.id === serviceId);
      const nextSea = state.seaServices.filter((s) => s.id !== serviceId);
      const nextPendingDeletedSeaIds =
        isUuid(serviceId) && !state.pendingDeletedSeaIds.includes(serviceId)
          ? [...state.pendingDeletedSeaIds, serviceId]
          : state.pendingDeletedSeaIds;
      const nextDeletedSeaBaseVersions = { ...state.deletedSeaBaseVersions };
      if (isUuid(serviceId) && typeof removed?.version === 'number') {
        nextDeletedSeaBaseVersions[serviceId] = removed.version;
      }

      const nextState: SeafarerWorkspaceState = {
        ...state,
        seaServices: nextSea,
        pendingDeletedSeaIds: nextPendingDeletedSeaIds,
        deletedSeaBaseVersions: nextDeletedSeaBaseVersions,
        pendingSyncCount: computePendingSyncCount({
          certificates: state.certificates,
          seaServices: nextSea,
          pendingDeletedCertIds: state.pendingDeletedCertIds,
          pendingDeletedSeaIds: nextPendingDeletedSeaIds,
          pendingProfileDirty: state.pendingProfileDirty,
          dirtyCvIds: state.dirtyCvIds,
          deletedCvIds: state.deletedCvIds,
        }),
      };
      nextStateSnap = nextState;
      return nextState;
    });

    if (nextStateSnap && uid) {
      void saveOfflineBasicProfile(extractPersistableProfile(nextStateSnap), uid);
    }
    if (isUuid(serviceId)) {
      void get().syncVaultToCloud();
    }
  },

  completeVoyageSignOff: async (voyageId, input) => {
    const uid = get().activeUserId;
    if (!uid) return false;
    if (isUuid(voyageId)) {
      const res = await api.vault.signOffVoyage(voyageId, {
        signOffDate: input.signOffDate,
        restDays: input.restDays ?? 21,
        ...(input.readyToJoinDate ? { readyToJoinDate: input.readyToJoinDate } : {}),
        syncToDefaultCv: input.syncToDefaultCv !== false,
      });
      const updatedLeg = mapServerSeaToLocal(res.seaService);
      let nextStateSnap: SeafarerWorkspaceState | null = null;
      set((prev) => {
        const nextSea = prev.seaServices.some((s) => s.id === updatedLeg.id)
          ? prev.seaServices.map((s) => (s.id === updatedLeg.id ? updatedLeg : s))
          : [updatedLeg, ...prev.seaServices];
        const nextState: SeafarerWorkspaceState = {
          ...prev,
          seaServices: nextSea,
          seaStatus: res.profile.seaStatus ?? 'SHORE_LEAVE',
          isAvailable: res.profile.isAvailable,
          estimatedSignOffDate: res.profile.estimatedSignOffDate ?? '',
          readyToJoinDate: res.profile.readyToJoinDate ?? prev.readyToJoinDate,
        };
        nextStateSnap = nextState;
        return nextState;
      });
      if (nextStateSnap) {
        await saveOfflineBasicProfile(extractPersistableProfile(nextStateSnap), uid);
      }
      // Reload CVs/Profile from server so Primary CV experience sync reflects immediately
      await get().loadVault(uid);
      return true;
    }

    // Local-only draft sea service leg fallback
    mutationEpoch += 1;
    let nextStateSnap: SeafarerWorkspaceState | null = null;
    set((prev) => {
      const nextSea = prev.seaServices.map((s) => {
        if (s.id !== voyageId) return s;
        const startMs = s.signOnDate ? new Date(s.signOnDate).getTime() : Date.now();
        const endMs = new Date(input.signOffDate).getTime();
        const calcMonths =
          Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs
            ? Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24 * 30.44)))
            : Math.max(1, s.monthsServed || 1);
        return {
          ...s,
          signOffDate: input.signOffDate,
          monthsServed: calcMonths,
          syncState: 'PENDING_UPLOAD' as const,
        };
      });
      const nextState: SeafarerWorkspaceState = {
        ...prev,
        seaServices: nextSea,
        seaStatus: 'SHORE_LEAVE',
        isAvailable: false,
        estimatedSignOffDate: '',
        readyToJoinDate: input.readyToJoinDate ?? prev.readyToJoinDate,
        pendingProfileDirty: true,
      };
      nextStateSnap = nextState;
      return nextState;
    });
    if (nextStateSnap) {
      scheduleSaveAndSyncProfile(nextStateSnap, { syncRemote: true });
    }
    void get().syncVaultToCloud();
    return true;
  },

  addCertToVault: async (input) => {
    const uid = get().activeUserId;
    if (!uid) return;
    mutationEpoch += 1;
    await addOfflineCertificate(input, uid);
    const { certs } = await listOfflineCertificates(uid);
    set((prev) => ({
      certificates: certs,
      pendingSyncCount: computePendingSyncCount({
        certificates: certs,
        seaServices: prev.seaServices,
        pendingDeletedCertIds: prev.pendingDeletedCertIds,
        pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
        pendingProfileDirty: prev.pendingProfileDirty,
        dirtyCvIds: prev.dirtyCvIds,
        deletedCvIds: prev.deletedCvIds,
      }),
    }));
    await get().syncVaultToCloud();
  },

  attachCertScanKey: async (certId, privateFileKey, fileSizeBytes) => {
    const uid = get().activeUserId;
    if (!uid) return;
    mutationEpoch += 1;
    await updateOfflineCertificateFileKey(certId, privateFileKey, uid, fileSizeBytes);
    const { certs } = await listOfflineCertificates(uid);
    set((prev) => ({
      certificates: certs,
      pendingSyncCount: computePendingSyncCount({
        certificates: certs,
        seaServices: prev.seaServices,
        pendingDeletedCertIds: prev.pendingDeletedCertIds,
        pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
        pendingProfileDirty: prev.pendingProfileDirty,
        dirtyCvIds: prev.dirtyCvIds,
        deletedCvIds: prev.deletedCvIds,
      }),
    }));
    await get().syncVaultToCloud();
  },

  removeCertFromVault: async (certId) => {
    const uid = get().activeUserId;
    if (!uid) return;
    mutationEpoch += 1;
    const removed = get().certificates.find((c) => c.id === certId);
    await removeOfflineCertificate(certId, uid);
    const { certs } = await listOfflineCertificates(uid);

    let nextStateSnap: SeafarerWorkspaceState | null = null;
    set((prev) => {
      const nextPendingDeletedCertIds =
        isUuid(certId) && !prev.pendingDeletedCertIds.includes(certId)
          ? [...prev.pendingDeletedCertIds, certId]
          : prev.pendingDeletedCertIds;
      const nextDeletedCertBaseVersions = { ...prev.deletedCertBaseVersions };
      if (isUuid(certId) && typeof removed?.version === 'number') {
        nextDeletedCertBaseVersions[certId] = removed.version;
      }

      const nextState: SeafarerWorkspaceState = {
        ...prev,
        certificates: certs,
        pendingDeletedCertIds: nextPendingDeletedCertIds,
        deletedCertBaseVersions: nextDeletedCertBaseVersions,
        pendingSyncCount: computePendingSyncCount({
          certificates: certs,
          seaServices: prev.seaServices,
          pendingDeletedCertIds: nextPendingDeletedCertIds,
          pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
          pendingProfileDirty: prev.pendingProfileDirty,
          dirtyCvIds: prev.dirtyCvIds,
          deletedCvIds: prev.deletedCvIds,
        }),
      };
      nextStateSnap = nextState;
      return nextState;
    });

    if (nextStateSnap) {
      await saveOfflineBasicProfile(extractPersistableProfile(nextStateSnap), uid);
    }
    if (isUuid(certId)) {
      await get().syncVaultToCloud();
    }
  },

  syncVaultToCloud: async () => {
    const uid = get().activeUserId;
    if (!uid) return false;
    if (syncVaultPromise) {
      syncVaultQueued = true;
      return syncVaultPromise;
    }

    const runSync = async (): Promise<boolean> => {
      const state = get();
      const currentUid = state.activeUserId;
      if (!currentUid) return false;

      const epochAtStart = mutationEpoch;
      const openConflictCertIds = new Set(
        state.syncConflicts.filter((c) => c.entityType === 'CERTIFICATE').map((c) => c.entityId),
      );
      const openConflictSeaIds = new Set(
        state.syncConflicts.filter((c) => c.entityType === 'SEA_SERVICE').map((c) => c.entityId),
      );

      const sentCerts = state.certificates.filter((c) => !openConflictCertIds.has(c.id));
      const sentSea = state.seaServices.filter((s) => !openConflictSeaIds.has(s.id));
      const sentDeletedCertIds = state.pendingDeletedCertIds.filter(
        (id) => !openConflictCertIds.has(id),
      );
      const sentDeletedSeaIds = state.pendingDeletedSeaIds.filter(
        (id) => !openConflictSeaIds.has(id),
      );

      const sentDeletedCertBaseVersions: Record<string, number> = {};
      for (const id of sentDeletedCertIds) {
        const ver = state.deletedCertBaseVersions[id];
        if (typeof ver === 'number') {
          sentDeletedCertBaseVersions[id] = ver;
        }
      }
      const sentDeletedSeaBaseVersions: Record<string, number> = {};
      for (const id of sentDeletedSeaIds) {
        const ver = state.deletedSeaBaseVersions[id];
        if (typeof ver === 'number') {
          sentDeletedSeaBaseVersions[id] = ver;
        }
      }

      try {
        const todayIso = new Date().toISOString().slice(0, 10);
        const res = await api.vault.syncVault({
          certificates: sentCerts.map((c) => {
            const baseSnap = parseJsonObjectSafe(c.baseSnapshotJson);
            return {
              ...(isUuid(c.id) ? { id: c.id } : { clientTempId: c.id }),
              certTypeCode: c.certTypeCode,
              certNumber: c.certNumber,
              issuingAuthority: c.issuingAuthority ?? null,
              issueDate: c.issueDate ?? null,
              expiryDate: c.expiryDate ?? null,
              privateFileKey: c.remotePrivateKey ?? null,
              fileSizeBytes: c.fileSizeBytes ?? null,
              ...(isUuid(c.id) && typeof c.version === 'number' ? { baseVersion: c.version } : {}),
              ...(isUuid(c.id) && baseSnap ? { baseSnapshot: baseSnap } : {}),
            };
          }),
          seaServices: sentSea.map((s) => {
            const dwtVal =
              s.dwt === 0 && s.baseSnapshot && s.baseSnapshot.dwt === null ? null : s.dwt;
            const engineKwVal =
              s.engineKw === 0 && s.baseSnapshot && s.baseSnapshot.engineKw === null
                ? null
                : s.engineKw;
            const grtVal =
              s.grt !== undefined
                ? s.grt
                : ((s.baseSnapshot?.grt as number | null | undefined) ?? null);
            const mainEngineMakeVal =
              s.mainEngineMake !== undefined
                ? s.mainEngineMake
                : ((s.baseSnapshot?.mainEngineMake as string | null | undefined) ?? null);

            return {
              ...(isUuid(s.id) ? { id: s.id } : { clientTempId: s.id }),
              vesselName: s.vesselName,
              vesselTypeCode: s.vesselTypeCode,
              rankCode: s.rankCode,
              dwt: dwtVal,
              grt: grtVal,
              engineKw: engineKwVal,
              mainEngineMake: mainEngineMakeVal,
              monthsServed: s.monthsServed,
              signOnDate: s.signOnDate ?? todayIso,
              signOffDate: s.signOffDate ?? null,
              companyName: s.companyName ?? null,
              imoOrVrNumber: s.imoOrVrNumber ?? null,
              flagState: s.flagState ?? null,
              ...(isUuid(s.id) && typeof s.version === 'number' ? { baseVersion: s.version } : {}),
              ...(isUuid(s.id) && s.baseSnapshot ? { baseSnapshot: s.baseSnapshot } : {}),
            };
          }),
          savedJobIds: state.savedJobIds.filter((id) => isUuid(id)),
          deletedCertificateIds: sentDeletedCertIds,
          deletedSeaServiceIds: sentDeletedSeaIds,
          ...(Object.keys(sentDeletedCertBaseVersions).length > 0
            ? { deletedCertificateBaseVersions: sentDeletedCertBaseVersions }
            : {}),
          ...(Object.keys(sentDeletedSeaBaseVersions).length > 0
            ? { deletedSeaServiceBaseVersions: sentDeletedSeaBaseVersions }
            : {}),
        });

        if (get().activeUserId !== currentUid) return false;

        const incomingConflicts = res.conflicts ?? [];
        const newDeleteConflictCertIds = new Set(
          incomingConflicts
            .filter((c) => c.entityType === 'CERTIFICATE' && c.kind === 'DELETE_MODIFIED')
            .map((c) => c.entityId),
        );
        const newDeleteConflictSeaIds = new Set(
          incomingConflicts
            .filter((c) => c.entityType === 'SEA_SERVICE' && c.kind === 'DELETE_MODIFIED')
            .map((c) => c.entityId),
        );

        const confirmedDeletedCertIds = new Set(
          sentDeletedCertIds.filter((id) => !newDeleteConflictCertIds.has(id)),
        );
        const confirmedDeletedSeaIds = new Set(
          sentDeletedSeaIds.filter((id) => !newDeleteConflictSeaIds.has(id)),
        );

        const latest = get();
        const nextConflicts = upsertConflictsList(latest.syncConflicts, incomingConflicts);
        await saveOfflineSyncConflicts(nextConflicts, currentUid);

        const allLockedCertConflicts = new Map(
          nextConflicts
            .filter((c) => c.entityType === 'CERTIFICATE')
            .map((c) => [c.entityId, c]),
        );
        const allLockedSeaConflicts = new Map(
          nextConflicts
            .filter((c) => c.entityType === 'SEA_SERVICE')
            .map((c) => [c.entityId, c]),
        );

        if (mutationEpoch > epochAtStart) {
          // Concurrent local edit occurred while request was in flight!
          // Apply idMappings cleanly without overwriting newer local edits, then queue follow-up pass.
          syncVaultQueued = true;

          const serverCertById = new Map(
            res.certificates.map((rc) => [rc.id, mapServerCertToLocal(rc, currentUid)]),
          );
          const serverSeaById = new Map(
            res.seaServices.map((rs) => [rs.id, mapServerSeaToLocal(rs)]),
          );
          const sentCertById = new Map(sentCerts.map((c) => [c.id, c]));
          const sentSeaById = new Map(sentSea.map((s) => [s.id, s]));

          let nextCertsSnap: LocalCertificateRecord[] = [];
          let nextStateSnap: SeafarerWorkspaceState | null = null;

          set((prev) => {
            const nextPendingDeletedCertIds = prev.pendingDeletedCertIds.filter(
              (id) => !confirmedDeletedCertIds.has(id),
            );
            const nextDeletedCertBaseVersions = { ...prev.deletedCertBaseVersions };
            for (const id of confirmedDeletedCertIds) {
              delete nextDeletedCertBaseVersions[id];
            }

            const nextPendingDeletedSeaIds = prev.pendingDeletedSeaIds.filter(
              (id) => !confirmedDeletedSeaIds.has(id),
            );
            const nextDeletedSeaBaseVersions = { ...prev.deletedSeaBaseVersions };
            for (const id of confirmedDeletedSeaIds) {
              delete nextDeletedSeaBaseVersions[id];
            }

            const remappedCerts = prev.certificates.map((c) => {
              const mappedId = res.idMappings[c.id] ?? c.id;
              if (allLockedCertConflicts.has(mappedId)) {
                return { ...c, id: mappedId };
              }
              const sentCopy = sentCertById.get(c.id);
              const unchangedSinceSend =
                sentCopy && sentCopy.updatedAt === c.updatedAt && sentCopy.remotePrivateKey === c.remotePrivateKey;
              const serverCopy = serverCertById.get(mappedId);
              if (unchangedSinceSend && serverCopy) {
                return serverCopy;
              }
              return {
                ...c,
                id: mappedId,
                version: serverCopy?.version ?? c.version ?? null,
                baseSnapshotJson: serverCopy?.baseSnapshotJson ?? c.baseSnapshotJson ?? null,
              };
            });

            const remappedSea = prev.seaServices.map((s) => {
              const mappedId = res.idMappings[s.id] ?? s.id;
              if (allLockedSeaConflicts.has(mappedId)) {
                return { ...s, id: mappedId };
              }
              const sentCopy = sentSeaById.get(s.id);
              const serverCopy = serverSeaById.get(mappedId);
              if (sentCopy === s && serverCopy) {
                return serverCopy;
              }
              return {
                ...s,
                id: mappedId,
                version: serverCopy?.version ?? s.version,
                baseSnapshot: serverCopy?.baseSnapshot ?? s.baseSnapshot ?? null,
              };
            });

            nextCertsSnap = remappedCerts;
            const nextState: SeafarerWorkspaceState = {
              ...prev,
              certificates: remappedCerts,
              seaServices: remappedSea,
              pendingDeletedCertIds: nextPendingDeletedCertIds,
              pendingDeletedSeaIds: nextPendingDeletedSeaIds,
              deletedCertBaseVersions: nextDeletedCertBaseVersions,
              deletedSeaBaseVersions: nextDeletedSeaBaseVersions,
              syncConflicts: nextConflicts,
              pendingSyncCount: computePendingSyncCount({
                certificates: remappedCerts,
                seaServices: remappedSea,
                pendingDeletedCertIds: nextPendingDeletedCertIds,
                pendingDeletedSeaIds: nextPendingDeletedSeaIds,
                pendingProfileDirty: prev.pendingProfileDirty,
                dirtyCvIds: prev.dirtyCvIds,
                deletedCvIds: prev.deletedCvIds,
              }),
            };
            nextStateSnap = nextState;
            return nextState;
          });

          await replaceOfflineCertificates(nextCertsSnap, currentUid);
          if (nextStateSnap) {
            await saveOfflineBasicProfile(extractPersistableProfile(nextStateSnap), currentUid);
          }
          return true;
        }

        // Clean no-concurrent-mutation path: apply server state while preserving any conflicted local records
        const nextPendingDeletedCertIds = latest.pendingDeletedCertIds.filter(
          (id) => !confirmedDeletedCertIds.has(id),
        );
        const nextPendingDeletedCertSet = new Set(nextPendingDeletedCertIds);
        const nextDeletedCertBaseVersions = { ...latest.deletedCertBaseVersions };
        for (const id of confirmedDeletedCertIds) {
          delete nextDeletedCertBaseVersions[id];
        }

        const nextPendingDeletedSeaIds = latest.pendingDeletedSeaIds.filter(
          (id) => !confirmedDeletedSeaIds.has(id),
        );
        const nextPendingDeletedSeaSet = new Set(nextPendingDeletedSeaIds);
        const nextDeletedSeaBaseVersions = { ...latest.deletedSeaBaseVersions };
        for (const id of confirmedDeletedSeaIds) {
          delete nextDeletedSeaBaseVersions[id];
        }

        const localCertById = new Map(latest.certificates.map((c) => [c.id, c]));
        const serverCertIdSet = new Set(res.certificates.map((rc) => rc.id));

        const modifyDeletedLocalCerts = latest.certificates.filter(
          (c) =>
            !serverCertIdSet.has(c.id) &&
            allLockedCertConflicts.get(c.id)?.kind === 'MODIFY_DELETED',
        );

        const mergedCerts: LocalCertificateRecord[] = [
          ...modifyDeletedLocalCerts,
          ...res.certificates
            .filter((rc) => !nextPendingDeletedCertSet.has(rc.id))
            .map((rc) => {
              if (allLockedCertConflicts.has(rc.id) && localCertById.has(rc.id)) {
                return localCertById.get(rc.id)!;
              }
              return mapServerCertToLocal(rc, currentUid);
            }),
        ];

        const localSeaById = new Map(latest.seaServices.map((s) => [s.id, s]));
        const serverSeaIdSet = new Set(res.seaServices.map((rs) => rs.id));

        const modifyDeletedLocalSea = latest.seaServices.filter(
          (s) =>
            !serverSeaIdSet.has(s.id) &&
            allLockedSeaConflicts.get(s.id)?.kind === 'MODIFY_DELETED',
        );

        const mergedSea: LocalSeaServiceEntry[] = [
          ...modifyDeletedLocalSea,
          ...res.seaServices
            .filter((rs) => !nextPendingDeletedSeaSet.has(rs.id))
            .map((rs) => {
              if (allLockedSeaConflicts.has(rs.id) && localSeaById.has(rs.id)) {
                return localSeaById.get(rs.id)!;
              }
              return mapServerSeaToLocal(rs);
            }),
        ];

        await replaceOfflineCertificates(mergedCerts, currentUid);

        set((prev) => {
          const nextState: SeafarerWorkspaceState = {
            ...prev,
            certificates: mergedCerts,
            seaServices: mergedSea,
            savedJobIds: res.savedJobIds,
            pendingDeletedCertIds: nextPendingDeletedCertIds,
            pendingDeletedSeaIds: nextPendingDeletedSeaIds,
            deletedCertBaseVersions: nextDeletedCertBaseVersions,
            deletedSeaBaseVersions: nextDeletedSeaBaseVersions,
            syncConflicts: nextConflicts,
            pendingSyncCount: computePendingSyncCount({
              certificates: mergedCerts,
              seaServices: mergedSea,
              pendingDeletedCertIds: nextPendingDeletedCertIds,
              pendingDeletedSeaIds: nextPendingDeletedSeaIds,
              pendingProfileDirty: prev.pendingProfileDirty,
              dirtyCvIds: prev.dirtyCvIds,
              deletedCvIds: prev.deletedCvIds,
            }),
          };
          void saveOfflineBasicProfile(extractPersistableProfile(nextState), currentUid);
          return nextState;
        });
        return true;
      } catch {
        return false;
      }
    };

    syncVaultPromise = (async () => {
      try {
        let result = await runSync();
        while (syncVaultQueued && get().activeUserId) {
          syncVaultQueued = false;
          result = await runSync();
        }
        return result;
      } finally {
        syncVaultPromise = null;
        syncVaultQueued = false;
      }
    })();

    return syncVaultPromise;
  },

  markOutboxSynced: async () => {
    const uid = get().activeUserId;
    if (!uid) return;
    const ok = await get().syncVaultToCloud();
    if (!ok) {
      await clearOfflineOutboxSynced(uid);
      const { certs } = await listOfflineCertificates(uid);
      set((prev) => ({
        certificates: certs,
        pendingSyncCount: computePendingSyncCount({
          certificates: certs,
          seaServices: prev.seaServices,
          pendingDeletedCertIds: prev.pendingDeletedCertIds,
          pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
          pendingProfileDirty: prev.pendingProfileDirty,
          dirtyCvIds: prev.dirtyCvIds,
          deletedCvIds: prev.deletedCvIds,
        }),
      }));
    }
  },

  resolveSyncConflict: async (conflictId, choice) => {
    const state = get();
    const uid = state.activeUserId;
    if (!uid) return;

    const conflict = state.syncConflicts.find((c) => c.conflictId === conflictId);
    if (!conflict) return;

    if (conflict.entityType === 'CERTIFICATE') {
      if (choice === 'KEEP_SERVER') {
        const nextConflicts = state.syncConflicts.filter((c) => c.conflictId !== conflictId);
        const nextPendingDeletedCertIds = state.pendingDeletedCertIds.filter(
          (id) => id !== conflict.entityId,
        );
        const nextDeletedCertBaseVersions = { ...state.deletedCertBaseVersions };
        delete nextDeletedCertBaseVersions[conflict.entityId];

        let nextCerts = state.certificates.filter((c) => c.id !== conflict.entityId);
        if (conflict.serverRecord) {
          const serverCert = mapServerCertToLocal(
            conflict.serverRecord as unknown as SeafarerCertificateDto,
            uid,
          );
          nextCerts = [serverCert, ...nextCerts];
        }

        await replaceOfflineCertificates(nextCerts, uid);
        await saveOfflineSyncConflicts(nextConflicts, uid);

        let nextStateSnap: SeafarerWorkspaceState | null = null;
        set((prev) => {
          const nextState: SeafarerWorkspaceState = {
            ...prev,
            certificates: nextCerts,
            pendingDeletedCertIds: nextPendingDeletedCertIds,
            deletedCertBaseVersions: nextDeletedCertBaseVersions,
            syncConflicts: nextConflicts,
            pendingSyncCount: computePendingSyncCount({
              certificates: nextCerts,
              seaServices: prev.seaServices,
              pendingDeletedCertIds: nextPendingDeletedCertIds,
              pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
              pendingProfileDirty: prev.pendingProfileDirty,
              dirtyCvIds: prev.dirtyCvIds,
              deletedCvIds: prev.deletedCvIds,
            }),
          };
          nextStateSnap = nextState;
          return nextState;
        });
        if (nextStateSnap) {
          await saveOfflineBasicProfile(extractPersistableProfile(nextStateSnap), uid);
        }
        return;
      }

      // KEEP_LOCAL for CERTIFICATE
      if (conflict.kind === 'DELETE_MODIFIED') {
        await api.vault.syncVault({
          certificates: [],
          seaServices: [],
          deletedCertificateIds: [conflict.entityId],
          forceDeleteCertificateIds: [conflict.entityId],
        });

        const cur = get();
        const nextConflicts = cur.syncConflicts.filter((c) => c.conflictId !== conflictId);
        const nextPendingDeletedCertIds = cur.pendingDeletedCertIds.filter(
          (id) => id !== conflict.entityId,
        );
        const nextDeletedCertBaseVersions = { ...cur.deletedCertBaseVersions };
        delete nextDeletedCertBaseVersions[conflict.entityId];
        const nextCerts = cur.certificates.filter((c) => c.id !== conflict.entityId);

        await replaceOfflineCertificates(nextCerts, uid);
        await saveOfflineSyncConflicts(nextConflicts, uid);

        let nextStateSnap: SeafarerWorkspaceState | null = null;
        set((prev) => {
          const nextState: SeafarerWorkspaceState = {
            ...prev,
            certificates: nextCerts,
            pendingDeletedCertIds: nextPendingDeletedCertIds,
            deletedCertBaseVersions: nextDeletedCertBaseVersions,
            syncConflicts: nextConflicts,
            pendingSyncCount: computePendingSyncCount({
              certificates: nextCerts,
              seaServices: prev.seaServices,
              pendingDeletedCertIds: nextPendingDeletedCertIds,
              pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
              pendingProfileDirty: prev.pendingProfileDirty,
              dirtyCvIds: prev.dirtyCvIds,
              deletedCvIds: prev.deletedCvIds,
            }),
          };
          nextStateSnap = nextState;
          return nextState;
        });
        if (nextStateSnap) {
          await saveOfflineBasicProfile(extractPersistableProfile(nextStateSnap), uid);
        }
        return;
      }

      const localCert = state.certificates.find((c) => c.id === conflict.entityId);
      const clientRec = conflict.clientRecord ?? {};
      const certPayload = {
        id: conflict.entityId,
        certTypeCode:
          localCert?.certTypeCode ??
          (typeof clientRec.certTypeCode === 'string' ? clientRec.certTypeCode : 'STCW_BST'),
        certNumber:
          localCert?.certNumber ??
          (typeof clientRec.certNumber === 'string' ? clientRec.certNumber : 'SYNC-CERT'),
        issuingAuthority:
          localCert !== undefined
            ? (localCert.issuingAuthority ?? null)
            : ((clientRec.issuingAuthority as string | null | undefined) ?? null),
        issueDate:
          localCert !== undefined
            ? (localCert.issueDate ?? null)
            : ((clientRec.issueDate as string | null | undefined) ?? null),
        expiryDate:
          localCert !== undefined
            ? (localCert.expiryDate ?? null)
            : ((clientRec.expiryDate as string | null | undefined) ?? null),
        privateFileKey:
          localCert !== undefined
            ? (localCert.remotePrivateKey ?? null)
            : ((clientRec.privateFileKey as string | null | undefined) ?? null),
        baseVersion: conflict.clientBaseVersion,
        forceResolution: 'CLIENT_WINS' as const,
      };

      const res = await api.vault.syncVault({
        certificates: [certPayload],
        seaServices: [],
      });

      const resolvedId = res.idMappings[conflict.entityId] ?? conflict.entityId;
      const updatedServerCert = res.certificates.find((rc) => rc.id === resolvedId);
      const cur = get();
      const nextConflicts = cur.syncConflicts.filter((c) => c.conflictId !== conflictId);
      const nextCerts = updatedServerCert
        ? [
            mapServerCertToLocal(updatedServerCert, uid),
            ...cur.certificates.filter(
              (c) => c.id !== conflict.entityId && c.id !== resolvedId,
            ),
          ]
        : cur.certificates;

      await replaceOfflineCertificates(nextCerts, uid);
      await saveOfflineSyncConflicts(nextConflicts, uid);

      let nextStateSnap: SeafarerWorkspaceState | null = null;
      set((prev) => {
        const nextState: SeafarerWorkspaceState = {
          ...prev,
          certificates: nextCerts,
          syncConflicts: nextConflicts,
          pendingSyncCount: computePendingSyncCount({
            certificates: nextCerts,
            seaServices: prev.seaServices,
            pendingDeletedCertIds: prev.pendingDeletedCertIds,
            pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
            pendingProfileDirty: prev.pendingProfileDirty,
            dirtyCvIds: prev.dirtyCvIds,
            deletedCvIds: prev.deletedCvIds,
          }),
        };
        nextStateSnap = nextState;
        return nextState;
      });
      if (nextStateSnap) {
        await saveOfflineBasicProfile(extractPersistableProfile(nextStateSnap), uid);
      }
      return;
    }

    if (conflict.entityType === 'SEA_SERVICE') {
      if (choice === 'KEEP_SERVER') {
        const nextConflicts = state.syncConflicts.filter((c) => c.conflictId !== conflictId);
        const nextPendingDeletedSeaIds = state.pendingDeletedSeaIds.filter(
          (id) => id !== conflict.entityId,
        );
        const nextDeletedSeaBaseVersions = { ...state.deletedSeaBaseVersions };
        delete nextDeletedSeaBaseVersions[conflict.entityId];

        let nextSea = state.seaServices.filter((s) => s.id !== conflict.entityId);
        if (conflict.serverRecord) {
          const serverSea = mapServerSeaToLocal(
            conflict.serverRecord as unknown as SeaServiceLogDto,
          );
          nextSea = [serverSea, ...nextSea];
        }

        await saveOfflineSyncConflicts(nextConflicts, uid);

        let nextStateSnap: SeafarerWorkspaceState | null = null;
        set((prev) => {
          const nextState: SeafarerWorkspaceState = {
            ...prev,
            seaServices: nextSea,
            pendingDeletedSeaIds: nextPendingDeletedSeaIds,
            deletedSeaBaseVersions: nextDeletedSeaBaseVersions,
            syncConflicts: nextConflicts,
            pendingSyncCount: computePendingSyncCount({
              certificates: prev.certificates,
              seaServices: nextSea,
              pendingDeletedCertIds: prev.pendingDeletedCertIds,
              pendingDeletedSeaIds: nextPendingDeletedSeaIds,
              pendingProfileDirty: prev.pendingProfileDirty,
              dirtyCvIds: prev.dirtyCvIds,
              deletedCvIds: prev.deletedCvIds,
            }),
          };
          nextStateSnap = nextState;
          return nextState;
        });
        if (nextStateSnap) {
          await saveOfflineBasicProfile(extractPersistableProfile(nextStateSnap), uid);
        }
        return;
      }

      // KEEP_LOCAL for SEA_SERVICE
      if (conflict.kind === 'DELETE_MODIFIED') {
        await api.vault.syncVault({
          certificates: [],
          seaServices: [],
          deletedSeaServiceIds: [conflict.entityId],
          forceDeleteSeaServiceIds: [conflict.entityId],
        });

        const cur = get();
        const nextConflicts = cur.syncConflicts.filter((c) => c.conflictId !== conflictId);
        const nextPendingDeletedSeaIds = cur.pendingDeletedSeaIds.filter(
          (id) => id !== conflict.entityId,
        );
        const nextDeletedSeaBaseVersions = { ...cur.deletedSeaBaseVersions };
        delete nextDeletedSeaBaseVersions[conflict.entityId];
        const nextSea = cur.seaServices.filter((s) => s.id !== conflict.entityId);

        await saveOfflineSyncConflicts(nextConflicts, uid);

        let nextStateSnap: SeafarerWorkspaceState | null = null;
        set((prev) => {
          const nextState: SeafarerWorkspaceState = {
            ...prev,
            seaServices: nextSea,
            pendingDeletedSeaIds: nextPendingDeletedSeaIds,
            deletedSeaBaseVersions: nextDeletedSeaBaseVersions,
            syncConflicts: nextConflicts,
            pendingSyncCount: computePendingSyncCount({
              certificates: prev.certificates,
              seaServices: nextSea,
              pendingDeletedCertIds: prev.pendingDeletedCertIds,
              pendingDeletedSeaIds: nextPendingDeletedSeaIds,
              pendingProfileDirty: prev.pendingProfileDirty,
              dirtyCvIds: prev.dirtyCvIds,
              deletedCvIds: prev.deletedCvIds,
            }),
          };
          nextStateSnap = nextState;
          return nextState;
        });
        if (nextStateSnap) {
          await saveOfflineBasicProfile(extractPersistableProfile(nextStateSnap), uid);
        }
        return;
      }

      const localSea = state.seaServices.find((s) => s.id === conflict.entityId);
      const clientRec = conflict.clientRecord ?? {};
      const todayIso = new Date().toISOString().slice(0, 10);
      const seaPayload = {
        id: conflict.entityId,
        vesselName:
          localSea?.vesselName ??
          (typeof clientRec.vesselName === 'string' ? clientRec.vesselName : 'MV VESSEL'),
        vesselTypeCode:
          localSea?.vesselTypeCode ??
          (typeof clientRec.vesselTypeCode === 'string'
            ? clientRec.vesselTypeCode
            : 'BULK_CARRIER'),
        rankCode:
          localSea?.rankCode ??
          (typeof clientRec.rankCode === 'string' ? clientRec.rankCode : 'ABLE_SEAMAN'),
        dwt:
          localSea !== undefined
            ? localSea.dwt
            : ((clientRec.dwt as number | null | undefined) ?? null),
        grt:
          localSea?.grt !== undefined
            ? localSea.grt
            : ((clientRec.grt as number | null | undefined) ?? null),
        engineKw:
          localSea !== undefined
            ? localSea.engineKw
            : ((clientRec.engineKw as number | null | undefined) ?? null),
        mainEngineMake:
          localSea?.mainEngineMake !== undefined
            ? localSea.mainEngineMake
            : ((clientRec.mainEngineMake as string | null | undefined) ?? null),
        monthsServed:
          localSea?.monthsServed ??
          (typeof clientRec.monthsServed === 'number' ? clientRec.monthsServed : 6),
        signOnDate:
          localSea?.signOnDate ??
          (typeof clientRec.signOnDate === 'string' ? clientRec.signOnDate : todayIso),
        signOffDate:
          localSea !== undefined
            ? (localSea.signOffDate ?? null)
            : ((clientRec.signOffDate as string | null | undefined) ?? null),
        companyName:
          localSea !== undefined
            ? (localSea.companyName ?? null)
            : ((clientRec.companyName as string | null | undefined) ?? null),
        imoOrVrNumber:
          localSea !== undefined
            ? (localSea.imoOrVrNumber ?? null)
            : ((clientRec.imoOrVrNumber as string | null | undefined) ?? null),
        flagState:
          localSea !== undefined
            ? (localSea.flagState ?? null)
            : ((clientRec.flagState as string | null | undefined) ?? null),
        baseVersion: conflict.clientBaseVersion,
        forceResolution: 'CLIENT_WINS' as const,
      };

      const res = await api.vault.syncVault({
        certificates: [],
        seaServices: [seaPayload],
      });

      const resolvedId = res.idMappings[conflict.entityId] ?? conflict.entityId;
      const updatedServerSea = res.seaServices.find((rs) => rs.id === resolvedId);
      const cur = get();
      const nextConflicts = cur.syncConflicts.filter((c) => c.conflictId !== conflictId);
      const nextSea = updatedServerSea
        ? [
            mapServerSeaToLocal(updatedServerSea),
            ...cur.seaServices.filter(
              (s) => s.id !== conflict.entityId && s.id !== resolvedId,
            ),
          ]
        : cur.seaServices;

      await saveOfflineSyncConflicts(nextConflicts, uid);

      let nextStateSnap: SeafarerWorkspaceState | null = null;
      set((prev) => {
        const nextState: SeafarerWorkspaceState = {
          ...prev,
          seaServices: nextSea,
          syncConflicts: nextConflicts,
          pendingSyncCount: computePendingSyncCount({
            certificates: prev.certificates,
            seaServices: nextSea,
            pendingDeletedCertIds: prev.pendingDeletedCertIds,
            pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
            pendingProfileDirty: prev.pendingProfileDirty,
            dirtyCvIds: prev.dirtyCvIds,
            deletedCvIds: prev.deletedCvIds,
          }),
        };
        nextStateSnap = nextState;
        return nextState;
      });
      if (nextStateSnap) {
        await saveOfflineBasicProfile(extractPersistableProfile(nextStateSnap), uid);
      }
      return;
    }

    if (conflict.entityType === 'PROFILE') {
      if (choice === 'KEEP_SERVER') {
        const nextConflicts = state.syncConflicts.filter((c) => c.conflictId !== conflictId);
        await saveOfflineSyncConflicts(nextConflicts, uid);

        const srv = conflict.serverRecord as unknown as SeafarerBasicProfileDto | null;
        let nextStateSnap: SeafarerWorkspaceState | null = null;
        set((prev) => {
          const nextState: SeafarerWorkspaceState = {
            ...prev,
            ...(srv
              ? {
                  fullName: srv.fullName || prev.fullName,
                  email: srv.email || prev.email,
                  phone: srv.phone || prev.phone,
                  dateOfBirth: srv.dateOfBirth ?? '',
                  homeCityVi: srv.homeCityVi ?? prev.homeCityVi,
                  nearestPortCode: srv.nearestPortCode ?? prev.nearestPortCode,
                  seamanBookNumber: srv.seamanBookNumber ?? '',
                  passportNumber: srv.passportNumber ?? '',
                  currentRankCode: srv.currentRankCode || prev.currentRankCode,
                  certificateGradeVi: srv.certificateGradeVi ?? prev.certificateGradeVi,
                  englishLevelVi: srv.englishLevelVi ?? prev.englishLevelVi,
                  preferredRoute: srv.preferredRoute ?? prev.preferredRoute,
                  preferredVesselTypes:
                    Array.isArray(srv.preferredVesselTypes) && srv.preferredVesselTypes.length > 0
                      ? srv.preferredVesselTypes
                      : prev.preferredVesselTypes,
                  isAvailable: srv.isAvailable ?? prev.isAvailable,
                  readyToJoinDate: srv.readyToJoinDate ?? '',
                  expectedSalaryMin: srv.expectedSalaryMin ?? prev.expectedSalaryMin,
                  expectedCurrency: srv.expectedCurrency ?? prev.expectedCurrency,
                  bio: srv.bio ?? '',
                  defaultCoverNote: srv.defaultCoverNote ?? '',
                  appliedTemplateId: srv.appliedTemplateId ?? null,
                  profileVersion: srv.version ?? conflict.serverVersion,
                  profileBaseSnapshot: buildProfileSnapshotFromDto(srv),
                }
              : {}),
            pendingProfileDirty: false,
            syncConflicts: nextConflicts,
            pendingSyncCount: computePendingSyncCount({
              certificates: prev.certificates,
              seaServices: prev.seaServices,
              pendingDeletedCertIds: prev.pendingDeletedCertIds,
              pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
              pendingProfileDirty: false,
              dirtyCvIds: prev.dirtyCvIds,
              deletedCvIds: prev.deletedCvIds,
            }),
          };
          nextStateSnap = nextState;
          return nextState;
        });
        if (nextStateSnap) {
          await saveOfflineBasicProfile(extractPersistableProfile(nextStateSnap), uid);
        }
        return;
      }

      // KEEP_LOCAL for PROFILE
      await pushProfileToServer(get(), { forceResolution: 'CLIENT_WINS' });
      return;
    }

    if (conflict.entityType === 'CV') {
      if (choice === 'KEEP_SERVER') {
        const nextConflicts = state.syncConflicts.filter((c) => c.conflictId !== conflictId);
        await saveOfflineSyncConflicts(nextConflicts, uid);

        let nextCvsSnap: SeafarerCvDocument[] = [];
        let nextStateSnap: SeafarerWorkspaceState | null = null;
        set((prev) => {
          const nextDirtyCvIds = prev.dirtyCvIds.filter((id) => id !== conflict.entityId);
          const nextCvSnaps = { ...prev.cvBaseSnapshots };
          let nextCvs = prev.savedCvs.filter((c) => c.id !== conflict.entityId);
          if (conflict.serverRecord) {
            const normSrv = normalizeStoredCvDocument(
              conflict.serverRecord as unknown as SeafarerCvDocument,
            );
            nextCvSnaps[normSrv.id] = buildCvSnapshotFromDoc(normSrv);
            nextCvs = [normSrv, ...nextCvs];
          } else {
            delete nextCvSnaps[conflict.entityId];
          }
          nextCvsSnap = nextCvs;
          const nextState: SeafarerWorkspaceState = {
            ...prev,
            savedCvs: nextCvs,
            activeCvId: nextCvs.some((c) => c.id === prev.activeCvId)
              ? prev.activeCvId
              : (nextCvs[0]?.id ?? ''),
            dirtyCvIds: nextDirtyCvIds,
            cvBaseSnapshots: nextCvSnaps,
            syncConflicts: nextConflicts,
            pendingSyncCount: computePendingSyncCount({
              certificates: prev.certificates,
              seaServices: prev.seaServices,
              pendingDeletedCertIds: prev.pendingDeletedCertIds,
              pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
              pendingProfileDirty: prev.pendingProfileDirty,
              dirtyCvIds: nextDirtyCvIds,
              deletedCvIds: prev.deletedCvIds,
            }),
          };
          nextStateSnap = nextState;
          return nextState;
        });
        await saveOfflineSavedCvs(nextCvsSnap, uid);
        if (nextStateSnap) {
          await saveOfflineBasicProfile(extractPersistableProfile(nextStateSnap), uid);
        }
        return;
      }

      // KEEP_LOCAL for CV
      const localCv =
        state.savedCvs.find((c) => c.id === conflict.entityId) ??
        (conflict.clientRecord
          ? normalizeStoredCvDocument(conflict.clientRecord as unknown as SeafarerCvDocument)
          : null);
      if (!localCv) return;

      const savedSrvCv = await apiRequest<SeafarerCvDocument>('/seafarer/cvs', {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify({
          ...localCv,
          baseVersion: conflict.clientBaseVersion,
          forceResolution: 'CLIENT_WINS',
        }),
      });
      const normSrvCv = normalizeStoredCvDocument(savedSrvCv);

      const cur = get();
      const nextConflicts = cur.syncConflicts.filter((c) => c.conflictId !== conflictId);
      await saveOfflineSyncConflicts(nextConflicts, uid);

      let nextCvsSnap: SeafarerCvDocument[] = [];
      let nextStateSnap: SeafarerWorkspaceState | null = null;
      set((prev) => {
        const exists = prev.savedCvs.some((c) => c.id === normSrvCv.id);
        const nextCvs = exists
          ? prev.savedCvs.map((c) => (c.id === normSrvCv.id ? normSrvCv : c))
          : [normSrvCv, ...prev.savedCvs];
        const nextDirtyCvIds = prev.dirtyCvIds.filter((id) => id !== conflict.entityId);
        const nextCvSnaps = {
          ...prev.cvBaseSnapshots,
          [normSrvCv.id]: buildCvSnapshotFromDoc(normSrvCv),
        };
        nextCvsSnap = nextCvs;
        const nextState: SeafarerWorkspaceState = {
          ...prev,
          savedCvs: nextCvs,
          dirtyCvIds: nextDirtyCvIds,
          cvBaseSnapshots: nextCvSnaps,
          syncConflicts: nextConflicts,
          pendingSyncCount: computePendingSyncCount({
            certificates: prev.certificates,
            seaServices: prev.seaServices,
            pendingDeletedCertIds: prev.pendingDeletedCertIds,
            pendingDeletedSeaIds: prev.pendingDeletedSeaIds,
            pendingProfileDirty: prev.pendingProfileDirty,
            dirtyCvIds: nextDirtyCvIds,
            deletedCvIds: prev.deletedCvIds,
          }),
        };
        nextStateSnap = nextState;
        return nextState;
      });
      await saveOfflineSavedCvs(nextCvsSnap, uid);
      if (nextStateSnap) {
        await saveOfflineBasicProfile(extractPersistableProfile(nextStateSnap), uid);
      }
    }
  },

  toggleSavedJob: (jobId) => {
    mutationEpoch += 1;
    const exists = get().savedJobIds.includes(jobId);
    set((state) => {
      const nextState = {
        ...state,
        savedJobIds: exists
          ? state.savedJobIds.filter((id) => id !== jobId)
          : [jobId, ...state.savedJobIds],
      };
      scheduleSaveAndSyncProfile(nextState, { syncRemote: false });
      return nextState;
    });
    if (isUuid(jobId)) {
      void (exists ? api.vault.unsaveJob(jobId) : api.vault.saveJob(jobId)).catch(() => {});
    }
  },

  setWorkplaceFilter: (patch) => {
    set((state) => ({
      selectedWorkRegion: patch.workRegion ?? state.selectedWorkRegion,
      selectedWorkCountry: patch.workCountry ?? state.selectedWorkCountry,
      selectedJoiningPortCode: patch.joiningPortCode ?? state.selectedJoiningPortCode,
      locationQuery: patch.locationQuery ?? state.locationQuery,
    }));
  },

  setLocationModalOpen: (open) => {
    set({ isLocationModalOpen: open });
  },

  recordRecentSearch: (raw) => {
    const normalized = {
      keyword: (raw.keyword ?? '').trim(),
      department: raw.department ?? 'ALL',
      rankCode: raw.rankCode ?? 'ALL',
      vesselTypeCode: raw.vesselTypeCode ?? 'ALL',
      workRegion: raw.workRegion ?? 'ALL',
      workCountry: raw.workCountry ?? 'ALL',
      joiningPortCode: raw.joiningPortCode ?? 'ALL',
      locationQuery: (raw.locationQuery ?? '').trim(),
    };

    const hasAnything =
      normalized.keyword !== '' ||
      normalized.department !== 'ALL' ||
      normalized.rankCode !== 'ALL' ||
      normalized.vesselTypeCode !== 'ALL' ||
      normalized.workRegion !== 'ALL' ||
      normalized.workCountry !== 'ALL' ||
      normalized.joiningPortCode !== 'ALL' ||
      normalized.locationQuery !== '';

    if (!hasAnything) return;

    const { label, positionSummary, locationSummary } = buildSearchSummaries(normalized);
    if (!label) return;

    const signature = [
      normalized.keyword.toLowerCase(),
      normalized.department,
      normalized.rankCode,
      normalized.vesselTypeCode,
      normalized.workRegion,
      normalized.workCountry,
      normalized.joiningPortCode,
      normalized.locationQuery.toLowerCase(),
    ].join('|');

    const newItem: RecentJobSearchItem = {
      id: `rs-${Date.now()}`,
      label,
      positionSummary,
      locationSummary,
      ...normalized,
      searchedAt: new Date().toISOString(),
    };

    const existing = get().recentSearches.filter((item) => {
      const itemSig = [
        item.keyword.toLowerCase(),
        item.department,
        item.rankCode,
        item.vesselTypeCode,
        item.workRegion,
        item.workCountry,
        item.joiningPortCode,
        item.locationQuery.toLowerCase(),
      ].join('|');
      return itemSig !== signature;
    });

    const next = [newItem, ...existing].slice(0, 8);
    safeSaveRecentSearches(get().activeUserId, next);
    set({ recentSearches: next });
  },

  removeRecentSearch: (id) => {
    const next = get().recentSearches.filter((item) => item.id !== id);
    safeSaveRecentSearches(get().activeUserId, next);
    set({ recentSearches: next });
  },

  clearRecentSearches: () => {
    safeSaveRecentSearches(get().activeUserId, []);
    set({ recentSearches: [] });
  },

  recordViewedJob: (jobId) => {
    const next = [jobId, ...get().recentViewedJobIds.filter((id) => id !== jobId)].slice(0, 6);
    safeSaveRecentViewed(get().activeUserId, next);
    set({ recentViewedJobIds: next });
  },
}));

ensureAutoSyncListenersRegistered();
