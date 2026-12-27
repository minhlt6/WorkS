import { z } from 'zod';
import type {
  MaritimeDepartment,
  QualificationMatchResult,
  SeafarerCvDocument,
} from '@crewlink/maritime-constants';
import {
  ApplicationStageSchema,
  CompanyMemberRoleSchema,
  CompanyTypeSchema,
  CrewNationalityModeSchema,
  CurrencyCodeSchema,
  JobStatusSchema,
  OnboardInternetSchema,
  RouteScopeSchema,
  VerificationStatusSchema,
  VictuallingModeSchema,
  VisaRequirementSchema,
  WageUnitSchema,
} from './enums';
import type { InterviewDto, JobOfferDto } from './lifecycle.schema';
import { AttachedCvSnapshotSchema, type SeaServiceLogDto } from './maritime.schema';

export interface CompanySummaryDto {
  id: string;
  name: string;
  shortCode: string;
  companyType: 'SHIPOWNER' | 'MANNING_AGENCY';
  taxCode: string | null;
  locationVi: string;
  verifyStatus: 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  managedVesselCount: number;
  rating: number;
  contactPhoneMasked: string;
  contactZalo?: string;
  logoPublicUrl?: string | null;
  kycRejectionReason?: string | null;
  reviewCount?: number;
  description?: string | null;
  websiteUrl?: string | null;
  foundedYear?: number | null;
}

export interface CompanyFullDto extends CompanySummaryDto {
  licensePrivateFileKey: string | null;
  logoPublicUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  kycRejectionReason: string | null;
  kycSubmittedAt: string | null;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicCompanyProfileDto extends CompanySummaryDto {
  address: string | null;
  memberSince: string;
  activeJobsCount: number;
  fleetByVesselType: Array<{ vesselTypeCode: string; count: number }>;
  contactPhone: string | null;
  contactEmail: string | null;
  activeJobs: MaritimeJobListingDto[];
}

export const CompanyProfileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  companyType: CompanyTypeSchema.optional(),
  taxCode: z.string().trim().max(40).nullable().optional(),
  locationVi: z.string().trim().max(200).optional(),
  contactEmail: z.string().trim().email().max(180).nullable().optional(),
  contactPhone: z.string().trim().max(30).nullable().optional(),
  contactZalo: z.string().trim().max(40).nullable().optional(),
  address: z.string().trim().max(500).nullable().optional(),
  licensePrivateFileKey: z.string().trim().max(512).nullable().optional(),
  logoPublicUrl: z.string().trim().max(512).nullable().optional(),
  description: z.string().trim().max(1000, 'Giới thiệu công ty tối đa 1.000 ký tự').nullable().optional(),
  websiteUrl: z
    .string()
    .trim()
    .max(255, 'Website tối đa 255 ký tự')
    .url('Website không đúng định dạng URL')
    .refine((val) => /^https?:\/\//i.test(val), {
      message: 'Website phải bắt đầu bằng http:// hoặc https://',
    })
    .nullable()
    .optional(),
  foundedYear: z
    .number()
    .int('Năm thành lập phải là số nguyên')
    .min(1900, 'Năm thành lập phải từ 1900 trở lên')
    .refine((val) => val <= new Date().getFullYear(), {
      message: 'Năm thành lập không được lớn hơn năm hiện tại',
    })
    .nullable()
    .optional(),
});

export type CompanyProfileUpdateInput = z.infer<typeof CompanyProfileUpdateSchema>;

export interface CompanyMemberDto {
  id: string;
  companyId: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  memberRole: z.infer<typeof CompanyMemberRoleSchema>;
  createdAt: string;
}

export const InviteCompanyMemberSchema = z.object({
  email: z.string().trim().email('Email không hợp lệ').toLowerCase(),
  memberRole: CompanyMemberRoleSchema.default('RECRUITER'),
});

export type InviteCompanyMemberInput = z.infer<typeof InviteCompanyMemberSchema>;

export const UpdateCompanyMemberSchema = z.object({
  memberRole: CompanyMemberRoleSchema,
});

export type UpdateCompanyMemberInput = z.infer<typeof UpdateCompanyMemberSchema>;

export interface QuotaLedgerDto {
  companyId: string;
  planCode: string;
  activeJobPostQuota: number;
  cvUnlockCredits: number;
  urgentPostCredits: number;
  activeJobsUsed?: number;
  updatedAt: string;
}

export interface VesselSpecDto {
  id: string;
  companyId: string;
  name: string;
  vesselTypeCode: string;
  routeScope: 'DOMESTIC_VRSB' | 'INTERNATIONAL' | 'BOTH';
  imoOrVrNumber: string;
  flagState: string;
  dwt: number;
  grt: number;
  engineKw: number;
  mainEngineMake: string;
  buildYear: number;
}

export interface MaritimeJobListingDto {
  id: string;
  title: string;
  rankCode: string;
  department: MaritimeDepartment;
  vesselTypeCode: string;
  routeScope: 'DOMESTIC_VRSB' | 'INTERNATIONAL' | 'BOTH';
  routeLabelVi: string;
  salaryMin: number;
  salaryMax: number | null;
  currency: 'VND' | 'USD';
  wageUnit?: z.infer<typeof WageUnitSchema>;
  victuallingAllowanceText: string;
  victuallingMode?: z.infer<typeof VictuallingModeSchema>;
  rejoiningBonusText?: string | null;
  joiningPortCode: string;
  workCountryCode: string;
  workRegionCode: string;
  crewNationalityMode: 'OPEN_GLOBAL' | 'MIXED_INTERNATIONAL' | 'VIETNAM_CREW';
  estimatedSignOnDate: string;
  contractMonths: number;
  contractToleranceText: string;
  vacanciesCount?: number;
  minDwt: number | null;
  minEngineKw: number | null;
  minRankExperienceMonths: number;
  minVesselTypeExperienceMonths?: number;
  maxAge?: number | null;
  minMarlinsScore?: number | null;
  visaRequirement?: z.infer<typeof VisaRequirementSchema>;
  cargoGearOrEngineReqVi?: string | null;
  onboardInternet?: z.infer<typeof OnboardInternetSchema>;
  acceptsNewOrCadet: boolean;
  acceptsCadet?: boolean;
  acceptsFirstInRank?: boolean;
  englishRequirementVi: string;
  isUrgent: boolean;
  status: z.infer<typeof JobStatusSchema>;
  requiredCertCodes: string[];
  highlightsVi: string[];
  descriptionVi: string;
  welfareVi: string[];
  appliedCount: number;
  viewCount?: number;
  company: CompanySummaryDto;
  vessel: VesselSpecDto | null;
  hideVesselName: boolean;
  lastHiringConfirmedAt?: string | null;
  createdAt: string;
}

/** Tin tuyển dụng liên quan kèm lý do (chức danh, loại tàu, công ty...) và điểm xếp hạng. */
export interface RelatedJobListingDto extends MaritimeJobListingDto {
  relatedScore?: number;
  relatedReasons?: import('@crewlink/maritime-constants').RelatedJobReasonCode[];
}

export interface MaritimeJobDetailDto extends MaritimeJobListingDto {
  similarJobs: RelatedJobListingDto[];
}

export interface MarketplaceStatsDto {
  totalActiveJobs: number;
  urgentJobs: number;
  verifiedCompanies: number;
  readySeafarers: number;
  countriesCount: number;
  openGlobalJobs: number;
  countryCounts: Record<string, number>;
}

export const JobSearchQuerySchema = z.object({
  q: z.string().optional(),
  department: z.string().optional(),
  rankCode: z.string().optional(),
  vesselTypeCode: z.string().optional(),
  routeScope: z.string().optional(),
  workRegion: z.string().optional(),
  workCountry: z.string().optional(),
  joiningPortCode: z.string().optional(),
  locationQuery: z.string().optional(),
  crewNationalityMode: z.string().optional(),
  urgentOnly: z.union([z.boolean(), z.string()]).optional(),
  acceptsNewOnly: z.union([z.boolean(), z.string()]).optional(),
  acceptsCadetOnly: z.union([z.boolean(), z.string()]).optional(),
  acceptsFirstInRankOnly: z.union([z.boolean(), z.string()]).optional(),
  dwtBand: z.string().optional(),
  sortBy: z.string().optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().optional(),
  ids: z.union([z.string(), z.array(z.string())]).optional(),
});

export interface JobSearchQuery {
  q?: string;
  department?: string;
  rankCode?: string;
  vesselTypeCode?: string;
  routeScope?: string;
  workRegion?: string;
  workCountry?: string;
  joiningPortCode?: string;
  locationQuery?: string;
  crewNationalityMode?: string;
  urgentOnly?: boolean | string;
  acceptsNewOnly?: boolean | string;
  acceptsCadetOnly?: boolean | string;
  acceptsFirstInRankOnly?: boolean | string;
  dwtBand?: string;
  sortBy?: string;
  page?: number;
  limit?: number;
  ids?: string | string[];
}

export interface JobSearchResponseDto {
  items: MaritimeJobListingDto[];
  total: number;
  page?: number;
  limit?: number;
  stats: MarketplaceStatsDto;
}

export const ApplyToJobSchema = z.object({
  candidateName: z.string().trim().min(2, 'Vui lòng nhập họ và tên thuyền viên'),
  candidateEmail: z.string().trim().email('Email không hợp lệ').toLowerCase(),
  candidatePhone: z.string().trim().min(8, 'Vui lòng nhập số điện thoại liên hệ'),
  currentRankCode: z.string().min(2),
  readyToJoinDate: z.string().optional().nullable(),
  totalSeaMonths: z.number().int().nonnegative().default(12),
  homeCityVi: z.string().max(120).optional(),
  seamanBookNumber: z.string().max(60).optional(),
  certificateGradeVi: z.string().max(200).optional(),
  englishLevelVi: z.string().max(160).optional(),
  bio: z.string().max(1500).optional(),
  templateIdUsed: z.string().max(80).optional(),
  attachedCvId: z.string().max(100).optional(),
  attachedCvTitle: z.string().max(200).optional(),
  attachedCvSnapshot: AttachedCvSnapshotSchema.nullable().optional(),
  coverNote: z.string().max(1000).optional(),
  sharePrivateDocs: z.boolean().default(true),
  certificates: z
    .array(
      z.object({
        certTypeCode: z.string(),
        expiryDate: z.string().nullable().optional(),
      }),
    )
    .max(60)
    .default([]),
  seaServices: z
    .array(
      z.object({
        rankCode: z.string(),
        vesselTypeCode: z.string(),
        dwt: z.number().nullable().optional(),
        engineKw: z.number().nullable().optional(),
        monthsServed: z.number().nonnegative(),
      }),
    )
    .max(50)
    .default([]),
});

export type ApplyToJobInput = z.infer<typeof ApplyToJobSchema>;

export const UpdateApplicationSchema = z.object({
  candidateName: z.string().trim().min(2).max(120).optional(),
  candidatePhone: z.string().trim().min(8).max(30).optional(),
  currentRankCode: z.string().min(2).optional(),
  readyToJoinDate: z.string().nullable().optional(),
  homeCityVi: z.string().max(120).optional(),
  seamanBookNumber: z.string().max(60).optional(),
  certificateGradeVi: z.string().max(200).optional(),
  englishLevelVi: z.string().max(160).optional(),
  bio: z.string().max(1500).optional(),
  attachedCvId: z.string().max(100).optional(),
  attachedCvTitle: z.string().max(200).optional(),
  attachedCvSnapshot: AttachedCvSnapshotSchema.nullable().optional(),
  coverNote: z.string().max(1000).optional(),
  sharePrivateDocs: z.boolean().optional(),
});

export type UpdateApplicationInput = z.infer<typeof UpdateApplicationSchema>;

export interface ApplicantCertificateDto {
  id: string;
  certTypeCode: string;
  certNumber: string;
  expiryDate: string | null;
  verifyStatus: z.infer<typeof VerificationStatusSchema>;
  privateFileKey: string | null;
  fileSizeBytes?: number | null;
}

export interface JobApplicationDto {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  rankCode: string;
  vesselTypeCode: string;
  salaryText: string;
  joiningPortCode: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone: string;
  currentRankCode: string;
  totalSeaMonths: number;
  readyToJoinDate: string | null;
  matchScore: number;
  matchResult: QualificationMatchResult;
  stage: z.infer<typeof ApplicationStageSchema>;
  sharePrivateDocs: boolean;
  homeCityVi?: string | null;
  seamanBookNumber?: string | null;
  seamanBookNumberMasked?: string | null;
  certificateGradeVi?: string | null;
  englishLevelVi?: string | null;
  bio?: string | null;
  templateIdUsed?: string | null;
  attachedCvId?: string | null;
  attachedCvTitle?: string | null;
  attachedCvSnapshot?: SeafarerCvDocument | null;
  coverNote: string | null;
  verifiedCertCodes?: string[];
  selfDeclaredCertCodes?: string[];
  applicantCertificates?: ApplicantCertificateDto[];
  applicantSeaServices?: SeaServiceLogDto[];
  source?: 'DIRECT_APPLY' | 'JOB_INVITATION';
  interview?: InterviewDto | null;
  offer?: JobOfferDto | null;
  offerHistory?: JobOfferDto[];
  disclosedVessel?: VesselSpecDto | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicCompanyProfileDto extends CompanySummaryDto {
  address: string | null;
  memberSince: string;
  activeJobsCount: number;
  fleetByVesselType: Array<{ vesselTypeCode: string; count: number }>;
  contactPhone: string | null;
  contactEmail: string | null;
  activeJobs: MaritimeJobListingDto[];
}

export const PublishJobWizardSchema = z.object({
  companyId: z.string().optional(),
  companyName: z.string().trim().min(2).optional(),
  companyType: CompanyTypeSchema.optional(),
  vesselId: z.string().optional().nullable(),
  newVessel: z
    .object({
      name: z.string().trim().min(2),
      vesselTypeCode: z.string().min(2),
      imoOrVrNumber: z.string().trim().min(3),
      flagState: z.string().trim().default('Việt Nam'),
      dwt: z.number().int().nonnegative(),
      grt: z.number().int().nonnegative().default(0),
      engineKw: z.number().int().nonnegative(),
      mainEngineMake: z.string().trim().default('MAN B&W'),
      buildYear: z.number().int().min(1980).max(2030).default(2019),
    })
    .optional(),
  hideVesselName: z.boolean().default(false),
  rankCode: z.string().min(2),
  vesselTypeCode: z.string().min(2),
  routeScope: RouteScopeSchema,
  routeLabelVi: z.string().trim().min(2).default('Tuyến Nội địa / Châu Á'),
  // Chuẩn hóa: Nếu USD thì nhập USD/tháng hoặc USD/ngày; nếu VND thì nhập theo đơn vị đồng đầy đủ (VD: 18000000)
  salaryMin: z.number().int().positive('Vui lòng nhập mức lương tối thiểu'),
  salaryMax: z.number().int().positive().nullable().optional(),
  currency: CurrencyCodeSchema,
  wageUnit: WageUnitSchema.default('PER_MONTH'),
  victuallingAllowanceText: z.string().trim().default('10 USD/ngày (hoặc 130.000đ/ngày)'),
  victuallingMode: VictuallingModeSchema.default('ONBOARD_CATERING'),
  rejoiningBonusText: z.string().trim().max(160).nullable().optional(),
  joiningPortCode: z.string().min(2),
  workCountryCode: z.string().min(2).optional(),
  crewNationalityMode: CrewNationalityModeSchema.optional(),
  estimatedSignOnDate: z.string().min(8),
  contractMonths: z.number().int().min(1).max(36).default(6),
  contractToleranceText: z.string().trim().max(100).optional(),
  vacanciesCount: z.number().int().min(1).max(50).default(1),
  minDwt: z.number().int().nonnegative().nullable().optional(),
  minEngineKw: z.number().int().nonnegative().nullable().optional(),
  minRankExperienceMonths: z.number().int().nonnegative().default(6),
  minVesselTypeExperienceMonths: z.number().int().nonnegative().default(0),
  maxAge: z.number().int().min(18).max(70).nullable().optional(),
  minMarlinsScore: z.number().int().min(0).max(100).nullable().optional(),
  visaRequirement: VisaRequirementSchema.default('NONE'),
  cargoGearOrEngineReqVi: z.string().trim().max(240).nullable().optional(),
  onboardInternet: OnboardInternetSchema.default('LIMITED_QUOTA'),
  acceptsNewOrCadet: z.boolean().default(false),
  acceptsCadet: z.boolean().optional(),
  acceptsFirstInRank: z.boolean().optional(),
  englishRequirementVi: z.string().trim().default('Giao tiếp hàng hải cơ bản'),
  isUrgent: z.boolean().default(false),
  requiredCertCodes: z.array(z.string()).default([]),
  highlightsVi: z.array(z.string()).default([]),
  descriptionVi: z.string().trim().min(10, 'Mô tả công việc cần tối thiểu 10 ký tự'),
  welfareVi: z.array(z.string()).default([]),
});

export type PublishJobWizardInput = z.infer<typeof PublishJobWizardSchema>;

export const UpdateJobPostSchema = z.object({
  vesselId: z.string().uuid().nullable().optional(),
  hideVesselName: z.boolean().optional(),
  title: z.string().trim().min(5).max(200).optional(),
  rankCode: z.string().min(2).optional(),
  vesselTypeCode: z.string().min(2).optional(),
  routeScope: RouteScopeSchema.optional(),
  routeLabelVi: z.string().trim().min(2).max(240).optional(),
  salaryMin: z.number().int().positive().optional(),
  salaryMax: z.number().int().positive().nullable().optional(),
  currency: CurrencyCodeSchema.optional(),
  wageUnit: WageUnitSchema.optional(),
  victuallingAllowanceText: z.string().trim().max(120).optional(),
  victuallingMode: VictuallingModeSchema.optional(),
  rejoiningBonusText: z.string().trim().max(160).nullable().optional(),
  joiningPortCode: z.string().min(2).max(30).optional(),
  workCountryCode: z.string().min(2).max(8).optional(),
  crewNationalityMode: CrewNationalityModeSchema.optional(),
  estimatedSignOnDate: z.string().min(8).optional(),
  contractMonths: z.number().int().min(1).max(36).optional(),
  contractToleranceText: z.string().trim().max(100).optional(),
  vacanciesCount: z.number().int().min(1).max(50).optional(),
  minDwt: z.number().int().nonnegative().nullable().optional(),
  minEngineKw: z.number().int().nonnegative().nullable().optional(),
  minRankExperienceMonths: z.number().int().nonnegative().optional(),
  minVesselTypeExperienceMonths: z.number().int().nonnegative().optional(),
  maxAge: z.number().int().min(18).max(70).nullable().optional(),
  minMarlinsScore: z.number().int().min(0).max(100).nullable().optional(),
  visaRequirement: VisaRequirementSchema.optional(),
  cargoGearOrEngineReqVi: z.string().trim().max(240).nullable().optional(),
  onboardInternet: OnboardInternetSchema.optional(),
  acceptsNewOrCadet: z.boolean().optional(),
  acceptsCadet: z.boolean().optional(),
  acceptsFirstInRank: z.boolean().optional(),
  englishRequirementVi: z.string().trim().max(240).optional(),
  isUrgent: z.boolean().optional(),
  requiredCertCodes: z.array(z.string()).optional(),
  highlightsVi: z.array(z.string()).optional(),
  descriptionVi: z.string().trim().min(10).max(4000).optional(),
  welfareVi: z.array(z.string()).optional(),
});

export type UpdateJobPostInput = z.infer<typeof UpdateJobPostSchema>;

export const UpdateJobStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'PAUSED', 'CLOSED']),
  isUrgent: z.boolean().optional(),
});

export type UpdateJobStatusInput = z.infer<typeof UpdateJobStatusSchema>;

export const UpdateApplicationStageSchema = z.object({
  stage: ApplicationStageSchema,
});

export type UpdateApplicationStageInput = z.infer<typeof UpdateApplicationStageSchema>;

export const CreateFleetVesselSchema = z.object({
  companyId: z.string().optional(),
  name: z.string().trim().min(2, 'Vui lòng nhập tên tàu'),
  vesselTypeCode: z.string().min(2),
  routeScope: RouteScopeSchema.default('BOTH'),
  imoOrVrNumber: z.string().trim().min(3, 'Nhập số IMO hoặc số Đăng kiểm VR'),
  flagState: z.string().trim().default('Việt Nam'),
  dwt: z.number().int().nonnegative(),
  grt: z.number().int().nonnegative().default(0),
  engineKw: z.number().int().nonnegative(),
  mainEngineMake: z.string().trim().default('MAN B&W'),
  buildYear: z.number().int().min(1980).max(2030).default(2020),
});

export type CreateFleetVesselInput = z.infer<typeof CreateFleetVesselSchema>;

export const UpdateFleetVesselSchema = CreateFleetVesselSchema.omit({ companyId: true }).partial();

export type UpdateFleetVesselInput = z.infer<typeof UpdateFleetVesselSchema>;

export interface SeafarerTalentDto {
  id: string;
  userId?: string | null;
  fullName: string;
  rankCode: string;
  department: MaritimeDepartment;
  certificateGradeVi: string;
  totalSeaMonths: number;
  preferredVesselTypes: string[];
  preferredRoute: 'DOMESTIC_VRSB' | 'INTERNATIONAL' | 'BOTH';
  isAvailable: boolean;
  readyToJoinDate: string;
  expectedSalaryMin: number;
  expectedCurrency: 'VND' | 'USD';
  verifiedCertCodes: string[];
  homeCityVi: string;
  englishLevelVi: string;
  preferredCountries: string[];
  isContactUnlocked?: boolean;
  contactPhone?: string | null;
  contactEmail?: string | null;
  defaultCvId?: string | null;
  seamanBookMasked?: string | null;
  passportMasked?: string | null;
}

export interface TalentUnlockResponseDto {
  talentId: string;
  seafarerUserId: string;
  alreadyUnlocked: boolean;
  creditsRemaining: number;
  contactPhone: string | null;
  contactEmail: string | null;
  seamanBookNumber: string | null;
  passportNumber: string | null;
  defaultCvId: string | null;
  defaultCv: SeafarerCvDocument | null;
}

export const UpsertTalentProfileSchema = z.object({
  fullName: z.string().trim().min(2),
  rankCode: z.string().min(2),
  certificateGradeVi: z.string().trim().default('GCNKNCM Chuẩn STCW'),
  totalSeaMonths: z.number().int().nonnegative(),
  preferredVesselTypes: z.array(z.string()).min(1),
  preferredRoute: RouteScopeSchema,
  isAvailable: z.boolean(),
  readyToJoinDate: z.string().min(8),
  expectedSalaryMin: z.number().int().positive(),
  expectedCurrency: CurrencyCodeSchema,
  verifiedCertCodes: z.array(z.string()).default([]),
  homeCityVi: z.string().trim().default('Hải Phòng'),
  englishLevelVi: z.string().trim().default('Giao tiếp tốt / Marlins > 75%'),
  preferredCountries: z.array(z.string()).default(['VN', 'SG', 'JP', 'KR']),
});

export type UpsertTalentProfileInput = z.infer<typeof UpsertTalentProfileSchema>;

export const ModerateCompanySchema = z.object({
  verifyStatus: VerificationStatusSchema,
  rejectionReason: z.string().trim().max(500).optional(),
});

export type ModerateCompanyInput = z.infer<typeof ModerateCompanySchema>;

export const ModerateJobStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'PAUSED', 'CLOSED']),
  isUrgent: z.boolean().optional(),
});

export type ModerateJobStatusInput = z.infer<typeof ModerateJobStatusSchema>;

export interface RecruitmentFunnelDto {
  views: number;
  applications: number;
  shortlisted: number;
  interviewed: number;
  offered: number;
  signedOn: number;
  rejected: number;
  withdrawn: number;
}

export interface RecruitmentVelocityMetricsDto {
  trackedApplicationsCount: number;
  respondedApplicationsCount: number;
  responseRatePercent: number | null;
  avgHoursToFirstResponse: number | null;
  avgDaysToSignOn: number | null;
  offerAcceptanceRatePercent: number | null;
  noteVi: string;
}

export interface JobRecruitmentBreakdownDto {
  jobId: string;
  title: string;
  rankCode: string;
  status: z.infer<typeof JobStatusSchema>;
  views: number;
  applications: number;
  shortlistedOrBeyond: number;
  interviewedOrBeyond: number;
  offeredOrBeyond: number;
  signedOn: number;
  conversionViewToApplyPercent: number;
  conversionApplyToSignOnPercent: number;
  createdAt: string;
}

export interface RecruitmentAnalyticsDto {
  scope: 'COMPANY' | 'PLATFORM';
  companyId?: string | null;
  funnel: RecruitmentFunnelDto;
  velocity: RecruitmentVelocityMetricsDto;
  jobBreakdowns: JobRecruitmentBreakdownDto[];
  generatedAt: string;
}

export interface AdminOverviewDto {
  stats: MarketplaceStatsDto & {
    totalApplications: number;
    pendingKycCompanies: number;
  };
  companies: CompanySummaryDto[];
  jobs: MaritimeJobListingDto[];
  recentApplications: JobApplicationDto[];
  recruitmentAnalytics?: RecruitmentAnalyticsDto;
}
