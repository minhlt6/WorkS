import { z } from 'zod';
import {
  AccountStatusSchema,
  RouteScopeSchema,
  UserRoleSchema,
  VerificationStatusSchema,
} from './enums';
import type { SeafarerCertificateDto } from './maritime.schema';

export interface AdminUserSummaryDto {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: z.infer<typeof UserRoleSchema>;
  status: z.infer<typeof AccountStatusSchema>;
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: string;
}

export const UpdateUserStatusSchema = z.object({
  status: AccountStatusSchema,
});

export type UpdateUserStatusInput = z.infer<typeof UpdateUserStatusSchema>;

export const VerifyCertificateSchema = z.object({
  verifyStatus: VerificationStatusSchema,
  rejectionReason: z.string().trim().max(500).optional(),
  certNumber: z.string().trim().min(1).max(100).optional(),
  issuingAuthority: z.string().trim().max(160).nullable().optional(),
  issueDate: z.string().date().nullable().optional(),
  expiryDate: z.string().date().nullable().optional(),
});

export type VerifyCertificateInput = z.infer<typeof VerifyCertificateSchema>;

export const CertificateOcrStatusSchema = z.enum([
  'NOT_CONFIGURED',
  'NO_FILE_ATTACHED',
  'EXTRACTED',
  'FAILED',
]);

export type CertificateOcrStatus = z.infer<typeof CertificateOcrStatusSchema>;

export interface CertificateOcrFieldsDto {
  certTypeCode?: string | null;
  certNumber?: string | null;
  issuingAuthority?: string | null;
  issueDate?: string | null;
  expiryDate?: string | null;
}

export interface CertificateOcrResultDto {
  status: CertificateOcrStatus;
  provider: string | null;
  confidence: number | null;
  extractedFields: CertificateOcrFieldsDto | null;
  messageVi: string;
  errorMessage?: string | null;
  checkedAt: string;
}

export interface CertificateOcrResponseDto {
  certificateId: string;
  status: CertificateOcrStatus;
  provider: string | null;
  ocrExtractedJson: CertificateOcrResultDto;
}

export interface AdminCertificateDto extends SeafarerCertificateDto {
  seafarerId: string;
  seafarerName: string;
  seafarerEmail: string;
  ocrExtractedJson?: CertificateOcrResultDto | Record<string, unknown> | null;
}

export const MasterRankInputSchema = z.object({
  code: z.string().trim().min(2).max(40),
  department: z.enum(['DECK', 'ENGINE', 'ELECTRO', 'GALLEY']),
  nameVi: z.string().trim().min(2).max(120),
  nameEn: z.string().trim().min(2).max(120),
  shortCode: z.string().trim().min(1).max(16),
  isOfficer: z.boolean().default(false),
  seniorityOrder: z.number().int().min(1).max(999).default(100),
  applicableRoute: RouteScopeSchema.default('BOTH'),
  isActive: z.boolean().default(true),
});

export type MasterRankInput = z.infer<typeof MasterRankInputSchema>;

export const MasterVesselTypeInputSchema = z.object({
  code: z.string().trim().min(2).max(40),
  nameVi: z.string().trim().min(2).max(140),
  nameEn: z.string().trim().min(2).max(140),
  requiresTankerEndorsement: z.boolean().default(false),
  typicalRoute: RouteScopeSchema.default('BOTH'),
  isActive: z.boolean().default(true),
});

export type MasterVesselTypeInput = z.infer<typeof MasterVesselTypeInputSchema>;

export const MasterCertTypeInputSchema = z.object({
  code: z.string().trim().min(2).max(50),
  category: z.string().trim().min(2).max(40),
  nameVi: z.string().trim().min(2).max(180),
  nameEn: z.string().trim().min(2).max(180),
  stcwRef: z.string().trim().max(80).nullable().optional(),
  applicableRoute: RouteScopeSchema.default('BOTH'),
  hasExpiry: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export type MasterCertTypeInput = z.infer<typeof MasterCertTypeInputSchema>;

export const MasterPortInputSchema = z.object({
  code: z.string().trim().min(2).max(30),
  nameVi: z.string().trim().min(2).max(140),
  nameEn: z.string().trim().min(2).max(140),
  countryCode: z.string().trim().min(2).max(4),
  isDomesticVn: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export type MasterPortInput = z.infer<typeof MasterPortInputSchema>;

export const UpdateAppVersionPolicySchema = z.object({
  minNativeVersion: z.string().trim().min(1).max(24),
  latestNativeVersion: z.string().trim().min(1).max(24),
  otaChannel: z.string().trim().min(1).max(40).default('production'),
  storeOrApkUrl: z.string().trim().max(512).nullable().optional(),
  releaseNotesVi: z.string().trim().max(2000).nullable().optional(),
});

export type UpdateAppVersionPolicyInput = z.infer<typeof UpdateAppVersionPolicySchema>;

export const AdminQuotaTopUpSchema = z.object({
  planCode: z.string().trim().max(40).optional(),
  activeJobPostQuota: z.number().int().nonnegative().optional(),
  cvUnlockCredits: z.number().int().nonnegative().optional(),
  urgentPostCredits: z.number().int().nonnegative().optional(),
});

export type AdminQuotaTopUpInput = z.infer<typeof AdminQuotaTopUpSchema>;

export interface AdminAuditLogDto {
  id: string;
  actorUserId: string;
  actorName?: string | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  seafarerId: string | null;
  seafarerName?: string | null;
  privateFileKey: string;
  action: string;
  ipAddress: string | null;
  createdAt: string;
}
