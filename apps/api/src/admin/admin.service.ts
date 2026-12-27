import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  formatMaritimeSalary,
  MARITIME_RANKS,
  maskDocumentNumber,
  maskPhone,
  resolveLocationForPort,
  type MaritimeDepartment,
  type QualificationMatchResult,
} from '@crewlink/maritime-constants';
import {
  MasterCertTypeInputSchema,
  MasterPortInputSchema,
  MasterRankInputSchema,
  MasterVesselTypeInputSchema,
  type AdminAuditLogDto,
  type AdminCertificateDto,
  type AdminOverviewDto,
  type AdminQuotaTopUpInput,
  type AdminUserSummaryDto,
  type CertificateOcrResponseDto,
  type CompanySummaryDto,
  type JobApplicationDto,
  type MaritimeJobListingDto,
  type MlcReportDto,
  type MobilePlatform,
  type ModerateCompanyInput,
  type ModerateJobStatusInput,
  type QuotaLedgerDto,
  type ResolveMlcReportInput,
  type UpdateAppVersionPolicyInput,
  type UpdateUserStatusInput,
  type UserRole,
  type VerifyCertificateInput,
  type VesselSpecDto,
} from '@crewlink/shared-types';
import { and, count, desc, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import { DRIZZLE_DB, DrizzleDatabase } from '../database/database.module';
import {
  appVersionPolicies,
  applications,
  companies,
  companyMembers,
  documentAuditLogs,
  jobPosts,
  jobRequiredCerts,
  masterCertificateTypes,
  masterPorts,
  masterRanks,
  masterVesselTypes,
  mlcReports,
  quotaLedgers,
  refreshTokens,
  seafarerCertificates,
  seafarerTalents,
  users,
  vessels,
} from '../database/schema';
import { CacheService } from '../infra/cache.service';
import { NotificationsService } from '../notifications/notifications.service';
import { WorkersService } from '../workers/workers.service';
import {
  CERTIFICATE_OCR_PROVIDER,
  ConfigurableHttpCertificateOcrProvider,
  type ICertificateOcrProvider,
} from './ocr.provider';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(value: string | undefined | null): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

export type MasterDataEntity = 'ranks' | 'vessel-types' | 'cert-types' | 'ports';

@Injectable()
export class AdminService {
  private readonly ocr: ICertificateOcrProvider;
  private readonly rankByCode = new Map(MARITIME_RANKS.map((r) => [r.code, r]));

  constructor(
    @Inject(DRIZZLE_DB) private readonly db: DrizzleDatabase,
    private readonly notifications: NotificationsService,
    @Optional() private readonly cache?: CacheService,
    @Optional() private readonly workers?: WorkersService,
    @Optional() private readonly config?: ConfigService,
    @Optional()
    @Inject(CERTIFICATE_OCR_PROVIDER)
    ocrProvider?: ICertificateOcrProvider,
  ) {
    this.ocr = ocrProvider ?? new ConfigurableHttpCertificateOcrProvider(this.config);
  }

  // =========================================================================
  // 1. Admin Overview, Company KYC Moderation & Job Status Override
  // =========================================================================

  async getOverview(): Promise<AdminOverviewDto> {
    const [
      companyRows,
      vesselRows,
      jobRows,
      jobCertRows,
      appCountRows,
      recentAppRows,
      readyTalentsRow,
    ] = await Promise.all([
      this.db.select().from(companies).orderBy(desc(companies.createdAt)),
      this.db.select().from(vessels),
      this.db.select().from(jobPosts).orderBy(desc(jobPosts.createdAt)),
      this.db.select().from(jobRequiredCerts),
      this.db.select({ total: count() }).from(applications),
      this.db
        .select({
          id: applications.id,
          jobId: applications.jobId,
          candidateName: applications.candidateName,
          candidateEmail: applications.candidateEmail,
          candidatePhone: applications.candidatePhone,
          currentRankCode: applications.currentRankCode,
          totalSeaMonths: applications.totalSeaMonths,
          readyToJoinDate: applications.readyToJoinDate,
          matchScore: applications.matchScore,
          matchResult: applications.matchResult,
          matchBreakdown: applications.matchBreakdown,
          stage: applications.stage,
          source: applications.source,
          verifiedCertCodesAtApply: applications.verifiedCertCodesAtApply,
          selfDeclaredCertCodesAtApply: applications.selfDeclaredCertCodesAtApply,
          sharePrivateDocs: applications.sharePrivateDocs,
          homeCityVi: applications.homeCityVi,
          seamanBookNumber: applications.seamanBookNumber,
          certificateGradeVi: applications.certificateGradeVi,
          englishLevelVi: applications.englishLevelVi,
          bio: applications.bio,
          templateIdUsed: applications.templateIdUsed,
          attachedCvId: applications.attachedCvId,
          attachedCvTitle: applications.attachedCvTitle,
          coverNote: applications.coverNote,
          createdAt: applications.createdAt,
          updatedAt: applications.updatedAt,
          jobTitle: jobPosts.title,
          jobRankCode: jobPosts.rankCode,
          jobVesselTypeCode: jobPosts.vesselTypeCode,
          jobSalaryMin: jobPosts.salaryMin,
          jobSalaryMax: jobPosts.salaryMax,
          jobCurrency: jobPosts.currency,
          jobJoiningPortCode: jobPosts.joiningPortCode,
          companyName: companies.name,
        })
        .from(applications)
        .innerJoin(jobPosts, eq(applications.jobId, jobPosts.id))
        .innerJoin(companies, eq(jobPosts.companyId, companies.id))
        .orderBy(desc(applications.createdAt))
        .limit(15),
      this.db
        .select({ total: count() })
        .from(seafarerTalents)
        .where(eq(seafarerTalents.isAvailable, true)),
    ]);

    const vesselCountByCompany = new Map<string, number>();
    const vesselDtoById = new Map<string, VesselSpecDto>();
    for (const v of vesselRows) {
      vesselDtoById.set(v.id, this.mapVesselRowToDto(v));
      vesselCountByCompany.set(
        v.companyId,
        (vesselCountByCompany.get(v.companyId) ?? 0) + 1,
      );
    }

    const companyDtoById = new Map<string, CompanySummaryDto>();
    const allCompanies = companyRows.map((c) => {
      const dto = this.mapCompanyRowToDto(c, vesselCountByCompany.get(c.id) ?? 0);
      companyDtoById.set(c.id, dto);
      return {
        ...dto,
        licensePrivateFileKey: c.licensePrivateFileKey ?? null,
        contactEmail: c.contactEmail ?? null,
        kycSubmittedAt: c.kycSubmittedAt ? c.kycSubmittedAt.toISOString() : null,
      };
    });

    const certsByJobId = new Map<string, string[]>();
    for (const jc of jobCertRows) {
      const arr = certsByJobId.get(jc.jobId);
      if (arr) arr.push(jc.certTypeCode);
      else certsByJobId.set(jc.jobId, [jc.certTypeCode]);
    }

    const allJobs: MaritimeJobListingDto[] = [];
    const countryCounts: Record<string, number> = {};
    let totalActiveJobs = 0;
    let urgentJobs = 0;
    let openGlobalJobs = 0;

    for (const j of jobRows) {
      const comp = companyDtoById.get(j.companyId);
      if (!comp) continue;
      const vessel = j.vesselId ? (vesselDtoById.get(j.vesselId) ?? null) : null;
      const dto = this.mapJobRowToDto(j, comp, vessel, certsByJobId.get(j.id) ?? []);
      allJobs.push(dto);

      if (dto.status === 'ACTIVE') {
        totalActiveJobs += 1;
        if (dto.isUrgent) urgentJobs += 1;
        if (dto.crewNationalityMode !== 'VIETNAM_CREW') openGlobalJobs += 1;
        countryCounts[dto.workCountryCode] =
          (countryCounts[dto.workCountryCode] ?? 0) + 1;
      }
    }

    const verifiedCompanies = allCompanies.filter((c) => c.verifyStatus === 'VERIFIED').length;
    const pendingKycCompanies = allCompanies.filter((c) => c.verifyStatus === 'PENDING').length;

    const recentApplications: JobApplicationDto[] = recentAppRows.map((r) => {
      const fallbackMatch: QualificationMatchResult = {
        totalScore: r.matchScore,
        canApply: true,
        rankScore: 0,
        certificatesScore: 0,
        experienceScore: 0,
        availabilityScore: 0,
        matchedCertCodes: [],
        expiringCertCodes: [],
        missingOrExpiredCertCodes: [],
        warningsVi: [],
      };
      const maskedSeaman = maskDocumentNumber(r.seamanBookNumber, 4);
      return {
        id: r.id,
        jobId: r.jobId,
        jobTitle: r.jobTitle,
        companyName: r.companyName,
        rankCode: r.jobRankCode,
        vesselTypeCode: r.jobVesselTypeCode,
        salaryText: formatMaritimeSalary(r.jobSalaryMin, r.jobSalaryMax, r.jobCurrency),
        joiningPortCode: r.jobJoiningPortCode ?? 'VN_HPH',
        candidateName: r.candidateName,
        candidateEmail: r.candidateEmail,
        candidatePhone: r.candidatePhone,
        currentRankCode: r.currentRankCode,
        totalSeaMonths: r.totalSeaMonths,
        readyToJoinDate: r.readyToJoinDate ?? null,
        matchScore: r.matchScore,
        matchResult:
          r.matchResult ??
          (r.matchBreakdown as QualificationMatchResult | null) ??
          fallbackMatch,
        stage: r.stage,
        source: (r.source as 'DIRECT_APPLY' | 'JOB_INVITATION') ?? 'DIRECT_APPLY',
        verifiedCertCodes: Array.isArray(r.verifiedCertCodesAtApply)
          ? r.verifiedCertCodesAtApply
          : [],
        selfDeclaredCertCodes: Array.isArray(r.selfDeclaredCertCodesAtApply)
          ? r.selfDeclaredCertCodesAtApply
          : [],
        sharePrivateDocs: r.sharePrivateDocs,
        homeCityVi: r.homeCityVi ?? null,
        seamanBookNumber: maskedSeaman,
        seamanBookNumberMasked: maskedSeaman,
        certificateGradeVi: r.certificateGradeVi ?? null,
        englishLevelVi: r.englishLevelVi ?? null,
        bio: r.bio ?? null,
        templateIdUsed: r.templateIdUsed ?? null,
        attachedCvId: r.attachedCvId ?? null,
        attachedCvTitle: r.attachedCvTitle ?? null,
        coverNote: r.coverNote ?? null,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      };
    });

    return {
      stats: {
        totalActiveJobs,
        urgentJobs,
        verifiedCompanies,
        readySeafarers: Number(readyTalentsRow[0]?.total ?? 0),
        countriesCount: Object.keys(countryCounts).length,
        openGlobalJobs,
        countryCounts,
        totalApplications: Number(appCountRows[0]?.total ?? 0),
        pendingKycCompanies,
      },
      companies: allCompanies,
      jobs: allJobs,
      recentApplications,
    };
  }

  async moderateCompanyKyc(
    companyId: string,
    input: ModerateCompanyInput,
    adminUserId: string,
  ): Promise<CompanySummaryDto> {
    if (!isValidUuid(companyId)) {
      throw new NotFoundException('Không tìm thấy doanh nghiệp hàng hải này');
    }

    const now = new Date();
    const rejectionReason =
      input.verifyStatus === 'REJECTED'
        ? input.rejectionReason?.trim() || null
        : null;

    const txResult = await this.db.transaction(async (tx) => {
      const [updatedRow] = await tx
        .update(companies)
        .set({
          verifyStatus: input.verifyStatus,
          kycRejectionReason: rejectionReason,
          ...(isValidUuid(adminUserId) ? { verifiedByAdminId: adminUserId } : {}),
          updatedAt: now,
        })
        .where(eq(companies.id, companyId))
        .returning();

      if (!updatedRow) {
        throw new NotFoundException('Không tìm thấy doanh nghiệp hàng hải này');
      }

      let promotedJobIds: string[] = [];
      if (input.verifyStatus === 'VERIFIED') {
        const promoted = await tx
          .update(jobPosts)
          .set({ status: 'ACTIVE', updatedAt: now })
          .where(
            and(
              eq(jobPosts.companyId, companyId),
              eq(jobPosts.status, 'PENDING_KYC'),
            ),
          )
          .returning({ id: jobPosts.id });
        promotedJobIds = promoted.map((j) => j.id);
      }

      const [vesselCountRow] = await tx
        .select({ total: count() })
        .from(vessels)
        .where(eq(vessels.companyId, companyId));

      return {
        updatedRow,
        promotedJobIds,
        vesselCount: Number(vesselCountRow?.total ?? 0),
      };
    });

    await Promise.allSettled([
      this.cache?.incr('companies:v'),
      this.cache?.incr('jobs:v'),
    ]);

    for (const jobId of txResult.promotedJobIds) {
      void this.workers?.enqueueJobAlertMatch(jobId);
    }

    const companyMembersRows = await this.db
      .select({ userId: companyMembers.userId, email: users.email })
      .from(companyMembers)
      .innerJoin(users, eq(companyMembers.userId, users.id))
      .where(
        and(
          eq(companyMembers.companyId, companyId),
          inArray(companyMembers.memberRole, ['OWNER', 'RECRUITER']),
        ),
      );

    await Promise.allSettled(
      companyMembersRows.map((m) =>
        this.notifications.createAndDispatch({
          userId: m.userId,
          type: 'KYC_STATUS',
          titleVi: `Cập nhật hồ sơ KYC doanh nghiệp: ${input.verifyStatus}`,
          titleEn: `Company KYC status updated: ${input.verifyStatus}`,
          bodyVi:
            input.verifyStatus === 'VERIFIED'
              ? `Hồ sơ KYC của ${txResult.updatedRow.name} đã được duyệt. ${txResult.promotedJobIds.length > 0 ? `${txResult.promotedJobIds.length} tin chờ duyệt đã được kích hoạt.` : ''}`
              : `Trạng thái KYC của ${txResult.updatedRow.name}: ${input.verifyStatus}${rejectionReason ? ` (${rejectionReason})` : ''}.`,
          bodyEn: `Company ${txResult.updatedRow.name} KYC status is now ${input.verifyStatus}.`,
          dataJson: {
            companyId,
            verifyStatus: input.verifyStatus,
            rejectionReason,
            promotedJobIds: txResult.promotedJobIds,
          },
          email: m.email,
          sendEmail: true,
        }),
      ),
    );

    return this.mapCompanyRowToDto(txResult.updatedRow, txResult.vesselCount);
  }

  async moderateJobStatus(
    jobId: string,
    payload: ModerateJobStatusInput,
  ): Promise<MaritimeJobListingDto> {
    if (!isValidUuid(jobId)) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    }

    const [existing] = await this.db
      .select()
      .from(jobPosts)
      .where(eq(jobPosts.id, jobId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    }

    const [updatedRow] = await this.db
      .update(jobPosts)
      .set({
        status: payload.status,
        ...(typeof payload.isUrgent === 'boolean' ? { isUrgent: payload.isUrgent } : {}),
        updatedAt: new Date(),
      })
      .where(eq(jobPosts.id, jobId))
      .returning();

    await this.cache?.incr('jobs:v');

    if (payload.status === 'ACTIVE' && existing.status !== 'ACTIVE') {
      void this.workers?.enqueueJobAlertMatch(jobId);
    }

    const row = updatedRow ?? existing;
    const [compRows, vesselRows, certRows, vesselCountRows] = await Promise.all([
      this.db.select().from(companies).where(eq(companies.id, row.companyId)).limit(1),
      row.vesselId
        ? this.db.select().from(vessels).where(eq(vessels.id, row.vesselId)).limit(1)
        : Promise.resolve([]),
      this.db
        .select({ certTypeCode: jobRequiredCerts.certTypeCode })
        .from(jobRequiredCerts)
        .where(eq(jobRequiredCerts.jobId, row.id)),
      this.db
        .select({ total: count() })
        .from(vessels)
        .where(eq(vessels.companyId, row.companyId)),
    ]);

    const companyDto = this.mapCompanyRowToDto(
      compRows[0]!,
      Number(vesselCountRows[0]?.total ?? 0),
    );
    const vesselDto = vesselRows[0] ? this.mapVesselRowToDto(vesselRows[0]) : null;
    return this.mapJobRowToDto(
      row,
      companyDto,
      vesselDto,
      certRows.map((c) => c.certTypeCode),
    );
  }

  // =========================================================================
  // 2. Certificate Verification & OCR Adapter
  // =========================================================================

  async listCertificates(verifyStatus?: string): Promise<AdminCertificateDto[]> {
    const conditions = [];
    if (
      verifyStatus &&
      verifyStatus !== 'ALL' &&
      ['UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED'].includes(verifyStatus)
    ) {
      conditions.push(
        eq(
          seafarerCertificates.verifyStatus,
          verifyStatus as 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED',
        ),
      );
    }

    const rows = await this.db
      .select({
        cert: seafarerCertificates,
        seafarerName: users.fullName,
        seafarerEmail: users.email,
      })
      .from(seafarerCertificates)
      .innerJoin(users, eq(seafarerCertificates.seafarerId, users.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(seafarerCertificates.updatedAt));

    return rows.map((r) => ({
      id: r.cert.id,
      seafarerId: r.cert.seafarerId,
      seafarerName: r.seafarerName,
      seafarerEmail: r.seafarerEmail,
      certTypeCode: r.cert.certTypeCode,
      certNumber: r.cert.certNumber,
      issuingAuthority: r.cert.issuingAuthority ?? null,
      issueDate: r.cert.issueDate ? String(r.cert.issueDate).slice(0, 10) : null,
      expiryDate: r.cert.expiryDate ? String(r.cert.expiryDate).slice(0, 10) : null,
      privateFileKey: r.cert.privateFileKey ?? null,
      verifyStatus: r.cert.verifyStatus,
      rejectionReason: r.cert.rejectionReason ?? null,
      ocrExtractedJson: r.cert.ocrExtractedJson ?? null,
      updatedAt: r.cert.updatedAt.toISOString(),
    }));
  }

  async verifyCertificate(
    certId: string,
    adminUserId: string,
    input: VerifyCertificateInput,
  ): Promise<AdminCertificateDto> {
    if (!isValidUuid(certId)) {
      throw new NotFoundException('Không tìm thấy chứng chỉ');
    }

    const [existing] = await this.db
      .select()
      .from(seafarerCertificates)
      .where(eq(seafarerCertificates.id, certId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy chứng chỉ');
    }

    const now = new Date();
    const rejectionReason =
      input.verifyStatus === 'REJECTED'
        ? input.rejectionReason?.trim() || null
        : null;

    const updated = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(seafarerCertificates)
        .set({
          verifyStatus: input.verifyStatus,
          verifiedByAdminId: isValidUuid(adminUserId) ? adminUserId : null,
          rejectionReason,
          ...(input.certNumber !== undefined
            ? { certNumber: input.certNumber.trim() }
            : {}),
          ...(input.issuingAuthority !== undefined
            ? { issuingAuthority: input.issuingAuthority?.trim() || null }
            : {}),
          ...(input.issueDate !== undefined
            ? { issueDate: input.issueDate || null }
            : {}),
          ...(input.expiryDate !== undefined
            ? { expiryDate: input.expiryDate || null }
            : {}),
          updatedAt: now,
        })
        .where(eq(seafarerCertificates.id, certId))
        .returning();

      const verifiedRows = await tx
        .select({ certTypeCode: seafarerCertificates.certTypeCode })
        .from(seafarerCertificates)
        .where(
          and(
            eq(seafarerCertificates.seafarerId, existing.seafarerId),
            eq(seafarerCertificates.verifyStatus, 'VERIFIED'),
          ),
        );

      const verifiedCertCodes = Array.from(
        new Set(verifiedRows.map((v) => v.certTypeCode)),
      );

      await tx
        .update(seafarerTalents)
        .set({ verifiedCertCodes, updatedAt: now })
        .where(eq(seafarerTalents.userId, existing.seafarerId));

      return row!;
    });

    await this.cache?.incr('talents:v');

    const [seafarerUser] = await this.db
      .select({ fullName: users.fullName, email: users.email })
      .from(users)
      .where(eq(users.id, existing.seafarerId))
      .limit(1);

    await this.notifications.createAndDispatch({
      userId: existing.seafarerId,
      type: 'KYC_STATUS',
      titleVi: `Xác thực chứng chỉ ${updated.certTypeCode}: ${input.verifyStatus}`,
      titleEn: `Certificate ${updated.certTypeCode} verification: ${input.verifyStatus}`,
      bodyVi:
        input.verifyStatus === 'VERIFIED'
          ? `Chứng chỉ ${updated.certTypeCode} (${updated.certNumber}) đã được xác thực chính thức.`
          : `Trạng thái chứng chỉ ${updated.certTypeCode}: ${input.verifyStatus}${rejectionReason ? ` (${rejectionReason})` : ''}.`,
      bodyEn: `Your certificate ${updated.certTypeCode} (${updated.certNumber}) is now ${input.verifyStatus}.`,
      dataJson: {
        certificateId: certId,
        certTypeCode: updated.certTypeCode,
        verifyStatus: input.verifyStatus,
        rejectionReason,
      },
      email: seafarerUser?.email,
    });

    return {
      id: updated.id,
      seafarerId: updated.seafarerId,
      seafarerName: seafarerUser?.fullName ?? '',
      seafarerEmail: seafarerUser?.email ?? '',
      certTypeCode: updated.certTypeCode,
      certNumber: updated.certNumber,
      issuingAuthority: updated.issuingAuthority ?? null,
      issueDate: updated.issueDate ? String(updated.issueDate).slice(0, 10) : null,
      expiryDate: updated.expiryDate ? String(updated.expiryDate).slice(0, 10) : null,
      privateFileKey: updated.privateFileKey ?? null,
      verifyStatus: updated.verifyStatus,
      rejectionReason: updated.rejectionReason ?? null,
      ocrExtractedJson: updated.ocrExtractedJson ?? null,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async runCertificateOcr(certId: string): Promise<CertificateOcrResponseDto> {
    if (!isValidUuid(certId)) {
      throw new NotFoundException('Không tìm thấy chứng chỉ');
    }

    const [cert] = await this.db
      .select()
      .from(seafarerCertificates)
      .where(eq(seafarerCertificates.id, certId))
      .limit(1);

    if (!cert) {
      throw new NotFoundException('Không tìm thấy chứng chỉ');
    }

    const result = await this.ocr.extractCertificate({
      certId: cert.id,
      certTypeCode: cert.certTypeCode,
      privateFileKey: cert.privateFileKey ?? null,
    });

    await this.db
      .update(seafarerCertificates)
      .set({
        ocrExtractedJson: result as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      })
      .where(eq(seafarerCertificates.id, certId));

    return {
      certificateId: certId,
      status: result.status,
      provider: result.provider,
      ocrExtractedJson: result,
    };
  }

  // =========================================================================
  // 3. User Management
  // =========================================================================

  async listUsers(filters?: {
    role?: string;
    status?: string;
    q?: string;
  }): Promise<AdminUserSummaryDto[]> {
    const conditions = [isNull(users.deletedAt)];

    if (filters?.role && filters.role !== 'ALL') {
      if (['SEAFARER', 'EMPLOYER', 'ADMIN'].includes(filters.role)) {
        conditions.push(eq(users.role, filters.role as UserRole));
      }
    }
    if (filters?.status && filters.status !== 'ALL') {
      if (['ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED', 'DELETED'].includes(filters.status)) {
        conditions.push(
          eq(
            users.status,
            filters.status as 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED' | 'DELETED',
          ),
        );
      }
    }
    if (filters?.q?.trim()) {
      const pattern = `%${filters.q.trim()}%`;
      conditions.push(
        or(
          ilike(users.fullName, pattern),
          ilike(users.email, pattern),
          ilike(users.phone, pattern),
        )!,
      );
    }

    const rows = await this.db
      .select()
      .from(users)
      .where(and(...conditions))
      .orderBy(desc(users.createdAt));

    return rows.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      phone: u.phone ?? null,
      role: u.role,
      status: u.status,
      emailVerified: u.emailVerified,
      phoneVerified: u.phoneVerified,
      createdAt: u.createdAt.toISOString(),
    }));
  }

  async updateUserStatus(
    adminUserId: string,
    targetUserId: string,
    input: UpdateUserStatusInput,
  ): Promise<AdminUserSummaryDto> {
    if (!isValidUuid(targetUserId)) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng');
    }
    if (adminUserId === targetUserId && input.status !== 'ACTIVE') {
      throw new ConflictException('Không thể tự khóa hoặc xóa tài khoản quản trị đang đăng nhập');
    }

    const [existing] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, targetUserId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng');
    }

    const now = new Date();
    const [updated] = await this.db.transaction(async (tx) => {
      const rows = await tx
        .update(users)
        .set({
          status: input.status,
          ...(input.status === 'DELETED' ? { deletedAt: now } : {}),
          updatedAt: now,
        })
        .where(eq(users.id, targetUserId))
        .returning();

      if (input.status === 'SUSPENDED' || input.status === 'DELETED') {
        await tx
          .update(refreshTokens)
          .set({ revokedAt: now })
          .where(and(eq(refreshTokens.userId, targetUserId), isNull(refreshTokens.revokedAt)));
      }

      return rows;
    });

    const u = updated ?? existing;
    return {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      phone: u.phone ?? null,
      role: u.role,
      status: u.status,
      emailVerified: u.emailVerified,
      phoneVerified: u.phoneVerified,
      createdAt: u.createdAt.toISOString(),
    };
  }

  // =========================================================================
  // 4. Master Data CRUD (invalidates catalog:v)
  // =========================================================================

  async createMasterData(entity: MasterDataEntity, rawBody: unknown) {
    let created: unknown;

    if (entity === 'ranks') {
      const input = this.parseOrThrow(MasterRankInputSchema, rawBody);
      const [existing] = await this.db
        .select({ code: masterRanks.code })
        .from(masterRanks)
        .where(eq(masterRanks.code, input.code))
        .limit(1);
      if (existing) throw new ConflictException(`Mã chức danh ${input.code} đã tồn tại`);
      const [row] = await this.db.insert(masterRanks).values(input).returning();
      created = row;
    } else if (entity === 'vessel-types') {
      const input = this.parseOrThrow(MasterVesselTypeInputSchema, rawBody);
      const [existing] = await this.db
        .select({ code: masterVesselTypes.code })
        .from(masterVesselTypes)
        .where(eq(masterVesselTypes.code, input.code))
        .limit(1);
      if (existing) throw new ConflictException(`Mã loại tàu ${input.code} đã tồn tại`);
      const [row] = await this.db.insert(masterVesselTypes).values(input).returning();
      created = row;
    } else if (entity === 'cert-types') {
      const input = this.parseOrThrow(MasterCertTypeInputSchema, rawBody);
      const [existing] = await this.db
        .select({ code: masterCertificateTypes.code })
        .from(masterCertificateTypes)
        .where(eq(masterCertificateTypes.code, input.code))
        .limit(1);
      if (existing) throw new ConflictException(`Mã chứng chỉ ${input.code} đã tồn tại`);
      const [row] = await this.db
        .insert(masterCertificateTypes)
        .values({ ...input, stcwRef: input.stcwRef ?? null })
        .returning();
      created = row;
    } else if (entity === 'ports') {
      const input = this.parseOrThrow(MasterPortInputSchema, rawBody);
      const [existing] = await this.db
        .select({ code: masterPorts.code })
        .from(masterPorts)
        .where(eq(masterPorts.code, input.code))
        .limit(1);
      if (existing) throw new ConflictException(`Mã cảng ${input.code} đã tồn tại`);
      const [row] = await this.db.insert(masterPorts).values(input).returning();
      created = row;
    } else {
      throw new BadRequestException('Loại danh mục Master Data không hợp lệ');
    }

    await this.cache?.incr('catalog:v');
    return created;
  }

  async updateMasterData(entity: MasterDataEntity, code: string, rawBody: unknown) {
    let updated: unknown;

    if (entity === 'ranks') {
      const input = this.parseOrThrow(MasterRankInputSchema.partial(), rawBody);
      const [row] = await this.db
        .update(masterRanks)
        .set({
          ...(input.department !== undefined ? { department: input.department } : {}),
          ...(input.nameVi !== undefined ? { nameVi: input.nameVi } : {}),
          ...(input.nameEn !== undefined ? { nameEn: input.nameEn } : {}),
          ...(input.shortCode !== undefined ? { shortCode: input.shortCode } : {}),
          ...(input.isOfficer !== undefined ? { isOfficer: input.isOfficer } : {}),
          ...(input.seniorityOrder !== undefined ? { seniorityOrder: input.seniorityOrder } : {}),
          ...(input.applicableRoute !== undefined ? { applicableRoute: input.applicableRoute } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        })
        .where(eq(masterRanks.code, code))
        .returning();
      if (!row) throw new NotFoundException(`Không tìm thấy chức danh ${code}`);
      updated = row;
    } else if (entity === 'vessel-types') {
      const input = this.parseOrThrow(MasterVesselTypeInputSchema.partial(), rawBody);
      const [row] = await this.db
        .update(masterVesselTypes)
        .set({
          ...(input.nameVi !== undefined ? { nameVi: input.nameVi } : {}),
          ...(input.nameEn !== undefined ? { nameEn: input.nameEn } : {}),
          ...(input.requiresTankerEndorsement !== undefined
            ? { requiresTankerEndorsement: input.requiresTankerEndorsement }
            : {}),
          ...(input.typicalRoute !== undefined ? { typicalRoute: input.typicalRoute } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        })
        .where(eq(masterVesselTypes.code, code))
        .returning();
      if (!row) throw new NotFoundException(`Không tìm thấy loại tàu ${code}`);
      updated = row;
    } else if (entity === 'cert-types') {
      const input = this.parseOrThrow(MasterCertTypeInputSchema.partial(), rawBody);
      const [row] = await this.db
        .update(masterCertificateTypes)
        .set({
          ...(input.category !== undefined ? { category: input.category } : {}),
          ...(input.nameVi !== undefined ? { nameVi: input.nameVi } : {}),
          ...(input.nameEn !== undefined ? { nameEn: input.nameEn } : {}),
          ...(input.stcwRef !== undefined ? { stcwRef: input.stcwRef ?? null } : {}),
          ...(input.applicableRoute !== undefined ? { applicableRoute: input.applicableRoute } : {}),
          ...(input.hasExpiry !== undefined ? { hasExpiry: input.hasExpiry } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        })
        .where(eq(masterCertificateTypes.code, code))
        .returning();
      if (!row) throw new NotFoundException(`Không tìm thấy chứng chỉ ${code}`);
      updated = row;
    } else if (entity === 'ports') {
      const input = this.parseOrThrow(MasterPortInputSchema.partial(), rawBody);
      const [row] = await this.db
        .update(masterPorts)
        .set({
          ...(input.nameVi !== undefined ? { nameVi: input.nameVi } : {}),
          ...(input.nameEn !== undefined ? { nameEn: input.nameEn } : {}),
          ...(input.countryCode !== undefined ? { countryCode: input.countryCode } : {}),
          ...(input.isDomesticVn !== undefined ? { isDomesticVn: input.isDomesticVn } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        })
        .where(eq(masterPorts.code, code))
        .returning();
      if (!row) throw new NotFoundException(`Không tìm thấy cảng ${code}`);
      updated = row;
    } else {
      throw new BadRequestException('Loại danh mục Master Data không hợp lệ');
    }

    await this.cache?.incr('catalog:v');
    return updated;
  }

  async deleteMasterData(entity: MasterDataEntity, code: string) {
    let deactivated: unknown;

    if (entity === 'ranks') {
      const [row] = await this.db
        .update(masterRanks)
        .set({ isActive: false })
        .where(eq(masterRanks.code, code))
        .returning();
      if (!row) throw new NotFoundException(`Không tìm thấy chức danh ${code}`);
      deactivated = row;
    } else if (entity === 'vessel-types') {
      const [row] = await this.db
        .update(masterVesselTypes)
        .set({ isActive: false })
        .where(eq(masterVesselTypes.code, code))
        .returning();
      if (!row) throw new NotFoundException(`Không tìm thấy loại tàu ${code}`);
      deactivated = row;
    } else if (entity === 'cert-types') {
      const [row] = await this.db
        .update(masterCertificateTypes)
        .set({ isActive: false })
        .where(eq(masterCertificateTypes.code, code))
        .returning();
      if (!row) throw new NotFoundException(`Không tìm thấy chứng chỉ ${code}`);
      deactivated = row;
    } else if (entity === 'ports') {
      const [row] = await this.db
        .update(masterPorts)
        .set({ isActive: false })
        .where(eq(masterPorts.code, code))
        .returning();
      if (!row) throw new NotFoundException(`Không tìm thấy cảng ${code}`);
      deactivated = row;
    } else {
      throw new BadRequestException('Loại danh mục Master Data không hợp lệ');
    }

    await this.cache?.incr('catalog:v');
    return { deleted: true, code, item: deactivated };
  }

  // =========================================================================
  // 5. Audit Logs, MLC Reports, App Version Policies & Company Quota
  // =========================================================================

  async listAuditLogs(limit = 100): Promise<AdminAuditLogDto[]> {
    const safeLimit = Math.min(Math.max(limit, 1), 200);
    const logs = await this.db
      .select()
      .from(documentAuditLogs)
      .orderBy(desc(documentAuditLogs.createdAt))
      .limit(safeLimit);

    if (logs.length === 0) return [];

    const userIds = Array.from(
      new Set(
        logs
          .flatMap((l) => [l.actorUserId, l.seafarerId])
          .filter((id): id is string => Boolean(id)),
      ),
    );

    const userRows =
      userIds.length > 0
        ? await this.db
            .select({
              id: users.id,
              fullName: users.fullName,
              email: users.email,
              role: users.role,
            })
            .from(users)
            .where(inArray(users.id, userIds))
        : [];
    const userMap = new Map(userRows.map((u) => [u.id, u]));

    return logs.map((l) => {
      const actor = userMap.get(l.actorUserId);
      const seafarer = l.seafarerId ? userMap.get(l.seafarerId) : undefined;
      return {
        id: l.id,
        actorUserId: l.actorUserId,
        actorName: actor?.fullName ?? null,
        actorEmail: actor?.email ?? null,
        actorRole: actor?.role ?? null,
        seafarerId: l.seafarerId ?? null,
        seafarerName: seafarer?.fullName ?? null,
        privateFileKey: l.privateFileKey,
        action: l.action,
        ipAddress: l.ipAddress ?? null,
        createdAt: l.createdAt.toISOString(),
      };
    });
  }

  async listMlcReports(onlyReportId?: string): Promise<MlcReportDto[]> {
    const rows = await this.db
      .select({
        report: mlcReports,
        reporterName: users.fullName,
        jobTitle: jobPosts.title,
        companyName: companies.name,
      })
      .from(mlcReports)
      .innerJoin(users, eq(mlcReports.reporterUserId, users.id))
      .leftJoin(jobPosts, eq(mlcReports.jobId, jobPosts.id))
      .leftJoin(companies, eq(mlcReports.companyId, companies.id))
      .where(onlyReportId ? eq(mlcReports.id, onlyReportId) : undefined)
      .orderBy(desc(mlcReports.createdAt));

    return rows.map((r) => ({
      id: r.report.id,
      reporterUserId: r.report.reporterUserId,
      reporterName: r.reporterName,
      jobId: r.report.jobId ?? null,
      jobTitle: r.jobTitle ?? null,
      companyId: r.report.companyId ?? null,
      companyName: r.companyName ?? null,
      reasonCode: r.report.reasonCode as MlcReportDto['reasonCode'],
      description: r.report.description,
      status: r.report.status as MlcReportDto['status'],
      adminNote: r.report.adminNote ?? null,
      resolvedByAdminId: r.report.resolvedByAdminId ?? null,
      createdAt: r.report.createdAt.toISOString(),
      updatedAt: r.report.updatedAt.toISOString(),
    }));
  }

  async resolveMlcReport(
    adminUserId: string,
    reportId: string,
    input: ResolveMlcReportInput,
  ): Promise<MlcReportDto> {
    if (!isValidUuid(reportId)) {
      throw new NotFoundException('Không tìm thấy báo cáo vi phạm');
    }

    const [existing] = await this.db
      .select()
      .from(mlcReports)
      .where(eq(mlcReports.id, reportId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy báo cáo vi phạm');
    }

    const now = new Date();
    const updated = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(mlcReports)
        .set({
          status: input.status,
          ...(input.adminNote !== undefined ? { adminNote: input.adminNote } : {}),
          resolvedByAdminId: isValidUuid(adminUserId) ? adminUserId : null,
          updatedAt: now,
        })
        .where(eq(mlcReports.id, reportId))
        .returning();

      if (input.pauseJob && existing.jobId) {
        await tx
          .update(jobPosts)
          .set({ status: 'PAUSED', updatedAt: now })
          .where(eq(jobPosts.id, existing.jobId));
      }

      return row!;
    });

    if (input.pauseJob && existing.jobId) {
      await this.cache?.incr('jobs:v');
    }

    await this.notifications.createAndDispatch({
      userId: existing.reporterUserId,
      type: 'MLC_REPORT',
      titleVi: `Cập nhật xử lý báo cáo MLC 2006 (${input.status})`,
      titleEn: `MLC 2006 Report Updated (${input.status})`,
      bodyVi: `Báo cáo của bạn đã được chuyển sang trạng thái ${input.status}${input.adminNote ? `: ${input.adminNote}` : '.'}`,
      bodyEn: `Your MLC report status is now ${input.status}.`,
      dataJson: { reportId, status: input.status },
    });

    const [found] = await this.listMlcReports(updated.id);
    return found!;
  }

  async getAppVersionPolicy(platform: MobilePlatform) {
    const [policy] = await this.db
      .select()
      .from(appVersionPolicies)
      .where(eq(appVersionPolicies.platform, platform))
      .limit(1);

    if (!policy) {
      throw new NotFoundException(`Chưa có cấu hình phiên bản cho nền tảng ${platform}`);
    }

    return {
      platform: policy.platform,
      minNativeVersion: policy.minNativeVersion,
      latestNativeVersion: policy.latestNativeVersion,
      otaChannel: policy.otaChannel,
      storeOrApkUrl: policy.storeOrApkUrl ?? null,
      releaseNotesVi: policy.releaseNotesVi ?? null,
      updatedAt: policy.updatedAt.toISOString(),
    };
  }

  async updateAppVersionPolicy(
    platform: MobilePlatform,
    input: UpdateAppVersionPolicyInput,
  ) {
    const now = new Date();
    const [saved] = await this.db
      .insert(appVersionPolicies)
      .values({
        platform,
        minNativeVersion: input.minNativeVersion,
        latestNativeVersion: input.latestNativeVersion,
        otaChannel: input.otaChannel,
        storeOrApkUrl: input.storeOrApkUrl ?? null,
        releaseNotesVi: input.releaseNotesVi ?? null,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: appVersionPolicies.platform,
        set: {
          minNativeVersion: input.minNativeVersion,
          latestNativeVersion: input.latestNativeVersion,
          otaChannel: input.otaChannel,
          storeOrApkUrl: input.storeOrApkUrl ?? null,
          releaseNotesVi: input.releaseNotesVi ?? null,
          updatedAt: now,
        },
      })
      .returning();

    await this.cache?.del(`app_version:${platform}`);

    return {
      platform: saved!.platform,
      minNativeVersion: saved!.minNativeVersion,
      latestNativeVersion: saved!.latestNativeVersion,
      otaChannel: saved!.otaChannel,
      storeOrApkUrl: saved!.storeOrApkUrl ?? null,
      releaseNotesVi: saved!.releaseNotesVi ?? null,
      updatedAt: saved!.updatedAt.toISOString(),
    };
  }

  async updateCompanyQuota(
    companyId: string,
    input: AdminQuotaTopUpInput,
  ): Promise<QuotaLedgerDto> {
    if (!isValidUuid(companyId)) {
      throw new NotFoundException('Không tìm thấy doanh nghiệp');
    }

    const [comp] = await this.db
      .select({ id: companies.id })
      .from(companies)
      .where(eq(companies.id, companyId))
      .limit(1);

    if (!comp) {
      throw new NotFoundException('Không tìm thấy doanh nghiệp');
    }

    const now = new Date();
    const [saved] = await this.db
      .insert(quotaLedgers)
      .values({
        companyId,
        planCode: input.planCode ?? 'FREE_COMMUNITY_V1',
        activeJobPostQuota: input.activeJobPostQuota ?? 50,
        cvUnlockCredits: input.cvUnlockCredits ?? 100,
        urgentPostCredits: input.urgentPostCredits ?? 10,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: quotaLedgers.companyId,
        set: {
          ...(input.planCode !== undefined ? { planCode: input.planCode } : {}),
          ...(input.activeJobPostQuota !== undefined
            ? { activeJobPostQuota: input.activeJobPostQuota }
            : {}),
          ...(input.cvUnlockCredits !== undefined
            ? { cvUnlockCredits: input.cvUnlockCredits }
            : {}),
          ...(input.urgentPostCredits !== undefined
            ? { urgentPostCredits: input.urgentPostCredits }
            : {}),
          updatedAt: now,
        },
      })
      .returning();

    const [activeRow] = await this.db
      .select({ total: count() })
      .from(jobPosts)
      .where(and(eq(jobPosts.companyId, companyId), eq(jobPosts.status, 'ACTIVE')));

    return {
      companyId: saved!.companyId,
      planCode: saved!.planCode,
      activeJobPostQuota: saved!.activeJobPostQuota,
      cvUnlockCredits: saved!.cvUnlockCredits,
      urgentPostCredits: saved!.urgentPostCredits,
      activeJobsUsed: Number(activeRow?.total ?? 0),
      updatedAt: saved!.updatedAt.toISOString(),
    };
  }

  // =========================================================================
  // Helpers
  // =========================================================================

  private parseOrThrow<T>(
    schema: {
      safeParse: (val: unknown) =>
        | { success: true; data: T }
        | { success: false; error: { issues: Array<{ path: (string | number)[]; message: string }> } };
    },
    rawBody: unknown,
  ): T {
    const parsed = schema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Dữ liệu gửi lên không hợp lệ',
        errors: parsed.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      });
    }
    return parsed.data;
  }

  private mapCompanyRowToDto(
    c: typeof companies.$inferSelect,
    managedVesselCount: number,
  ): CompanySummaryDto {
    const maskedPhone =
      c.contactPhoneMasked ??
      (c.contactPhone ? maskPhone(c.contactPhone) ?? 'Đang cập nhật' : 'Đang cập nhật');
    return {
      id: c.id,
      name: c.name,
      shortCode: c.shortCode || 'CRW',
      companyType: c.companyType,
      taxCode: c.taxCode ?? null,
      locationVi: c.locationVi || c.address || 'Hải Phòng / TP.HCM',
      verifyStatus: c.verifyStatus,
      managedVesselCount,
      rating: typeof c.rating === 'number' ? c.rating : 4.7,
      contactPhoneMasked: maskedPhone,
      ...(c.contactZalo ? { contactZalo: c.contactZalo } : {}),
      logoPublicUrl: c.logoPublicUrl ?? null,
      kycRejectionReason: c.kycRejectionReason ?? null,
      reviewCount: c.reviewCount ?? 0,
      description: c.description ?? null,
      websiteUrl: c.websiteUrl ?? null,
      foundedYear: c.foundedYear ?? null,
    };
  }

  private mapVesselRowToDto(v: typeof vessels.$inferSelect): VesselSpecDto {
    return {
      id: v.id,
      companyId: v.companyId,
      name: v.name,
      vesselTypeCode: v.vesselTypeCode,
      routeScope: v.routeScope,
      imoOrVrNumber: v.imoOrVrNumber ?? '',
      flagState: v.flagState ?? 'Việt Nam',
      dwt: v.dwt ?? 0,
      grt: v.grt ?? 0,
      engineKw: v.engineKw ?? 0,
      mainEngineMake: v.mainEngineMake ?? 'MAN B&W',
      buildYear: v.buildYear ?? 2019,
    };
  }

  private mapJobRowToDto(
    j: typeof jobPosts.$inferSelect,
    company: CompanySummaryDto,
    vessel: VesselSpecDto | null,
    requiredCertCodes: string[],
  ): MaritimeJobListingDto {
    const rankInfo = this.rankByCode.get(j.rankCode);
    const resolvedLoc = resolveLocationForPort(j.joiningPortCode);
    const department = (j.department || rankInfo?.department || 'DECK') as MaritimeDepartment;
    const crewNationalityMode = (j.crewNationalityMode || 'VIETNAM_CREW') as
      | 'OPEN_GLOBAL'
      | 'MIXED_INTERNATIONAL'
      | 'VIETNAM_CREW';

    return {
      id: j.id,
      title: j.title,
      rankCode: j.rankCode,
      department,
      vesselTypeCode: j.vesselTypeCode,
      routeScope: j.routeScope,
      routeLabelVi: j.routeLabelVi,
      salaryMin: j.salaryMin,
      salaryMax: j.salaryMax ?? null,
      currency: j.currency,
      victuallingAllowanceText: j.victuallingAllowanceText,
      victuallingMode:
        j.victuallingMode === 'CASH_ALLOWANCE' ? 'CASH_ALLOWANCE' : 'ONBOARD_CATERING',
      joiningPortCode: j.joiningPortCode ?? 'VN_HPH',
      workCountryCode: j.workCountryCode || resolvedLoc.country.code,
      workRegionCode: j.workRegionCode || resolvedLoc.region.code,
      crewNationalityMode,
      estimatedSignOnDate: j.estimatedSignOnDate
        ? String(j.estimatedSignOnDate).slice(0, 10)
        : '2027-01-15',
      contractMonths: j.contractMonths,
      contractToleranceText: j.contractToleranceText || `${j.contractMonths} tháng (±1)`,
      minDwt: j.minDwt ?? null,
      minEngineKw: j.minEngineKw ?? null,
      minRankExperienceMonths: j.minRankExperienceMonths,
      minVesselTypeExperienceMonths: j.minVesselTypeExperienceMonths ?? 0,
      acceptsNewOrCadet: j.acceptsNewOrCadet,
      acceptsCadet: j.acceptsCadet ?? j.acceptsNewOrCadet,
      acceptsFirstInRank: j.acceptsFirstInRank ?? false,
      englishRequirementVi: j.englishRequirementVi,
      isUrgent: j.isUrgent,
      status: j.status,
      requiredCertCodes,
      highlightsVi: Array.isArray(j.highlightsVi) ? j.highlightsVi : [],
      descriptionVi: j.description ?? '',
      welfareVi: Array.isArray(j.welfareVi) ? j.welfareVi : [],
      appliedCount: j.appliedCount,
      company,
      vessel,
      hideVesselName: j.hideVesselName,
      lastHiringConfirmedAt: j.lastHiringConfirmedAt
        ? j.lastHiringConfirmedAt instanceof Date
          ? j.lastHiringConfirmedAt.toISOString()
          : String(j.lastHiringConfirmedAt)
        : null,
      createdAt: j.createdAt instanceof Date ? j.createdAt.toISOString() : String(j.createdAt),
    };
  }
}
