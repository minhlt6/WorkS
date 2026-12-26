import type {
  AdminAuditLogDto,
  AdminCertificateDto,
  AdminOverviewDto,
  AdminQuotaTopUpInput,
  AdminUserSummaryDto,
  AuthSessionResponse,
  AuthUserDto,
  CertificateOcrResponseDto,
  CertificateOcrResultDto,
  CompanySummaryDto,
  MaritimeJobListingDto,
  MasterCertTypeInput,
  MasterPortInput,
  MasterRankInput,
  MasterVesselTypeInput,
  MlcReportDto,
  MobilePlatform,
  PresignViewResponseDto,
  QuotaLedgerDto,
  ResolveMlcReportInput,
  UpdateAppVersionPolicyInput,
  UpdateUserStatusInput,
  VerifyCertificateInput,
} from '@crewlink/shared-types';

const RAW_API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export function resolveAdminApiUrl(rawUrl: string = RAW_API_URL): string {
  if (
    typeof globalThis.location !== 'undefined' &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/api\/v1\/?$/i.test(rawUrl)
  ) {
    return `${globalThis.location.origin}/api/v1`;
  }
  return rawUrl.replace(/^http:\/\/localhost(?=[:/]|$)/i, 'http://127.0.0.1');
}

export const ADMIN_API_URL = resolveAdminApiUrl();
export const ADMIN_SESSION_STORAGE_KEY = 'crewlink_web_admin_session';
export const ADMIN_REQUEST_TIMEOUT_MS = 8000;
export const ADMIN_FORBIDDEN_ERROR_MESSAGE =
  'Tài khoản không có quyền Quản trị viên (ADMIN)';

export interface AdminSession {
  accessToken: string;
  refreshToken: string;
  user: AuthUserDto;
}

export interface AdminCompanySummary extends CompanySummaryDto {
  licensePrivateFileKey?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  hotlinePhone?: string | null;
  address?: string | null;
  kycSubmittedAt?: string | null;
}

export interface AdminOverviewExtendedDto extends Omit<AdminOverviewDto, 'companies'> {
  companies: AdminCompanySummary[];
}

export type MasterDataEntity = 'ranks' | 'vessel-types' | 'cert-types' | 'ports';

export interface MasterRankRow extends MasterRankInput {
  isActive: boolean;
}

export interface MasterVesselTypeRow extends MasterVesselTypeInput {
  isActive: boolean;
}

export interface MasterCertTypeRow extends MasterCertTypeInput {
  isActive: boolean;
}

export interface MasterPortRow extends MasterPortInput {
  isActive: boolean;
}

export interface MasterCatalogResponseDto {
  departments: Array<{ code: string; nameVi: string; nameEn: string }>;
  ranks: MasterRankRow[];
  vesselTypes: MasterVesselTypeRow[];
  certificateTypes: MasterCertTypeRow[];
  ports: MasterPortRow[];
}

export type { CertificateOcrResponseDto, CertificateOcrResultDto };

export interface AppVersionPolicyAdminDto {
  platform: MobilePlatform;
  minNativeVersion: string;
  latestNativeVersion: string;
  otaChannel: string;
  storeOrApkUrl: string | null;
  releaseNotesVi: string | null;
  updatedAt: string;
}

export class AdminAuthError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'AdminAuthError';
    this.status = status;
  }
}

let inMemorySession: AdminSession | null = null;
let refreshInFlight: Promise<AdminSession | null> | null = null;

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

function isValidAdminSession(value: unknown): value is AdminSession {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<AdminSession>;
  return (
    typeof candidate.accessToken === 'string' &&
    candidate.accessToken.length > 0 &&
    typeof candidate.refreshToken === 'string' &&
    candidate.refreshToken.length > 0 &&
    !!candidate.user &&
    typeof candidate.user === 'object' &&
    candidate.user.role === 'ADMIN'
  );
}

export function getAdminSession(): AdminSession | null {
  if (inMemorySession && isValidAdminSession(inMemorySession)) {
    return inMemorySession;
  }
  if (!isBrowser()) {
    return null;
  }
  try {
    const raw =
      window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY) ??
      window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (!raw) {
      inMemorySession = null;
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isValidAdminSession(parsed)) {
      clearAdminSession();
      return null;
    }
    inMemorySession = parsed;
    return parsed;
  } catch {
    clearAdminSession();
    return null;
  }
}

export function saveAdminSession(session: AdminSession): void {
  if (!isValidAdminSession(session)) {
    clearAdminSession();
    throw new AdminAuthError(ADMIN_FORBIDDEN_ERROR_MESSAGE, 403);
  }
  inMemorySession = session;
  if (!isBrowser()) {
    return;
  }
  try {
    window.localStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota / restriction errors; in-memory session still works
  }
}

export function clearAdminSession(): void {
  inMemorySession = null;
  if (!isBrowser()) {
    return;
  }
  try {
    window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
    window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function redirectToAdminLogin(): void {
  if (!isBrowser()) {
    return;
  }
  if (window.location.pathname !== '/login') {
    window.location.replace('/login');
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = ADMIN_REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init.signal;

  if (externalSignal?.aborted) {
    controller.abort();
  }

  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Kết nối tới máy chủ quá thời gian chờ (timeout 8s)');
    }
    throw err;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(body.message) && body.message.length > 0) {
      return body.message.join(', ');
    }
    if (typeof body.message === 'string' && body.message.trim().length > 0) {
      return body.message;
    }
  } catch {
    // Ignore invalid JSON body
  }
  return fallback;
}

async function refreshAdminSession(failedAccessToken: string): Promise<AdminSession | null> {
  const latest = getAdminSession();
  if (latest && latest.accessToken !== failedAccessToken) {
    return latest;
  }

  if (refreshInFlight) {
    return refreshInFlight;
  }

  const refreshToken = latest?.refreshToken;
  if (!refreshToken) {
    return null;
  }

  refreshInFlight = (async () => {
    try {
      const res = await fetchWithTimeout(`${ADMIN_API_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ refreshToken }),
      });

      if (!res.ok) {
        return null;
      }

      const data = (await res.json()) as AuthSessionResponse;
      if (!data.user || data.user.role !== 'ADMIN') {
        return null;
      }

      const nextSession: AdminSession = {
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        user: data.user,
      };
      saveAdminSession(nextSession);
      return nextSession;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function adminFetch<T>(
  path: string,
  options: RequestInit & { skipAuthRedirect?: boolean } = {},
): Promise<T> {
  const { skipAuthRedirect = false, headers, cache, ...rest } = options;
  const session = getAdminSession();

  if (!session || session.user.role !== 'ADMIN') {
    clearAdminSession();
    if (!skipAuthRedirect) {
      redirectToAdminLogin();
    }
    throw new AdminAuthError('Phiên đăng nhập Quản trị viên không hợp lệ', 401);
  }

  const buildHeaders = (token: string): Record<string, string> => ({
    'Content-Type': 'application/json',
    ...(headers as Record<string, string> | undefined),
    Authorization: `Bearer ${token}`,
  });

  const url = `${ADMIN_API_URL}${path}`;
  let response = await fetchWithTimeout(url, {
    ...rest,
    cache: cache ?? 'no-store',
    headers: buildHeaders(session.accessToken),
  });

  if (response.status === 401) {
    const refreshed = await refreshAdminSession(session.accessToken);
    if (!refreshed) {
      clearAdminSession();
      if (!skipAuthRedirect) {
        redirectToAdminLogin();
      }
      throw new AdminAuthError('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại', 401);
    }

    response = await fetchWithTimeout(url, {
      ...rest,
      cache: cache ?? 'no-store',
      headers: buildHeaders(refreshed.accessToken),
    });
  }

  if (response.status === 401 || response.status === 403) {
    clearAdminSession();
    if (!skipAuthRedirect) {
      redirectToAdminLogin();
    }
    const msg = await parseErrorMessage(
      response,
      response.status === 403
        ? ADMIN_FORBIDDEN_ERROR_MESSAGE
        : 'Phiên đăng nhập không hợp lệ',
    );
    throw new AdminAuthError(msg, response.status);
  }

  if (!response.ok) {
    const msg = await parseErrorMessage(response, `HTTP ${response.status}`);
    throw new Error(msg);
  }

  return (await response.json()) as T;
}

export async function loginAdmin(
  identifier: string,
  password: string,
): Promise<AdminSession> {
  const res = await fetchWithTimeout(`${ADMIN_API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({
      identifier: identifier.trim(),
      password,
      deviceName: 'CrewLink Web Admin',
    }),
  });

  if (!res.ok) {
    const msg = await parseErrorMessage(res, 'Thông tin đăng nhập không chính xác');
    throw new AdminAuthError(msg, res.status);
  }

  const data = (await res.json()) as AuthSessionResponse;
  if (!data.user || data.user.role !== 'ADMIN') {
    clearAdminSession();
    throw new AdminAuthError(ADMIN_FORBIDDEN_ERROR_MESSAGE, 403);
  }

  const session: AdminSession = {
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    user: data.user,
  };
  saveAdminSession(session);
  return session;
}

export async function logoutAdmin(options?: { redirect?: boolean }): Promise<void> {
  const session = getAdminSession();
  if (session?.accessToken) {
    try {
      await fetchWithTimeout(`${ADMIN_API_URL}/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        cache: 'no-store',
      });
    } catch {
      // Clear local session regardless of network errors during logout
    }
  }
  clearAdminSession();
  if (options?.redirect !== false) {
    redirectToAdminLogin();
  }
}

export function fetchAdminOverview(): Promise<AdminOverviewExtendedDto> {
  return adminFetch<AdminOverviewExtendedDto>('/admin/overview');
}

export function presignView(
  privateFileKey: string,
  context?: { seafarerUserId?: string; companyId?: string; threadId?: string },
): Promise<PresignViewResponseDto> {
  return adminFetch<PresignViewResponseDto>('/storage/presign-view', {
    method: 'POST',
    body: JSON.stringify({
      privateFileKey,
      ...(context?.seafarerUserId ? { seafarerUserId: context.seafarerUserId } : {}),
      ...(context?.companyId ? { companyId: context.companyId } : {}),
      ...(context?.threadId ? { threadId: context.threadId } : {}),
    }),
  });
}

export function verifyAdminCompany(
  companyId: string,
  verifyStatus: 'VERIFIED' | 'REJECTED',
  rejectionReason?: string,
): Promise<AdminCompanySummary> {
  const trimmedReason = rejectionReason?.trim();
  return adminFetch<AdminCompanySummary>(`/admin/companies/${companyId}/verify`, {
    method: 'PATCH',
    body: JSON.stringify({
      verifyStatus,
      ...(verifyStatus === 'REJECTED' && trimmedReason
        ? { rejectionReason: trimmedReason }
        : {}),
    }),
  });
}

export function updateCompanyQuota(
  companyId: string,
  payload: AdminQuotaTopUpInput,
): Promise<QuotaLedgerDto> {
  return adminFetch<QuotaLedgerDto>(`/admin/companies/${companyId}/quota`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function updateAdminJobStatus(
  jobId: string,
  payload: { status: 'ACTIVE' | 'PAUSED' | 'CLOSED'; isUrgent: boolean },
): Promise<MaritimeJobListingDto> {
  return adminFetch<MaritimeJobListingDto>(`/admin/jobs/${jobId}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function listCertificates(verifyStatus?: string): Promise<AdminCertificateDto[]> {
  const qs = verifyStatus && verifyStatus !== 'ALL' ? `?verifyStatus=${encodeURIComponent(verifyStatus)}` : '';
  return adminFetch<AdminCertificateDto[]>(`/admin/certificates${qs}`);
}

export function verifyCertificate(
  certId: string,
  payload: VerifyCertificateInput,
): Promise<AdminCertificateDto> {
  return adminFetch<AdminCertificateDto>(`/admin/certificates/${certId}/verify`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function runCertificateOcr(certId: string): Promise<CertificateOcrResponseDto> {
  return adminFetch<CertificateOcrResponseDto>(`/admin/certificates/${certId}/ocr`, {
    method: 'POST',
  });
}

export function listUsers(query?: {
  role?: string;
  status?: string;
  q?: string;
}): Promise<AdminUserSummaryDto[]> {
  const params = new URLSearchParams();
  if (query?.role && query.role !== 'ALL') params.set('role', query.role);
  if (query?.status && query.status !== 'ALL') params.set('status', query.status);
  if (query?.q?.trim()) params.set('q', query.q.trim());
  const qs = params.toString();
  return adminFetch<AdminUserSummaryDto[]>(`/admin/users${qs ? `?${qs}` : ''}`);
}

export function updateUserStatus(
  userId: string,
  status: UpdateUserStatusInput['status'],
): Promise<AdminUserSummaryDto> {
  return adminFetch<AdminUserSummaryDto>(`/admin/users/${userId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function fetchMasterCatalog(): Promise<MasterCatalogResponseDto> {
  const res = await fetchWithTimeout(`${ADMIN_API_URL}/master-data/catalog`, {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) {
    const msg = await parseErrorMessage(res, `HTTP ${res.status}`);
    throw new Error(msg);
  }
  return (await res.json()) as MasterCatalogResponseDto;
}

export function createMasterData<T = unknown>(
  entity: MasterDataEntity,
  payload:
    | MasterRankInput
    | MasterVesselTypeInput
    | MasterCertTypeInput
    | MasterPortInput,
): Promise<T> {
  return adminFetch<T>(`/admin/master-data/${entity}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateMasterData<T = unknown>(
  entity: MasterDataEntity,
  code: string,
  payload: Partial<
    MasterRankInput | MasterVesselTypeInput | MasterCertTypeInput | MasterPortInput
  >,
): Promise<T> {
  return adminFetch<T>(`/admin/master-data/${entity}/${encodeURIComponent(code)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteMasterData(
  entity: MasterDataEntity,
  code: string,
): Promise<{ deleted: boolean; code: string }> {
  return adminFetch<{ deleted: boolean; code: string }>(
    `/admin/master-data/${entity}/${encodeURIComponent(code)}`,
    { method: 'DELETE' },
  );
}

export function listAuditLogs(limit = 100): Promise<AdminAuditLogDto[]> {
  return adminFetch<AdminAuditLogDto[]>(`/admin/audit-logs?limit=${limit}`);
}

export function listMlcReports(status?: string): Promise<MlcReportDto[]> {
  return adminFetch<MlcReportDto[]>('/admin/reports').then((rows) =>
    status && status !== 'ALL' ? rows.filter((r) => r.status === status) : rows,
  );
}

export function resolveMlcReport(
  reportId: string,
  payload: ResolveMlcReportInput,
): Promise<MlcReportDto> {
  return adminFetch<MlcReportDto>(`/admin/reports/${reportId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function getAppVersionPolicy(
  platform: MobilePlatform,
): Promise<AppVersionPolicyAdminDto> {
  return adminFetch<AppVersionPolicyAdminDto>(`/admin/app-version-policies/${platform}`);
}

export function updateAppVersionPolicy(
  platform: MobilePlatform,
  payload: UpdateAppVersionPolicyInput,
): Promise<AppVersionPolicyAdminDto> {
  return adminFetch<AppVersionPolicyAdminDto>(`/admin/app-version-policies/${platform}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}
