import { z } from 'zod';
import {
  CurrencyCodeSchema,
  EndorsementStatusSchema,
  InterviewConfirmationSchema,
  InterviewModeSchema,
  InvitationStatusSchema,
  MlcReportReasonSchema,
  MlcReportStatusSchema,
  MobilePlatformSchema,
  NotificationTypeSchema,
  OfferStatusSchema,
  UserRoleSchema,
} from './enums';

// ============================================================================
// 1. Job Invitations (Mời nhận tàu từ Sàn Thuyền viên)
// ============================================================================

export const CreateJobInvitationSchema = z.object({
  jobId: z.string().uuid(),
  message: z.string().trim().max(1000).optional(),
});

export type CreateJobInvitationInput = z.infer<typeof CreateJobInvitationSchema>;

export const RespondInvitationSchema = z.object({
  action: z.enum(['ACCEPT', 'DECLINE']),
  coverNote: z.string().trim().max(1000).optional(),
  sharePrivateDocs: z.boolean().optional(),
});

export type RespondInvitationInput = z.infer<typeof RespondInvitationSchema>;

export interface JobInvitationDto {
  id: string;
  jobId: string;
  jobTitle: string;
  companyId: string;
  companyName: string;
  companyLogoUrl?: string | null;
  rankCode: string;
  vesselTypeCode: string;
  salaryText: string;
  joiningPortCode: string;
  talentId: string;
  seafarerUserId: string;
  seafarerName?: string;
  invitedByUserId: string;
  message: string | null;
  status: z.infer<typeof InvitationStatusSchema>;
  applicationId: string | null;
  respondedAt: string | null;
  createdAt: string;
}

// ============================================================================
// 2. Interviews & Digital Joining Offers (Phỏng vấn & Phiếu Đề nghị Nhập tàu)
// ============================================================================

export const CreateInterviewSchema = z.object({
  scheduledAt: z.string().trim().min(10).max(64),
  mode: InterviewModeSchema,
  locationOrLink: z.string().trim().min(2).max(400),
  interviewerName: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export type CreateInterviewInput = z.infer<typeof CreateInterviewSchema>;

export const ConfirmInterviewSchema = z.object({
  confirmationStatus: z.enum(['CONFIRMED', 'DECLINED']),
  seafarerNote: z.string().trim().max(500).optional(),
});

export type ConfirmInterviewInput = z.infer<typeof ConfirmInterviewSchema>;

export interface InterviewDto {
  id: string;
  applicationId: string;
  scheduledAt: string;
  mode: z.infer<typeof InterviewModeSchema>;
  locationOrLink: string;
  interviewerName: string | null;
  notes: string | null;
  confirmationStatus: z.infer<typeof InterviewConfirmationSchema>;
  seafarerNote: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export const CreateOfferSchema = z.object({
  agreedSalary: z.number().int().positive(),
  currency: CurrencyCodeSchema,
  victuallingAllowance: z.string().trim().max(120).optional(),
  joiningPortCode: z.string().trim().max(30).optional(),
  portAgentName: z.string().trim().max(160).optional(),
  portAgentContact: z.string().trim().max(160).optional(),
  expectedFlightDate: z.string().trim().max(20).optional(),
  contractMonths: z.number().int().min(1).max(36).optional(),
  vesselDisclosedName: z.string().trim().max(140).optional(),
  vesselDisclosedImoOrVr: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(1500).optional(),
});

export type CreateOfferInput = z.infer<typeof CreateOfferSchema>;

export const RespondOfferSchema = z.object({
  action: z.enum(['ACCEPT', 'DECLINE']),
  note: z.string().trim().max(500).optional(),
  acknowledgedVesselDisclosure: z.boolean().optional(),
});

export type RespondOfferInput = z.infer<typeof RespondOfferSchema>;

export interface JobOfferDto {
  id: string;
  applicationId: string;
  versionNumber?: number;
  previousOfferId?: string | null;
  agreedSalary: number;
  currency: z.infer<typeof CurrencyCodeSchema>;
  victuallingAllowance: string | null;
  joiningPortCode: string | null;
  portAgentName: string | null;
  portAgentContact: string | null;
  expectedFlightDate: string | null;
  contractMonths: number | null;
  vesselDisclosedName?: string | null;
  vesselDisclosedImoOrVr?: string | null;
  disclosedVessel?: import('./marketplace.schema').VesselSpecDto | null;
  notes: string | null;
  status: z.infer<typeof OfferStatusSchema>;
  respondedAt: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// 3. Chat 1-1 & Multi-Channel Notifications
// ============================================================================

export const CreateChatThreadSchema = z
  .object({
    applicationId: z.string().uuid().optional(),
    invitationId: z.string().uuid().optional(),
  })
  .refine((val) => Boolean(val.applicationId || val.invitationId), {
    message: 'Cần cung cấp applicationId hoặc invitationId để mở hội thoại',
  });

export type CreateChatThreadInput = z.infer<typeof CreateChatThreadSchema>;

export const SendChatMessageSchema = z
  .object({
    body: z.string().trim().max(4000).optional(),
    attachmentFileKey: z.string().trim().max(512).optional(),
    attachmentMime: z.string().trim().max(100).optional(),
    attachmentName: z.string().trim().max(200).optional(),
  })
  .refine((val) => Boolean(val.body?.trim() || val.attachmentFileKey), {
    message: 'Tin nhắn phải có nội dung văn bản hoặc tệp đính kèm',
  });

export type SendChatMessageInput = z.infer<typeof SendChatMessageSchema>;

export interface ChatThreadDto {
  id: string;
  applicationId: string | null;
  invitationId: string | null;
  companyId: string;
  companyName?: string;
  seafarerUserId: string;
  seafarerName?: string;
  jobTitle?: string;
  peerContactPhone?: string | null;
  peerZalo?: string | null;
  lastMessageAt: string | null;
  lastMessagePreview?: string | null;
  unreadCount?: number;
  createdAt: string;
}

export interface ChatMessageDto {
  id: string;
  threadId: string;
  senderUserId: string;
  senderName?: string;
  senderRole?: z.infer<typeof UserRoleSchema>;
  body: string | null;
  attachmentFileKey: string | null;
  attachmentMime: string | null;
  attachmentName: string | null;
  readAt: string | null;
  createdAt: string;
}

export const ListChatMessagesQuerySchema = z.object({
  before: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type ListChatMessagesQuery = z.infer<typeof ListChatMessagesQuerySchema>;

export interface PaginatedChatMessagesDto {
  items: ChatMessageDto[];
  nextCursor: string | null;
  hasMore: boolean;
}

export const RegisterPushTokenSchema = z.object({
  expoPushToken: z.string().trim().min(10).max(255),
  platform: MobilePlatformSchema,
});

export type RegisterPushTokenInput = z.infer<typeof RegisterPushTokenSchema>;

export interface NotificationDto {
  id: string;
  userId: string;
  type: z.infer<typeof NotificationTypeSchema>;
  titleVi: string;
  titleEn: string;
  bodyVi: string;
  bodyEn: string;
  dataJson: Record<string, unknown> | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

// ============================================================================
// 4. 2-Way Reviews, Sea Service Endorsement & MLC 2006 Reports
// ============================================================================

export const CreateReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  paidOnTime: z.boolean().optional(),
  vesselSafety: z.boolean().optional(),
  noIllegalFee: z.boolean().optional(),
  comment: z.string().trim().max(1500).optional(),
});

export type CreateReviewInput = z.infer<typeof CreateReviewSchema>;

export interface ReviewDto {
  id: string;
  applicationId: string;
  reviewerUserId: string;
  reviewerName?: string;
  reviewerRole: z.infer<typeof UserRoleSchema>;
  targetType: 'COMPANY' | 'SEAFARER';
  targetId: string;
  rating: number;
  paidOnTime: boolean | null;
  vesselSafety: boolean | null;
  noIllegalFee: boolean | null;
  comment: string | null;
  createdAt: string;
}

export const EndorseSeaServiceSchema = z.object({
  status: z.enum(['ENDORSED', 'REJECTED']),
  applicationId: z.string().uuid().optional(),
});

export type EndorseSeaServiceInput = z.infer<typeof EndorseSeaServiceSchema>;

export const EndorsementResultSchema = EndorsementStatusSchema;

export const CreateMlcReportSchema = z
  .object({
    jobId: z.string().uuid().optional(),
    companyId: z.string().uuid().optional(),
    reasonCode: MlcReportReasonSchema,
    description: z.string().trim().min(10, 'Vui lòng mô tả tối thiểu 10 ký tự').max(2000),
  })
  .refine((val) => Boolean(val.jobId || val.companyId), {
    message: 'Vui lòng chọn tin tuyển dụng hoặc doanh nghiệp cần báo cáo',
  });

export type CreateMlcReportInput = z.infer<typeof CreateMlcReportSchema>;

export const ResolveMlcReportSchema = z.object({
  status: MlcReportStatusSchema,
  adminNote: z.string().trim().max(1000).optional(),
  pauseJob: z.boolean().optional(),
});

export type ResolveMlcReportInput = z.infer<typeof ResolveMlcReportSchema>;

export interface MlcReportDto {
  id: string;
  reporterUserId: string;
  reporterName?: string;
  jobId: string | null;
  jobTitle?: string | null;
  companyId: string | null;
  companyName?: string | null;
  reasonCode: z.infer<typeof MlcReportReasonSchema>;
  description: string;
  status: z.infer<typeof MlcReportStatusSchema>;
  adminNote: string | null;
  resolvedByAdminId: string | null;
  createdAt: string;
  updatedAt: string;
}
