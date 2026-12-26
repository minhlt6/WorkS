import { z } from 'zod';
import {
  CurrencyCodeSchema,
  EndorsementStatusSchema,
  MobilePlatformSchema,
  RouteScopeSchema,
  SeafarerSeaStatusSchema,
  VerificationStatusSchema,
} from './enums';

export const UpdateSeafarerProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(180).optional(),
  phone: z.string().trim().min(8).max(24).optional(),
  dateOfBirth: z.string().max(20).nullable().optional(),
  homeCityVi: z.string().trim().max(120).default('Hải Phòng'),
  nearestPortCode: z.string().trim().max(30).default('VN_HPH'),
  seamanBookNumber: z.string().trim().max(60).nullable().optional(),
  passportNumber: z.string().trim().max(60).nullable().optional(),
  currentRankCode: z.string().min(2),
  certificateGradeVi: z.string().trim().max(200).default('GCNKNCM Chuẩn STCW'),
  englishLevelVi: z.string().trim().max(160).default('Giao tiếp Hàng hải cơ bản'),
  isAvailable: z.boolean(),
  seaStatus: SeafarerSeaStatusSchema.optional(),
  estimatedSignOffDate: z.string().max(20).nullable().optional(),
  readyToJoinDate: z.string().max(20).nullable().optional(),
  preferredRoute: RouteScopeSchema.default('BOTH'),
  preferredVesselTypes: z.array(z.string()).default(['BULK_CARRIER']),
  expectedSalaryMin: z.number().int().nonnegative().nullable().optional(),
  expectedCurrency: CurrencyCodeSchema.default('VND'),
  bio: z.string().max(1500).nullable().optional(),
  defaultCoverNote: z.string().max(1000).nullable().optional(),
  appliedTemplateId: z.string().max(80).nullable().optional(),
  baseVersion: z.number().int().positive().optional(),
  baseSnapshot: z.record(z.unknown()).optional(),
  forceResolution: z.enum(['CLIENT_WINS', 'SERVER_WINS']).optional(),
});

export type UpdateSeafarerProfileInput = z.infer<typeof UpdateSeafarerProfileSchema>;

export type SyncConflictEntityType = 'PROFILE' | 'CERTIFICATE' | 'SEA_SERVICE' | 'CV';
export type SyncConflictKind = 'FIELD_CONFLICT' | 'DELETE_MODIFIED' | 'MODIFY_DELETED';

export interface SyncConflictFieldDiffDto {
  field: string;
  clientValue: unknown;
  serverValue: unknown;
  baseValue?: unknown;
}

export interface SyncConflictItemDto {
  conflictId: string;
  entityType: SyncConflictEntityType;
  entityId: string;
  kind: SyncConflictKind;
  labelVi: string;
  serverVersion: number;
  clientBaseVersion: number;
  conflictingFields: SyncConflictFieldDiffDto[];
  clientRecord: Record<string, unknown> | null;
  serverRecord: Record<string, unknown> | null;
  detectedAt: string;
}

export interface SeafarerBasicProfileDto {
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: string | null;
  homeCityVi: string;
  nearestPortCode: string;
  seamanBookNumber: string | null;
  passportNumber: string | null;
  currentRankCode: string;
  certificateGradeVi: string;
  englishLevelVi: string;
  isAvailable: boolean;
  seaStatus?: 'ONBOARD' | 'SHORE_LEAVE' | 'READY_TO_JOIN';
  estimatedSignOffDate?: string | null;
  readyToJoinDate: string | null;
  preferredRoute: 'DOMESTIC_VRSB' | 'INTERNATIONAL' | 'BOTH';
  preferredVesselTypes: string[];
  expectedSalaryMin: number | null;
  expectedCurrency: 'VND' | 'USD';
  bio: string | null;
  defaultCoverNote: string | null;
  appliedTemplateId: string | null;
  version?: number;
  conflict?: SyncConflictItemDto | null;
  updatedAt: string;
}

export const UpsertCertificateSchema = z.object({
  clientTempId: z.string().trim().max(100).optional(),
  certTypeCode: z.string().min(2).max(50),
  certNumber: z.string().trim().min(1).max(100),
  issuingAuthority: z.string().trim().max(160).nullable().optional(),
  issueDate: z.string().date().nullable().optional(),
  expiryDate: z.string().date().nullable().optional(),
  privateFileKey: z.string().max(512).nullable().optional(),
  fileSizeBytes: z.number().int().nonnegative().nullable().optional(),
  baseVersion: z.number().int().positive().optional(),
  baseSnapshot: z.record(z.unknown()).optional(),
  forceResolution: z.enum(['CLIENT_WINS', 'SERVER_WINS']).optional(),
});

export type UpsertCertificateInput = z.infer<typeof UpsertCertificateSchema>;

export interface SeafarerCertificateDto {
  id: string;
  certTypeCode: string;
  certNumber: string;
  issuingAuthority: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  privateFileKey: string | null;
  fileSizeBytes?: number | null;
  verifyStatus: z.infer<typeof VerificationStatusSchema>;
  rejectionReason: string | null;
  version?: number;
  updatedAt: string;
}

export const BatchCertificateOcrDraftItemInputSchema = z.object({
  draftId: z.string().trim().min(1).max(100),
  fileName: z.string().trim().min(1).max(220),
  fileSizeBytes: z.number().int().nonnegative().max(10 * 1024 * 1024).optional(),
  privateFileKey: z.string().trim().max(512).nullable().optional(),
  rawTextHint: z.string().trim().max(4000).optional(),
  certTypeHint: z.string().trim().max(50).optional(),
});

export const BatchCertificateOcrDraftSchema = z.object({
  items: z.array(BatchCertificateOcrDraftItemInputSchema).min(1).max(20),
});

export type BatchCertificateOcrDraftInput = z.infer<typeof BatchCertificateOcrDraftSchema>;

export interface BatchCertificateOcrDraftResultItemDto {
  draftId: string;
  fileName: string;
  fileSizeBytes: number | null;
  privateFileKey: string | null;
  ocrStatus: 'EXTRACTED' | 'HEURISTIC_DRAFT' | 'NOT_CONFIGURED' | 'NO_FILE_ATTACHED' | 'FAILED';
  confidence: number | null;
  suggestedCertTypeCode: string;
  suggestedCertNumber: string;
  suggestedIssuingAuthority: string | null;
  suggestedIssueDate: string | null;
  suggestedExpiryDate: string | null;
  messageVi: string;
  requiresManualReview: true;
}

export interface BatchCertificateOcrDraftResponseDto {
  items: BatchCertificateOcrDraftResultItemDto[];
  processedAt: string;
}

export const SignOffVoyageSchema = z.object({
  signOffDate: z.string().trim().min(8).max(20),
  restDays: z.number().int().min(0).max(365).default(21),
  readyToJoinDate: z.string().trim().max(20).optional(),
  syncToDefaultCv: z.boolean().default(true),
});

export type SignOffVoyageInput = z.infer<typeof SignOffVoyageSchema>;

export interface SignOffVoyageResponseDto {
  seaService: SeaServiceLogDto;
  profile: SeafarerBasicProfileDto;
  syncedCvId: string | null;
}

export const SeaServiceLogInputSchema = z.object({
  clientTempId: z.string().trim().max(100).optional(),
  vesselName: z.string().trim().min(1).max(140),
  vesselTypeCode: z.string().trim().min(2).max(40),
  imoOrVrNumber: z.string().trim().max(40).nullable().optional(),
  flagState: z.string().trim().max(60).nullable().optional(),
  dwt: z.number().int().nonnegative().nullable().optional(),
  grt: z.number().int().nonnegative().nullable().optional(),
  engineKw: z.number().int().nonnegative().nullable().optional(),
  mainEngineMake: z.string().trim().max(80).nullable().optional(),
  rankCode: z.string().trim().min(2).max(40),
  companyName: z.string().trim().max(160).nullable().optional(),
  signOnDate: z.string().trim().min(4).max(20),
  signOffDate: z.string().trim().max(20).nullable().optional(),
  monthsServed: z.number().int().nonnegative().max(600),
  baseVersion: z.number().int().positive().optional(),
  baseSnapshot: z.record(z.unknown()).optional(),
  forceResolution: z.enum(['CLIENT_WINS', 'SERVER_WINS']).optional(),
});

export type SeaServiceLogInput = z.infer<typeof SeaServiceLogInputSchema>;

export interface SeaServiceLogDto {
  id: string;
  seafarerId: string;
  vesselName: string;
  vesselTypeCode: string;
  imoOrVrNumber: string | null;
  flagState: string | null;
  dwt: number | null;
  grt: number | null;
  engineKw: number | null;
  mainEngineMake: string | null;
  rankCode: string;
  companyName: string | null;
  signOnDate: string;
  signOffDate: string | null;
  monthsServed: number;
  endorsementStatus: z.infer<typeof EndorsementStatusSchema>;
  endorsedByCompanyId: string | null;
  endorsedByCompanyName?: string | null;
  endorsedAt: string | null;
  applicationId: string | null;
  version?: number;
  createdAt: string;
  updatedAt: string;
}

export const VaultSyncCertificateItemSchema = z.object({
  id: z.string().trim().max(100).optional(),
  clientTempId: z.string().trim().max(100).optional(),
  certTypeCode: z.string().min(2).max(50),
  certNumber: z.string().trim().min(1).max(100),
  issuingAuthority: z.string().trim().max(160).nullable().optional(),
  issueDate: z.string().max(20).nullable().optional(),
  expiryDate: z.string().max(20).nullable().optional(),
  privateFileKey: z.string().max(512).nullable().optional(),
  fileSizeBytes: z.number().int().nonnegative().nullable().optional(),
  deleted: z.boolean().optional(),
  baseVersion: z.number().int().positive().optional(),
  baseSnapshot: z.record(z.unknown()).optional(),
  forceResolution: z.enum(['CLIENT_WINS', 'SERVER_WINS']).optional(),
});

export const VaultSyncSeaServiceItemSchema = SeaServiceLogInputSchema.extend({
  id: z.string().trim().max(100).optional(),
  deleted: z.boolean().optional(),
});

export const VaultSyncBatchSchema = z.object({
  certificates: z.array(VaultSyncCertificateItemSchema).max(200).default([]),
  seaServices: z.array(VaultSyncSeaServiceItemSchema).max(200).default([]),
  savedJobIds: z.array(z.string().trim().max(100)).max(200).optional(),
  deletedCertificateIds: z.array(z.string().trim().max(100)).max(200).optional(),
  deletedSeaServiceIds: z.array(z.string().trim().max(100)).max(200).optional(),
  deletedCertificateBaseVersions: z.record(z.number().int().positive()).optional(),
  deletedSeaServiceBaseVersions: z.record(z.number().int().positive()).optional(),
  forceDeleteCertificateIds: z.array(z.string().trim().max(100)).max(200).optional(),
  forceDeleteSeaServiceIds: z.array(z.string().trim().max(100)).max(200).optional(),
});

export type VaultSyncBatchInput = z.infer<typeof VaultSyncBatchSchema>;

export interface VaultSyncResponseDto {
  idMappings: Record<string, string>;
  certificates: SeafarerCertificateDto[];
  seaServices: SeaServiceLogDto[];
  savedJobIds: string[];
  conflicts?: SyncConflictItemDto[];
  syncedAt: string;
}

export interface DocumentAccessGrantDto {
  id: string;
  seafarerId: string;
  companyId: string;
  companyName?: string | null;
  applicationId: string | null;
  grantedVia: string;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface DocumentAuditLogDto {
  id: string;
  actorUserId: string;
  actorName?: string | null;
  actorRole?: string | null;
  seafarerId: string | null;
  privateFileKey: string;
  action: string;
  ipAddress: string | null;
  createdAt: string;
}

export const StorageFolderSchema = z.enum([
  'certificates',
  'company-kyc',
  'company-logos',
  'chat-attachments',
]);
export type StorageFolder = z.infer<typeof StorageFolderSchema>;

export const MAX_STORAGE_UPLOAD_BYTES = 10 * 1024 * 1024;

export const PresignUploadSchema = z.object({
  folder: StorageFolderSchema,
  fileName: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .refine(
      (name) => !name.includes('..') && !name.includes('/') && !name.includes('\\'),
      { message: 'Tên tệp không được chứa ký tự đường dẫn không hợp lệ' },
    ),
  contentType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
  fileSizeBytes: z.number().int().positive().max(MAX_STORAGE_UPLOAD_BYTES),
  threadId: z.string().uuid().optional(),
});

export type PresignUploadInput = z.infer<typeof PresignUploadSchema>;

export interface PresignUploadResponseDto {
  uploadUrl: string;
  fileKey: string;
  publicUrl?: string | null;
  expiresInSeconds: number;
}

export const PresignViewSchema = z.object({
  privateFileKey: z.string().trim().min(3).max(512),
  seafarerUserId: z.string().uuid().optional(),
  companyId: z.string().uuid().optional(),
  threadId: z.string().uuid().optional(),
});

export type PresignViewInput = z.infer<typeof PresignViewSchema>;

export interface PresignViewResponseDto {
  viewUrl: string;
  expiresInSeconds: number;
}

export const VerifyStorageObjectSchema = z.object({
  fileKey: z.string().trim().min(3).max(512),
  expectedFolder: StorageFolderSchema,
  threadId: z.string().uuid().optional(),
});

export type VerifyStorageObjectInput = z.infer<typeof VerifyStorageObjectSchema>;

export interface VerifyStorageObjectResponseDto {
  verified: boolean;
  fileKey: string;
  contentType: string | null;
  sizeBytes: number;
}

export const CreateJobPostSchema = z.object({
  vesselId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(5).max(200),
  rankCode: z.string().min(2),
  vesselTypeCode: z.string().min(2),
  routeScope: RouteScopeSchema,
  salaryMin: z.number().int().nonnegative(),
  salaryMax: z.number().int().nonnegative().nullable().optional(),
  currency: CurrencyCodeSchema,
  joiningPortCode: z.string().max(30).nullable().optional(),
  estimatedSignOnDate: z.string().date().nullable().optional(),
  contractMonths: z.number().int().min(1).max(36).default(6),
  minDwt: z.number().int().nonnegative().nullable().optional(),
  minEngineKw: z.number().int().nonnegative().nullable().optional(),
  minRankExperienceMonths: z.number().int().nonnegative().default(6),
  isUrgent: z.boolean().default(false),
  requiredCertCodes: z.array(z.string()).default([]),
  description: z.string().max(4000).optional(),
});

export type CreateJobPostInput = z.infer<typeof CreateJobPostSchema>;

export const AppVersionCheckQuerySchema = z.object({
  platform: MobilePlatformSchema,
  currentNativeVersion: z.string().min(1),
});

export interface AppVersionPolicyResponse {
  platform: 'android' | 'ios';
  currentNativeVersion: string;
  minNativeVersion: string;
  latestNativeVersion: string;
  requiresStoreUpgrade: boolean;
  otaChannel: string;
  storeOrApkUrl: string | null;
  releaseNotesVi: string | null;
}

export const CvLayoutStyleSchema = z.enum([
  'topcv-modern-split',
  'maritime-executive-header',
  'ats-classic-clean',
  'creative-card-accent',
]);

export const CvThemeColorSchema = z.enum([
  'TOPCV_GREEN',
  'NAVY_BLUE',
  'OCEAN_TEAL',
  'CLASSIC_SLATE',
  'AMBER_RUST',
]);

export const CvDocumentLanguageSchema = z.enum(['VI', 'EN', 'BILINGUAL']);

export const CvSectionKeySchema = z.enum([
  'SUMMARY',
  'EXPERIENCE',
  'CERTIFICATES',
  'EDUCATION',
  'SKILLS',
  'REFERENCES',
]);

export const CvPersonalFieldKeySchema = z.enum([
  'certificateGradeText',
  'phone',
  'email',
  'dateOfBirth',
  'addressText',
  'seamanBookNumber',
  'passportNumber',
  'expectedSalaryText',
  'availabilityText',
]);

export const CvCustomFieldItemSchema = z.object({
  id: z.string().max(100),
  label: z.string().max(120).default(''),
  value: z.string().max(500).default(''),
});

export const CvCustomSectionEntrySchema = z.object({
  id: z.string().max(100),
  title: z.string().max(200).default(''),
  subtitle: z.string().max(200).default(''),
  periodText: z.string().max(100).default(''),
  descriptionText: z.string().max(2000).default(''),
});

export const CvCustomSectionSchema = z.object({
  id: z.string().max(100),
  title: z.string().max(200).default(''),
  items: z.array(CvCustomSectionEntrySchema).max(30).default([]),
});

const CvExperienceItemSchema = z.object({
  id: z.string().max(100),
  vesselOrCompany: z.string().max(200).default(''),
  roleTitle: z.string().max(160).default(''),
  vesselSpecs: z.string().max(240).default(''),
  periodText: z.string().max(100).default(''),
  monthsServed: z.number().nonnegative().max(600).default(6),
  vesselTypeCode: z.string().max(50).default('BULK_CARRIER'),
  rankCode: z.string().max(50).default('CHIEF_OFFICER'),
  dwt: z.number().nonnegative().default(0),
  engineKw: z.number().nonnegative().default(0),
  achievementsText: z.string().max(2000).default(''),
});

const CvCertificateItemSchema = z.object({
  id: z.string().max(100),
  certTypeCode: z.string().max(50).default('STCW_BST'),
  title: z.string().max(200).default(''),
  certNumber: z.string().max(120).default(''),
  issuer: z.string().max(200).default(''),
  expiryText: z.string().max(80).default(''),
});

const CvEducationItemSchema = z.object({
  id: z.string().max(100),
  schoolName: z.string().max(200).default(''),
  majorTitle: z.string().max(200).default(''),
  periodText: z.string().max(100).default(''),
  detailsText: z.string().max(1500).default(''),
});

const CvSkillItemSchema = z.object({
  id: z.string().max(100),
  categoryLabel: z.string().max(160).default(''),
  contentText: z.string().max(1500).default(''),
});

const CvReferenceItemSchema = z.object({
  id: z.string().max(100),
  contactName: z.string().max(160).default(''),
  roleAndCompany: z.string().max(200).default(''),
  contactInfo: z.string().max(200).default(''),
});

export const SaveSeafarerCvSchema = z.object({
  id: z.string().min(1).max(100),
  ownerEmail: z.string().email().optional(),
  cvTitle: z.string().trim().min(1).max(200),
  isDefaultForApply: z.boolean().default(false),
  layoutStyle: CvLayoutStyleSchema.default('topcv-modern-split'),
  themeColor: CvThemeColorSchema.default('TOPCV_GREEN'),
  docLanguage: CvDocumentLanguageSchema.default('BILINGUAL'),
  sourceTemplateId: z.string().max(80).nullable().optional(),
  hiddenSections: z.array(CvSectionKeySchema).max(20).default([]),
  sectionOrder: z
    .array(CvSectionKeySchema)
    .max(20)
    .default(['SUMMARY', 'EXPERIENCE', 'CERTIFICATES', 'EDUCATION', 'SKILLS', 'REFERENCES']),
  hiddenPersonalFields: z.array(CvPersonalFieldKeySchema).max(20).default([]),
  customPersonalFields: z.array(CvCustomFieldItemSchema).max(30).default([]),
  customSections: z.array(CvCustomSectionSchema).max(20).default([]),
  avatarInitialsOrUrl: z.string().max(500).default('TV'),
  fullName: z.string().trim().min(1).max(160),
  targetPositionTitle: z.string().max(200).default(''),
  rankCode: z.string().min(2).max(50),
  certificateGradeText: z.string().max(240).default(''),
  phone: z.string().max(40).default(''),
  email: z.string().max(180).default(''),
  dateOfBirth: z.string().max(40).default(''),
  addressText: z.string().max(200).default(''),
  seamanBookNumber: z.string().max(80).default(''),
  passportNumber: z.string().max(80).default(''),
  availabilityText: z.string().max(180).default(''),
  readyToJoinDate: z.string().max(40).default(''),
  expectedSalaryText: z.string().max(120).default(''),
  expectedSalaryMin: z.number().nonnegative().default(0),
  expectedCurrency: CurrencyCodeSchema.default('USD'),
  summaryText: z.string().max(3000).default(''),
  experiences: z.array(CvExperienceItemSchema).max(50).default([]),
  certificates: z.array(CvCertificateItemSchema).max(60).default([]),
  educations: z.array(CvEducationItemSchema).max(30).default([]),
  skills: z.array(CvSkillItemSchema).max(40).default([]),
  references: z.array(CvReferenceItemSchema).max(20).default([]),
  updatedAt: z.string().max(64).optional(),
  baseVersion: z.number().int().positive().optional(),
  baseSnapshot: z.record(z.unknown()).optional(),
  forceResolution: z.enum(['CLIENT_WINS', 'SERVER_WINS']).optional(),
});

export type SaveSeafarerCvInput = z.infer<typeof SaveSeafarerCvSchema>;

export const ExtractCvDocumentSchema = z.object({
  fileName: z.string().trim().min(1).max(220),
  mimeType: z.string().trim().max(120).optional(),
  contentBase64: z.string().min(1).max(14_500_000), // <= ~10 MB binary
});

export type ExtractCvDocumentInput = z.infer<typeof ExtractCvDocumentSchema>;

export interface ExtractCvDocumentResponseDto {
  fileName: string;
  format: 'PDF' | 'DOCX' | 'JSON' | 'TEXT';
  extractedText: string;
  charCount: number;
  isImageScan: boolean;
  restoredCvDocument?: Record<string, unknown> | null;
}

export const MAX_ATTACHED_CV_SNAPSHOT_BYTES = 262144; // 256 KB UTF-8

/**
 * Strict, bounded schema for attachedCvSnapshot submitted with job applications.
 * Explicitly allows empty strings ("") for blank/draft CV skeletons created via
 * createEmptyCvDocumentSkeleton, while capping array lengths, string lengths,
 * and serialized UTF-8 byte size <= 256 KB.
 */
export const AttachedCvSnapshotSchema = z
  .object({
    id: z.string().max(100).default(''),
    ownerEmail: z.string().max(180).optional(),
    cvTitle: z.string().max(200).default(''),
    isDefaultForApply: z.boolean().default(false),
    layoutStyle: CvLayoutStyleSchema.default('maritime-executive-header'),
    themeColor: CvThemeColorSchema.default('CLASSIC_SLATE'),
    docLanguage: CvDocumentLanguageSchema.default('BILINGUAL'),
    sourceTemplateId: z.string().max(80).nullable().optional(),
    hiddenSections: z.array(CvSectionKeySchema).max(20).default([]),
    sectionOrder: z
      .array(CvSectionKeySchema)
      .max(20)
      .default(['SUMMARY', 'EXPERIENCE', 'CERTIFICATES', 'EDUCATION', 'SKILLS', 'REFERENCES']),
    hiddenPersonalFields: z.array(CvPersonalFieldKeySchema).max(20).default([]),
    customPersonalFields: z.array(CvCustomFieldItemSchema).max(30).default([]),
    customSections: z.array(CvCustomSectionSchema).max(20).default([]),
    avatarInitialsOrUrl: z.string().max(500).default(''),
    fullName: z.string().max(160).default(''),
    targetPositionTitle: z.string().max(200).default(''),
    rankCode: z.string().max(50).default(''),
    certificateGradeText: z.string().max(240).default(''),
    phone: z.string().max(40).default(''),
    email: z.string().max(180).default(''),
    dateOfBirth: z.string().max(40).default(''),
    addressText: z.string().max(200).default(''),
    seamanBookNumber: z.string().max(80).default(''),
    passportNumber: z.string().max(80).default(''),
    availabilityText: z.string().max(180).default(''),
    readyToJoinDate: z.string().max(40).default(''),
    expectedSalaryText: z.string().max(120).default(''),
    expectedSalaryMin: z.number().nonnegative().default(0),
    expectedCurrency: CurrencyCodeSchema.default('USD'),
    summaryText: z.string().max(3000).default(''),
    experiences: z.array(CvExperienceItemSchema).max(50).default([]),
    certificates: z.array(CvCertificateItemSchema).max(60).default([]),
    educations: z.array(CvEducationItemSchema).max(30).default([]),
    skills: z.array(CvSkillItemSchema).max(40).default([]),
    references: z.array(CvReferenceItemSchema).max(20).default([]),
    updatedAt: z.string().max(64).optional(),
  })
  .refine(
    (val) => {
      try {
        return new TextEncoder().encode(JSON.stringify(val)).length <= MAX_ATTACHED_CV_SNAPSHOT_BYTES;
      } catch {
        return false;
      }
    },
    { message: 'Hồ sơ CV đính kèm vượt quá giới hạn dung lượng 256 KB' },
  );

export type AttachedCvSnapshot = z.infer<typeof AttachedCvSnapshotSchema>;
