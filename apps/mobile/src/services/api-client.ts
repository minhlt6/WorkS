import Constants from 'expo-constants';
import { getCvUiDictionary } from '@crewlink/maritime-constants';
import type {
  ApplyToJobInput,
  AuthSessionResponse,
  AuthUserDto,
  BatchCertificateOcrDraftInput,
  BatchCertificateOcrDraftResponseDto,
  ChangePasswordInput,
  ChatMessageDto,
  ChatThreadDto,
  CompanyFullDto,
  CompanyMemberDto,
  CompanyProfileUpdateInput,
  ConfirmInterviewInput,
  CreateChatThreadInput,
  CreateFleetVesselInput,
  CreateInterviewInput,
  CreateJobInvitationInput,
  CreateMlcReportInput,
  CreateOfferInput,
  CreateReviewInput,
  DocumentAccessGrantDto,
  DocumentAuditLogDto,
  EndorseSeaServiceInput,
  ExtractCvDocumentInput,
  ExtractCvDocumentResponseDto,
  InterviewDto,
  InviteCompanyMemberInput,
  JobApplicationDto,
  JobInvitationDto,
  JobOfferDto,
  MaritimeJobListingDto,
  MlcReportDto,
  NotificationDto,
  PaginatedChatMessagesDto,
  PresignUploadInput,
  PresignUploadResponseDto,
  PresignViewInput,
  PresignViewResponseDto,
  PublicCompanyProfileDto,
  QuotaLedgerDto,
  RecruitmentAnalyticsDto,
  RegisterPushTokenInput,
  RequestOtpInput,
  ResetPasswordInput,
  RespondInvitationInput,
  RespondOfferInput,
  ReviewDto,
  SeaServiceLogDto,
  SeaServiceLogInput,
  SeafarerCertificateDto,
  SeafarerTalentDto,
  SendChatMessageInput,
  SignOffVoyageInput,
  SignOffVoyageResponseDto,
  StorageFolder,
  TalentUnlockResponseDto,
  UpdateApplicationInput,
  UpdateCompanyMemberInput,
  UpdateFleetVesselInput,
  UpdateJobPostInput,
  UpdateJobStatusInput,
  UpsertCertificateInput,
  VaultSyncBatchInput,
  VaultSyncResponseDto,
  VerifyOtpInput,
  VerifyStorageObjectInput,
  VerifyStorageObjectResponseDto,
  VesselSpecDto,
} from '@crewlink/shared-types';
import {
  clearSecureSession,
  getCachedSecureSession,
  loadSecureSession,
  saveSecureSession,
  type StoredSession,
} from '../storage/secure-session';
import { useLanguageStore } from '../store/language.store';

const REQUEST_TIMEOUT_MS = 8000;

function resolveApiBaseUrl(): string {
  const raw =
    (Constants.expoConfig?.extra?.apiUrl as string | undefined) ?? 'http://localhost:4000/api/v1';

  if (
    typeof globalThis.location !== 'undefined' &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/api\/v1\/?$/i.test(raw)
  ) {
    return `${globalThis.location.origin}/api/v1`;
  }

  return raw;
}

export const API_BASE_URL = resolveApiBaseUrl();

export function getApiOrigin(): string {
  const raw =
    (Constants.expoConfig?.extra?.apiUrl as string | undefined) ?? 'http://localhost:4000/api/v1';
  if (
    typeof globalThis.location !== 'undefined' &&
    (globalThis.location.hostname === 'localhost' || globalThis.location.hostname === '127.0.0.1')
  ) {
    const portMatch = raw.match(/^https?:\/\/(?:localhost|127\.0\.0\.1):(\d+)/i);
    const apiPort = portMatch ? portMatch[1] : '4000';
    return `${globalThis.location.protocol}//${globalThis.location.hostname}:${apiPort}`;
  }
  return API_BASE_URL.replace(/\/api\/v1\/?$/, '');
}

export async function getAccessToken(): Promise<string | null> {
  const cached = getCachedSecureSession();
  const session = cached !== undefined ? cached : await loadSecureSession();
  return session?.accessToken ?? null;
}

let refreshPromise: Promise<StoredSession | null> | null = null;
let sessionClearedListener: (() => void) | null = null;

export function registerSessionClearedListener(listener: () => void): void {
  sessionClearedListener = listener;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init.signal;

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
    }
  }

  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function refreshSessionSingleFlight(
  staleRefreshToken: string,
): Promise<StoredSession | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const refreshRes = await fetchWithTimeout(`${API_BASE_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: staleRefreshToken }),
        });

        if (!refreshRes.ok) {
          await clearSecureSession();
          sessionClearedListener?.();
          return null;
        }

        const refreshed = (await refreshRes.json()) as AuthSessionResponse;
        const nextSession: StoredSession = {
          accessToken: refreshed.accessToken,
          refreshToken: refreshed.refreshToken,
          user: refreshed.user,
        };
        await saveSecureSession(nextSession);
        return nextSession;
      } catch {
        await clearSecureSession();
        sessionClearedListener?.();
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { authenticated?: boolean } = {},
): Promise<T> {
  const { authenticated = false, headers, ...rest } = options;
  const reqHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(headers as Record<string, string> | undefined),
  };

  let session: StoredSession | null = null;
  if (authenticated) {
    const cached = getCachedSecureSession();
    session = cached !== undefined ? cached : await loadSecureSession();
    if (session?.accessToken) {
      reqHeaders.Authorization = `Bearer ${session.accessToken}`;
    }
  }

  let response = await fetchWithTimeout(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: reqHeaders,
  });

  // Single-flight refresh lock across concurrent 401 responses
  if (response.status === 401 && authenticated && session?.refreshToken) {
    const cachedAfter = getCachedSecureSession();
    const latestSession =
      cachedAfter !== undefined ? cachedAfter : await loadSecureSession();

    const activeSession =
      latestSession && latestSession.accessToken !== session.accessToken
        ? latestSession
        : await refreshSessionSingleFlight(session.refreshToken);

    if (activeSession?.accessToken) {
      reqHeaders.Authorization = `Bearer ${activeSession.accessToken}`;
      response = await fetchWithTimeout(`${API_BASE_URL}${path}`, {
        ...rest,
        headers: reqHeaders,
      });
    }
  }

  if (!response.ok) {
    const fallbackMessage = getCvUiDictionary(
      useLanguageStore.getState().language,
    ).network.serverErrorFallback;
    const errBody = await response.json().catch(() => ({ message: fallbackMessage }));
    throw new Error(errBody.message ?? `HTTP ${response.status}`);
  }

  return (await response.json()) as T;
}

export interface PickedUploadFile {
  fileName: string;
  contentType: 'application/pdf' | 'image/jpeg' | 'image/png';
  fileSizeBytes: number;
  blob?: Blob;
  uri?: string;
}

export async function uploadToPresignedUrl(
  uploadUrl: string,
  file: PickedUploadFile,
): Promise<void> {
  let body: Blob;
  if (file.blob) {
    body = file.blob;
  } else if (file.uri) {
    const localRes = await fetch(file.uri);
    body = await localRes.blob();
  } else {
    throw new Error('Missing file content for upload');
  }

  const putRes = await fetchWithTimeout(
    uploadUrl,
    {
      method: 'PUT',
      headers: {
        'Content-Type': file.contentType,
      },
      body,
    },
    30_000,
  );

  if (!putRes.ok) {
    throw new Error(`Upload failed with HTTP ${putRes.status}`);
  }
}

export const api = {
  auth: {
    me: () => apiRequest<AuthUserDto>('/auth/me', { authenticated: true }),
    requestOtp: (body: RequestOtpInput) =>
      apiRequest<{ sent: boolean; expiresInMinutes: number; devCode?: string }>(
        '/auth/otp/request',
        {
          method: 'POST',
          body: JSON.stringify(body),
        },
      ),
    verifyOtp: (body: VerifyOtpInput) =>
      apiRequest<{ verified: boolean; resetToken?: string }>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    resetPassword: (body: ResetPasswordInput) =>
      apiRequest<{ reset: boolean }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    changePassword: (body: ChangePasswordInput) =>
      apiRequest<{ changed: boolean }>('/auth/change-password', {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    deleteAccount: () =>
      apiRequest<{ deleted: boolean }>('/auth/account', {
        method: 'DELETE',
        authenticated: true,
      }),
  },

  storage: {
    presignUpload: (body: PresignUploadInput) =>
      apiRequest<PresignUploadResponseDto>('/storage/presign-upload', {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    verifyObject: (body: VerifyStorageObjectInput) =>
      apiRequest<VerifyStorageObjectResponseDto>('/storage/verify-object', {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    presignView: (body: PresignViewInput) =>
      apiRequest<PresignViewResponseDto>('/storage/presign-view', {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    async uploadAndVerify(
      folder: StorageFolder,
      file: PickedUploadFile,
      threadId?: string,
    ): Promise<{ fileKey: string; publicUrl?: string | null }> {
      const presigned = await api.storage.presignUpload({
        folder,
        fileName: file.fileName,
        contentType: file.contentType,
        fileSizeBytes: file.fileSizeBytes,
        ...(threadId ? { threadId } : {}),
      });
      await uploadToPresignedUrl(presigned.uploadUrl, file);
      await api.storage.verifyObject({
        fileKey: presigned.fileKey,
        expectedFolder: folder,
        ...(threadId ? { threadId } : {}),
      });
      return { fileKey: presigned.fileKey, publicUrl: presigned.publicUrl };
    },
  },

  vault: {
    getCertificates: () =>
      apiRequest<SeafarerCertificateDto[]>('/seafarer/certificates', { authenticated: true }),
    saveCertificate: (body: UpsertCertificateInput, id?: string) =>
      apiRequest<SeafarerCertificateDto>(
        id ? `/seafarer/certificates/${id}` : '/seafarer/certificates',
        {
          method: id ? 'PUT' : 'POST',
          authenticated: true,
          body: JSON.stringify(body),
        },
      ),
    deleteCertificate: (id: string) =>
      apiRequest<{ deleted: true; id: string }>(`/seafarer/certificates/${id}`, {
        method: 'DELETE',
        authenticated: true,
      }),
    getSeaServices: () =>
      apiRequest<SeaServiceLogDto[]>('/seafarer/sea-services', { authenticated: true }),
    saveSeaService: (body: SeaServiceLogInput, id?: string) =>
      apiRequest<SeaServiceLogDto>(id ? `/seafarer/sea-services/${id}` : '/seafarer/sea-services', {
        method: id ? 'PUT' : 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    deleteSeaService: (id: string) =>
      apiRequest<{ deleted: true; id: string }>(`/seafarer/sea-services/${id}`, {
        method: 'DELETE',
        authenticated: true,
      }),
    getSavedJobs: () =>
      apiRequest<{ savedJobIds: string[] }>('/seafarer/saved-jobs', { authenticated: true }),
    saveJob: (jobId: string) =>
      apiRequest<{ savedJobIds: string[] }>(`/seafarer/saved-jobs/${jobId}`, {
        method: 'POST',
        authenticated: true,
      }),
    unsaveJob: (jobId: string) =>
      apiRequest<{ savedJobIds: string[] }>(`/seafarer/saved-jobs/${jobId}`, {
        method: 'DELETE',
        authenticated: true,
      }),
    syncVault: (body: VaultSyncBatchInput) =>
      apiRequest<VaultSyncResponseDto>('/seafarer/vault/sync', {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    getDocumentAccess: () =>
      apiRequest<{ grants: DocumentAccessGrantDto[]; auditLogs: DocumentAuditLogDto[] }>(
        '/seafarer/document-access',
        { authenticated: true },
      ),
    revokeDocumentAccess: (grantId: string) =>
      apiRequest<DocumentAccessGrantDto>(`/seafarer/document-access/${grantId}/revoke`, {
        method: 'POST',
        authenticated: true,
      }),
    extractCvDocument: (body: ExtractCvDocumentInput) =>
      apiRequest<ExtractCvDocumentResponseDto>('/seafarer/cvs/extract-text', {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    extractBatchCertificateDrafts: (body: BatchCertificateOcrDraftInput) =>
      apiRequest<BatchCertificateOcrDraftResponseDto>('/seafarer/certificates/ocr-draft', {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    signOffVoyage: (id: string, body: SignOffVoyageInput) =>
      apiRequest<SignOffVoyageResponseDto>(`/seafarer/voyages/${id}/sign-off`, {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
  },

  companies: {
    getPublicProfile: (id: string) =>
      apiRequest<PublicCompanyProfileDto>(`/companies/${id}`, { authenticated: true }),
  },

  employer: {
    getCompany: () => apiRequest<CompanyFullDto>('/employer/company', { authenticated: true }),
    updateCompany: (body: CompanyProfileUpdateInput) =>
      apiRequest<CompanyFullDto>('/employer/company', {
        method: 'PUT',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    getEmployerJobs: () =>
      apiRequest<MaritimeJobListingDto[]>('/employer/jobs', { authenticated: true }),
    updateJob: (id: string, body: UpdateJobPostInput) =>
      apiRequest<MaritimeJobListingDto>(`/employer/jobs/${id}`, {
        method: 'PATCH',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    updateJobStatus: (id: string, body: UpdateJobStatusInput) =>
      apiRequest<MaritimeJobListingDto>(`/employer/jobs/${id}/status`, {
        method: 'PATCH',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    confirmJobHiring: (id: string) =>
      apiRequest<MaritimeJobListingDto>(`/employer/jobs/${id}/confirm-hiring`, {
        method: 'POST',
        authenticated: true,
      }),
    duplicateJob: (id: string) =>
      apiRequest<MaritimeJobListingDto>(`/employer/jobs/${id}/duplicate`, {
        method: 'POST',
        authenticated: true,
      }),
    listFleet: () => apiRequest<VesselSpecDto[]>('/employer/fleet', { authenticated: true }),
    addFleetVessel: (body: CreateFleetVesselInput) =>
      apiRequest<VesselSpecDto>('/employer/fleet', {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    updateFleetVessel: (id: string, body: UpdateFleetVesselInput) =>
      apiRequest<VesselSpecDto>(`/employer/fleet/${id}`, {
        method: 'PATCH',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    deleteFleetVessel: (id: string) =>
      apiRequest<{ deleted: true; id: string }>(`/employer/fleet/${id}`, {
        method: 'DELETE',
        authenticated: true,
      }),
    getCompanyMembers: () =>
      apiRequest<CompanyMemberDto[]>('/employer/members', { authenticated: true }),
    inviteCompanyMember: (body: InviteCompanyMemberInput) =>
      apiRequest<CompanyMemberDto>('/employer/members/invite', {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    updateCompanyMember: (memberId: string, body: UpdateCompanyMemberInput) =>
      apiRequest<CompanyMemberDto>(`/employer/members/${memberId}`, {
        method: 'PATCH',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    removeCompanyMember: (memberId: string) =>
      apiRequest<{ deleted: true; id: string }>(`/employer/members/${memberId}`, {
        method: 'DELETE',
        authenticated: true,
      }),
    getCompanyQuota: () =>
      apiRequest<QuotaLedgerDto>('/employer/quota', { authenticated: true }),
    endorseSeaService: (seaServiceId: string, body: EndorseSeaServiceInput) =>
      apiRequest<SeaServiceLogDto>(`/employer/sea-services/${seaServiceId}/endorse`, {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    getAnalytics: () =>
      apiRequest<RecruitmentAnalyticsDto>('/employer/analytics', {
        authenticated: true,
      }),
  },

  talents: {
    listTalents: (qs = '') =>
      apiRequest<SeafarerTalentDto[]>(`/talents${qs}`, { authenticated: true }),
    inviteTalent: (talentId: string, body: CreateJobInvitationInput) =>
      apiRequest<JobInvitationDto>(`/talents/${talentId}/invite`, {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    unlockTalent: (talentId: string) =>
      apiRequest<TalentUnlockResponseDto>(`/talents/${talentId}/unlock`, {
        method: 'POST',
        authenticated: true,
      }),
  },

  invitations: {
    getMyInvitations: () =>
      apiRequest<JobInvitationDto[]>('/seafarer/invitations', { authenticated: true }),
    respondInvitation: (invitationId: string, body: RespondInvitationInput) =>
      apiRequest<{ invitation: JobInvitationDto; application: JobApplicationDto | null }>(
        `/invitations/${invitationId}/respond`,
        {
          method: 'POST',
          authenticated: true,
          body: JSON.stringify(body),
        },
      ),
  },

  applications: {
    applyToJob: (jobId: string, body: ApplyToJobInput) =>
      apiRequest<JobApplicationDto>(`/jobs/${jobId}/apply`, {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    listApplications: (jobId?: string) =>
      apiRequest<JobApplicationDto[]>(
        jobId ? `/applications?jobId=${encodeURIComponent(jobId)}` : '/applications',
        { authenticated: true },
      ),
    getApplicationDetail: (id: string) =>
      apiRequest<JobApplicationDto>(`/applications/${id}`, { authenticated: true }),
    updateApplication: (id: string, body: UpdateApplicationInput) =>
      apiRequest<JobApplicationDto>(`/applications/${id}`, {
        method: 'PUT',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    withdrawApplication: (id: string) =>
      apiRequest<JobApplicationDto>(`/applications/${id}/withdraw`, {
        method: 'POST',
        authenticated: true,
      }),
    scheduleInterview: (applicationId: string, body: CreateInterviewInput) =>
      apiRequest<InterviewDto>(`/applications/${applicationId}/interview`, {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    confirmInterview: (interviewId: string, body: ConfirmInterviewInput) =>
      apiRequest<InterviewDto>(`/interviews/${interviewId}/confirm`, {
        method: 'PATCH',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    createOffer: (applicationId: string, body: CreateOfferInput) =>
      apiRequest<JobOfferDto>(`/applications/${applicationId}/offer`, {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    respondOffer: (offerId: string, body: RespondOfferInput) =>
      apiRequest<{ offer: JobOfferDto; application: JobApplicationDto }>(
        `/offers/${offerId}/respond`,
        {
          method: 'PATCH',
          authenticated: true,
          body: JSON.stringify(body),
        },
      ),
  },

  chat: {
    getThreads: () => apiRequest<ChatThreadDto[]>('/chat/threads', { authenticated: true }),
    createThread: (body: CreateChatThreadInput) =>
      apiRequest<ChatThreadDto>('/chat/threads', {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    getMessages: (threadId: string) =>
      apiRequest<ChatMessageDto[]>(`/chat/threads/${threadId}/messages`, {
        authenticated: true,
      }),
    getMessagesPage: (threadId: string, params?: { before?: string; limit?: number }) => {
      const qs = new URLSearchParams();
      qs.set('limit', String(params?.limit ?? 30));
      if (params?.before) qs.set('before', params.before);
      return apiRequest<PaginatedChatMessagesDto>(
        `/chat/threads/${threadId}/messages?${qs.toString()}`,
        { authenticated: true },
      );
    },
    sendMessage: (threadId: string, body: SendChatMessageInput) =>
      apiRequest<ChatMessageDto>(`/chat/threads/${threadId}/messages`, {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    markThreadRead: (threadId: string) =>
      apiRequest<{ updated: number }>(`/chat/threads/${threadId}/read`, {
        method: 'PATCH',
        authenticated: true,
      }),
  },

  notifications: {
    getNotifications: (unreadOnly = false) =>
      apiRequest<{ items: NotificationDto[]; unreadCount: number }>(
        unreadOnly ? '/notifications?unreadOnly=true' : '/notifications',
        { authenticated: true },
      ),
    markRead: (id: string) =>
      apiRequest<NotificationDto>(`/notifications/${id}/read`, {
        method: 'PATCH',
        authenticated: true,
      }),
    markAllRead: () =>
      apiRequest<{ updated: number }>('/notifications/read-all', {
        method: 'POST',
        authenticated: true,
      }),
    registerPushToken: (body: RegisterPushTokenInput) =>
      apiRequest<{ id: string; expoPushToken: string; platform: string }>(
        '/notifications/push-token',
        {
          method: 'POST',
          authenticated: true,
          body: JSON.stringify(body),
        },
      ),
    removePushToken: (token?: string) =>
      apiRequest<{ removed: number }>(
        token ? `/notifications/push-token?token=${encodeURIComponent(token)}` : '/notifications/push-token',
        {
          method: 'DELETE',
          authenticated: true,
        },
      ),
  },

  reviews: {
    createReview: (applicationId: string, body: CreateReviewInput) =>
      apiRequest<ReviewDto>(`/applications/${applicationId}/reviews`, {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
    getApplicationReviews: (applicationId: string) =>
      apiRequest<ReviewDto[]>(`/applications/${applicationId}/reviews`, {
        authenticated: true,
      }),
    getCompanyReviews: (companyId: string) =>
      apiRequest<{
        companyId: string;
        rating: number;
        reviewCount: number;
        items: ReviewDto[];
      }>(`/companies/${companyId}/reviews`),
    getTalentReviews: (talentId: string) =>
      apiRequest<{
        talentId: string;
        seafarerUserId: string | null;
        averageRating: number | null;
        reviewCount: number;
        items: ReviewDto[];
      }>(`/talents/${talentId}/reviews`, { authenticated: true }),
    createMlcReport: (body: CreateMlcReportInput) =>
      apiRequest<MlcReportDto>('/reports', {
        method: 'POST',
        authenticated: true,
        body: JSON.stringify(body),
      }),
  },
};
