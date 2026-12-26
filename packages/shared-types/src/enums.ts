import { z } from 'zod';

export const UserRoleSchema = z.enum(['SEAFARER', 'EMPLOYER', 'ADMIN']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const PublicRegistrableRoleSchema = z.enum(['SEAFARER', 'EMPLOYER']);
export type PublicRegistrableRole = z.infer<typeof PublicRegistrableRoleSchema>;

export const AccountStatusSchema = z.enum(['ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED', 'DELETED']);
export type AccountStatus = z.infer<typeof AccountStatusSchema>;

export const VerificationStatusSchema = z.enum(['UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED']);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

export const CompanyTypeSchema = z.enum(['SHIPOWNER', 'MANNING_AGENCY']);
export type CompanyType = z.infer<typeof CompanyTypeSchema>;

export const CompanyMemberRoleSchema = z.enum(['OWNER', 'RECRUITER', 'VIEWER']);
export type CompanyMemberRole = z.infer<typeof CompanyMemberRoleSchema>;

export const RouteScopeSchema = z.enum(['DOMESTIC_VRSB', 'INTERNATIONAL', 'BOTH']);

export const CrewNationalityModeSchema = z.enum([
  'OPEN_GLOBAL',
  'MIXED_INTERNATIONAL',
  'VIETNAM_CREW',
]);
export type CrewNationalityMode = z.infer<typeof CrewNationalityModeSchema>;

export const CurrencyCodeSchema = z.enum(['VND', 'USD']);
export type CurrencyCode = z.infer<typeof CurrencyCodeSchema>;

export const WageUnitSchema = z.enum(['PER_MONTH', 'PER_DAY']);
export type WageUnit = z.infer<typeof WageUnitSchema>;

export const VisaRequirementSchema = z.enum([
  'NONE',
  'US_C1D_REQUIRED',
  'US_C1D_PREFERRED',
  'SCHENGEN_SUPPORTED',
  'MCV_AUSTRALIA_SUPPORTED',
]);
export type VisaRequirement = z.infer<typeof VisaRequirementSchema>;

export const OnboardInternetSchema = z.enum([
  'STARLINK_FREE',
  'LIMITED_QUOTA',
  'PORT_4G_COASTAL',
  'NO_WIFI',
]);
export type OnboardInternet = z.infer<typeof OnboardInternetSchema>;

export const JobStatusSchema = z.enum(['DRAFT', 'PENDING_KYC', 'ACTIVE', 'PAUSED', 'CLOSED']);
export type JobStatus = z.infer<typeof JobStatusSchema>;

export const ApplicationStageSchema = z.enum([
  'APPLIED',
  'SHORTLISTED',
  'INTERVIEW',
  'OFFERED',
  'SIGNED_ON',
  'REJECTED',
  'WITHDRAWN',
]);
export type ApplicationStage = z.infer<typeof ApplicationStageSchema>;

export const InvitationStatusSchema = z.enum(['PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED']);
export type InvitationStatus = z.infer<typeof InvitationStatusSchema>;

export const InterviewModeSchema = z.enum(['ONLINE', 'IN_PERSON']);
export type InterviewMode = z.infer<typeof InterviewModeSchema>;

export const InterviewConfirmationSchema = z.enum(['PENDING', 'CONFIRMED', 'DECLINED']);
export type InterviewConfirmation = z.infer<typeof InterviewConfirmationSchema>;

export const OfferStatusSchema = z.enum(['PENDING', 'ACCEPTED', 'DECLINED', 'SUPERSEDED']);
export type OfferStatus = z.infer<typeof OfferStatusSchema>;

export const VictuallingModeSchema = z.enum(['ONBOARD_CATERING', 'CASH_ALLOWANCE']);
export type VictuallingMode = z.infer<typeof VictuallingModeSchema>;

export const SeafarerSeaStatusSchema = z.enum(['ONBOARD', 'SHORE_LEAVE', 'READY_TO_JOIN']);
export type SeafarerSeaStatus = z.infer<typeof SeafarerSeaStatusSchema>;

export const MlcReportReasonSchema = z.enum([
  'ILLEGAL_BROKER_FEE',
  'FAKE_JOB',
  'MISLEADING_TERMS',
  'HARASSMENT',
  'OTHER',
]);
export type MlcReportReason = z.infer<typeof MlcReportReasonSchema>;

export const MlcReportStatusSchema = z.enum(['OPEN', 'INVESTIGATING', 'RESOLVED', 'DISMISSED']);
export type MlcReportStatus = z.infer<typeof MlcReportStatusSchema>;

export const EndorsementStatusSchema = z.enum(['UNVERIFIED', 'ENDORSED', 'REJECTED']);
export type EndorsementStatus = z.infer<typeof EndorsementStatusSchema>;

export const NotificationTypeSchema = z.enum([
  'APPLICATION_STAGE',
  'JOB_INVITATION',
  'INTERVIEW_SCHEDULED',
  'OFFER_RECEIVED',
  'CHAT_MESSAGE',
  'CERT_EXPIRY',
  'JOB_ALERT',
  'KYC_STATUS',
  'MLC_REPORT',
]);
export type NotificationType = z.infer<typeof NotificationTypeSchema>;

export const OtpChannelSchema = z.enum(['EMAIL', 'SMS', 'ZALO_ZNS']);
export type OtpChannel = z.infer<typeof OtpChannelSchema>;

export const OtpPurposeSchema = z.enum(['VERIFY_EMAIL', 'VERIFY_PHONE', 'RESET_PASSWORD']);
export type OtpPurpose = z.infer<typeof OtpPurposeSchema>;

export const MobilePlatformSchema = z.enum(['android', 'ios']);
export type MobilePlatform = z.infer<typeof MobilePlatformSchema>;
