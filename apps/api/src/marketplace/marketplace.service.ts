import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  calculateQualificationMatch,
  formatMaritimeSalary,
  getCountryName,
  getPortName,
  getRankName,
  getVesselTypeName,
  getWorkplaceCountry,
  getWorkRegionName,
  MARITIME_PORTS,
  MARITIME_RANKS,
  maskDocumentNumber,
  maskPhone,
  type MaritimeDepartment,
  type MaritimePortDefinition,
  type MaritimeRankDefinition,
  type QualificationMatchResult,
  rankRelatedJobs,
  type RelatedJobComparable,
  resolveLocationForPort,
  type SeafarerCvDocument,
  SUPPORTED_LANGUAGES,
  VESSEL_TYPES,
  type VesselTypeDefinition,
  WORK_REGIONS,
  WORKPLACE_COUNTRIES,
} from '@crewlink/maritime-constants';
import type {
  ApplicantCertificateDto,
  ApplicationStage,
  ApplyToJobInput,
  CompanyFullDto,
  CompanyMemberDto,
  CompanyMemberRole,
  CompanyProfileUpdateInput,
  CompanySummaryDto,
  ConfirmInterviewInput,
  CreateFleetVesselInput,
  CreateInterviewInput,
  CreateJobInvitationInput,
  CreateOfferInput,
  InterviewDto,
  InviteCompanyMemberInput,
  JobApplicationDto,
  JobInvitationDto,
  JobOfferDto,
  JobRecruitmentBreakdownDto,
  JobSearchResponseDto,
  MaritimeJobDetailDto,
  MaritimeJobListingDto,
  MarketplaceStatsDto,
  PublicCompanyProfileDto,
  PublishJobWizardInput,
  QuotaLedgerDto,
  RecruitmentAnalyticsDto,
  RecruitmentFunnelDto,
  RecruitmentVelocityMetricsDto,
  RespondInvitationInput,
  RespondOfferInput,
  SaveSeafarerCvInput,
  SeafarerBasicProfileDto,
  SeaServiceLogDto,
  SeafarerTalentDto,
  SyncConflictItemDto,
  TalentUnlockResponseDto,
  UpdateApplicationInput,
  UpdateFleetVesselInput,
  UpdateJobPostInput,
  UpdateJobStatusInput,
  UpdateSeafarerProfileInput,
  UpsertTalentProfileInput,
  VesselSpecDto,
} from '@crewlink/shared-types';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  isNull,
  ne,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { JwtUserPayload } from '../common/decorators/current-user.decorator';
import { threeWayMergeRecord } from '../common/utils/three-way-merge';
import { DRIZZLE_DB, DrizzleDatabase } from '../database/database.module';
import {
  applications,
  applicationStageEvents,
  chatThreads,
  companies,
  companyMembers,
  cvUnlocks,
  documentAccessGrants,
  interviews,
  jobInvitations,
  jobOffers,
  jobPosts,
  jobRequiredCerts,
  jobViewEvents,
  masterPorts,
  masterRanks,
  masterVesselTypes,
  quotaLedgers,
  seaServiceLogs,
  seafarerCertificates,
  seafarerCvs,
  seafarerProfiles,
  seafarerTalents,
  users,
  vessels,
} from '../database/schema';
import { CacheService } from '../infra/cache.service';
import { NotificationsService } from '../notifications/notifications.service';
import { StorageService } from '../storage/storage.service';
import { WorkersService } from '../workers/workers.service';

export interface JobSearchFilterParams {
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
  urgentOnly?: boolean;
  acceptsNewOnly?: boolean;
  acceptsCadetOnly?: boolean;
  acceptsFirstInRankOnly?: boolean;
  dwtBand?: string;
  sortBy?: string;
  page?: number;
  limit?: number;
  ids?: string[];
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PROFILE_MERGE_FIELDS = [
  'fullName',
  'phone',
  'dateOfBirth',
  'homeCityVi',
  'nearestPortCode',
  'seamanBookNumber',
  'passportNumber',
  'currentRankCode',
  'certificateGradeVi',
  'englishLevelVi',
  'isAvailable',
  'seaStatus',
  'estimatedSignOffDate',
  'readyToJoinDate',
  'preferredRoute',
  'preferredVesselTypes',
  'expectedSalaryMin',
  'expectedCurrency',
  'bio',
  'defaultCoverNote',
  'appliedTemplateId',
] as const;

type ProfileMergeField = (typeof PROFILE_MERGE_FIELDS)[number];
type ProfileMergeRecord = Pick<SeafarerBasicProfileDto, ProfileMergeField> & Record<string, unknown>;

const CV_MERGE_FIELDS = [
  'cvTitle',
  'isDefaultForApply',
  'layoutStyle',
  'themeColor',
  'docLanguage',
  'hiddenSections',
  'sectionOrder',
  'hiddenPersonalFields',
  'customPersonalFields',
  'customSections',
  'avatarInitialsOrUrl',
  'fullName',
  'targetPositionTitle',
  'rankCode',
  'certificateGradeText',
  'phone',
  'email',
  'dateOfBirth',
  'addressText',
  'seamanBookNumber',
  'passportNumber',
  'availabilityText',
  'readyToJoinDate',
  'expectedSalaryText',
  'expectedSalaryMin',
  'expectedCurrency',
  'summaryText',
  'experiences',
  'certificates',
  'educations',
  'skills',
  'references',
] as const;

const STAGE_RANK: Record<string, number> = {
  APPLIED: 1,
  SHORTLISTED: 2,
  INTERVIEW: 3,
  OFFERED: 4,
  SIGNED_ON: 5,
};

const EMPLOYER_RESPONSE_STAGES = new Set<string>([
  'SHORTLISTED',
  'INTERVIEW',
  'OFFERED',
  'SIGNED_ON',
  'REJECTED',
]);

const JOB_VIEW_DEDUP_WINDOW_MS = 30 * 60 * 1000;

function isValidUuid(value: string | undefined | null): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

function escapeLike(raw: string): string {
  return raw.replace(/[%_\\]/g, (m) => `\\${m}`);
}

function isUniqueViolationError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: unknown; cause?: { code?: unknown }; message?: unknown };
  if (e.code === '23505' || e.cause?.code === '23505') return true;
  if (
    typeof e.message === 'string' &&
    (e.message.includes('applications_job_seafarer_uidx') ||
      e.message.toLowerCase().includes('duplicate key'))
  ) {
    return true;
  }
  return false;
}

@Injectable()
export class MarketplaceService {
  private readonly rankByCode = new Map<string, MaritimeRankDefinition>(
    MARITIME_RANKS.map((r) => [r.code, r]),
  );
  private readonly vesselTypeByCode = new Map<string, VesselTypeDefinition>(
    VESSEL_TYPES.map((v) => [v.code, v]),
  );
  private readonly portByCode = new Map<string, MaritimePortDefinition>(
    MARITIME_PORTS.map((p) => [p.code, p]),
  );

  constructor(
    @Inject(DRIZZLE_DB) private readonly db: DrizzleDatabase,
    private readonly storageService: StorageService,
    private readonly notifications: NotificationsService,
    @Optional() private readonly cache?: CacheService,
    @Optional() private readonly workers?: WorkersService,
  ) {}

  // =========================================================================
  // Cache Version Helpers
  // =========================================================================

  private async bumpCacheVersions(...keys: Array<'jobs:v' | 'talents:v' | 'companies:v'>) {
    if (!this.cache) return;
    await Promise.allSettled(keys.map((k) => this.cache!.incr(k)));
  }

  private async getStats(): Promise<MarketplaceStatsDto> {
    const cacheOn = Boolean(this.cache?.isQueryCacheEnabled());
    const [jobsV, compV, talV] = cacheOn
      ? await Promise.all([
          this.cache!.get('jobs:v'),
          this.cache!.get('companies:v'),
          this.cache!.get('talents:v'),
        ])
      : [null, null, null];
    const cacheKey = `marketplace:stats:v${jobsV ?? '0'}:${compV ?? '0'}:${talV ?? '0'}`;
    if (cacheOn) {
      const cached = await this.cache!.getJson<MarketplaceStatsDto>(cacheKey);
      if (cached) return cached;
    }

    const [groupedJobsRows, verifiedCompanyRows, readyTalentRows] = await Promise.all([
      this.db
        .select({
          workCountryCode: jobPosts.workCountryCode,
          joiningPortCode: jobPosts.joiningPortCode,
          groupTotal: count(),
          urgentTotal: sql<number>`count(*) filter (where ${jobPosts.isUrgent} = true)::int`,
          openGlobalTotal: sql<number>`count(*) filter (where ${jobPosts.crewNationalityMode} <> 'VIETNAM_CREW')::int`,
        })
        .from(jobPosts)
        .where(eq(jobPosts.status, 'ACTIVE'))
        .groupBy(jobPosts.workCountryCode, jobPosts.joiningPortCode),
      this.db
        .select({ total: count() })
        .from(companies)
        .where(eq(companies.verifyStatus, 'VERIFIED')),
      this.db
        .select({ total: count() })
        .from(seafarerTalents)
        .where(eq(seafarerTalents.isAvailable, true)),
    ]);

    const countryCounts: Record<string, number> = {};
    let totalActiveJobs = 0;
    let urgentJobs = 0;
    let openGlobalJobs = 0;

    for (const row of groupedJobsRows) {
      const grpCount = Number(row.groupTotal ?? 0);
      totalActiveJobs += grpCount;
      urgentJobs += Number(row.urgentTotal ?? 0);
      openGlobalJobs += Number(row.openGlobalTotal ?? 0);
      const code =
        row.workCountryCode || resolveLocationForPort(row.joiningPortCode).country.code;
      countryCounts[code] = (countryCounts[code] ?? 0) + grpCount;
    }

    const stats: MarketplaceStatsDto = {
      totalActiveJobs,
      urgentJobs,
      verifiedCompanies: Number(verifiedCompanyRows[0]?.total ?? 0),
      readySeafarers: Number(readyTalentRows[0]?.total ?? 0),
      countriesCount: Object.keys(countryCounts).length,
      openGlobalJobs,
      countryCounts,
    };

    if (cacheOn) {
      await this.cache!.setJson(cacheKey, stats, 20);
    }

    return stats;
  }

  // =========================================================================
  // 1. Public & Multilingual SQL Job Search
  // =========================================================================

  async searchJobs(filters: JobSearchFilterParams): Promise<JobSearchResponseDto> {
    if (filters.ids && filters.ids.length > 0) {
      const validIds = filters.ids.filter((id) => isValidUuid(id));
      if (validIds.length === 0) {
        return { items: [], total: 0, stats: await this.getStats() };
      }
    }

    let searchCacheKey: string | null = null;
    if (this.cache?.isQueryCacheEnabled()) {
      const [jobsV, compV] = await Promise.all([
        this.cache.get('jobs:v'),
        this.cache.get('companies:v'),
      ]);
      searchCacheKey = `marketplace:jobs:v${jobsV ?? '0'}:${compV ?? '0'}:${JSON.stringify(filters)}`;
      const cached = await this.cache.getJson<JobSearchResponseDto>(searchCacheKey);
      if (cached) {
        return cached;
      }
    }

    const conditions: SQL[] = [eq(jobPosts.status, 'ACTIVE')];

    if (filters.ids && filters.ids.length > 0) {
      conditions.push(inArray(jobPosts.id, filters.ids.filter((id) => isValidUuid(id))));
    }
    if (filters.department && filters.department !== 'ALL') {
      conditions.push(eq(jobPosts.department, filters.department));
    }
    if (filters.rankCode && filters.rankCode !== 'ALL') {
      conditions.push(eq(jobPosts.rankCode, filters.rankCode));
    }
    if (filters.vesselTypeCode && filters.vesselTypeCode !== 'ALL') {
      conditions.push(eq(jobPosts.vesselTypeCode, filters.vesselTypeCode));
    }
    if (filters.routeScope && filters.routeScope !== 'ALL') {
      conditions.push(
        or(
          eq(jobPosts.routeScope, filters.routeScope as 'DOMESTIC_VRSB' | 'INTERNATIONAL' | 'BOTH'),
          eq(jobPosts.routeScope, 'BOTH'),
        )!,
      );
    }
    if (filters.workRegion && filters.workRegion !== 'ALL') {
      conditions.push(eq(jobPosts.workRegionCode, filters.workRegion));
    }
    if (filters.workCountry && filters.workCountry !== 'ALL') {
      conditions.push(eq(jobPosts.workCountryCode, filters.workCountry.toUpperCase()));
    }
    if (filters.joiningPortCode && filters.joiningPortCode !== 'ALL') {
      conditions.push(eq(jobPosts.joiningPortCode, filters.joiningPortCode));
    }
    if (filters.crewNationalityMode && filters.crewNationalityMode !== 'ALL') {
      if (filters.crewNationalityMode === 'OPEN_GLOBAL') {
        conditions.push(
          inArray(jobPosts.crewNationalityMode, ['OPEN_GLOBAL', 'MIXED_INTERNATIONAL']),
        );
      } else {
        conditions.push(eq(jobPosts.crewNationalityMode, filters.crewNationalityMode));
      }
    }
    if (filters.urgentOnly) {
      conditions.push(eq(jobPosts.isUrgent, true));
    }
    if (filters.acceptsNewOnly) {
      conditions.push(
        or(
          eq(jobPosts.acceptsNewOrCadet, true),
          eq(jobPosts.acceptsCadet, true),
          eq(jobPosts.acceptsFirstInRank, true),
        )!,
      );
    }
    if (filters.acceptsCadetOnly) {
      conditions.push(eq(jobPosts.acceptsCadet, true));
    }
    if (filters.acceptsFirstInRankOnly) {
      conditions.push(eq(jobPosts.acceptsFirstInRank, true));
    }
    if (filters.dwtBand && filters.dwtBand !== 'ALL') {
      const effectiveDwt = sql`COALESCE(${vessels.dwt}, ${jobPosts.minDwt}, 0)`;
      if (filters.dwtBand === 'UNDER_5K') {
        conditions.push(sql`${effectiveDwt} < 5000`);
      } else if (filters.dwtBand === '5K_TO_25K') {
        conditions.push(sql`${effectiveDwt} >= 5000 AND ${effectiveDwt} <= 25000`);
      } else if (filters.dwtBand === 'OVER_25K') {
        conditions.push(sql`${effectiveDwt} > 25000`);
      }
    }

    const qTrim = filters.q?.trim();
    if (qTrim) {
      conditions.push(this.buildMultilingualSearchPredicate(qTrim));
    }

    const locTrim = filters.locationQuery?.trim();
    if (locTrim) {
      conditions.push(this.buildLocationSearchPredicate(locTrim));
    }

    const whereClause = and(...conditions);

    const hasPagination =
      (typeof filters.page === 'number' && Number.isFinite(filters.page) && filters.page > 0) ||
      (typeof filters.limit === 'number' && Number.isFinite(filters.limit) && filters.limit > 0);
    const page = filters.page && filters.page > 0 ? Math.floor(filters.page) : 1;
    const limit =
      filters.limit && filters.limit > 0 ? Math.min(Math.floor(filters.limit), 100) : 20;

    const orderByClauses = this.buildJobOrderBy(filters.sortBy);
    const needsMasterRankAndVesselJoin = Boolean(qTrim);
    const needsMasterPortJoin = Boolean(qTrim || locTrim);
    const needsVesselJoinForCount = Boolean(
      qTrim || (filters.dwtBand && filters.dwtBand !== 'ALL'),
    );

    const rowsQueryBase = this.db
      .select({
        job: jobPosts,
        company: companies,
        vessel: vessels,
      })
      .from(jobPosts)
      .innerJoin(companies, eq(jobPosts.companyId, companies.id))
      .leftJoin(vessels, eq(jobPosts.vesselId, vessels.id))
      .$dynamic();

    if (needsMasterRankAndVesselJoin) {
      rowsQueryBase
        .leftJoin(masterRanks, eq(jobPosts.rankCode, masterRanks.code))
        .leftJoin(masterVesselTypes, eq(jobPosts.vesselTypeCode, masterVesselTypes.code));
    }
    if (needsMasterPortJoin) {
      rowsQueryBase.leftJoin(masterPorts, eq(jobPosts.joiningPortCode, masterPorts.code));
    }

    const baseQuery = rowsQueryBase.where(whereClause).orderBy(...orderByClauses);

    const buildCountQuery = () => {
      const cq = this.db
        .select({ total: count() })
        .from(jobPosts)
        .innerJoin(companies, eq(jobPosts.companyId, companies.id))
        .$dynamic();
      if (needsVesselJoinForCount) {
        cq.leftJoin(vessels, eq(jobPosts.vesselId, vessels.id));
      }
      if (needsMasterRankAndVesselJoin) {
        cq.leftJoin(masterRanks, eq(jobPosts.rankCode, masterRanks.code)).leftJoin(
          masterVesselTypes,
          eq(jobPosts.vesselTypeCode, masterVesselTypes.code),
        );
      }
      if (needsMasterPortJoin) {
        cq.leftJoin(masterPorts, eq(jobPosts.joiningPortCode, masterPorts.code));
      }
      return cq.where(whereClause);
    };

    const [rows, totalCountRows, stats] = await Promise.all([
      hasPagination ? baseQuery.limit(limit).offset((page - 1) * limit) : baseQuery,
      hasPagination ? buildCountQuery() : Promise.resolve(null),
      this.getStats(),
    ]);

    const items = await this.hydrateJobsFromRows(rows, true);
    const total = totalCountRows ? Number(totalCountRows[0]?.total ?? 0) : items.length;

    const response: JobSearchResponseDto = {
      items,
      total,
      ...(hasPagination ? { page, limit } : {}),
      stats,
    };

    if (searchCacheKey && this.cache?.isQueryCacheEnabled()) {
      await this.cache.setJson(searchCacheKey, response, 20);
    }

    return response;
  }

  async getJobDetail(
    jobId: string,
    user?: JwtUserPayload,
    viewerContext?: { viewerUserId?: string | null; ipAddress?: string | null },
  ): Promise<MaritimeJobDetailDto> {
    if (!isValidUuid(jobId)) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng tàu biển này');
    }

    const [foundRow] = await this.db
      .select({
        job: jobPosts,
        company: companies,
        vessel: vessels,
      })
      .from(jobPosts)
      .innerJoin(companies, eq(jobPosts.companyId, companies.id))
      .leftJoin(vessels, eq(jobPosts.vesselId, vessels.id))
      .where(and(eq(jobPosts.id, jobId), eq(jobPosts.status, 'ACTIVE')))
      .limit(1);

    if (!foundRow) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng tàu biển này');
    }

    // Record deduplicated job view event (30-min window, skipping own-company employer views)
    try {
      const effectiveViewerId = viewerContext?.viewerUserId ?? user?.sub ?? null;
      let isOwnCompanyViewer = false;
      if (effectiveViewerId && user?.role === 'EMPLOYER' && isValidUuid(effectiveViewerId)) {
        const [membership] = await this.db
          .select({ companyId: companyMembers.companyId })
          .from(companyMembers)
          .where(
            and(
              eq(companyMembers.userId, effectiveViewerId),
              eq(companyMembers.companyId, foundRow.job.companyId),
            ),
          )
          .limit(1);
        isOwnCompanyViewer = Boolean(membership);
      }

      if (!isOwnCompanyViewer) {
        const viewerFingerprint = effectiveViewerId
          ? `user:${effectiveViewerId}`
          : `ip:${viewerContext?.ipAddress || 'anon'}`;
        const windowStart = new Date(Date.now() - JOB_VIEW_DEDUP_WINDOW_MS);

        const [recentView] = await this.db
          .select({ id: jobViewEvents.id })
          .from(jobViewEvents)
          .where(
            and(
              eq(jobViewEvents.jobId, foundRow.job.id),
              eq(jobViewEvents.viewerFingerprint, viewerFingerprint),
              gte(jobViewEvents.createdAt, windowStart),
            ),
          )
          .limit(1);

        if (!recentView) {
          await this.db.insert(jobViewEvents).values({
            jobId: foundRow.job.id,
            companyId: foundRow.job.companyId,
            viewerUserId: isValidUuid(effectiveViewerId) ? effectiveViewerId : null,
            viewerFingerprint,
          });
          const [updatedJob] = await this.db
            .update(jobPosts)
            .set({ viewCount: sql`${jobPosts.viewCount} + 1` })
            .where(eq(jobPosts.id, foundRow.job.id))
            .returning({ viewCount: jobPosts.viewCount });
          if (updatedJob) {
            foundRow.job.viewCount = updatedJob.viewCount;
          }
        }
      }
    } catch {
      // Non-blocking: view tracking must never disrupt job detail loading
    }

    // Công việc liên quan: lấy tối đa 40 ứng viên trùng chức danh / bộ phận / loại tàu / công ty
    // (đều có Index), rồi chấm điểm & gắn lý do bằng thuật toán chung `rankRelatedJobs`.
    const candidateRows = await this.db
      .select({
        job: jobPosts,
        company: companies,
        vessel: vessels,
      })
      .from(jobPosts)
      .innerJoin(companies, eq(jobPosts.companyId, companies.id))
      .leftJoin(vessels, eq(jobPosts.vesselId, vessels.id))
      .where(
        and(
          eq(jobPosts.status, 'ACTIVE'),
          ne(jobPosts.id, foundRow.job.id),
          or(
            eq(jobPosts.rankCode, foundRow.job.rankCode),
            eq(jobPosts.department, foundRow.job.department),
            eq(jobPosts.vesselTypeCode, foundRow.job.vesselTypeCode),
            eq(jobPosts.companyId, foundRow.job.companyId),
          ),
        ),
      )
      .orderBy(desc(jobPosts.isUrgent), desc(jobPosts.createdAt))
      .limit(40);

    const toComparable = (j: typeof jobPosts.$inferSelect): RelatedJobComparable => ({
      id: j.id,
      rankCode: j.rankCode,
      department: j.department,
      vesselTypeCode: j.vesselTypeCode,
      companyId: j.companyId,
      vesselId: j.vesselId,
      routeScope: j.routeScope,
      joiningPortCode: j.joiningPortCode,
      salaryMin: j.salaryMin,
      salaryMax: j.salaryMax,
      currency: j.currency,
      estimatedSignOnDate: j.estimatedSignOnDate
        ? String(j.estimatedSignOnDate).slice(0, 10)
        : null,
      isUrgent: j.isUrgent,
    });

    const rankedRelated = rankRelatedJobs(
      toComparable(foundRow.job),
      candidateRows,
      (r) => toComparable(r.job),
    );
    const similarRows = rankedRelated.map((r) => r.item);

    const hydrated = await this.hydrateJobsFromRows([foundRow, ...similarRows], true);
    const mainJob = hydrated[0]!;
    const similarJobs = hydrated.slice(1).map((dto, idx) => ({
      ...dto,
      relatedScore: rankedRelated[idx]?.score ?? 0,
      relatedReasons: rankedRelated[idx]?.reasons ?? [],
    }));

    return {
      ...mainJob,
      similarJobs,
    };
  }

  async getPublicCompanyProfile(
    companyId: string,
    user?: JwtUserPayload,
  ): Promise<PublicCompanyProfileDto> {
    if (!isValidUuid(companyId)) {
      throw new NotFoundException('Không tìm thấy doanh nghiệp hàng hải này');
    }

    const isLoggedIn = Boolean(user?.sub);
    let cacheKey: string | null = null;

    if (this.cache?.isQueryCacheEnabled()) {
      const [compV, jobsV] = await Promise.all([
        this.cache.get('companies:v'),
        this.cache.get('jobs:v'),
      ]);
      cacheKey = `marketplace:company:${companyId}:v${compV ?? '0'}:${jobsV ?? '0'}:${isLoggedIn ? 'auth' : 'guest'}`;
      const cached = await this.cache.getJson<PublicCompanyProfileDto>(cacheKey);
      if (cached) {
        return cached;
      }
    }

    const [companyRows, fleetRows, activeJobRows] = await Promise.all([
      this.db.select().from(companies).where(eq(companies.id, companyId)).limit(1),
      this.db
        .select({
          vesselTypeCode: vessels.vesselTypeCode,
          total: count(),
        })
        .from(vessels)
        .where(eq(vessels.companyId, companyId))
        .groupBy(vessels.vesselTypeCode),
      this.db
        .select({
          job: jobPosts,
          company: companies,
          vessel: vessels,
        })
        .from(jobPosts)
        .innerJoin(companies, eq(jobPosts.companyId, companies.id))
        .leftJoin(vessels, eq(jobPosts.vesselId, vessels.id))
        .where(and(eq(jobPosts.companyId, companyId), eq(jobPosts.status, 'ACTIVE')))
        .orderBy(desc(jobPosts.isUrgent), desc(jobPosts.createdAt))
        .limit(30),
    ]);

    const companyRow = companyRows[0];
    if (
      !companyRow ||
      companyRow.verifyStatus === 'REJECTED' ||
      (companyRow.verifyStatus !== 'VERIFIED' && activeJobRows.length === 0)
    ) {
      throw new NotFoundException('Không tìm thấy doanh nghiệp hàng hải này');
    }

    const rawActiveJobs = await this.hydrateJobsFromRows(activeJobRows, true);
    const activeJobs = isLoggedIn
      ? rawActiveJobs
      : rawActiveJobs.map((j) => ({
          ...j,
          company: {
            ...j.company,
            contactZalo: undefined,
          },
        }));

    const managedVesselCount = fleetRows.reduce((sum, r) => sum + Number(r.total ?? 0), 0);
    const baseSummary = this.mapCompanyRowToDto(companyRow, managedVesselCount);
    const fleetByVesselType = fleetRows.map((r) => ({
      vesselTypeCode: r.vesselTypeCode,
      count: Number(r.total ?? 0),
    }));

    const profile: PublicCompanyProfileDto = {
      ...baseSummary,
      contactZalo: isLoggedIn ? baseSummary.contactZalo : undefined,
      address: companyRow.address ?? null,
      memberSince:
        companyRow.createdAt instanceof Date
          ? companyRow.createdAt.toISOString()
          : String(companyRow.createdAt),
      activeJobsCount: activeJobs.length,
      fleetByVesselType,
      contactPhone: isLoggedIn
        ? (companyRow.contactPhone ?? companyRow.contactZalo ?? null)
        : null,
      contactEmail: isLoggedIn ? (companyRow.contactEmail ?? null) : null,
      activeJobs,
    };

    if (cacheKey && this.cache?.isQueryCacheEnabled()) {
      await this.cache.setJson(cacheKey, profile, 60);
    }

    return profile;
  }

  private buildMultilingualSearchPredicate(qRaw: string): SQL {
    const qLower = qRaw.toLowerCase();
    const pattern = `%${escapeLike(qRaw)}%`;

    const rankCodes = new Set<string>();
    for (const r of MARITIME_RANKS) {
      if (
        r.code.toLowerCase().includes(qLower) ||
        r.shortCode.toLowerCase().includes(qLower) ||
        SUPPORTED_LANGUAGES.some((l) =>
          getRankName(r.code, l.code).toLowerCase().includes(qLower),
        )
      ) {
        rankCodes.add(r.code);
      }
    }

    const vesselTypeCodes = new Set<string>();
    for (const v of VESSEL_TYPES) {
      if (
        v.code.toLowerCase().includes(qLower) ||
        SUPPORTED_LANGUAGES.some((l) =>
          getVesselTypeName(v.code, l.code).toLowerCase().includes(qLower),
        )
      ) {
        vesselTypeCodes.add(v.code);
      }
    }

    const portCodes = new Set<string>();
    for (const p of MARITIME_PORTS) {
      if (
        p.code.toLowerCase().includes(qLower) ||
        SUPPORTED_LANGUAGES.some((l) =>
          getPortName(p.code, l.code).toLowerCase().includes(qLower),
        )
      ) {
        portCodes.add(p.code);
      }
    }

    const countryCodes = new Set<string>();
    for (const c of WORKPLACE_COUNTRIES) {
      if (
        c.code.toLowerCase().includes(qLower) ||
        c.hubSummaryVi.toLowerCase().includes(qLower) ||
        SUPPORTED_LANGUAGES.some((l) =>
          getCountryName(c.code, l.code).toLowerCase().includes(qLower),
        )
      ) {
        countryCodes.add(c.code);
      }
    }

    const regionCodes = new Set<string>();
    for (const reg of WORK_REGIONS) {
      if (reg.code === 'ALL') continue;
      if (
        reg.code.toLowerCase().includes(qLower) ||
        SUPPORTED_LANGUAGES.some((l) =>
          getWorkRegionName(reg.code, l.code).toLowerCase().includes(qLower),
        )
      ) {
        regionCodes.add(reg.code);
      }
    }

    const clauses: SQL[] = [
      ilike(jobPosts.title, pattern),
      ilike(jobPosts.routeLabelVi, pattern),
      ilike(companies.name, pattern),
      ilike(companies.locationVi, pattern),
      ilike(vessels.mainEngineMake, pattern),
      ilike(jobPosts.cargoGearOrEngineReqVi, pattern),
      sql`(${jobPosts.hideVesselName} = false AND ${vessels.name} ILIKE ${pattern})`,
      ilike(masterRanks.nameVi, pattern),
      ilike(masterRanks.nameEn, pattern),
      ilike(masterRanks.shortCode, pattern),
      ilike(masterVesselTypes.nameVi, pattern),
      ilike(masterVesselTypes.nameEn, pattern),
      ilike(masterPorts.nameVi, pattern),
      ilike(masterPorts.nameEn, pattern),
      sql`CAST(${jobPosts.highlightsVi} AS text) ILIKE ${pattern}`,
    ];

    if (rankCodes.size > 0) clauses.push(inArray(jobPosts.rankCode, Array.from(rankCodes)));
    if (vesselTypeCodes.size > 0) {
      clauses.push(inArray(jobPosts.vesselTypeCode, Array.from(vesselTypeCodes)));
    }
    if (portCodes.size > 0) clauses.push(inArray(jobPosts.joiningPortCode, Array.from(portCodes)));
    if (countryCodes.size > 0) {
      clauses.push(inArray(jobPosts.workCountryCode, Array.from(countryCodes)));
    }
    if (regionCodes.size > 0) {
      clauses.push(inArray(jobPosts.workRegionCode, Array.from(regionCodes)));
    }

    return or(...clauses)!;
  }

  private buildLocationSearchPredicate(locRaw: string): SQL {
    const qLower = locRaw.toLowerCase();
    const pattern = `%${escapeLike(locRaw)}%`;

    const portCodes = new Set<string>();
    for (const p of MARITIME_PORTS) {
      if (
        p.code.toLowerCase().includes(qLower) ||
        SUPPORTED_LANGUAGES.some((l) =>
          getPortName(p.code, l.code).toLowerCase().includes(qLower),
        )
      ) {
        portCodes.add(p.code);
      }
    }

    const countryCodes = new Set<string>();
    for (const c of WORKPLACE_COUNTRIES) {
      if (
        c.code.toLowerCase().includes(qLower) ||
        c.hubSummaryVi.toLowerCase().includes(qLower) ||
        SUPPORTED_LANGUAGES.some((l) =>
          getCountryName(c.code, l.code).toLowerCase().includes(qLower),
        )
      ) {
        countryCodes.add(c.code);
      }
    }

    const regionCodes = new Set<string>();
    for (const reg of WORK_REGIONS) {
      if (reg.code === 'ALL') continue;
      if (
        reg.code.toLowerCase().includes(qLower) ||
        SUPPORTED_LANGUAGES.some((l) =>
          getWorkRegionName(reg.code, l.code).toLowerCase().includes(qLower),
        )
      ) {
        regionCodes.add(reg.code);
      }
    }

    const clauses: SQL[] = [
      ilike(jobPosts.workCountryCode, pattern),
      ilike(jobPosts.workRegionCode, pattern),
      ilike(jobPosts.routeLabelVi, pattern),
      ilike(companies.locationVi, pattern),
      ilike(masterPorts.nameVi, pattern),
      ilike(masterPorts.nameEn, pattern),
    ];

    if (portCodes.size > 0) clauses.push(inArray(jobPosts.joiningPortCode, Array.from(portCodes)));
    if (countryCodes.size > 0) {
      clauses.push(inArray(jobPosts.workCountryCode, Array.from(countryCodes)));
    }
    if (regionCodes.size > 0) {
      clauses.push(inArray(jobPosts.workRegionCode, Array.from(regionCodes)));
    }

    return or(...clauses)!;
  }

  private buildJobOrderBy(sortBy?: string): SQL[] {
    const approxUsdExpr = sql`CASE WHEN ${jobPosts.currency} = 'USD' THEN COALESCE(${jobPosts.salaryMax}, ${jobPosts.salaryMin}) ELSE COALESCE(${jobPosts.salaryMax}, ${jobPosts.salaryMin}) / 25400.0 END`;
    switch (sortBy) {
      case 'salary_desc':
        return [desc(approxUsdExpr), desc(jobPosts.createdAt)];
      case 'sign_on_soon':
        return [asc(jobPosts.estimatedSignOnDate), desc(jobPosts.createdAt)];
      case 'newest':
        return [desc(jobPosts.createdAt)];
      case 'urgent_first':
      default:
        return [desc(jobPosts.isUrgent), desc(jobPosts.createdAt)];
    }
  }

  private async hydrateJobsFromRows(
    rows: Array<{
      job: typeof jobPosts.$inferSelect;
      company: typeof companies.$inferSelect;
      vessel: typeof vessels.$inferSelect | null;
    }>,
    maskHiddenVessel: boolean,
  ): Promise<MaritimeJobListingDto[]> {
    if (rows.length === 0) return [];

    const jobIds = rows.map((r) => r.job.id);
    const companyIds = Array.from(new Set(rows.map((r) => r.company.id)));

    const [certRows, vesselCounts] = await Promise.all([
      this.db
        .select({
          jobId: jobRequiredCerts.jobId,
          certTypeCode: jobRequiredCerts.certTypeCode,
        })
        .from(jobRequiredCerts)
        .where(inArray(jobRequiredCerts.jobId, jobIds)),
      this.db
        .select({
          companyId: vessels.companyId,
          total: count(),
        })
        .from(vessels)
        .where(inArray(vessels.companyId, companyIds))
        .groupBy(vessels.companyId),
    ]);

    const certsByJobId = new Map<string, string[]>();
    for (const c of certRows) {
      const arr = certsByJobId.get(c.jobId);
      if (arr) arr.push(c.certTypeCode);
      else certsByJobId.set(c.jobId, [c.certTypeCode]);
    }

    const vesselCountByCompany = new Map<string, number>();
    for (const vc of vesselCounts) {
      vesselCountByCompany.set(vc.companyId, Number(vc.total ?? 0));
    }

    return rows.map((r) => {
      const companyDto = this.mapCompanyRowToDto(
        r.company,
        vesselCountByCompany.get(r.company.id) ?? 0,
      );
      const vesselDto = r.vessel ? this.mapVesselRowToDto(r.vessel) : null;
      const dto = this.mapJobRowToDto(
        r.job,
        companyDto,
        vesselDto,
        certsByJobId.get(r.job.id) ?? [],
      );
      return maskHiddenVessel ? this.maskJobVesselIfHidden(dto) : dto;
    });
  }

  // =========================================================================
  // 2. Employer Company, KYC, Job Lifecycle, Fleet, Members & Quota (R3, R5)
  // =========================================================================

  private async resolveEmployerContext(userId: string): Promise<{
    company: typeof companies.$inferSelect;
    memberRole: CompanyMemberRole;
  }> {
    const [row] = await this.db
      .select({
        company: companies,
        memberRole: companyMembers.memberRole,
      })
      .from(companyMembers)
      .innerJoin(companies, eq(companyMembers.companyId, companies.id))
      .where(eq(companyMembers.userId, userId))
      .limit(1);

    if (!row) {
      throw new ForbiddenException(
        'Tài khoản Nhà tuyển dụng chưa được gắn với doanh nghiệp hợp lệ',
      );
    }

    return {
      company: row.company,
      memberRole: (row.memberRole as CompanyMemberRole) || 'VIEWER',
    };
  }

  private assertCanWriteCompany(memberRole: CompanyMemberRole): void {
    if (memberRole !== 'OWNER' && memberRole !== 'RECRUITER') {
      throw new ForbiddenException(
        'Tài khoản VIEWER chỉ có quyền xem, không được thực hiện thao tác chỉnh sửa',
      );
    }
  }

  private assertIsCompanyOwner(memberRole: CompanyMemberRole): void {
    if (memberRole !== 'OWNER') {
      throw new ForbiddenException('Chỉ OWNER doanh nghiệp mới có quyền quản lý thành viên');
    }
  }

  private async ensureQuotaLedger(
    tx: DrizzleDatabase,
    companyId: string,
  ): Promise<typeof quotaLedgers.$inferSelect> {
    const [existing] = await tx
      .select()
      .from(quotaLedgers)
      .where(eq(quotaLedgers.companyId, companyId))
      .limit(1);

    if (existing) return existing;

    const [created] = await tx
      .insert(quotaLedgers)
      .values({
        companyId,
        planCode: 'FREE_COMMUNITY_V1',
        activeJobPostQuota: 50,
        cvUnlockCredits: 100,
        urgentPostCredits: 10,
      })
      .onConflictDoNothing()
      .returning();

    if (created) return created;

    const [refetched] = await tx
      .select()
      .from(quotaLedgers)
      .where(eq(quotaLedgers.companyId, companyId))
      .limit(1);
    return refetched!;
  }

  private async consumeUrgentCreditOrThrow(
    tx: DrizzleDatabase,
    companyId: string,
  ): Promise<void> {
    await this.ensureQuotaLedger(tx, companyId);
    const updated = await tx
      .update(quotaLedgers)
      .set({
        urgentPostCredits: sql`${quotaLedgers.urgentPostCredits} - 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(quotaLedgers.companyId, companyId),
          gt(quotaLedgers.urgentPostCredits, 0),
        ),
      )
      .returning({ urgentPostCredits: quotaLedgers.urgentPostCredits });

    if (updated.length === 0) {
      throw new HttpException(
        'Doanh nghiệp đã hết lượt đăng tin tuyển gấp (urgentPostCredits = 0). Vui lòng nâng cấp gói hoặc liên hệ Admin.',
        HttpStatus.PAYMENT_REQUIRED,
      );
    }
  }

  private async assertActiveJobQuotaAvailable(
    tx: DrizzleDatabase,
    companyId: string,
  ): Promise<void> {
    const ledger = await this.ensureQuotaLedger(tx, companyId);
    const [activeRow] = await tx
      .select({ total: count() })
      .from(jobPosts)
      .where(and(eq(jobPosts.companyId, companyId), eq(jobPosts.status, 'ACTIVE')));

    const activeCount = Number(activeRow?.total ?? 0);
    if (activeCount >= ledger.activeJobPostQuota) {
      throw new HttpException(
        `Đã đạt giới hạn tin đang tuyển (${activeCount}/${ledger.activeJobPostQuota}). Vui lòng tạm dừng tin cũ hoặc nâng cấp gói.`,
        HttpStatus.PAYMENT_REQUIRED,
      );
    }
  }

  async getEmployerCompany(user: JwtUserPayload): Promise<CompanyFullDto> {
    const { company } = await this.resolveEmployerContext(user.sub);
    const [vesselCountRow] = await this.db
      .select({ total: count() })
      .from(vessels)
      .where(eq(vessels.companyId, company.id));

    return this.mapCompanyRowToFullDto(company, Number(vesselCountRow?.total ?? 0));
  }

  async updateEmployerCompany(
    user: JwtUserPayload,
    input: CompanyProfileUpdateInput,
  ): Promise<CompanyFullDto> {
    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertCanWriteCompany(memberRole);

    if (
      input.licensePrivateFileKey !== undefined &&
      input.licensePrivateFileKey !== null &&
      input.licensePrivateFileKey !== company.licensePrivateFileKey
    ) {
      await this.storageService.verifyStoredObject(
        input.licensePrivateFileKey,
        `company-kyc/${company.id}/`,
      );
    }

    let nextLogoUrl = input.logoPublicUrl;
    if (
      input.logoPublicUrl !== undefined &&
      input.logoPublicUrl !== null &&
      input.logoPublicUrl !== company.logoPublicUrl
    ) {
      const rawLogo = input.logoPublicUrl.trim();
      const expectedPrefix = `company-logos/${company.id}/`;
      const markerIdx = rawLogo.indexOf(expectedPrefix);
      if (markerIdx === -1) {
        throw new ForbiddenException(
          'Đường dẫn logo phải thuộc thư mục company-logos của doanh nghiệp',
        );
      }
      const logoKey = rawLogo.slice(markerIdx);
      await this.storageService.verifyStoredObject(logoKey, expectedPrefix, {
        bucket: this.storageService.getPublicBucketName(),
      });
      nextLogoUrl = rawLogo;
    }

    const now = new Date();
    const nextPhone =
      input.contactPhone !== undefined ? input.contactPhone : company.contactPhone;
    const nextMaskedPhone =
      nextPhone !== undefined && nextPhone !== null
        ? maskPhone(nextPhone) ?? company.contactPhoneMasked
        : company.contactPhoneMasked;

    const licenseSubmitted =
      Boolean(input.licensePrivateFileKey) &&
      input.licensePrivateFileKey !== company.licensePrivateFileKey;

    const nextVerifyStatus =
      licenseSubmitted &&
      (company.verifyStatus === 'UNVERIFIED' || company.verifyStatus === 'REJECTED')
        ? 'PENDING'
        : company.verifyStatus;

    const [updated] = await this.db
      .update(companies)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.companyType !== undefined ? { companyType: input.companyType } : {}),
        ...(input.taxCode !== undefined ? { taxCode: input.taxCode } : {}),
        ...(input.locationVi !== undefined ? { locationVi: input.locationVi } : {}),
        ...(input.contactEmail !== undefined ? { contactEmail: input.contactEmail } : {}),
        ...(input.contactPhone !== undefined
          ? { contactPhone: input.contactPhone, contactPhoneMasked: nextMaskedPhone }
          : {}),
        ...(input.contactZalo !== undefined ? { contactZalo: input.contactZalo } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.websiteUrl !== undefined ? { websiteUrl: input.websiteUrl } : {}),
        ...(input.foundedYear !== undefined ? { foundedYear: input.foundedYear } : {}),
        ...(input.licensePrivateFileKey !== undefined
          ? { licensePrivateFileKey: input.licensePrivateFileKey }
          : {}),
        ...(nextLogoUrl !== undefined ? { logoPublicUrl: nextLogoUrl } : {}),
        ...(licenseSubmitted
          ? {
              kycSubmittedAt: now,
              verifyStatus: nextVerifyStatus,
              kycRejectionReason: null,
            }
          : {}),
        updatedAt: now,
      })
      .where(eq(companies.id, company.id))
      .returning();

    await this.bumpCacheVersions('companies:v', 'jobs:v');

    const [vesselCountRow] = await this.db
      .select({ total: count() })
      .from(vessels)
      .where(eq(vessels.companyId, company.id));

    return this.mapCompanyRowToFullDto(
      updated ?? company,
      Number(vesselCountRow?.total ?? 0),
    );
  }

  async publishJob(
    user: JwtUserPayload,
    input: PublishJobWizardInput,
  ): Promise<MaritimeJobListingDto> {
    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertCanWriteCompany(memberRole);

    if (input.companyId && input.companyId !== company.id) {
      throw new ForbiddenException('Bạn không có quyền đăng tin tuyển dụng cho doanh nghiệp khác');
    }

    let existingVessel: VesselSpecDto | null = null;
    if (!input.newVessel && input.vesselId) {
      if (!isValidUuid(input.vesselId)) {
        throw new NotFoundException('Không tìm thấy tàu được chọn trong hệ thống');
      }
      const [vRow] = await this.db
        .select()
        .from(vessels)
        .where(eq(vessels.id, input.vesselId))
        .limit(1);
      if (!vRow) {
        throw new NotFoundException('Không tìm thấy tàu được chọn trong hệ thống');
      }
      if (vRow.companyId !== company.id) {
        throw new ForbiddenException('Tàu được chọn không thuộc quyền quản lý của doanh nghiệp bạn');
      }
      existingVessel = this.mapVesselRowToDto(vRow);
    }

    const rankInfo = this.rankByCode.get(input.rankCode);
    const vesselTypeInfo = this.vesselTypeByCode.get(input.vesselTypeCode);
    const resolvedLoc = resolveLocationForPort(input.joiningPortCode);
    const explicitCountry = input.workCountryCode
      ? getWorkplaceCountry(input.workCountryCode)
      : undefined;
    const workCountryCode = explicitCountry?.code ?? resolvedLoc.country.code;
    const workRegionCode = explicitCountry?.regionCode ?? resolvedLoc.region.code;
    const crewNationalityMode =
      input.crewNationalityMode ??
      (input.routeScope === 'DOMESTIC_VRSB' ? 'VIETNAM_CREW' : 'OPEN_GLOBAL');

    const highlightsVi =
      input.highlightsVi.filter((h) => h.trim().length > 0).length > 0
        ? input.highlightsVi.filter((h) => h.trim().length > 0)
        : [
            'Thanh toán lương đúng hạn 100%, miễn phí hoàn toàn phí dịch vụ thuyền viên',
            `Nhập tàu thuận lợi, hợp đồng ${input.contractMonths} tháng (±1)`,
          ];
    const welfareVi =
      input.welfareVi.filter((w) => w.trim().length > 0).length > 0
        ? input.welfareVi.filter((w) => w.trim().length > 0)
        : ['Bảo hiểm P&I đầy đủ, đài thọ chi phí di chuyển nhập tàu'];
    const contractToleranceText =
      input.contractToleranceText?.trim() || `${input.contractMonths} tháng (±1)`;

    const targetStatus: 'ACTIVE' | 'PENDING_KYC' =
      company.verifyStatus === 'VERIFIED' ? 'ACTIVE' : 'PENDING_KYC';

    const created = await this.db.transaction(async (tx) => {
      if (targetStatus === 'ACTIVE') {
        await this.assertActiveJobQuotaAvailable(tx, company.id);
      }

      if (input.isUrgent) {
        await this.consumeUrgentCreditOrThrow(tx, company.id);
      }

      let insertedVessel: VesselSpecDto | null = existingVessel;
      if (input.newVessel) {
        const [vRow] = await tx
          .insert(vessels)
          .values({
            companyId: company.id,
            name: input.newVessel.name.toUpperCase(),
            vesselTypeCode: input.newVessel.vesselTypeCode,
            routeScope: input.routeScope,
            imoOrVrNumber: input.newVessel.imoOrVrNumber.toUpperCase(),
            flagState: input.newVessel.flagState,
            dwt: input.newVessel.dwt,
            grt: input.newVessel.grt || Math.round(input.newVessel.dwt * 0.62),
            engineKw: input.newVessel.engineKw,
            mainEngineMake: input.newVessel.mainEngineMake,
            buildYear: input.newVessel.buildYear,
          })
          .returning();
        insertedVessel = this.mapVesselRowToDto(vRow!);
      }

      const dwtDisplay = insertedVessel?.dwt ?? input.minDwt;
      const dwtSuffix =
        dwtDisplay && dwtDisplay > 0 ? ` ${dwtDisplay.toLocaleString('en-US')} DWT` : '';
      const standardizedTitle = `${rankInfo ? `${rankInfo.nameVi} (${rankInfo.shortCode})` : input.rankCode} — ${vesselTypeInfo?.nameVi ?? input.vesselTypeCode}${dwtSuffix}`;

      const resolvedAcceptsCadet =
        input.acceptsCadet !== undefined ? input.acceptsCadet : Boolean(input.acceptsNewOrCadet);
      const resolvedAcceptsFirstInRank =
        input.acceptsFirstInRank !== undefined
          ? input.acceptsFirstInRank
          : Boolean(input.acceptsNewOrCadet);
      const resolvedAcceptsNewOrCadet = Boolean(
        input.acceptsNewOrCadet || resolvedAcceptsCadet || resolvedAcceptsFirstInRank,
      );
      const now = new Date();

      const [jobRow] = await tx
        .insert(jobPosts)
        .values({
          companyId: company.id,
          vesselId: insertedVessel?.id ?? null,
          title: standardizedTitle,
          hideVesselName: input.hideVesselName,
          rankCode: input.rankCode,
          department: rankInfo?.department ?? 'DECK',
          vesselTypeCode: input.vesselTypeCode,
          routeScope: input.routeScope,
          routeLabelVi: input.routeLabelVi,
          salaryMin: input.salaryMin,
          salaryMax: input.salaryMax ?? null,
          currency: input.currency,
          wageUnit: input.wageUnit ?? 'PER_MONTH',
          victuallingAllowanceText: input.victuallingAllowanceText,
          victuallingMode: input.victuallingMode ?? 'ONBOARD_CATERING',
          rejoiningBonusText: input.rejoiningBonusText?.trim() || null,
          joiningPortCode: input.joiningPortCode,
          workCountryCode,
          workRegionCode,
          crewNationalityMode,
          estimatedSignOnDate: input.estimatedSignOnDate,
          contractMonths: input.contractMonths,
          contractToleranceText,
          vacanciesCount: input.vacanciesCount ?? 1,
          minDwt: input.minDwt ?? insertedVessel?.dwt ?? null,
          minEngineKw: input.minEngineKw ?? insertedVessel?.engineKw ?? null,
          minRankExperienceMonths: input.minRankExperienceMonths,
          minVesselTypeExperienceMonths: input.minVesselTypeExperienceMonths ?? 0,
          maxAge: input.maxAge ?? null,
          minMarlinsScore: input.minMarlinsScore ?? null,
          visaRequirement: input.visaRequirement ?? 'NONE',
          cargoGearOrEngineReqVi: input.cargoGearOrEngineReqVi?.trim() || null,
          onboardInternet: input.onboardInternet ?? 'LIMITED_QUOTA',
          acceptsNewOrCadet: resolvedAcceptsNewOrCadet,
          acceptsCadet: resolvedAcceptsCadet,
          acceptsFirstInRank: resolvedAcceptsFirstInRank,
          lastHiringConfirmedAt: now,
          englishRequirementVi: input.englishRequirementVi,
          isUrgent: input.isUrgent,
          highlightsVi,
          description: input.descriptionVi,
          welfareVi,
          appliedCount: 0,
          status: targetStatus,
        })
        .returning();

      if (input.requiredCertCodes.length > 0) {
        await tx.insert(jobRequiredCerts).values(
          input.requiredCertCodes.map((certTypeCode) => ({
            jobId: jobRow!.id,
            certTypeCode,
            isMandatory: true,
          })),
        );
      }

      const [vesselCountRow] = await tx
        .select({ total: count() })
        .from(vessels)
        .where(eq(vessels.companyId, company.id));

      return {
        jobRow: jobRow!,
        insertedVessel,
        managedVesselCount: Number(vesselCountRow?.total ?? 0),
      };
    });

    await this.bumpCacheVersions('jobs:v', ...(input.newVessel ? (['companies:v'] as const) : []));

    if (targetStatus === 'ACTIVE') {
      void this.workers?.enqueueJobAlertMatch(created.jobRow.id);
    }

    const companyDto = this.mapCompanyRowToDto(company, created.managedVesselCount);
    const dto = this.mapJobRowToDto(
      created.jobRow,
      companyDto,
      created.insertedVessel,
      input.requiredCertCodes,
    );
    return this.maskJobVesselIfHidden(dto);
  }

  async listEmployerJobs(user: JwtUserPayload): Promise<MaritimeJobListingDto[]> {
    const { company } = await this.resolveEmployerContext(user.sub);
    const rows = await this.db
      .select({
        job: jobPosts,
        company: companies,
        vessel: vessels,
      })
      .from(jobPosts)
      .innerJoin(companies, eq(jobPosts.companyId, companies.id))
      .leftJoin(vessels, eq(jobPosts.vesselId, vessels.id))
      .where(eq(jobPosts.companyId, company.id))
      .orderBy(desc(jobPosts.createdAt));

    return this.hydrateJobsFromRows(rows, false);
  }

  async updateEmployerJob(
    user: JwtUserPayload,
    jobId: string,
    input: UpdateJobPostInput,
  ): Promise<MaritimeJobListingDto> {
    if (!isValidUuid(jobId)) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    }

    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertCanWriteCompany(memberRole);

    const [existing] = await this.db
      .select()
      .from(jobPosts)
      .where(eq(jobPosts.id, jobId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    }
    if (existing.companyId !== company.id) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa tin tuyển dụng của doanh nghiệp khác');
    }

    if (input.vesselId) {
      const [vRow] = await this.db
        .select({ id: vessels.id, companyId: vessels.companyId })
        .from(vessels)
        .where(eq(vessels.id, input.vesselId))
        .limit(1);
      if (!vRow) {
        throw new NotFoundException('Không tìm thấy tàu được chọn');
      }
      if (vRow.companyId !== company.id) {
        throw new ForbiddenException('Tàu được chọn không thuộc doanh nghiệp của bạn');
      }
    }

    const nextRankCode = input.rankCode ?? existing.rankCode;
    const rankInfo = this.rankByCode.get(nextRankCode);
    const nextJoiningPort = input.joiningPortCode ?? existing.joiningPortCode;
    const resolvedLoc = resolveLocationForPort(nextJoiningPort);
    const explicitCountry = input.workCountryCode
      ? getWorkplaceCountry(input.workCountryCode)
      : undefined;

    const nextAcceptsCadet =
      input.acceptsCadet !== undefined
        ? input.acceptsCadet
        : input.acceptsNewOrCadet !== undefined
          ? input.acceptsNewOrCadet
          : existing.acceptsCadet;
    const nextAcceptsFirstInRank =
      input.acceptsFirstInRank !== undefined
        ? input.acceptsFirstInRank
        : input.acceptsNewOrCadet !== undefined
          ? input.acceptsNewOrCadet
          : existing.acceptsFirstInRank;
    const hasAcceptsPatch =
      input.acceptsNewOrCadet !== undefined ||
      input.acceptsCadet !== undefined ||
      input.acceptsFirstInRank !== undefined;
    const nextAcceptsNewOrCadet = hasAcceptsPatch
      ? Boolean(
          (input.acceptsNewOrCadet ?? false) || nextAcceptsCadet || nextAcceptsFirstInRank,
        )
      : existing.acceptsNewOrCadet;

    await this.db.transaction(async (tx) => {
      if (input.isUrgent === true && !existing.isUrgent) {
        await this.consumeUrgentCreditOrThrow(tx, company.id);
      }

      const now = new Date();
      await tx
        .update(jobPosts)
        .set({
          ...(input.vesselId !== undefined ? { vesselId: input.vesselId } : {}),
          ...(input.hideVesselName !== undefined ? { hideVesselName: input.hideVesselName } : {}),
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.rankCode !== undefined
            ? { rankCode: input.rankCode, department: rankInfo?.department ?? existing.department }
            : {}),
          ...(input.vesselTypeCode !== undefined ? { vesselTypeCode: input.vesselTypeCode } : {}),
          ...(input.routeScope !== undefined ? { routeScope: input.routeScope } : {}),
          ...(input.routeLabelVi !== undefined ? { routeLabelVi: input.routeLabelVi } : {}),
          ...(input.salaryMin !== undefined ? { salaryMin: input.salaryMin } : {}),
          ...(input.salaryMax !== undefined ? { salaryMax: input.salaryMax } : {}),
          ...(input.currency !== undefined ? { currency: input.currency } : {}),
          ...(input.wageUnit !== undefined ? { wageUnit: input.wageUnit } : {}),
          ...(input.victuallingAllowanceText !== undefined
            ? { victuallingAllowanceText: input.victuallingAllowanceText }
            : {}),
          ...(input.victuallingMode !== undefined
            ? { victuallingMode: input.victuallingMode }
            : {}),
          ...(input.rejoiningBonusText !== undefined
            ? { rejoiningBonusText: input.rejoiningBonusText?.trim() || null }
            : {}),
          ...(input.joiningPortCode !== undefined
            ? {
                joiningPortCode: input.joiningPortCode,
                workCountryCode: explicitCountry?.code ?? resolvedLoc.country.code,
                workRegionCode: explicitCountry?.regionCode ?? resolvedLoc.region.code,
              }
            : input.workCountryCode !== undefined
              ? {
                  workCountryCode: explicitCountry?.code ?? input.workCountryCode.toUpperCase(),
                  workRegionCode: explicitCountry?.regionCode ?? existing.workRegionCode,
                }
              : {}),
          ...(input.crewNationalityMode !== undefined
            ? { crewNationalityMode: input.crewNationalityMode }
            : {}),
          ...(input.estimatedSignOnDate !== undefined
            ? { estimatedSignOnDate: input.estimatedSignOnDate }
            : {}),
          ...(input.contractMonths !== undefined
            ? {
                contractMonths: input.contractMonths,
                contractToleranceText:
                  input.contractToleranceText?.trim() || `${input.contractMonths} tháng (±1)`,
              }
            : input.contractToleranceText !== undefined
              ? { contractToleranceText: input.contractToleranceText.trim() }
              : {}),
          ...(input.vacanciesCount !== undefined ? { vacanciesCount: input.vacanciesCount } : {}),
          ...(input.minDwt !== undefined ? { minDwt: input.minDwt } : {}),
          ...(input.minEngineKw !== undefined ? { minEngineKw: input.minEngineKw } : {}),
          ...(input.minRankExperienceMonths !== undefined
            ? { minRankExperienceMonths: input.minRankExperienceMonths }
            : {}),
          ...(input.minVesselTypeExperienceMonths !== undefined
            ? { minVesselTypeExperienceMonths: input.minVesselTypeExperienceMonths }
            : {}),
          ...(input.maxAge !== undefined ? { maxAge: input.maxAge } : {}),
          ...(input.minMarlinsScore !== undefined
            ? { minMarlinsScore: input.minMarlinsScore }
            : {}),
          ...(input.visaRequirement !== undefined
            ? { visaRequirement: input.visaRequirement }
            : {}),
          ...(input.cargoGearOrEngineReqVi !== undefined
            ? { cargoGearOrEngineReqVi: input.cargoGearOrEngineReqVi?.trim() || null }
            : {}),
          ...(input.onboardInternet !== undefined
            ? { onboardInternet: input.onboardInternet }
            : {}),
          ...(hasAcceptsPatch
            ? {
                acceptsNewOrCadet: nextAcceptsNewOrCadet,
                acceptsCadet: nextAcceptsCadet,
                acceptsFirstInRank: nextAcceptsFirstInRank,
              }
            : {}),
          ...(input.englishRequirementVi !== undefined
            ? { englishRequirementVi: input.englishRequirementVi }
            : {}),
          ...(input.isUrgent !== undefined ? { isUrgent: input.isUrgent } : {}),
          ...(input.highlightsVi !== undefined ? { highlightsVi: input.highlightsVi } : {}),
          ...(input.descriptionVi !== undefined ? { description: input.descriptionVi } : {}),
          ...(input.welfareVi !== undefined ? { welfareVi: input.welfareVi } : {}),
          lastHiringConfirmedAt: now,
          updatedAt: now,
        })
        .where(eq(jobPosts.id, jobId));

      if (input.requiredCertCodes !== undefined) {
        await tx.delete(jobRequiredCerts).where(eq(jobRequiredCerts.jobId, jobId));
        if (input.requiredCertCodes.length > 0) {
          await tx.insert(jobRequiredCerts).values(
            input.requiredCertCodes.map((certTypeCode) => ({
              jobId,
              certTypeCode,
              isMandatory: true,
            })),
          );
        }
      }
    });

    await this.bumpCacheVersions('jobs:v');

    const [row] = await this.db
      .select({ job: jobPosts, company: companies, vessel: vessels })
      .from(jobPosts)
      .innerJoin(companies, eq(jobPosts.companyId, companies.id))
      .leftJoin(vessels, eq(jobPosts.vesselId, vessels.id))
      .where(eq(jobPosts.id, jobId))
      .limit(1);

    const [dto] = await this.hydrateJobsFromRows([row!], false);
    return dto!;
  }

  async updateEmployerJobStatus(
    user: JwtUserPayload,
    jobId: string,
    input: UpdateJobStatusInput,
  ): Promise<MaritimeJobListingDto> {
    if (!isValidUuid(jobId)) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    }

    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertCanWriteCompany(memberRole);

    const [existing] = await this.db
      .select()
      .from(jobPosts)
      .where(eq(jobPosts.id, jobId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    }
    if (existing.companyId !== company.id) {
      throw new ForbiddenException('Bạn không có quyền thay đổi trạng thái tin của doanh nghiệp khác');
    }

    if (input.status === 'ACTIVE' && company.verifyStatus !== 'VERIFIED') {
      throw new ForbiddenException(
        'Doanh nghiệp cần được Admin xác thực KYC (VERIFIED) trước khi kích hoạt tin tuyển dụng công khai',
      );
    }

    await this.db.transaction(async (tx) => {
      if (input.status === 'ACTIVE' && existing.status !== 'ACTIVE') {
        await this.assertActiveJobQuotaAvailable(tx, company.id);
      }
      if (input.isUrgent === true && !existing.isUrgent) {
        await this.consumeUrgentCreditOrThrow(tx, company.id);
      }

      const now = new Date();
      await tx
        .update(jobPosts)
        .set({
          status: input.status,
          ...(typeof input.isUrgent === 'boolean' ? { isUrgent: input.isUrgent } : {}),
          ...(input.status === 'ACTIVE' ? { lastHiringConfirmedAt: now } : {}),
          updatedAt: now,
        })
        .where(eq(jobPosts.id, jobId));
    });

    await this.bumpCacheVersions('jobs:v');

    if (input.status === 'ACTIVE' && existing.status !== 'ACTIVE') {
      void this.workers?.enqueueJobAlertMatch(jobId);
    }

    const [row] = await this.db
      .select({ job: jobPosts, company: companies, vessel: vessels })
      .from(jobPosts)
      .innerJoin(companies, eq(jobPosts.companyId, companies.id))
      .leftJoin(vessels, eq(jobPosts.vesselId, vessels.id))
      .where(eq(jobPosts.id, jobId))
      .limit(1);

    const [dto] = await this.hydrateJobsFromRows([row!], false);
    return dto!;
  }

  async confirmEmployerJobHiring(
    user: JwtUserPayload,
    jobId: string,
  ): Promise<MaritimeJobListingDto> {
    if (!isValidUuid(jobId)) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    }

    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertCanWriteCompany(memberRole);

    const [existing] = await this.db
      .select()
      .from(jobPosts)
      .where(eq(jobPosts.id, jobId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    }
    if (existing.companyId !== company.id) {
      throw new ForbiddenException('Bạn không có quyền cập nhật tin tuyển dụng của doanh nghiệp khác');
    }

    const now = new Date();
    await this.db
      .update(jobPosts)
      .set({
        lastHiringConfirmedAt: now,
        updatedAt: now,
      })
      .where(eq(jobPosts.id, jobId));

    await this.bumpCacheVersions('jobs:v');

    const [row] = await this.db
      .select({ job: jobPosts, company: companies, vessel: vessels })
      .from(jobPosts)
      .innerJoin(companies, eq(jobPosts.companyId, companies.id))
      .leftJoin(vessels, eq(jobPosts.vesselId, vessels.id))
      .where(eq(jobPosts.id, jobId))
      .limit(1);

    const [dto] = await this.hydrateJobsFromRows([row!], false);
    return dto!;
  }

  async duplicateEmployerJob(
    user: JwtUserPayload,
    jobId: string,
  ): Promise<MaritimeJobListingDto> {
    if (!isValidUuid(jobId)) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    }

    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertCanWriteCompany(memberRole);

    const [existing] = await this.db
      .select()
      .from(jobPosts)
      .where(eq(jobPosts.id, jobId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    }
    if (existing.companyId !== company.id) {
      throw new ForbiddenException('Bạn không có quyền nhân bản tin của doanh nghiệp khác');
    }

    const reqCerts = await this.db
      .select({ certTypeCode: jobRequiredCerts.certTypeCode })
      .from(jobRequiredCerts)
      .where(eq(jobRequiredCerts.jobId, jobId));

    const targetStatus: 'ACTIVE' | 'PENDING_KYC' =
      company.verifyStatus === 'VERIFIED' ? 'ACTIVE' : 'PENDING_KYC';

    const newJobId = await this.db.transaction(async (tx) => {
      if (targetStatus === 'ACTIVE') {
        await this.assertActiveJobQuotaAvailable(tx, company.id);
      }
      if (existing.isUrgent) {
        await this.consumeUrgentCreditOrThrow(tx, company.id);
      }

      const now = new Date();
      const [inserted] = await tx
        .insert(jobPosts)
        .values({
          companyId: company.id,
          vesselId: existing.vesselId,
          title: `${existing.title} (Bản sao)`,
          hideVesselName: existing.hideVesselName,
          rankCode: existing.rankCode,
          department: existing.department,
          vesselTypeCode: existing.vesselTypeCode,
          routeScope: existing.routeScope,
          routeLabelVi: existing.routeLabelVi,
          salaryMin: existing.salaryMin,
          salaryMax: existing.salaryMax,
          currency: existing.currency,
          wageUnit: existing.wageUnit,
          victuallingAllowanceText: existing.victuallingAllowanceText,
          victuallingMode: existing.victuallingMode,
          rejoiningBonusText: existing.rejoiningBonusText,
          joiningPortCode: existing.joiningPortCode,
          workCountryCode: existing.workCountryCode,
          workRegionCode: existing.workRegionCode,
          crewNationalityMode: existing.crewNationalityMode,
          estimatedSignOnDate: existing.estimatedSignOnDate,
          contractMonths: existing.contractMonths,
          contractToleranceText: existing.contractToleranceText,
          vacanciesCount: existing.vacanciesCount,
          minDwt: existing.minDwt,
          minEngineKw: existing.minEngineKw,
          minRankExperienceMonths: existing.minRankExperienceMonths,
          minVesselTypeExperienceMonths: existing.minVesselTypeExperienceMonths,
          maxAge: existing.maxAge,
          minMarlinsScore: existing.minMarlinsScore,
          visaRequirement: existing.visaRequirement,
          cargoGearOrEngineReqVi: existing.cargoGearOrEngineReqVi,
          onboardInternet: existing.onboardInternet,
          acceptsNewOrCadet: existing.acceptsNewOrCadet,
          acceptsCadet: existing.acceptsCadet,
          acceptsFirstInRank: existing.acceptsFirstInRank,
          lastHiringConfirmedAt: now,
          englishRequirementVi: existing.englishRequirementVi,
          isUrgent: existing.isUrgent,
          highlightsVi: existing.highlightsVi,
          description: existing.description,
          welfareVi: existing.welfareVi,
          appliedCount: 0,
          status: targetStatus,
        })
        .returning({ id: jobPosts.id });

      if (reqCerts.length > 0) {
        await tx.insert(jobRequiredCerts).values(
          reqCerts.map((c) => ({
            jobId: inserted!.id,
            certTypeCode: c.certTypeCode,
            isMandatory: true,
          })),
        );
      }

      return inserted!.id;
    });

    await this.bumpCacheVersions('jobs:v');

    if (targetStatus === 'ACTIVE') {
      void this.workers?.enqueueJobAlertMatch(newJobId);
    }

    const [row] = await this.db
      .select({ job: jobPosts, company: companies, vessel: vessels })
      .from(jobPosts)
      .innerJoin(companies, eq(jobPosts.companyId, companies.id))
      .leftJoin(vessels, eq(jobPosts.vesselId, vessels.id))
      .where(eq(jobPosts.id, newJobId))
      .limit(1);

    const [dto] = await this.hydrateJobsFromRows([row!], false);
    return dto!;
  }

  async listFleet(user: JwtUserPayload, requestedCompanyId?: string): Promise<VesselSpecDto[]> {
    const { company } = await this.resolveEmployerContext(user.sub);

    if (requestedCompanyId && requestedCompanyId !== 'ALL' && requestedCompanyId !== company.id) {
      throw new ForbiddenException('Bạn không có quyền xem đội tàu của doanh nghiệp khác');
    }

    const rows = await this.db
      .select()
      .from(vessels)
      .where(eq(vessels.companyId, company.id))
      .orderBy(desc(vessels.createdAt));

    return rows.map((v) => this.mapVesselRowToDto(v));
  }

  async addFleetVessel(
    user: JwtUserPayload,
    input: CreateFleetVesselInput,
  ): Promise<VesselSpecDto> {
    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertCanWriteCompany(memberRole);

    if (input.companyId && input.companyId !== company.id) {
      throw new ForbiddenException('Bạn không có quyền thêm tàu cho doanh nghiệp khác');
    }

    const [inserted] = await this.db
      .insert(vessels)
      .values({
        companyId: company.id,
        name: input.name.toUpperCase(),
        vesselTypeCode: input.vesselTypeCode,
        routeScope: input.routeScope,
        imoOrVrNumber: input.imoOrVrNumber.toUpperCase(),
        flagState: input.flagState,
        dwt: input.dwt,
        grt: input.grt || Math.round(input.dwt * 0.62),
        engineKw: input.engineKw,
        mainEngineMake: input.mainEngineMake,
        buildYear: input.buildYear,
      })
      .returning();

    await this.bumpCacheVersions('companies:v', 'jobs:v');
    return this.mapVesselRowToDto(inserted!);
  }

  async updateFleetVessel(
    user: JwtUserPayload,
    vesselId: string,
    input: UpdateFleetVesselInput,
  ): Promise<VesselSpecDto> {
    if (!isValidUuid(vesselId)) {
      throw new NotFoundException('Không tìm thấy tàu trong đội tàu');
    }

    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertCanWriteCompany(memberRole);

    const [existing] = await this.db
      .select()
      .from(vessels)
      .where(eq(vessels.id, vesselId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy tàu trong đội tàu');
    }
    if (existing.companyId !== company.id) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa tàu của doanh nghiệp khác');
    }

    const [updated] = await this.db
      .update(vessels)
      .set({
        ...(input.name !== undefined ? { name: input.name.toUpperCase() } : {}),
        ...(input.vesselTypeCode !== undefined ? { vesselTypeCode: input.vesselTypeCode } : {}),
        ...(input.routeScope !== undefined ? { routeScope: input.routeScope } : {}),
        ...(input.imoOrVrNumber !== undefined
          ? { imoOrVrNumber: input.imoOrVrNumber.toUpperCase() }
          : {}),
        ...(input.flagState !== undefined ? { flagState: input.flagState } : {}),
        ...(input.dwt !== undefined ? { dwt: input.dwt } : {}),
        ...(input.grt !== undefined ? { grt: input.grt } : {}),
        ...(input.engineKw !== undefined ? { engineKw: input.engineKw } : {}),
        ...(input.mainEngineMake !== undefined ? { mainEngineMake: input.mainEngineMake } : {}),
        ...(input.buildYear !== undefined ? { buildYear: input.buildYear } : {}),
      })
      .where(eq(vessels.id, vesselId))
      .returning();

    await this.bumpCacheVersions('jobs:v');
    return this.mapVesselRowToDto(updated ?? existing);
  }

  async deleteFleetVessel(
    user: JwtUserPayload,
    vesselId: string,
  ): Promise<{ deleted: true; id: string }> {
    if (!isValidUuid(vesselId)) {
      throw new NotFoundException('Không tìm thấy tàu trong đội tàu');
    }

    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertCanWriteCompany(memberRole);

    const [existing] = await this.db
      .select()
      .from(vessels)
      .where(eq(vessels.id, vesselId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy tàu trong đội tàu');
    }
    if (existing.companyId !== company.id) {
      throw new ForbiddenException('Bạn không có quyền xóa tàu của doanh nghiệp khác');
    }

    const [referencingActiveJob] = await this.db
      .select({ id: jobPosts.id })
      .from(jobPosts)
      .where(
        and(
          eq(jobPosts.vesselId, vesselId),
          inArray(jobPosts.status, ['ACTIVE', 'PENDING_KYC']),
        ),
      )
      .limit(1);

    if (referencingActiveJob) {
      throw new ConflictException(
        'Tàu đang được gắn với tin tuyển dụng đang hoạt động hoặc chờ duyệt KYC. Vui lòng đóng tin trước khi xóa tàu.',
      );
    }

    await this.db.delete(vessels).where(eq(vessels.id, vesselId));
    await this.bumpCacheVersions('companies:v', 'jobs:v');

    return { deleted: true, id: vesselId };
  }

  async listCompanyMembers(user: JwtUserPayload): Promise<CompanyMemberDto[]> {
    const { company } = await this.resolveEmployerContext(user.sub);

    const rows = await this.db
      .select({
        id: companyMembers.id,
        companyId: companyMembers.companyId,
        userId: companyMembers.userId,
        memberRole: companyMembers.memberRole,
        createdAt: companyMembers.createdAt,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
      })
      .from(companyMembers)
      .innerJoin(users, eq(companyMembers.userId, users.id))
      .where(eq(companyMembers.companyId, company.id))
      .orderBy(asc(companyMembers.createdAt));

    return rows.map((r) => ({
      id: r.id,
      companyId: r.companyId,
      userId: r.userId,
      fullName: r.fullName,
      email: r.email,
      phone: r.phone ?? null,
      memberRole: r.memberRole as CompanyMemberRole,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async inviteCompanyMember(
    user: JwtUserPayload,
    input: InviteCompanyMemberInput,
  ): Promise<CompanyMemberDto> {
    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertIsCompanyOwner(memberRole);

    const emailLower = input.email.trim().toLowerCase();
    const [targetUser] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.email, emailLower), isNull(users.deletedAt)))
      .limit(1);

    if (!targetUser) {
      throw new NotFoundException('Không tìm thấy tài khoản nào đã đăng ký với email này');
    }

    if (targetUser.role !== 'EMPLOYER') {
      throw new ConflictException(
        'Chỉ tài khoản vai trò Nhà tuyển dụng (EMPLOYER) mới có thể tham gia phòng Crewing',
      );
    }

    const [existingMembership] = await this.db
      .select()
      .from(companyMembers)
      .where(eq(companyMembers.userId, targetUser.id))
      .limit(1);

    if (existingMembership) {
      if (existingMembership.companyId === company.id) {
        throw new ConflictException('Tài khoản này đã là thành viên của doanh nghiệp');
      }
      throw new ConflictException('Tài khoản này hiện thuộc một doanh nghiệp khác');
    }

    const [inserted] = await this.db
      .insert(companyMembers)
      .values({
        companyId: company.id,
        userId: targetUser.id,
        memberRole: input.memberRole,
      })
      .returning();

    return {
      id: inserted!.id,
      companyId: company.id,
      userId: targetUser.id,
      fullName: targetUser.fullName,
      email: targetUser.email,
      phone: targetUser.phone ?? null,
      memberRole: inserted!.memberRole as CompanyMemberRole,
      createdAt: inserted!.createdAt.toISOString(),
    };
  }

  async updateCompanyMemberRole(
    user: JwtUserPayload,
    memberId: string,
    nextRole: CompanyMemberRole,
  ): Promise<CompanyMemberDto> {
    if (!isValidUuid(memberId)) {
      throw new NotFoundException('Không tìm thấy thành viên này');
    }

    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertIsCompanyOwner(memberRole);

    const [existing] = await this.db
      .select({
        member: companyMembers,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
      })
      .from(companyMembers)
      .innerJoin(users, eq(companyMembers.userId, users.id))
      .where(eq(companyMembers.id, memberId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy thành viên này');
    }
    if (existing.member.companyId !== company.id) {
      throw new ForbiddenException('Thành viên này không thuộc doanh nghiệp của bạn');
    }

    if (existing.member.memberRole === 'OWNER' && nextRole !== 'OWNER') {
      const owners = await this.db
        .select({ id: companyMembers.id })
        .from(companyMembers)
        .where(
          and(
            eq(companyMembers.companyId, company.id),
            eq(companyMembers.memberRole, 'OWNER'),
          ),
        );
      if (owners.length <= 1) {
        throw new ConflictException('Doanh nghiệp phải có ít nhất một OWNER');
      }
    }

    const [updated] = await this.db
      .update(companyMembers)
      .set({ memberRole: nextRole })
      .where(eq(companyMembers.id, memberId))
      .returning();

    return {
      id: existing.member.id,
      companyId: existing.member.companyId,
      userId: existing.member.userId,
      fullName: existing.fullName,
      email: existing.email,
      phone: existing.phone ?? null,
      memberRole: (updated?.memberRole ?? nextRole) as CompanyMemberRole,
      createdAt: existing.member.createdAt.toISOString(),
    };
  }

  async removeCompanyMember(
    user: JwtUserPayload,
    memberId: string,
  ): Promise<{ deleted: true; id: string }> {
    if (!isValidUuid(memberId)) {
      throw new NotFoundException('Không tìm thấy thành viên này');
    }

    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertIsCompanyOwner(memberRole);

    const [existing] = await this.db
      .select()
      .from(companyMembers)
      .where(eq(companyMembers.id, memberId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy thành viên này');
    }
    if (existing.companyId !== company.id) {
      throw new ForbiddenException('Thành viên này không thuộc doanh nghiệp của bạn');
    }

    if (existing.memberRole === 'OWNER') {
      const owners = await this.db
        .select({ id: companyMembers.id })
        .from(companyMembers)
        .where(
          and(
            eq(companyMembers.companyId, company.id),
            eq(companyMembers.memberRole, 'OWNER'),
          ),
        );
      if (owners.length <= 1) {
        throw new ConflictException('Không thể xóa OWNER cuối cùng của doanh nghiệp');
      }
    }

    await this.db.delete(companyMembers).where(eq(companyMembers.id, memberId));
    return { deleted: true, id: memberId };
  }

  async getEmployerQuota(user: JwtUserPayload): Promise<QuotaLedgerDto> {
    const { company } = await this.resolveEmployerContext(user.sub);
    const ledger = await this.ensureQuotaLedger(this.db, company.id);
    const [activeRow] = await this.db
      .select({ total: count() })
      .from(jobPosts)
      .where(and(eq(jobPosts.companyId, company.id), eq(jobPosts.status, 'ACTIVE')));

    return {
      companyId: ledger.companyId,
      planCode: ledger.planCode,
      activeJobPostQuota: ledger.activeJobPostQuota,
      cvUnlockCredits: ledger.cvUnlockCredits,
      urgentPostCredits: ledger.urgentPostCredits,
      activeJobsUsed: Number(activeRow?.total ?? 0),
      updatedAt: ledger.updatedAt.toISOString(),
    };
  }

  // =========================================================================
  // 3. Talents Pool, Job Invitations & CV Unlock (R1)
  // =========================================================================

  async listTalents(
    user: JwtUserPayload,
    filters?: {
      department?: string;
      rankCode?: string;
      q?: string;
      country?: string;
    },
  ): Promise<SeafarerTalentDto[]> {
    const conditions: SQL[] = [eq(seafarerTalents.isAvailable, true)];

    if (filters?.department && filters.department !== 'ALL') {
      conditions.push(eq(seafarerTalents.department, filters.department));
    }
    if (filters?.rankCode && filters.rankCode !== 'ALL') {
      conditions.push(eq(seafarerTalents.rankCode, filters.rankCode));
    }
    if (filters?.country && filters.country !== 'ALL') {
      const targetCountry = filters.country.toUpperCase();
      conditions.push(
        sql`CAST(${seafarerTalents.preferredCountries} AS text) ILIKE ${`%"${escapeLike(targetCountry)}"%`}`,
      );
    }

    const qTrim = filters?.q?.trim();
    if (qTrim) {
      const qLower = qTrim.toLowerCase();
      const pattern = `%${escapeLike(qTrim)}%`;
      const matchingRankCodes = MARITIME_RANKS.filter(
        (r) =>
          r.code.toLowerCase().includes(qLower) ||
          r.shortCode.toLowerCase().includes(qLower) ||
          SUPPORTED_LANGUAGES.some((l) =>
            getRankName(r.code, l.code).toLowerCase().includes(qLower),
          ),
      ).map((r) => r.code);

      const qClauses: SQL[] = [
        ilike(seafarerTalents.fullName, pattern),
        ilike(seafarerTalents.certificateGradeVi, pattern),
        ilike(seafarerTalents.homeCityVi, pattern),
        ilike(seafarerTalents.englishLevelVi, pattern),
        sql`CAST(${seafarerTalents.verifiedCertCodes} AS text) ILIKE ${pattern}`,
        sql`CAST(${seafarerTalents.preferredCountries} AS text) ILIKE ${pattern}`,
      ];
      if (matchingRankCodes.length > 0) {
        qClauses.push(inArray(seafarerTalents.rankCode, matchingRankCodes));
      }
      conditions.push(or(...qClauses)!);
    }

    const rows = await this.db
      .select({
        talent: seafarerTalents,
        userPhone: users.phone,
        userEmail: users.email,
        seamanBookNumber: seafarerProfiles.seamanBookNumber,
        passportNumber: seafarerProfiles.passportNumber,
      })
      .from(seafarerTalents)
      .leftJoin(users, eq(seafarerTalents.userId, users.id))
      .leftJoin(seafarerProfiles, eq(seafarerTalents.userId, seafarerProfiles.userId))
      .where(and(...conditions))
      .orderBy(desc(seafarerTalents.updatedAt));

    const unlockedUserIds = new Set<string>();
    if (user.role === 'EMPLOYER') {
      const { company } = await this.resolveEmployerContext(user.sub);
      const seafarerIds = rows
        .map((r) => r.talent.userId)
        .filter((id): id is string => Boolean(id));

      if (seafarerIds.length > 0) {
        const [unlockRows, acceptedInviteRows, companyAppRows] = await Promise.all([
          this.db
            .select({ seafarerUserId: cvUnlocks.seafarerUserId })
            .from(cvUnlocks)
            .where(
              and(
                eq(cvUnlocks.companyId, company.id),
                inArray(cvUnlocks.seafarerUserId, seafarerIds),
              ),
            ),
          this.db
            .select({ seafarerUserId: jobInvitations.seafarerUserId })
            .from(jobInvitations)
            .where(
              and(
                eq(jobInvitations.companyId, company.id),
                eq(jobInvitations.status, 'ACCEPTED'),
                inArray(jobInvitations.seafarerUserId, seafarerIds),
              ),
            ),
          this.db
            .select({ seafarerId: applications.seafarerId })
            .from(applications)
            .innerJoin(jobPosts, eq(applications.jobId, jobPosts.id))
            .where(
              and(
                eq(jobPosts.companyId, company.id),
                ne(applications.stage, 'WITHDRAWN'),
                inArray(applications.seafarerId, seafarerIds),
              ),
            ),
        ]);

        for (const r of unlockRows) unlockedUserIds.add(r.seafarerUserId);
        for (const r of acceptedInviteRows) unlockedUserIds.add(r.seafarerUserId);
        for (const r of companyAppRows) unlockedUserIds.add(r.seafarerId);
      }
    }

    return rows.map((r) => {
      const isContactUnlocked = Boolean(
        r.talent.userId && unlockedUserIds.has(r.talent.userId),
      );
      return this.mapTalentRowToDto(r.talent, {
        isContactUnlocked,
        contactPhone: isContactUnlocked ? (r.userPhone ?? null) : null,
        contactEmail: isContactUnlocked ? (r.userEmail ?? null) : null,
        seamanBookMasked: maskDocumentNumber(r.seamanBookNumber, 4),
        passportMasked: maskDocumentNumber(r.passportNumber, 4),
      });
    });
  }

  async upsertTalentProfile(
    user: JwtUserPayload,
    input: UpsertTalentProfileInput,
  ): Promise<SeafarerTalentDto> {
    const rankInfo = this.rankByCode.get(input.rankCode);
    const department = rankInfo?.department ?? 'DECK';
    const preferredCountries = input.preferredCountries ?? ['VN', 'SG', 'JP', 'KR'];
    const now = new Date();

    const [seaAgg, verifiedCerts, defaultCvRows, userRow, profileRow] = await Promise.all([
      this.db
        .select({
          totalMonths: sql<number>`coalesce(sum(greatest(${seaServiceLogs.monthsServed}, 0)), 0)::int`,
        })
        .from(seaServiceLogs)
        .where(eq(seaServiceLogs.seafarerId, user.sub)),
      this.db
        .select({ certTypeCode: seafarerCertificates.certTypeCode })
        .from(seafarerCertificates)
        .where(
          and(
            eq(seafarerCertificates.seafarerId, user.sub),
            eq(seafarerCertificates.verifyStatus, 'VERIFIED'),
          ),
        ),
      this.db
        .select({ id: seafarerCvs.id })
        .from(seafarerCvs)
        .where(eq(seafarerCvs.seafarerId, user.sub))
        .orderBy(desc(seafarerCvs.isDefaultForApply), desc(seafarerCvs.updatedAt))
        .limit(1),
      this.db
        .select({ phone: users.phone, email: users.email })
        .from(users)
        .where(eq(users.id, user.sub))
        .limit(1),
      this.db
        .select({
          seamanBookNumber: seafarerProfiles.seamanBookNumber,
          passportNumber: seafarerProfiles.passportNumber,
        })
        .from(seafarerProfiles)
        .where(eq(seafarerProfiles.userId, user.sub))
        .limit(1),
    ]);

    const derivedTotalSeaMonths = Number(seaAgg[0]?.totalMonths ?? 0);
    const derivedVerifiedCertCodes = Array.from(
      new Set(verifiedCerts.map((c) => c.certTypeCode)),
    );
    const defaultCvId = defaultCvRows[0]?.id ?? null;

    const [row] = await this.db
      .insert(seafarerTalents)
      .values({
        userId: user.sub,
        fullName: input.fullName.trim(),
        rankCode: input.rankCode,
        department,
        certificateGradeVi: input.certificateGradeVi,
        totalSeaMonths: derivedTotalSeaMonths,
        preferredVesselTypes: input.preferredVesselTypes,
        preferredRoute: input.preferredRoute,
        isAvailable: input.isAvailable,
        readyToJoinDate: input.readyToJoinDate,
        expectedSalaryMin: input.expectedSalaryMin,
        expectedCurrency: input.expectedCurrency,
        verifiedCertCodes: derivedVerifiedCertCodes,
        homeCityVi: input.homeCityVi,
        englishLevelVi: input.englishLevelVi,
        preferredCountries,
        defaultCvId,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: seafarerTalents.userId,
        set: {
          fullName: input.fullName.trim(),
          rankCode: input.rankCode,
          department,
          certificateGradeVi: input.certificateGradeVi,
          totalSeaMonths: derivedTotalSeaMonths,
          preferredVesselTypes: input.preferredVesselTypes,
          preferredRoute: input.preferredRoute,
          isAvailable: input.isAvailable,
          readyToJoinDate: input.readyToJoinDate,
          expectedSalaryMin: input.expectedSalaryMin,
          expectedCurrency: input.expectedCurrency,
          verifiedCertCodes: derivedVerifiedCertCodes,
          homeCityVi: input.homeCityVi,
          englishLevelVi: input.englishLevelVi,
          preferredCountries,
          defaultCvId,
          updatedAt: now,
        },
      })
      .returning();

    await this.bumpCacheVersions('talents:v');

    return this.mapTalentRowToDto(row!, {
      isContactUnlocked: true,
      contactPhone: userRow[0]?.phone ?? null,
      contactEmail: userRow[0]?.email ?? null,
      seamanBookMasked: maskDocumentNumber(profileRow[0]?.seamanBookNumber, 4),
      passportMasked: maskDocumentNumber(profileRow[0]?.passportNumber, 4),
    });
  }

  async inviteTalentToJob(
    user: JwtUserPayload,
    talentId: string,
    input: CreateJobInvitationInput,
  ): Promise<JobInvitationDto> {
    if (!isValidUuid(talentId)) {
      throw new NotFoundException('Không tìm thấy hồ sơ thuyền viên');
    }

    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertCanWriteCompany(memberRole);

    const [talent] = await this.db
      .select()
      .from(seafarerTalents)
      .where(eq(seafarerTalents.id, talentId))
      .limit(1);

    if (!talent) {
      throw new NotFoundException('Không tìm thấy hồ sơ thuyền viên');
    }
    if (!talent.userId) {
      throw new HttpException(
        'Hồ sơ thuyền viên này chưa liên kết tài khoản người dùng hoạt động',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    const [job] = await this.db
      .select()
      .from(jobPosts)
      .where(eq(jobPosts.id, input.jobId))
      .limit(1);

    if (!job) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    }
    if (job.companyId !== company.id) {
      throw new ForbiddenException('Bạn không thể gửi lời mời từ tin tuyển dụng của doanh nghiệp khác');
    }
    if (job.status !== 'ACTIVE') {
      throw new BadRequestException('Chỉ được mời ứng viên vào tin tuyển dụng đang hoạt động (ACTIVE)');
    }

    const [existingApp] = await this.db
      .select({ id: applications.id, stage: applications.stage })
      .from(applications)
      .where(
        and(
          eq(applications.jobId, job.id),
          eq(applications.seafarerId, talent.userId),
        ),
      )
      .limit(1);

    if (existingApp && existingApp.stage !== 'WITHDRAWN') {
      throw new ConflictException('Thuyền viên này đã có đơn ứng tuyển hoạt động cho tin tuyển dụng này');
    }

    const [existingInvite] = await this.db
      .select()
      .from(jobInvitations)
      .where(
        and(
          eq(jobInvitations.jobId, job.id),
          eq(jobInvitations.seafarerUserId, talent.userId),
        ),
      )
      .limit(1);

    if (
      existingInvite &&
      (existingInvite.status === 'PENDING' || existingInvite.status === 'ACCEPTED')
    ) {
      throw new ConflictException('Đã gửi lời mời ứng tuyển cho thuyền viên này ở tin tuyển dụng này');
    }

    let savedInvite: typeof jobInvitations.$inferSelect;
    if (existingInvite) {
      const [updated] = await this.db
        .update(jobInvitations)
        .set({
          companyId: company.id,
          talentId: talent.id,
          invitedByUserId: user.sub,
          message: input.message?.trim() || null,
          status: 'PENDING',
          applicationId: null,
          respondedAt: null,
          createdAt: new Date(),
        })
        .where(eq(jobInvitations.id, existingInvite.id))
        .returning();
      savedInvite = updated!;
    } else {
      const [inserted] = await this.db
        .insert(jobInvitations)
        .values({
          jobId: job.id,
          companyId: company.id,
          talentId: talent.id,
          seafarerUserId: talent.userId,
          invitedByUserId: user.sub,
          message: input.message?.trim() || null,
          status: 'PENDING',
        })
        .returning();
      savedInvite = inserted!;
    }

    const [seafarerUser] = await this.db
      .select({ email: users.email, phone: users.phone })
      .from(users)
      .where(eq(users.id, talent.userId))
      .limit(1);

    await this.notifications.createAndDispatch({
      userId: talent.userId,
      type: 'JOB_INVITATION',
      titleVi: `Lời mời nhận tàu từ ${company.name}`,
      titleEn: `Job Invitation from ${company.name}`,
      bodyVi: `${company.name} mời bạn ứng tuyển vị trí ${job.title}.`,
      bodyEn: `${company.name} invited you to apply for ${job.title}.`,
      dataJson: {
        invitationId: savedInvite.id,
        jobId: job.id,
        companyId: company.id,
      },
      email: seafarerUser?.email,
      phone: seafarerUser?.phone,
      sendEmail: true,
    });

    return this.mapInvitationRowToDto(savedInvite, job, company, talent.fullName);
  }

  async unlockTalentProfile(
    user: JwtUserPayload,
    talentId: string,
  ): Promise<TalentUnlockResponseDto> {
    if (!isValidUuid(talentId)) {
      throw new NotFoundException('Không tìm thấy hồ sơ thuyền viên');
    }

    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertCanWriteCompany(memberRole);

    if (company.verifyStatus !== 'VERIFIED') {
      throw new ForbiddenException(
        'Doanh nghiệp cần được xác thực KYC (VERIFIED) mới được sử dụng lượt mở khóa hồ sơ thuyền viên',
      );
    }

    const [talent] = await this.db
      .select()
      .from(seafarerTalents)
      .where(eq(seafarerTalents.id, talentId))
      .limit(1);

    if (!talent) {
      throw new NotFoundException('Không tìm thấy hồ sơ thuyền viên');
    }
    if (!talent.userId) {
      throw new HttpException(
        'Hồ sơ thuyền viên này chưa liên kết tài khoản người dùng hoạt động',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    const seafarerUserId = talent.userId;

    const txResult = await this.db.transaction(async (tx) => {
      const ledger = await this.ensureQuotaLedger(tx, company.id);

      const [existingUnlock] = await tx
        .select()
        .from(cvUnlocks)
        .where(
          and(
            eq(cvUnlocks.companyId, company.id),
            eq(cvUnlocks.seafarerUserId, seafarerUserId),
          ),
        )
        .limit(1);

      if (existingUnlock) {
        return {
          alreadyUnlocked: true,
          creditsRemaining: ledger.cvUnlockCredits,
        };
      }

      const decremented = await tx
        .update(quotaLedgers)
        .set({
          cvUnlockCredits: sql`${quotaLedgers.cvUnlockCredits} - 1`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(quotaLedgers.companyId, company.id),
            gt(quotaLedgers.cvUnlockCredits, 0),
          ),
        )
        .returning({ cvUnlockCredits: quotaLedgers.cvUnlockCredits });

      if (decremented.length === 0) {
        throw new HttpException(
          'Đã hết lượt mở khóa hồ sơ (cvUnlockCredits = 0). Vui lòng nâng cấp gói hoặc liên hệ Admin.',
          HttpStatus.PAYMENT_REQUIRED,
        );
      }

      await tx.insert(cvUnlocks).values({
        companyId: company.id,
        seafarerUserId,
        unlockedByUserId: user.sub,
        creditsSpent: 1,
      });

      const expiresAt = new Date(Date.now() + 30 * 86_400_000);
      await tx.insert(documentAccessGrants).values({
        seafarerId: seafarerUserId,
        companyId: company.id,
        grantedVia: 'CV_UNLOCK',
        expiresAt,
      });

      return {
        alreadyUnlocked: false,
        creditsRemaining: decremented[0]!.cvUnlockCredits,
      };
    });

    const [userRow, profileRow, cvRows] = await Promise.all([
      this.db
        .select({ phone: users.phone, email: users.email })
        .from(users)
        .where(eq(users.id, seafarerUserId))
        .limit(1),
      this.db
        .select({
          seamanBookNumber: seafarerProfiles.seamanBookNumber,
          passportNumber: seafarerProfiles.passportNumber,
        })
        .from(seafarerProfiles)
        .where(eq(seafarerProfiles.userId, seafarerUserId))
        .limit(1),
      this.db
        .select()
        .from(seafarerCvs)
        .where(eq(seafarerCvs.seafarerId, seafarerUserId))
        .orderBy(desc(seafarerCvs.isDefaultForApply), desc(seafarerCvs.updatedAt))
        .limit(1),
    ]);

    const defaultCvRow = cvRows[0] ?? null;
    const defaultCv: SeafarerCvDocument | null = defaultCvRow
      ? {
          ...defaultCvRow.cvDataJson,
          id: defaultCvRow.id,
          cvTitle: defaultCvRow.cvTitle,
          isDefaultForApply: defaultCvRow.isDefaultForApply,
          version: defaultCvRow.version,
          updatedAt: defaultCvRow.updatedAt.toISOString(),
        }
      : null;

    return {
      talentId: talent.id,
      seafarerUserId,
      alreadyUnlocked: txResult.alreadyUnlocked,
      creditsRemaining: txResult.creditsRemaining,
      contactPhone: userRow[0]?.phone ?? null,
      contactEmail: userRow[0]?.email ?? null,
      seamanBookNumber: profileRow[0]?.seamanBookNumber ?? null,
      passportNumber: profileRow[0]?.passportNumber ?? null,
      defaultCvId: defaultCvRow?.id ?? talent.defaultCvId ?? null,
      defaultCv,
    };
  }

  async listSeafarerInvitations(user: JwtUserPayload): Promise<JobInvitationDto[]> {
    const rows = await this.db
      .select({
        invitation: jobInvitations,
        job: jobPosts,
        company: companies,
      })
      .from(jobInvitations)
      .innerJoin(jobPosts, eq(jobInvitations.jobId, jobPosts.id))
      .innerJoin(companies, eq(jobInvitations.companyId, companies.id))
      .where(eq(jobInvitations.seafarerUserId, user.sub))
      .orderBy(desc(jobInvitations.createdAt));

    return rows.map((r) => this.mapInvitationRowToDto(r.invitation, r.job, r.company));
  }

  async respondToInvitation(
    user: JwtUserPayload,
    invitationId: string,
    input: RespondInvitationInput,
  ): Promise<{ invitation: JobInvitationDto; application: JobApplicationDto | null }> {
    if (!isValidUuid(invitationId)) {
      throw new NotFoundException('Không tìm thấy lời mời nhận tàu');
    }

    const [row] = await this.db
      .select({
        invitation: jobInvitations,
        job: jobPosts,
        company: companies,
      })
      .from(jobInvitations)
      .innerJoin(jobPosts, eq(jobInvitations.jobId, jobPosts.id))
      .innerJoin(companies, eq(jobInvitations.companyId, companies.id))
      .where(eq(jobInvitations.id, invitationId))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Không tìm thấy lời mời nhận tàu');
    }
    if (row.invitation.seafarerUserId !== user.sub) {
      throw new ForbiddenException('Bạn không có quyền phản hồi lời mời của thuyền viên khác');
    }
    if (row.invitation.status !== 'PENDING') {
      throw new ConflictException('Lời mời này đã được phản hồi trước đó');
    }

    const now = new Date();

    if (input.action === 'DECLINE') {
      const [updated] = await this.db
        .update(jobInvitations)
        .set({ status: 'DECLINED', respondedAt: now })
        .where(eq(jobInvitations.id, invitationId))
        .returning();

      await this.notifications.createAndDispatch({
        userId: row.invitation.invitedByUserId,
        type: 'JOB_INVITATION',
        titleVi: 'Thuyền viên đã từ chối lời mời nhận tàu',
        titleEn: 'Seafarer declined your job invitation',
        bodyVi: `Thuyền viên đã từ chối lời mời cho vị trí ${row.job.title}.`,
        bodyEn: `The seafarer declined the invitation for ${row.job.title}.`,
        dataJson: {
          invitationId,
          jobId: row.job.id,
        },
      });

      return {
        invitation: this.mapInvitationRowToDto(updated!, row.job, row.company),
        application: null,
      };
    }

    // ACCEPT -> Create/promote application at SHORTLISTED, grant doc access, unify chat thread
    const [seafarerUserRow, profileRow, defaultCvRows, reqCerts, dbCerts, dbSeaLogs] =
      await Promise.all([
        this.db.select().from(users).where(eq(users.id, user.sub)).limit(1),
        this.db
          .select()
          .from(seafarerProfiles)
          .where(eq(seafarerProfiles.userId, user.sub))
          .limit(1),
        this.db
          .select()
          .from(seafarerCvs)
          .where(eq(seafarerCvs.seafarerId, user.sub))
          .orderBy(desc(seafarerCvs.isDefaultForApply), desc(seafarerCvs.updatedAt))
          .limit(1),
        this.db
          .select({ certTypeCode: jobRequiredCerts.certTypeCode })
          .from(jobRequiredCerts)
          .where(eq(jobRequiredCerts.jobId, row.job.id)),
        this.db
          .select()
          .from(seafarerCertificates)
          .where(eq(seafarerCertificates.seafarerId, user.sub)),
        this.db
          .select()
          .from(seaServiceLogs)
          .where(eq(seaServiceLogs.seafarerId, user.sub)),
      ]);

    const seafarerUser = seafarerUserRow[0]!;
    const profile = profileRow[0];
    const defaultCv = defaultCvRows[0] ?? null;

    const totalSeaMonths = dbSeaLogs.reduce(
      (sum, s) => sum + Math.max(0, Number(s.monthsServed ?? 0)),
      0,
    );
    const verifiedCertCodesAtApply = Array.from(
      new Set(
        dbCerts
          .filter((c) => c.verifyStatus === 'VERIFIED')
          .map((c) => c.certTypeCode),
      ),
    );
    const selfDeclaredCertCodesAtApply = Array.from(
      new Set(
        dbCerts
          .filter(
            (c) =>
              (c.verifyStatus === 'PENDING' || c.verifyStatus === 'UNVERIFIED') &&
              !verifiedCertCodesAtApply.includes(c.certTypeCode),
          )
          .map((c) => c.certTypeCode),
      ),
    );

    const matchCertificates = dbCerts
      .filter((c) => c.verifyStatus !== 'REJECTED')
      .map((c) => ({
        certTypeCode: c.certTypeCode,
        expiryDate: c.expiryDate ? String(c.expiryDate).slice(0, 10) : null,
      }));

    const matchResult = calculateQualificationMatch(
      {
        rankCode: row.job.rankCode,
        vesselTypeCode: row.job.vesselTypeCode,
        minDwt: row.job.minDwt,
        minEngineKw: row.job.minEngineKw,
        minRankExperienceMonths: row.job.minRankExperienceMonths,
        minVesselTypeExperienceMonths: row.job.minVesselTypeExperienceMonths ?? 0,
        isUrgent: row.job.isUrgent,
        estimatedSignOnDate: row.job.estimatedSignOnDate
          ? String(row.job.estimatedSignOnDate).slice(0, 10)
          : null,
        requiredCertCodes: reqCerts.map((c) => c.certTypeCode),
      },
      {
        currentRankCode: profile?.currentRankCode ?? 'ABLE_SEAMAN',
        isAvailable: profile?.isAvailable ?? true,
        readyToJoinDate: profile?.readyToJoinDate
          ? String(profile.readyToJoinDate).slice(0, 10)
          : null,
        certificates: matchCertificates,
        seaServices: dbSeaLogs.map((s) => ({
          rankCode: s.rankCode,
          vesselTypeCode: s.vesselTypeCode,
          dwt: s.dwt,
          engineKw: s.engineKw,
          monthsServed: s.monthsServed,
        })),
      },
    );

    const sharePrivateDocs = input.sharePrivateDocs ?? true;

    const txResult = await this.db.transaction(async (tx) => {
      await tx
        .insert(seafarerProfiles)
        .values({
          userId: user.sub,
          currentRankCode: profile?.currentRankCode ?? 'ABLE_SEAMAN',
          isAvailable: true,
          preferredRoute: 'BOTH',
          expectedCurrency: 'VND',
        })
        .onConflictDoNothing();

      const [existingApp] = await tx
        .select()
        .from(applications)
        .where(
          and(
            eq(applications.jobId, row.job.id),
            eq(applications.seafarerId, user.sub),
          ),
        )
        .limit(1);

      let appRow: typeof applications.$inferSelect;
      if (existingApp) {
        const shouldIncrementApplied = existingApp.stage === 'WITHDRAWN';
        const [updatedApp] = await tx
          .update(applications)
          .set({
            candidateName: seafarerUser.fullName,
            candidateEmail: seafarerUser.email,
            candidatePhone: seafarerUser.phone ?? '',
            currentRankCode: profile?.currentRankCode ?? existingApp.currentRankCode,
            totalSeaMonths,
            readyToJoinDate: profile?.readyToJoinDate
              ? String(profile.readyToJoinDate).slice(0, 10)
              : existingApp.readyToJoinDate,
            matchScore: matchResult.totalScore,
            matchBreakdown: matchResult,
            matchResult,
            stage: 'SHORTLISTED',
            source: 'JOB_INVITATION',
            verifiedCertCodesAtApply,
            selfDeclaredCertCodesAtApply,
            sharePrivateDocs,
            homeCityVi: profile?.homeCityVi ?? existingApp.homeCityVi,
            seamanBookNumber: profile?.seamanBookNumber ?? existingApp.seamanBookNumber,
            certificateGradeVi: profile?.certificateGradeVi ?? existingApp.certificateGradeVi,
            englishLevelVi: profile?.englishLevelVi ?? existingApp.englishLevelVi,
            bio: profile?.bio ?? existingApp.bio,
            attachedCvId: defaultCv?.id ?? existingApp.attachedCvId,
            attachedCvTitle: defaultCv?.cvTitle ?? existingApp.attachedCvTitle,
            attachedCvJson: defaultCv?.cvDataJson ?? existingApp.attachedCvJson,
            coverNote: input.coverNote?.trim() || existingApp.coverNote,
            updatedAt: now,
          })
          .where(eq(applications.id, existingApp.id))
          .returning();
        appRow = updatedApp!;

        if (shouldIncrementApplied) {
          await tx
            .update(jobPosts)
            .set({ appliedCount: sql`${jobPosts.appliedCount} + 1`, updatedAt: now })
            .where(eq(jobPosts.id, row.job.id));
        }
      } else {
        const [insertedApp] = await tx
          .insert(applications)
          .values({
            jobId: row.job.id,
            seafarerId: user.sub,
            candidateName: seafarerUser.fullName,
            candidateEmail: seafarerUser.email,
            candidatePhone: seafarerUser.phone ?? '',
            currentRankCode: profile?.currentRankCode ?? 'ABLE_SEAMAN',
            totalSeaMonths,
            readyToJoinDate: profile?.readyToJoinDate
              ? String(profile.readyToJoinDate).slice(0, 10)
              : null,
            matchScore: matchResult.totalScore,
            matchBreakdown: matchResult,
            matchResult,
            stage: 'SHORTLISTED',
            source: 'JOB_INVITATION',
            verifiedCertCodesAtApply,
            selfDeclaredCertCodesAtApply,
            sharePrivateDocs,
            homeCityVi: profile?.homeCityVi ?? null,
            seamanBookNumber: profile?.seamanBookNumber ?? null,
            certificateGradeVi: profile?.certificateGradeVi ?? null,
            englishLevelVi: profile?.englishLevelVi ?? null,
            bio: profile?.bio ?? null,
            attachedCvId: defaultCv?.id ?? null,
            attachedCvTitle: defaultCv?.cvTitle ?? null,
            attachedCvJson: defaultCv?.cvDataJson ?? null,
            coverNote: input.coverNote?.trim() || null,
          })
          .returning();
        appRow = insertedApp!;

        await tx
          .update(jobPosts)
          .set({ appliedCount: sql`${jobPosts.appliedCount} + 1`, updatedAt: now })
          .where(eq(jobPosts.id, row.job.id));
      }

      await tx.insert(applicationStageEvents).values({
        applicationId: appRow.id,
        jobId: row.job.id,
        companyId: row.company.id,
        fromStage: null,
        toStage: 'SHORTLISTED',
        actorUserId: isValidUuid(user.sub) ? user.sub : null,
      });

      if (sharePrivateDocs) {
        await tx.insert(documentAccessGrants).values({
          seafarerId: user.sub,
          companyId: row.company.id,
          applicationId: appRow.id,
          grantedVia: 'JOB_INVITATION',
        });
      }

      const [updatedInvite] = await tx
        .update(jobInvitations)
        .set({
          status: 'ACCEPTED',
          applicationId: appRow.id,
          respondedAt: now,
        })
        .where(eq(jobInvitations.id, invitationId))
        .returning();

      // Attach applicationId onto existing invitation chat thread or create unified thread
      const [inviteThread] = await tx
        .select()
        .from(chatThreads)
        .where(eq(chatThreads.invitationId, invitationId))
        .limit(1);

      const [appThread] = await tx
        .select()
        .from(chatThreads)
        .where(eq(chatThreads.applicationId, appRow.id))
        .limit(1);

      if (inviteThread && !appThread) {
        await tx
          .update(chatThreads)
          .set({ applicationId: appRow.id })
          .where(eq(chatThreads.id, inviteThread.id));
      } else if (!inviteThread && !appThread) {
        await tx.insert(chatThreads).values({
          applicationId: appRow.id,
          invitationId,
          companyId: row.company.id,
          seafarerUserId: user.sub,
        });
      }

      return { updatedInvite: updatedInvite!, appRow };
    });

    await this.notifications.createAndDispatch({
      userId: row.invitation.invitedByUserId,
      type: 'JOB_INVITATION',
      titleVi: `${seafarerUser.fullName} đã chấp nhận lời mời nhận tàu`,
      titleEn: `${seafarerUser.fullName} accepted your job invitation`,
      bodyVi: `${seafarerUser.fullName} đã đồng ý ứng tuyển vị trí ${row.job.title} và chuyển thẳng sang bước Sơ loại (SHORTLISTED).`,
      bodyEn: `${seafarerUser.fullName} accepted the invitation for ${row.job.title} and moved to SHORTLISTED.`,
      dataJson: {
        invitationId,
        applicationId: txResult.appRow.id,
        jobId: row.job.id,
      },
      email: row.company.contactEmail,
      sendEmail: true,
    });

    const applicationDto = await this.getApplicationDetail(user, txResult.appRow.id);

    return {
      invitation: this.mapInvitationRowToDto(
        txResult.updatedInvite,
        row.job,
        row.company,
        seafarerUser.fullName,
      ),
      application: applicationDto,
    };
  }

  // =========================================================================
  // 4. Applications, Server Match, Interviews, Offers & SIGNED_ON (R1, R4)
  // =========================================================================

  async applyToJob(
    user: JwtUserPayload,
    jobId: string,
    input: ApplyToJobInput,
  ): Promise<JobApplicationDto> {
    if (!isValidUuid(jobId)) {
      throw new NotFoundException('Tin tuyển dụng không tồn tại hoặc đã đóng');
    }

    const [jobRow] = await this.db
      .select({
        job: jobPosts,
        company: companies,
      })
      .from(jobPosts)
      .innerJoin(companies, eq(jobPosts.companyId, companies.id))
      .where(and(eq(jobPosts.id, jobId), eq(jobPosts.status, 'ACTIVE')))
      .limit(1);

    if (!jobRow) {
      throw new NotFoundException('Tin tuyển dụng không tồn tại hoặc đã đóng');
    }

    const [reqCerts, dbCerts, dbSeaLogs, profileRows] = await Promise.all([
      this.db
        .select({ certTypeCode: jobRequiredCerts.certTypeCode })
        .from(jobRequiredCerts)
        .where(eq(jobRequiredCerts.jobId, jobId)),
      this.db
        .select()
        .from(seafarerCertificates)
        .where(eq(seafarerCertificates.seafarerId, user.sub)),
      this.db
        .select()
        .from(seaServiceLogs)
        .where(eq(seaServiceLogs.seafarerId, user.sub)),
      this.db
        .select()
        .from(seafarerProfiles)
        .where(eq(seafarerProfiles.userId, user.sub))
        .limit(1),
    ]);

    // Derive totalSeaMonths and seaServices strictly from DB seaServiceLogs (zero fake fabrication)
    const serverTotalSeaMonths = dbSeaLogs.reduce(
      (sum, s) => sum + Math.max(0, Number(s.monthsServed ?? 0)),
      0,
    );
    const serverSeaServices = dbSeaLogs.map((s) => ({
      rankCode: s.rankCode,
      vesselTypeCode: s.vesselTypeCode,
      dwt: s.dwt,
      engineKw: s.engineKw,
      monthsServed: s.monthsServed,
    }));

    // Separate VERIFIED vs Self-Declared certificates (excluding REJECTED)
    const rejectedCertCodes = new Set(
      dbCerts.filter((c) => c.verifyStatus === 'REJECTED').map((c) => c.certTypeCode),
    );
    const verifiedCertCodesAtApply = Array.from(
      new Set(
        dbCerts
          .filter((c) => c.verifyStatus === 'VERIFIED')
          .map((c) => c.certTypeCode),
      ),
    );
    const verifiedSet = new Set(verifiedCertCodesAtApply);

    const selfDeclaredSet = new Set<string>();
    const matchCertsMap = new Map<
      string,
      { certTypeCode: string; expiryDate?: string | null }
    >();

    for (const c of dbCerts) {
      if (c.verifyStatus === 'REJECTED') continue;
      if (!verifiedSet.has(c.certTypeCode)) {
        selfDeclaredSet.add(c.certTypeCode);
      }
      if (!matchCertsMap.has(c.certTypeCode) || c.verifyStatus === 'VERIFIED') {
        matchCertsMap.set(c.certTypeCode, {
          certTypeCode: c.certTypeCode,
          expiryDate: c.expiryDate ? String(c.expiryDate).slice(0, 10) : null,
        });
      }
    }

    for (const c of input.certificates) {
      if (rejectedCertCodes.has(c.certTypeCode)) continue;
      if (!verifiedSet.has(c.certTypeCode)) {
        selfDeclaredSet.add(c.certTypeCode);
      }
      if (!matchCertsMap.has(c.certTypeCode)) {
        matchCertsMap.set(c.certTypeCode, {
          certTypeCode: c.certTypeCode,
          expiryDate: c.expiryDate ?? null,
        });
      }
    }

    const profile = profileRows[0];
    const matchResult = calculateQualificationMatch(
      {
        rankCode: jobRow.job.rankCode,
        vesselTypeCode: jobRow.job.vesselTypeCode,
        minDwt: jobRow.job.minDwt,
        minEngineKw: jobRow.job.minEngineKw,
        minRankExperienceMonths: jobRow.job.minRankExperienceMonths,
        minVesselTypeExperienceMonths: jobRow.job.minVesselTypeExperienceMonths ?? 0,
        isUrgent: jobRow.job.isUrgent,
        estimatedSignOnDate: jobRow.job.estimatedSignOnDate
          ? String(jobRow.job.estimatedSignOnDate).slice(0, 10)
          : null,
        requiredCertCodes: reqCerts.map((c) => c.certTypeCode),
      },
      {
        currentRankCode: input.currentRankCode,
        isAvailable: profile?.isAvailable ?? true,
        readyToJoinDate: input.readyToJoinDate ?? null,
        certificates: Array.from(matchCertsMap.values()),
        seaServices: serverSeaServices,
      },
    );

    const attachedCvSnapshot =
      (input.attachedCvSnapshot as SeafarerCvDocument | null | undefined) ?? null;
    const now = new Date();

    let savedApp: typeof applications.$inferSelect;
    try {
      savedApp = await this.db.transaction(async (tx) => {
        const [prevApp] = await tx
          .select()
          .from(applications)
          .where(
            and(eq(applications.jobId, jobId), eq(applications.seafarerId, user.sub)),
          )
          .limit(1);

        if (prevApp && prevApp.stage !== 'WITHDRAWN') {
          throw new ConflictException(
            'Bạn đã nộp đơn cho vị trí này rồi. Vui lòng cập nhật đơn hiện có hoặc rút đơn trước khi nộp lại.',
          );
        }

        await tx
          .insert(seafarerProfiles)
          .values({
            userId: user.sub,
            currentRankCode: input.currentRankCode,
            isAvailable: true,
            preferredRoute: 'BOTH',
            expectedCurrency: 'VND',
          })
          .onConflictDoNothing();

        let appRow: typeof applications.$inferSelect;
        if (prevApp) {
          const [updated] = await tx
            .update(applications)
            .set({
              candidateName: input.candidateName,
              candidateEmail: user.email,
              candidatePhone: input.candidatePhone,
              currentRankCode: input.currentRankCode,
              totalSeaMonths: serverTotalSeaMonths,
              readyToJoinDate: input.readyToJoinDate ?? null,
              matchScore: matchResult.totalScore,
              matchBreakdown: matchResult,
              matchResult,
              stage: 'APPLIED',
              source: 'DIRECT_APPLY',
              verifiedCertCodesAtApply,
              selfDeclaredCertCodesAtApply: Array.from(selfDeclaredSet),
              sharePrivateDocs: input.sharePrivateDocs,
              homeCityVi: input.homeCityVi?.trim() || null,
              seamanBookNumber: input.seamanBookNumber?.trim() || null,
              certificateGradeVi: input.certificateGradeVi?.trim() || null,
              englishLevelVi: input.englishLevelVi?.trim() || null,
              bio: input.bio?.trim() || null,
              templateIdUsed: input.templateIdUsed?.trim() || null,
              attachedCvId: input.attachedCvId?.trim() || null,
              attachedCvTitle: input.attachedCvTitle?.trim() || null,
              coverNote: input.coverNote?.trim() || null,
              attachedCvJson: attachedCvSnapshot,
              updatedAt: now,
            })
            .where(eq(applications.id, prevApp.id))
            .returning();
          appRow = updated!;
        } else {
          const [inserted] = await tx
            .insert(applications)
            .values({
              jobId: jobRow.job.id,
              seafarerId: user.sub,
              candidateName: input.candidateName,
              candidateEmail: user.email,
              candidatePhone: input.candidatePhone,
              currentRankCode: input.currentRankCode,
              totalSeaMonths: serverTotalSeaMonths,
              readyToJoinDate: input.readyToJoinDate ?? null,
              matchScore: matchResult.totalScore,
              matchBreakdown: matchResult,
              matchResult,
              stage: 'APPLIED',
              source: 'DIRECT_APPLY',
              verifiedCertCodesAtApply,
              selfDeclaredCertCodesAtApply: Array.from(selfDeclaredSet),
              sharePrivateDocs: input.sharePrivateDocs,
              homeCityVi: input.homeCityVi?.trim() || null,
              seamanBookNumber: input.seamanBookNumber?.trim() || null,
              certificateGradeVi: input.certificateGradeVi?.trim() || null,
              englishLevelVi: input.englishLevelVi?.trim() || null,
              bio: input.bio?.trim() || null,
              templateIdUsed: input.templateIdUsed?.trim() || null,
              attachedCvId: input.attachedCvId?.trim() || null,
              attachedCvTitle: input.attachedCvTitle?.trim() || null,
              coverNote: input.coverNote?.trim() || null,
              attachedCvJson: attachedCvSnapshot,
            })
            .returning();
          appRow = inserted!;
        }

        await tx
          .update(jobPosts)
          .set({
            appliedCount: sql`${jobPosts.appliedCount} + 1`,
            updatedAt: now,
          })
          .where(eq(jobPosts.id, jobRow.job.id));

        await tx.insert(applicationStageEvents).values({
          applicationId: appRow.id,
          jobId: jobRow.job.id,
          companyId: jobRow.company.id,
          fromStage: prevApp ? 'WITHDRAWN' : null,
          toStage: 'APPLIED',
          actorUserId: isValidUuid(user.sub) ? user.sub : null,
        });

        if (input.sharePrivateDocs) {
          await tx.insert(documentAccessGrants).values({
            seafarerId: user.sub,
            companyId: jobRow.company.id,
            applicationId: appRow.id,
            grantedVia: 'JOB_APPLICATION',
          });
        }

        return appRow;
      });
    } catch (err) {
      if (isUniqueViolationError(err)) {
        throw new ConflictException(
          'Bạn đã nộp đơn cho vị trí này rồi. Vui lòng cập nhật đơn hiện có hoặc rút đơn trước khi nộp lại.',
        );
      }
      throw err;
    }

    // Notify company members (OWNER / RECRUITER)
    const companyAdmins = await this.db
      .select({ userId: companyMembers.userId, email: users.email })
      .from(companyMembers)
      .innerJoin(users, eq(companyMembers.userId, users.id))
      .where(
        and(
          eq(companyMembers.companyId, jobRow.company.id),
          inArray(companyMembers.memberRole, ['OWNER', 'RECRUITER']),
        ),
      );

    await Promise.allSettled(
      companyAdmins.map((m) =>
        this.notifications.createAndDispatch({
          userId: m.userId,
          type: 'APPLICATION_STAGE',
          titleVi: `Ứng viên mới: ${input.candidateName} (${matchResult.totalScore}% khớp)`,
          titleEn: `New applicant: ${input.candidateName} (${matchResult.totalScore}% match)`,
          bodyVi: `${input.candidateName} vừa ứng tuyển vị trí ${jobRow.job.title}.`,
          bodyEn: `${input.candidateName} applied for ${jobRow.job.title}.`,
          dataJson: {
            applicationId: savedApp.id,
            jobId: jobRow.job.id,
          },
          email: m.email,
        }),
      ),
    );

    return this.mapProjectedApplicationToDto(
      {
        ...savedApp,
        jobTitle: jobRow.job.title,
        jobRankCode: jobRow.job.rankCode,
        jobVesselTypeCode: jobRow.job.vesselTypeCode,
        jobSalaryMin: jobRow.job.salaryMin,
        jobSalaryMax: jobRow.job.salaryMax,
        jobCurrency: jobRow.job.currency,
        jobJoiningPortCode: jobRow.job.joiningPortCode,
        companyName: jobRow.company.name,
      },
      {
        attachedCvSnapshot: savedApp.attachedCvJson ?? null,
        unmaskSensitiveDocs: true,
      },
    );
  }

  async listApplications(
    user: JwtUserPayload,
    filter?: { jobId?: string },
  ): Promise<JobApplicationDto[]> {
    const conditions: SQL[] = [];
    if (user.role === 'SEAFARER') {
      conditions.push(eq(applications.seafarerId, user.sub));
    } else if (user.role === 'EMPLOYER') {
      const { company } = await this.resolveEmployerContext(user.sub);
      conditions.push(eq(jobPosts.companyId, company.id));
    } else {
      throw new ForbiddenException('Vai trò hiện tại không có quyền xem danh sách đơn ứng tuyển');
    }

    if (filter?.jobId && filter.jobId !== 'ALL') {
      if (!isValidUuid(filter.jobId)) {
        return [];
      }
      conditions.push(eq(applications.jobId, filter.jobId));
    }

    const rows = await this.db
      .select({
        id: applications.id,
        jobId: applications.jobId,
        seafarerId: applications.seafarerId,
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
        jobRouteScope: jobPosts.routeScope,
        jobSalaryMin: jobPosts.salaryMin,
        jobSalaryMax: jobPosts.salaryMax,
        jobCurrency: jobPosts.currency,
        jobJoiningPortCode: jobPosts.joiningPortCode,
        jobCompanyId: jobPosts.companyId,
        jobHideVesselName: jobPosts.hideVesselName,
        jobMinDwt: jobPosts.minDwt,
        jobMinEngineKw: jobPosts.minEngineKw,
        companyName: companies.name,
        vessel: vessels,
      })
      .from(applications)
      .innerJoin(jobPosts, eq(applications.jobId, jobPosts.id))
      .innerJoin(companies, eq(jobPosts.companyId, companies.id))
      .leftJoin(vessels, eq(jobPosts.vesselId, vessels.id))
      .where(and(...conditions))
      .orderBy(desc(applications.matchScore), desc(applications.createdAt));

    const appIds = rows.map((r) => r.id);
    const offerRows =
      appIds.length > 0
        ? await this.db
            .select()
            .from(jobOffers)
            .where(inArray(jobOffers.applicationId, appIds))
            .orderBy(asc(jobOffers.versionNumber), asc(jobOffers.createdAt))
        : [];

    const offersByApp = new Map<string, JobOfferDto[]>();
    for (const o of offerRows) {
      const dto = this.mapOfferRowToDto(o);
      const list = offersByApp.get(o.applicationId);
      if (list) list.push(dto);
      else offersByApp.set(o.applicationId, [dto]);
    }

    return rows.map((r) => {
      const history = offersByApp.get(r.id) ?? [];
      const latestOffer = history.length > 0 ? history[history.length - 1]! : null;
      const canDisclose =
        user.role === 'EMPLOYER' ||
        !r.jobHideVesselName ||
        r.stage === 'OFFERED' ||
        r.stage === 'SIGNED_ON' ||
        Boolean(latestOffer);

      let disclosedVessel: VesselSpecDto | null = null;
      if (canDisclose) {
        if (r.vessel) {
          const base = this.mapVesselRowToDto(r.vessel);
          disclosedVessel = {
            ...base,
            name: latestOffer?.vesselDisclosedName || base.name,
            imoOrVrNumber: latestOffer?.vesselDisclosedImoOrVr || base.imoOrVrNumber,
          };
        } else if (latestOffer?.vesselDisclosedName) {
          disclosedVessel = {
            id: r.jobId,
            companyId: r.jobCompanyId,
            name: latestOffer.vesselDisclosedName,
            vesselTypeCode: r.jobVesselTypeCode,
            routeScope: r.jobRouteScope,
            imoOrVrNumber: latestOffer.vesselDisclosedImoOrVr ?? '',
            flagState: 'Theo hồ sơ tàu',
            dwt: r.jobMinDwt ?? 0,
            grt: 0,
            engineKw: r.jobMinEngineKw ?? 0,
            mainEngineMake: 'Theo thông số tàu',
            buildYear: 2020,
          };
        }
      }

      const enrichedOffer = latestOffer
        ? { ...latestOffer, ...(disclosedVessel ? { disclosedVessel } : {}) }
        : null;

      return this.mapProjectedApplicationToDto(r, {
        unmaskSensitiveDocs: false,
        ...(enrichedOffer ? { offer: enrichedOffer, offerHistory: history } : {}),
        ...(disclosedVessel ? { disclosedVessel } : {}),
      });
    });
  }

  async getApplicationDetail(
    user: JwtUserPayload,
    applicationId: string,
  ): Promise<JobApplicationDto> {
    if (!isValidUuid(applicationId)) {
      throw new NotFoundException('Không tìm thấy hồ sơ ứng tuyển');
    }

    const [row] = await this.db
      .select({
        app: applications,
        jobTitle: jobPosts.title,
        jobRankCode: jobPosts.rankCode,
        jobVesselTypeCode: jobPosts.vesselTypeCode,
        jobRouteScope: jobPosts.routeScope,
        jobSalaryMin: jobPosts.salaryMin,
        jobSalaryMax: jobPosts.salaryMax,
        jobCurrency: jobPosts.currency,
        jobJoiningPortCode: jobPosts.joiningPortCode,
        jobCompanyId: jobPosts.companyId,
        jobHideVesselName: jobPosts.hideVesselName,
        jobMinDwt: jobPosts.minDwt,
        jobMinEngineKw: jobPosts.minEngineKw,
        companyName: companies.name,
        vessel: vessels,
      })
      .from(applications)
      .innerJoin(jobPosts, eq(applications.jobId, jobPosts.id))
      .innerJoin(companies, eq(jobPosts.companyId, companies.id))
      .leftJoin(vessels, eq(jobPosts.vesselId, vessels.id))
      .where(eq(applications.id, applicationId))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Không tìm thấy hồ sơ ứng tuyển');
    }

    let hasActiveDocAccess = false;
    if (user.role === 'SEAFARER') {
      if (row.app.seafarerId !== user.sub) {
        throw new ForbiddenException('Bạn không có quyền xem đơn ứng tuyển của thuyền viên khác');
      }
      hasActiveDocAccess = true;
    } else if (user.role === 'EMPLOYER') {
      const { company } = await this.resolveEmployerContext(user.sub);
      if (row.jobCompanyId !== company.id) {
        throw new ForbiddenException('Bạn không có quyền xem đơn ứng tuyển của doanh nghiệp khác');
      }
      if (row.app.sharePrivateDocs) {
        const now = new Date();
        const [grant] = await this.db
          .select({ id: documentAccessGrants.id })
          .from(documentAccessGrants)
          .where(
            and(
              eq(documentAccessGrants.seafarerId, row.app.seafarerId),
              eq(documentAccessGrants.companyId, company.id),
              isNull(documentAccessGrants.revokedAt),
              or(
                isNull(documentAccessGrants.expiresAt),
                gt(documentAccessGrants.expiresAt, now),
              ),
            ),
          )
          .limit(1);
        hasActiveDocAccess = Boolean(grant);
      }
    } else {
      throw new ForbiddenException('Vai trò hiện tại không có quyền xem chi tiết đơn ứng tuyển');
    }

    const [certRows, seaServiceRows, interviewRows, offerRows] = await Promise.all([
      this.db
        .select()
        .from(seafarerCertificates)
        .where(eq(seafarerCertificates.seafarerId, row.app.seafarerId))
        .orderBy(desc(seafarerCertificates.updatedAt)),
      this.db
        .select({
          log: seaServiceLogs,
          endorsedByCompanyName: companies.name,
        })
        .from(seaServiceLogs)
        .leftJoin(companies, eq(seaServiceLogs.endorsedByCompanyId, companies.id))
        .where(eq(seaServiceLogs.seafarerId, row.app.seafarerId))
        .orderBy(desc(seaServiceLogs.signOnDate), desc(seaServiceLogs.createdAt)),
      this.db
        .select()
        .from(interviews)
        .where(eq(interviews.applicationId, applicationId))
        .orderBy(desc(interviews.createdAt))
        .limit(1),
      this.db
        .select()
        .from(jobOffers)
        .where(eq(jobOffers.applicationId, applicationId))
        .orderBy(asc(jobOffers.versionNumber), asc(jobOffers.createdAt)),
    ]);

    const applicantCertificates: ApplicantCertificateDto[] = certRows.map((c) => ({
      id: c.id,
      certTypeCode: c.certTypeCode,
      certNumber: hasActiveDocAccess
        ? c.certNumber
        : maskDocumentNumber(c.certNumber, 4) ?? c.certNumber,
      expiryDate: c.expiryDate ? String(c.expiryDate).slice(0, 10) : null,
      verifyStatus: c.verifyStatus,
      privateFileKey: hasActiveDocAccess ? (c.privateFileKey ?? null) : null,
      fileSizeBytes: c.fileSizeBytes ?? null,
    }));

    const applicantSeaServices: SeaServiceLogDto[] = seaServiceRows.map((r) => ({
      id: r.log.id,
      seafarerId: r.log.seafarerId,
      vesselName: r.log.vesselName,
      vesselTypeCode: r.log.vesselTypeCode,
      imoOrVrNumber: r.log.imoOrVrNumber ?? null,
      flagState: r.log.flagState ?? null,
      dwt: r.log.dwt ?? null,
      grt: r.log.grt ?? null,
      engineKw: r.log.engineKw ?? null,
      mainEngineMake: r.log.mainEngineMake ?? null,
      rankCode: r.log.rankCode,
      companyName: r.log.companyName ?? null,
      signOnDate: String(r.log.signOnDate).slice(0, 10),
      signOffDate: r.log.signOffDate ? String(r.log.signOffDate).slice(0, 10) : null,
      monthsServed: r.log.monthsServed,
      endorsementStatus: r.log.endorsementStatus as SeaServiceLogDto['endorsementStatus'],
      endorsedByCompanyId: r.log.endorsedByCompanyId ?? null,
      endorsedByCompanyName: r.endorsedByCompanyName ?? null,
      endorsedAt: r.log.endorsedAt ? r.log.endorsedAt.toISOString() : null,
      applicationId: r.log.applicationId ?? null,
      createdAt: r.log.createdAt.toISOString(),
      updatedAt: r.log.updatedAt.toISOString(),
    }));

    const offerHistory = offerRows.map((o) => this.mapOfferRowToDto(o));
    const latestOffer = offerHistory.length > 0 ? offerHistory[offerHistory.length - 1]! : null;

    const canDiscloseVessel =
      user.role === 'EMPLOYER' ||
      !row.jobHideVesselName ||
      row.app.stage === 'OFFERED' ||
      row.app.stage === 'SIGNED_ON' ||
      Boolean(latestOffer);

    let disclosedVessel: VesselSpecDto | null = null;
    if (canDiscloseVessel) {
      if (row.vessel) {
        const base = this.mapVesselRowToDto(row.vessel);
        disclosedVessel = {
          ...base,
          name: latestOffer?.vesselDisclosedName || base.name,
          imoOrVrNumber: latestOffer?.vesselDisclosedImoOrVr || base.imoOrVrNumber,
        };
      } else if (latestOffer?.vesselDisclosedName) {
        disclosedVessel = {
          id: row.app.jobId,
          companyId: row.jobCompanyId,
          name: latestOffer.vesselDisclosedName,
          vesselTypeCode: row.jobVesselTypeCode,
          routeScope: row.jobRouteScope,
          imoOrVrNumber: latestOffer.vesselDisclosedImoOrVr ?? '',
          flagState: 'Theo hồ sơ tàu',
          dwt: row.jobMinDwt ?? 0,
          grt: 0,
          engineKw: row.jobMinEngineKw ?? 0,
          mainEngineMake: 'Theo thông số tàu',
          buildYear: 2020,
        };
      }
    }

    const enrichedOffer = latestOffer
      ? { ...latestOffer, ...(disclosedVessel ? { disclosedVessel } : {}) }
      : null;

    return this.mapProjectedApplicationToDto(
      {
        ...row.app,
        jobTitle: row.jobTitle,
        jobRankCode: row.jobRankCode,
        jobVesselTypeCode: row.jobVesselTypeCode,
        jobSalaryMin: row.jobSalaryMin,
        jobSalaryMax: row.jobSalaryMax,
        jobCurrency: row.jobCurrency,
        jobJoiningPortCode: row.jobJoiningPortCode,
        companyName: row.companyName,
      },
      {
        attachedCvSnapshot: row.app.attachedCvJson ?? null,
        unmaskSensitiveDocs: hasActiveDocAccess,
        applicantCertificates,
        applicantSeaServices,
        interview: interviewRows[0] ? this.mapInterviewRowToDto(interviewRows[0]) : null,
        offer: enrichedOffer,
        offerHistory,
        disclosedVessel,
      },
    );
  }

  async updateApplication(
    user: JwtUserPayload,
    applicationId: string,
    input: UpdateApplicationInput,
  ): Promise<JobApplicationDto> {
    if (!isValidUuid(applicationId)) {
      throw new NotFoundException('Không tìm thấy hồ sơ ứng tuyển');
    }

    const [existing] = await this.db
      .select({
        app: applications,
        job: jobPosts,
      })
      .from(applications)
      .innerJoin(jobPosts, eq(applications.jobId, jobPosts.id))
      .where(eq(applications.id, applicationId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy hồ sơ ứng tuyển');
    }
    if (existing.app.seafarerId !== user.sub) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa đơn ứng tuyển của người khác');
    }
    if (existing.app.stage !== 'APPLIED') {
      throw new ConflictException(
        'Chỉ được cập nhật đơn ứng tuyển khi đơn còn ở trạng thái APPLIED',
      );
    }

    const snapshotRank = input.attachedCvSnapshot?.rankCode?.trim() || undefined;
    const nextRankCode = input.currentRankCode ?? snapshotRank ?? existing.app.currentRankCode;
    const nextReadyDate =
      input.readyToJoinDate !== undefined
        ? input.readyToJoinDate
        : existing.app.readyToJoinDate;

    const shouldRecalculateMatch =
      nextRankCode !== existing.app.currentRankCode ||
      input.readyToJoinDate !== undefined;

    let recalculatedMatch: QualificationMatchResult | null = null;
    if (shouldRecalculateMatch) {
      const [reqCerts, dbCerts, dbSeaLogs, profileRows] = await Promise.all([
        this.db
          .select({ certTypeCode: jobRequiredCerts.certTypeCode })
          .from(jobRequiredCerts)
          .where(eq(jobRequiredCerts.jobId, existing.app.jobId)),
        this.db
          .select()
          .from(seafarerCertificates)
          .where(eq(seafarerCertificates.seafarerId, user.sub)),
        this.db
          .select()
          .from(seaServiceLogs)
          .where(eq(seaServiceLogs.seafarerId, user.sub)),
        this.db
          .select()
          .from(seafarerProfiles)
          .where(eq(seafarerProfiles.userId, user.sub))
          .limit(1),
      ]);

      const rejectedSet = new Set(
        dbCerts.filter((c) => c.verifyStatus === 'REJECTED').map((c) => c.certTypeCode),
      );
      const matchCertsMap = new Map<
        string,
        { certTypeCode: string; expiryDate?: string | null }
      >();
      for (const c of dbCerts) {
        if (c.verifyStatus === 'REJECTED') continue;
        if (!matchCertsMap.has(c.certTypeCode) || c.verifyStatus === 'VERIFIED') {
          matchCertsMap.set(c.certTypeCode, {
            certTypeCode: c.certTypeCode,
            expiryDate: c.expiryDate ? String(c.expiryDate).slice(0, 10) : null,
          });
        }
      }
      for (const code of existing.app.selfDeclaredCertCodesAtApply ?? []) {
        if (!rejectedSet.has(code) && !matchCertsMap.has(code)) {
          matchCertsMap.set(code, { certTypeCode: code, expiryDate: null });
        }
      }

      recalculatedMatch = calculateQualificationMatch(
        {
          rankCode: existing.job.rankCode,
          vesselTypeCode: existing.job.vesselTypeCode,
          minDwt: existing.job.minDwt,
          minEngineKw: existing.job.minEngineKw,
          minRankExperienceMonths: existing.job.minRankExperienceMonths,
          minVesselTypeExperienceMonths: existing.job.minVesselTypeExperienceMonths ?? 0,
          isUrgent: existing.job.isUrgent,
          estimatedSignOnDate: existing.job.estimatedSignOnDate
            ? String(existing.job.estimatedSignOnDate).slice(0, 10)
            : null,
          requiredCertCodes: reqCerts.map((c) => c.certTypeCode),
        },
        {
          currentRankCode: nextRankCode,
          isAvailable: profileRows[0]?.isAvailable ?? true,
          readyToJoinDate: nextReadyDate ?? null,
          certificates: Array.from(matchCertsMap.values()),
          seaServices: dbSeaLogs.map((s) => ({
            rankCode: s.rankCode,
            vesselTypeCode: s.vesselTypeCode,
            dwt: s.dwt,
            engineKw: s.engineKw,
            monthsServed: s.monthsServed,
          })),
        },
      );
    }

    const now = new Date();
    await this.db.transaction(async (tx) => {
      await tx
        .update(applications)
        .set({
          ...(input.candidateName !== undefined ? { candidateName: input.candidateName } : {}),
          ...(input.candidatePhone !== undefined ? { candidatePhone: input.candidatePhone } : {}),
          ...(nextRankCode !== existing.app.currentRankCode
            ? { currentRankCode: nextRankCode }
            : {}),
          ...(input.readyToJoinDate !== undefined ? { readyToJoinDate: input.readyToJoinDate } : {}),
          ...(recalculatedMatch
            ? {
                matchScore: recalculatedMatch.totalScore,
                matchBreakdown: recalculatedMatch,
                matchResult: recalculatedMatch,
              }
            : {}),
          ...(input.homeCityVi !== undefined ? { homeCityVi: input.homeCityVi } : {}),
          ...(input.seamanBookNumber !== undefined ? { seamanBookNumber: input.seamanBookNumber } : {}),
          ...(input.certificateGradeVi !== undefined
            ? { certificateGradeVi: input.certificateGradeVi }
            : {}),
          ...(input.englishLevelVi !== undefined ? { englishLevelVi: input.englishLevelVi } : {}),
          ...(input.bio !== undefined ? { bio: input.bio } : {}),
          ...(input.attachedCvId !== undefined ? { attachedCvId: input.attachedCvId } : {}),
          ...(input.attachedCvTitle !== undefined
            ? { attachedCvTitle: input.attachedCvTitle }
            : {}),
          ...(input.attachedCvSnapshot !== undefined
            ? {
                attachedCvJson:
                  (input.attachedCvSnapshot as SeafarerCvDocument | null) ?? null,
              }
            : {}),
          ...(input.coverNote !== undefined ? { coverNote: input.coverNote } : {}),
          ...(input.sharePrivateDocs !== undefined
            ? { sharePrivateDocs: input.sharePrivateDocs }
            : {}),
          updatedAt: now,
        })
        .where(eq(applications.id, applicationId));

      if (input.sharePrivateDocs === false) {
        await tx
          .update(documentAccessGrants)
          .set({ revokedAt: now })
          .where(
            and(
              eq(documentAccessGrants.applicationId, applicationId),
              isNull(documentAccessGrants.revokedAt),
            ),
          );
      } else if (input.sharePrivateDocs === true) {
        const [activeGrant] = await tx
          .select({ id: documentAccessGrants.id })
          .from(documentAccessGrants)
          .where(
            and(
              eq(documentAccessGrants.applicationId, applicationId),
              isNull(documentAccessGrants.revokedAt),
            ),
          )
          .limit(1);
        if (!activeGrant) {
          await tx.insert(documentAccessGrants).values({
            seafarerId: user.sub,
            companyId: existing.job.companyId,
            applicationId,
            grantedVia: 'JOB_APPLICATION',
          });
        }
      }
    });

    return this.getApplicationDetail(user, applicationId);
  }

  async withdrawApplication(
    user: JwtUserPayload,
    applicationId: string,
  ): Promise<JobApplicationDto> {
    if (!isValidUuid(applicationId)) {
      throw new NotFoundException('Không tìm thấy hồ sơ ứng tuyển');
    }

    const [existing] = await this.db
      .select({ app: applications, companyId: jobPosts.companyId, jobTitle: jobPosts.title })
      .from(applications)
      .innerJoin(jobPosts, eq(applications.jobId, jobPosts.id))
      .where(eq(applications.id, applicationId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy hồ sơ ứng tuyển');
    }
    if (existing.app.seafarerId !== user.sub) {
      throw new ForbiddenException('Bạn không có quyền rút đơn ứng tuyển của người khác');
    }
    if (existing.app.stage === 'WITHDRAWN') {
      throw new ConflictException('Đơn ứng tuyển này đã được rút trước đó');
    }
    if (existing.app.stage === 'SIGNED_ON') {
      throw new ConflictException('Không thể rút đơn khi đã xác nhận nhập tàu (SIGNED_ON)');
    }

    const now = new Date();
    const prevStage = existing.app.stage;
    await this.db.transaction(async (tx) => {
      await tx
        .update(applications)
        .set({ stage: 'WITHDRAWN', sharePrivateDocs: false, updatedAt: now })
        .where(eq(applications.id, applicationId));

      await tx.insert(applicationStageEvents).values({
        applicationId,
        jobId: existing.app.jobId,
        companyId: existing.companyId,
        fromStage: prevStage,
        toStage: 'WITHDRAWN',
        actorUserId: isValidUuid(user.sub) ? user.sub : null,
      });

      await tx
        .update(jobPosts)
        .set({
          appliedCount: sql`GREATEST(${jobPosts.appliedCount} - 1, 0)`,
          updatedAt: now,
        })
        .where(eq(jobPosts.id, existing.app.jobId));

      await tx
        .update(documentAccessGrants)
        .set({ revokedAt: now })
        .where(
          and(
            eq(documentAccessGrants.applicationId, applicationId),
            isNull(documentAccessGrants.revokedAt),
          ),
        );
    });

    return this.getApplicationDetail(user, applicationId);
  }

  async scheduleInterview(
    user: JwtUserPayload,
    applicationId: string,
    input: CreateInterviewInput,
  ): Promise<InterviewDto> {
    if (!isValidUuid(applicationId)) {
      throw new NotFoundException('Không tìm thấy hồ sơ ứng tuyển');
    }

    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertCanWriteCompany(memberRole);

    const [row] = await this.db
      .select({
        app: applications,
        jobCompanyId: jobPosts.companyId,
        jobTitle: jobPosts.title,
      })
      .from(applications)
      .innerJoin(jobPosts, eq(applications.jobId, jobPosts.id))
      .where(eq(applications.id, applicationId))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Không tìm thấy hồ sơ ứng tuyển');
    }
    if (row.jobCompanyId !== company.id) {
      throw new ForbiddenException('Bạn không có quyền đặt lịch phỏng vấn cho đơn của doanh nghiệp khác');
    }
    if (row.app.stage === 'WITHDRAWN') {
      throw new ConflictException('Ứng viên đã rút đơn ứng tuyển');
    }

    const scheduledDate = new Date(input.scheduledAt);
    if (Number.isNaN(scheduledDate.getTime())) {
      throw new BadRequestException('Thời gian phỏng vấn không hợp lệ');
    }

    const now = new Date();
    const created = await this.db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(interviews)
        .values({
          applicationId,
          scheduledAt: scheduledDate,
          mode: input.mode,
          locationOrLink: input.locationOrLink,
          interviewerName: input.interviewerName?.trim() || user.email,
          notes: input.notes?.trim() || null,
          confirmationStatus: 'PENDING',
          createdByUserId: user.sub,
        })
        .returning();

      await tx
        .update(applications)
        .set({ stage: 'INTERVIEW', updatedAt: now })
        .where(eq(applications.id, applicationId));

      if (row.app.stage !== 'INTERVIEW') {
        await tx.insert(applicationStageEvents).values({
          applicationId,
          jobId: row.app.jobId,
          companyId: row.jobCompanyId,
          fromStage: row.app.stage,
          toStage: 'INTERVIEW',
          actorUserId: isValidUuid(user.sub) ? user.sub : null,
        });
      }

      return inserted!;
    });

    await this.notifications.createAndDispatch({
      userId: row.app.seafarerId,
      type: 'INTERVIEW_SCHEDULED',
      titleVi: `Lịch phỏng vấn mới: ${row.jobTitle}`,
      titleEn: `Interview Scheduled: ${row.jobTitle}`,
      bodyVi: `${company.name} đã đặt lịch phỏng vấn (${input.mode}) vào ${scheduledDate.toISOString()}. Vui lòng xác nhận tham gia.`,
      bodyEn: `${company.name} scheduled a ${input.mode} interview on ${scheduledDate.toISOString()}. Please confirm attendance.`,
      dataJson: {
        interviewId: created.id,
        applicationId,
        jobId: row.app.jobId,
      },
      email: row.app.candidateEmail,
      phone: row.app.candidatePhone,
      sendEmail: true,
    });

    return this.mapInterviewRowToDto(created);
  }

  async confirmInterview(
    user: JwtUserPayload,
    interviewId: string,
    input: ConfirmInterviewInput,
  ): Promise<InterviewDto> {
    if (!isValidUuid(interviewId)) {
      throw new NotFoundException('Không tìm thấy lịch phỏng vấn');
    }

    const [row] = await this.db
      .select({
        interview: interviews,
        app: applications,
        jobTitle: jobPosts.title,
      })
      .from(interviews)
      .innerJoin(applications, eq(interviews.applicationId, applications.id))
      .innerJoin(jobPosts, eq(applications.jobId, jobPosts.id))
      .where(eq(interviews.id, interviewId))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Không tìm thấy lịch phỏng vấn');
    }
    if (row.app.seafarerId !== user.sub) {
      throw new ForbiddenException('Bạn không có quyền xác nhận lịch phỏng vấn của thuyền viên khác');
    }

    const [updated] = await this.db
      .update(interviews)
      .set({
        confirmationStatus: input.confirmationStatus,
        seafarerNote: input.seafarerNote?.trim() || null,
        updatedAt: new Date(),
      })
      .where(eq(interviews.id, interviewId))
      .returning();

    await this.notifications.createAndDispatch({
      userId: row.interview.createdByUserId,
      type: 'APPLICATION_STAGE',
      titleVi:
        input.confirmationStatus === 'CONFIRMED'
          ? `${row.app.candidateName} đã xác nhận lịch phỏng vấn`
          : `${row.app.candidateName} từ chối lịch phỏng vấn`,
      titleEn:
        input.confirmationStatus === 'CONFIRMED'
          ? `${row.app.candidateName} confirmed interview`
          : `${row.app.candidateName} declined interview`,
      bodyVi: `Ứng viên ${row.app.candidateName} phản hồi ${input.confirmationStatus} cho vị trí ${row.jobTitle}.`,
      bodyEn: `${row.app.candidateName} responded ${input.confirmationStatus} for ${row.jobTitle}.`,
      dataJson: {
        interviewId,
        applicationId: row.app.id,
      },
    });

    return this.mapInterviewRowToDto(updated ?? row.interview);
  }

  async createOffer(
    user: JwtUserPayload,
    applicationId: string,
    input: CreateOfferInput,
  ): Promise<JobOfferDto> {
    if (!isValidUuid(applicationId)) {
      throw new NotFoundException('Không tìm thấy hồ sơ ứng tuyển');
    }

    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertCanWriteCompany(memberRole);

    const [row] = await this.db
      .select({
        app: applications,
        job: jobPosts,
        vessel: vessels,
      })
      .from(applications)
      .innerJoin(jobPosts, eq(applications.jobId, jobPosts.id))
      .leftJoin(vessels, eq(jobPosts.vesselId, vessels.id))
      .where(eq(applications.id, applicationId))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Không tìm thấy hồ sơ ứng tuyển');
    }
    if (row.job.companyId !== company.id) {
      throw new ForbiddenException('Bạn không có quyền gửi đề nghị nhập tàu cho đơn của doanh nghiệp khác');
    }
    if (row.app.stage === 'WITHDRAWN') {
      throw new ConflictException('Ứng viên đã rút đơn ứng tuyển');
    }

    const vesselDisclosedName =
      input.vesselDisclosedName?.trim() || row.vessel?.name?.trim() || null;
    const vesselDisclosedImoOrVr =
      input.vesselDisclosedImoOrVr?.trim() || row.vessel?.imoOrVrNumber?.trim() || null;

    if (row.job.hideVesselName && (!vesselDisclosedName || !vesselDisclosedImoOrVr)) {
      throw new BadRequestException(
        'Tin tuyển dụng đang ẩn tên tàu ngoài sàn công khai — bắt buộc gắn tàu từ Đội tàu hoặc nhập rõ Tên tàu & Số IMO/VR khi phát hành Offer để thuyền viên kiểm tra trước khi đồng ý.',
      );
    }

    const now = new Date();
    const created = await this.db.transaction(async (tx) => {
      const prevOffers = await tx
        .select({
          id: jobOffers.id,
          versionNumber: jobOffers.versionNumber,
          status: jobOffers.status,
        })
        .from(jobOffers)
        .where(eq(jobOffers.applicationId, applicationId))
        .orderBy(desc(jobOffers.versionNumber), desc(jobOffers.createdAt));

      const latestPrev = prevOffers[0] ?? null;
      const nextVersion = latestPrev ? (latestPrev.versionNumber ?? 1) + 1 : 1;

      if (prevOffers.some((o) => o.status === 'PENDING')) {
        await tx
          .update(jobOffers)
          .set({ status: 'SUPERSEDED', updatedAt: now })
          .where(
            and(
              eq(jobOffers.applicationId, applicationId),
              eq(jobOffers.status, 'PENDING'),
            ),
          );
      }

      const [inserted] = await tx
        .insert(jobOffers)
        .values({
          applicationId,
          versionNumber: nextVersion,
          previousOfferId: latestPrev?.id ?? null,
          agreedSalary: input.agreedSalary,
          currency: input.currency,
          victuallingAllowance:
            input.victuallingAllowance?.trim() || row.job.victuallingAllowanceText,
          joiningPortCode: input.joiningPortCode?.trim() || row.job.joiningPortCode,
          portAgentName: input.portAgentName?.trim() || null,
          portAgentContact: input.portAgentContact?.trim() || null,
          expectedFlightDate: input.expectedFlightDate?.trim().slice(0, 10) || null,
          contractMonths: input.contractMonths ?? row.job.contractMonths,
          vesselDisclosedName,
          vesselDisclosedImoOrVr,
          notes: input.notes?.trim() || null,
          status: 'PENDING',
          createdByUserId: user.sub,
        })
        .returning();

      await tx
        .update(applications)
        .set({ stage: 'OFFERED', updatedAt: now })
        .where(eq(applications.id, applicationId));

      if (row.app.stage !== 'OFFERED') {
        await tx.insert(applicationStageEvents).values({
          applicationId,
          jobId: row.job.id,
          companyId: row.job.companyId,
          fromStage: row.app.stage,
          toStage: 'OFFERED',
          actorUserId: isValidUuid(user.sub) ? user.sub : null,
        });
      }

      return inserted!;
    });

    const versionTag = (created.versionNumber ?? 1) > 1 ? ` (Phiên bản v${created.versionNumber})` : '';
    await this.notifications.createAndDispatch({
      userId: row.app.seafarerId,
      type: 'OFFER_RECEIVED',
      titleVi: `Phiếu đề nghị nhập tàu${versionTag}: ${row.job.title}`,
      titleEn: `Joining Offer${(created.versionNumber ?? 1) > 1 ? ` (v${created.versionNumber})` : ''}: ${row.job.title}`,
      bodyVi: `${company.name} đã gửi Phiếu Đề nghị Nhập tàu${versionTag} với mức lương ${input.agreedSalary.toLocaleString('en-US')} ${input.currency}.`,
      bodyEn: `${company.name} sent a Joining Offer (${input.agreedSalary.toLocaleString('en-US')} ${input.currency}).`,
      dataJson: {
        offerId: created.id,
        versionNumber: created.versionNumber ?? 1,
        applicationId,
        jobId: row.job.id,
      },
      email: row.app.candidateEmail,
      phone: row.app.candidatePhone,
      sendEmail: true,
    });

    return this.mapOfferRowToDto(created);
  }

  async respondToOffer(
    user: JwtUserPayload,
    offerId: string,
    input: RespondOfferInput,
  ): Promise<{ offer: JobOfferDto; application: JobApplicationDto }> {
    if (!isValidUuid(offerId)) {
      throw new NotFoundException('Không tìm thấy phiếu đề nghị nhập tàu');
    }

    const [row] = await this.db
      .select({
        offer: jobOffers,
        app: applications,
        job: jobPosts,
        company: companies,
        vessel: vessels,
      })
      .from(jobOffers)
      .innerJoin(applications, eq(jobOffers.applicationId, applications.id))
      .innerJoin(jobPosts, eq(applications.jobId, jobPosts.id))
      .innerJoin(companies, eq(jobPosts.companyId, companies.id))
      .leftJoin(vessels, eq(jobPosts.vesselId, vessels.id))
      .where(eq(jobOffers.id, offerId))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Không tìm thấy phiếu đề nghị nhập tàu');
    }
    if (row.app.seafarerId !== user.sub) {
      throw new ForbiddenException('Bạn không có quyền phản hồi phiếu đề nghị của thuyền viên khác');
    }
    if (row.offer.status === 'SUPERSEDED') {
      throw new ConflictException(
        'Phiên bản Offer này đã được thay thế bằng bản cập nhật mới — vui lòng kiểm tra và phản hồi phiên bản mới nhất',
      );
    }
    if (row.offer.status !== 'PENDING') {
      throw new ConflictException('Phiếu đề nghị nhập tàu này đã được phản hồi trước đó');
    }

    if (
      input.action === 'ACCEPT' &&
      row.job.hideVesselName &&
      !row.vessel?.name &&
      !row.offer.vesselDisclosedName
    ) {
      throw new HttpException(
        'Bắt buộc công bố rõ tên tàu và số IMO/VR trước khi thuyền viên chốt Chấp nhận Offer',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    const now = new Date();
    const nextStatus = input.action === 'ACCEPT' ? 'ACCEPTED' : 'DECLINED';

    const updatedOffer = await this.db.transaction(async (tx) => {
      const [savedOffer] = await tx
        .update(jobOffers)
        .set({
          status: nextStatus,
          respondedAt: now,
          ...(input.note?.trim()
            ? { notes: [row.offer.notes, `Seafarer: ${input.note.trim()}`].filter(Boolean).join('\n') }
            : {}),
          updatedAt: now,
        })
        .where(eq(jobOffers.id, offerId))
        .returning();

      if (input.action === 'ACCEPT') {
        await tx
          .update(applications)
          .set({ stage: 'SIGNED_ON', updatedAt: now })
          .where(eq(applications.id, row.app.id));

        if (row.app.stage !== 'SIGNED_ON') {
          await tx.insert(applicationStageEvents).values({
            applicationId: row.app.id,
            jobId: row.job.id,
            companyId: row.company.id,
            fromStage: row.app.stage,
            toStage: 'SIGNED_ON',
            actorUserId: isValidUuid(user.sub) ? user.sub : null,
          });
        }

        await this.applySignedOnSideEffects(
          tx,
          row.app,
          row.job,
          row.vessel,
          row.company,
          savedOffer!,
        );
      }

      return savedOffer!;
    });

    if (input.action === 'ACCEPT') {
      await this.bumpCacheVersions('talents:v');
    }

    await this.notifications.createAndDispatch({
      userId: row.offer.createdByUserId,
      type: 'APPLICATION_STAGE',
      titleVi:
        input.action === 'ACCEPT'
          ? `${row.app.candidateName} đã chấp nhận Offer & Nhập tàu`
          : `${row.app.candidateName} đã từ chối Offer`,
      titleEn:
        input.action === 'ACCEPT'
          ? `${row.app.candidateName} accepted Offer (SIGNED_ON)`
          : `${row.app.candidateName} declined Offer`,
      bodyVi:
        input.action === 'ACCEPT'
          ? `Ứng viên ${row.app.candidateName} đã chấp nhận Offer cho vị trí ${row.job.title}.`
          : `Ứng viên ${row.app.candidateName} đã từ chối Offer cho vị trí ${row.job.title}.`,
      bodyEn:
        input.action === 'ACCEPT'
          ? `${row.app.candidateName} accepted your offer for ${row.job.title}.`
          : `${row.app.candidateName} declined your offer for ${row.job.title}.`,
      dataJson: {
        offerId,
        applicationId: row.app.id,
        stage: input.action === 'ACCEPT' ? 'SIGNED_ON' : row.app.stage,
      },
      email: row.company.contactEmail,
      sendEmail: true,
    });

    const application = await this.getApplicationDetail(user, row.app.id);
    return {
      offer: this.mapOfferRowToDto(updatedOffer),
      application,
    };
  }

  async updateApplicationStage(
    user: JwtUserPayload,
    applicationId: string,
    stage: ApplicationStage,
  ): Promise<JobApplicationDto> {
    if (!isValidUuid(applicationId)) {
      throw new NotFoundException('Không tìm thấy hồ sơ ứng tuyển');
    }

    const { company, memberRole } = await this.resolveEmployerContext(user.sub);
    this.assertCanWriteCompany(memberRole);

    const [existing] = await this.db
      .select({
        app: applications,
        job: jobPosts,
        company: companies,
        vessel: vessels,
      })
      .from(applications)
      .innerJoin(jobPosts, eq(applications.jobId, jobPosts.id))
      .innerJoin(companies, eq(jobPosts.companyId, companies.id))
      .leftJoin(vessels, eq(jobPosts.vesselId, vessels.id))
      .where(eq(applications.id, applicationId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy hồ sơ ứng tuyển');
    }
    if (existing.job.companyId !== company.id) {
      throw new ForbiddenException('Bạn không có quyền cập nhật đơn ứng tuyển của doanh nghiệp khác');
    }
    if (existing.app.stage === 'WITHDRAWN') {
      throw new ConflictException('Ứng viên đã rút đơn ứng tuyển, không thể cập nhật trạng thái');
    }

    const now = new Date();
    const updated = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(applications)
        .set({ stage, updatedAt: now })
        .where(eq(applications.id, applicationId))
        .returning();

      if (existing.app.stage !== stage) {
        await tx.insert(applicationStageEvents).values({
          applicationId,
          jobId: existing.job.id,
          companyId: existing.company.id,
          fromStage: existing.app.stage,
          toStage: stage,
          actorUserId: isValidUuid(user.sub) ? user.sub : null,
        });
      }

      if (stage === 'SIGNED_ON') {
        const [latestOffer] = await tx
          .select()
          .from(jobOffers)
          .where(eq(jobOffers.applicationId, applicationId))
          .orderBy(desc(jobOffers.versionNumber), desc(jobOffers.createdAt))
          .limit(1);

        await this.applySignedOnSideEffects(
          tx,
          existing.app,
          existing.job,
          existing.vessel,
          existing.company,
          latestOffer ?? null,
        );
      }

      return row ?? existing.app;
    });

    if (stage === 'SIGNED_ON') {
      await this.bumpCacheVersions('talents:v');
    }

    await this.notifications.createAndDispatch({
      userId: existing.app.seafarerId,
      type: 'APPLICATION_STAGE',
      titleVi: `Cập nhật trạng thái đơn: ${stage}`,
      titleEn: `Application status updated: ${stage}`,
      bodyVi: `Đơn ứng tuyển vị trí ${existing.job.title} tại ${existing.company.name} đã chuyển sang bước ${stage}.`,
      bodyEn: `Your application for ${existing.job.title} at ${existing.company.name} moved to ${stage}.`,
      dataJson: {
        applicationId,
        jobId: existing.job.id,
        stage,
      },
      email: existing.app.candidateEmail,
      phone: existing.app.candidatePhone,
    });

    return this.mapProjectedApplicationToDto(
      {
        ...updated,
        jobTitle: existing.job.title,
        jobRankCode: existing.job.rankCode,
        jobVesselTypeCode: existing.job.vesselTypeCode,
        jobSalaryMin: existing.job.salaryMin,
        jobSalaryMax: existing.job.salaryMax,
        jobCurrency: existing.job.currency,
        jobJoiningPortCode: existing.job.joiningPortCode,
        companyName: existing.company.name,
      },
      { unmaskSensitiveDocs: false },
    );
  }

  private async applySignedOnSideEffects(
    tx: DrizzleDatabase,
    app: typeof applications.$inferSelect,
    job: typeof jobPosts.$inferSelect,
    vessel: typeof vessels.$inferSelect | null,
    company: typeof companies.$inferSelect,
    offer: typeof jobOffers.$inferSelect | null,
  ): Promise<void> {
    const now = new Date();
    const signOnDate =
      (offer?.expectedFlightDate ? String(offer.expectedFlightDate).slice(0, 10) : null) ??
      (job.estimatedSignOnDate ? String(job.estimatedSignOnDate).slice(0, 10) : null) ??
      now.toISOString().slice(0, 10);
    const contractMonths = offer?.contractMonths ?? job.contractMonths ?? 6;
    const signOnTs = new Date(signOnDate).getTime();
    const estimatedSignOffDate = !Number.isNaN(signOnTs)
      ? new Date(signOnTs + Math.max(1, contractMonths) * 30 * 86_400_000)
          .toISOString()
          .slice(0, 10)
      : null;

    // 1. Disable availability & switch rhythm to ONBOARD
    await tx
      .update(seafarerProfiles)
      .set({
        isAvailable: false,
        seaStatus: 'ONBOARD',
        estimatedSignOffDate,
        updatedAt: now,
      })
      .where(eq(seafarerProfiles.userId, app.seafarerId));

    await tx
      .update(seafarerTalents)
      .set({ isAvailable: false, updatedAt: now })
      .where(eq(seafarerTalents.userId, app.seafarerId));

    // 2. Append seaServiceLogs idempotently (avoid duplicate entry for same applicationId)
    const [existingLog] = await tx
      .select({ id: seaServiceLogs.id })
      .from(seaServiceLogs)
      .where(eq(seaServiceLogs.applicationId, app.id))
      .limit(1);

    if (!existingLog) {
      const vesselName =
        vessel?.name ??
        offer?.vesselDisclosedName ??
        (job.hideVesselName ? 'Confidential Vessel' : job.title);
      const imoOrVrNumber =
        vessel?.imoOrVrNumber ?? offer?.vesselDisclosedImoOrVr ?? null;

      await tx.insert(seaServiceLogs).values({
        seafarerId: app.seafarerId,
        vesselName: vesselName.slice(0, 140),
        vesselTypeCode: vessel?.vesselTypeCode ?? job.vesselTypeCode,
        imoOrVrNumber,
        flagState: vessel?.flagState ?? null,
        dwt: vessel?.dwt ?? job.minDwt ?? null,
        grt: vessel?.grt ?? null,
        engineKw: vessel?.engineKw ?? job.minEngineKw ?? null,
        mainEngineMake: vessel?.mainEngineMake ?? null,
        rankCode: job.rankCode,
        companyName: company.name,
        signOnDate,
        signOffDate: null,
        monthsServed: offer?.contractMonths ?? job.contractMonths ?? 0,
        endorsementStatus: 'ENDORSED',
        endorsedByCompanyId: company.id,
        endorsedAt: now,
        applicationId: app.id,
      });

      const [seaAgg] = await tx
        .select({
          totalMonths: sql<number>`coalesce(sum(greatest(${seaServiceLogs.monthsServed}, 0)), 0)::int`,
        })
        .from(seaServiceLogs)
        .where(eq(seaServiceLogs.seafarerId, app.seafarerId));

      const totalSeaMonths = Number(seaAgg?.totalMonths ?? 0);

      await Promise.all([
        tx
          .update(seafarerProfiles)
          .set({ totalSeaMonths, updatedAt: now })
          .where(eq(seafarerProfiles.userId, app.seafarerId)),
        tx
          .update(seafarerTalents)
          .set({ totalSeaMonths, updatedAt: now })
          .where(eq(seafarerTalents.userId, app.seafarerId)),
      ]);
    }
  }

  // =========================================================================
  // 5. Seafarer Basic Profile & CV CRUD (Synced with seafarerTalents)
  // =========================================================================

  async getSeafarerBasicProfile(
    user: JwtUserPayload,
    queryEmail?: string,
  ): Promise<SeafarerBasicProfileDto> {
    if (queryEmail && queryEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
      throw new ForbiddenException('Bạn không có quyền xem hồ sơ của thuyền viên khác');
    }

    const [row] = await this.db
      .select({
        user: users,
        profile: seafarerProfiles,
      })
      .from(users)
      .leftJoin(seafarerProfiles, eq(users.id, seafarerProfiles.userId))
      .where(eq(users.id, user.sub))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Không tìm thấy tài khoản thuyền viên');
    }

    let profile = row.profile;
    if (!profile) {
      const [created] = await this.db
        .insert(seafarerProfiles)
        .values({
          userId: user.sub,
          currentRankCode: 'ABLE_SEAMAN',
          isAvailable: true,
          preferredRoute: 'BOTH',
          expectedCurrency: 'VND',
        })
        .onConflictDoNothing()
        .returning();
      profile =
        created ??
        (
          await this.db
            .select()
            .from(seafarerProfiles)
            .where(eq(seafarerProfiles.userId, user.sub))
            .limit(1)
        )[0]!;
    }

    return this.mapSeafarerProfileToDto(row.user, profile);
  }

  async upsertSeafarerBasicProfile(
    user: JwtUserPayload,
    input: UpdateSeafarerProfileInput,
  ): Promise<SeafarerBasicProfileDto> {
    if (input.email && input.email.trim().toLowerCase() !== user.email.toLowerCase()) {
      throw new ForbiddenException('Bạn không thể cập nhật hồ sơ bằng email của người khác');
    }

    const [initialRow] = await this.db
      .select({
        user: users,
        profile: seafarerProfiles,
      })
      .from(users)
      .leftJoin(seafarerProfiles, eq(users.id, seafarerProfiles.userId))
      .where(eq(users.id, user.sub))
      .limit(1);

    if (!initialRow) {
      throw new NotFoundException('Không tìm thấy tài khoản thuyền viên');
    }

    let currentProfileRow = initialRow.profile;
    if (!currentProfileRow) {
      const [created] = await this.db
        .insert(seafarerProfiles)
        .values({
          userId: user.sub,
          currentRankCode: 'ABLE_SEAMAN',
          isAvailable: true,
          preferredRoute: 'BOTH',
          expectedCurrency: 'VND',
        })
        .onConflictDoNothing()
        .returning();
      currentProfileRow =
        created ??
        (
          await this.db
            .select()
            .from(seafarerProfiles)
            .where(eq(seafarerProfiles.userId, user.sub))
            .limit(1)
        )[0]!;
    }

    const currentUserRow = initialRow.user;
    const current = this.mapSeafarerProfileToDto(currentUserRow, currentProfileRow);

    if (input.forceResolution === 'SERVER_WINS') {
      return current;
    }

    const serverRecord: ProfileMergeRecord = {
      fullName: current.fullName,
      phone: current.phone,
      dateOfBirth: current.dateOfBirth,
      homeCityVi: current.homeCityVi,
      nearestPortCode: current.nearestPortCode,
      seamanBookNumber: current.seamanBookNumber,
      passportNumber: current.passportNumber,
      currentRankCode: current.currentRankCode,
      certificateGradeVi: current.certificateGradeVi,
      englishLevelVi: current.englishLevelVi,
      isAvailable: current.isAvailable,
      seaStatus: current.seaStatus ?? (current.isAvailable ? 'READY_TO_JOIN' : 'ONBOARD'),
      estimatedSignOffDate: current.estimatedSignOffDate ?? null,
      readyToJoinDate: current.readyToJoinDate,
      preferredRoute: current.preferredRoute,
      preferredVesselTypes: current.preferredVesselTypes,
      expectedSalaryMin: current.expectedSalaryMin,
      expectedCurrency: current.expectedCurrency,
      bio: current.bio,
      defaultCoverNote: current.defaultCoverNote,
      appliedTemplateId: current.appliedTemplateId,
    };

    const shouldAttemptMerge =
      typeof input.baseVersion === 'number' &&
      input.forceResolution !== 'CLIENT_WINS' &&
      input.baseVersion < currentProfileRow.version;

    const fallbackForOmitted = <K extends ProfileMergeField>(key: K): ProfileMergeRecord[K] => {
      if (
        shouldAttemptMerge &&
        input.baseSnapshot &&
        Object.prototype.hasOwnProperty.call(input.baseSnapshot, key)
      ) {
        return input.baseSnapshot[key] as ProfileMergeRecord[K];
      }
      return serverRecord[key];
    };

    const clientPreferredVessels =
      input.preferredVesselTypes && input.preferredVesselTypes.length > 0
        ? input.preferredVesselTypes
        : serverRecord.preferredVesselTypes.length > 0
          ? serverRecord.preferredVesselTypes
          : ['BULK_CARRIER'];

    const clientRecord: ProfileMergeRecord = {
      fullName: input.fullName?.trim() || fallbackForOmitted('fullName'),
      phone: input.phone?.trim() ? input.phone.trim() : fallbackForOmitted('phone'),
      dateOfBirth:
        input.dateOfBirth !== undefined
          ? input.dateOfBirth?.trim() || null
          : fallbackForOmitted('dateOfBirth'),
      homeCityVi: input.homeCityVi?.trim() || fallbackForOmitted('homeCityVi'),
      nearestPortCode: input.nearestPortCode?.trim() || fallbackForOmitted('nearestPortCode'),
      seamanBookNumber:
        input.seamanBookNumber !== undefined
          ? input.seamanBookNumber
          : fallbackForOmitted('seamanBookNumber'),
      passportNumber:
        input.passportNumber !== undefined
          ? input.passportNumber
          : fallbackForOmitted('passportNumber'),
      currentRankCode: input.currentRankCode || fallbackForOmitted('currentRankCode'),
      certificateGradeVi:
        input.certificateGradeVi?.trim()
          ? input.certificateGradeVi.trim()
          : input.certificateGradeVi === '' &&
              shouldAttemptMerge &&
              input.baseSnapshot &&
              Object.prototype.hasOwnProperty.call(input.baseSnapshot, 'certificateGradeVi')
            ? ''
            : serverRecord.certificateGradeVi,
      englishLevelVi:
        input.englishLevelVi?.trim()
          ? input.englishLevelVi.trim()
          : input.englishLevelVi === '' &&
              shouldAttemptMerge &&
              input.baseSnapshot &&
              Object.prototype.hasOwnProperty.call(input.baseSnapshot, 'englishLevelVi')
            ? ''
            : serverRecord.englishLevelVi,
      isAvailable: input.isAvailable,
      seaStatus:
        input.seaStatus !== undefined
          ? input.seaStatus
          : input.isAvailable === false
            ? 'ONBOARD'
            : fallbackForOmitted('seaStatus'),
      estimatedSignOffDate:
        input.estimatedSignOffDate !== undefined
          ? input.estimatedSignOffDate?.trim() || null
          : fallbackForOmitted('estimatedSignOffDate'),
      readyToJoinDate:
        input.readyToJoinDate !== undefined
          ? input.readyToJoinDate?.trim() || null
          : fallbackForOmitted('readyToJoinDate'),
      preferredRoute: input.preferredRoute ?? fallbackForOmitted('preferredRoute'),
      preferredVesselTypes: clientPreferredVessels,
      expectedSalaryMin:
        input.expectedSalaryMin !== undefined
          ? input.expectedSalaryMin
          : fallbackForOmitted('expectedSalaryMin'),
      expectedCurrency: input.expectedCurrency ?? fallbackForOmitted('expectedCurrency'),
      bio: input.bio !== undefined ? input.bio : fallbackForOmitted('bio'),
      defaultCoverNote:
        input.defaultCoverNote !== undefined
          ? input.defaultCoverNote
          : fallbackForOmitted('defaultCoverNote'),
      appliedTemplateId:
        input.appliedTemplateId !== undefined
          ? input.appliedTemplateId
          : fallbackForOmitted('appliedTemplateId'),
    };

    let targetRecord: ProfileMergeRecord = clientRecord;
    const nextVersion = (currentProfileRow?.version ?? 1) + 1;

    if (shouldAttemptMerge) {
      const mergeRes = threeWayMergeRecord({
        fields: PROFILE_MERGE_FIELDS,
        baseSnapshot: input.baseSnapshot ?? null,
        serverRecord,
        clientRecord,
      });

      if (mergeRes.hasConflict) {
        const conflict: SyncConflictItemDto = {
          conflictId: `conflict_profile_${user.sub}_${currentProfileRow.version}`,
          entityType: 'PROFILE',
          entityId: user.sub,
          kind: 'FIELD_CONFLICT',
          labelVi: 'Hồ sơ cơ bản thuyền viên',
          serverVersion: currentProfileRow.version,
          clientBaseVersion: input.baseVersion!,
          conflictingFields: mergeRes.conflictingFields,
          clientRecord,
          serverRecord,
          detectedAt: new Date().toISOString(),
        };
        return {
          ...current,
          conflict,
        };
      }

      targetRecord = mergeRes.merged;
    }

    const nextFullName = targetRecord.fullName.trim() || current.fullName;
    const nextPhone = targetRecord.phone.trim() || null;
    const nextDateOfBirth = targetRecord.dateOfBirth || null;
    const nextHomeCity = targetRecord.homeCityVi;
    const nextNearestPort = targetRecord.nearestPortCode || 'VN_HPH';
    const nextSeamanBook = targetRecord.seamanBookNumber;
    const nextPassport = targetRecord.passportNumber;
    const nextRankCode = targetRecord.currentRankCode || current.currentRankCode;
    const nextCertGrade = targetRecord.certificateGradeVi;
    const nextEnglish = targetRecord.englishLevelVi;
    const nextIsAvailable = targetRecord.isAvailable;
    const nextSeaStatus =
      targetRecord.seaStatus ?? (nextIsAvailable ? 'READY_TO_JOIN' : 'ONBOARD');
    const nextEstimatedSignOffDate = targetRecord.estimatedSignOffDate || null;
    const nextReadyDate = targetRecord.readyToJoinDate || null;
    const nextPreferredRoute = targetRecord.preferredRoute;
    const preferredVesselTypes =
      targetRecord.preferredVesselTypes.length > 0
        ? targetRecord.preferredVesselTypes
        : ['BULK_CARRIER'];
    const nextExpectedSalaryMin = targetRecord.expectedSalaryMin;
    const nextExpectedCurrency = targetRecord.expectedCurrency;
    const nextBio = targetRecord.bio;
    const nextDefaultCoverNote = targetRecord.defaultCoverNote;
    const nextAppliedTemplateId = targetRecord.appliedTemplateId;

    const now = new Date();

    const updated = await this.db.transaction(async (tx) => {
      if (nextFullName && nextFullName !== current.fullName) {
        await tx
          .update(users)
          .set({ fullName: nextFullName, updatedAt: now })
          .where(eq(users.id, user.sub));
      }

      if (nextPhone && nextPhone !== current.phone) {
        const [phoneConflict] = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.phone, nextPhone))
          .limit(1);
        if (!phoneConflict || phoneConflict.id === user.sub) {
          await tx
            .update(users)
            .set({ phone: nextPhone, updatedAt: now })
            .where(eq(users.id, user.sub));
        }
      }

      const [profileRow] = await tx
        .insert(seafarerProfiles)
        .values({
          userId: user.sub,
          dateOfBirth: nextDateOfBirth,
          homeCityVi: nextHomeCity,
          nearestPortCode: nextNearestPort,
          seamanBookNumber: nextSeamanBook,
          passportNumber: nextPassport,
          currentRankCode: nextRankCode,
          certificateGradeVi: nextCertGrade,
          englishLevelVi: nextEnglish,
          isAvailable: nextIsAvailable,
          seaStatus: nextSeaStatus,
          estimatedSignOffDate: nextEstimatedSignOffDate,
          readyToJoinDate: nextReadyDate,
          preferredRoute: nextPreferredRoute,
          preferredVesselTypes,
          expectedSalaryMin: nextExpectedSalaryMin,
          expectedCurrency: nextExpectedCurrency,
          bio: nextBio,
          defaultCoverNote: nextDefaultCoverNote,
          appliedTemplateId: nextAppliedTemplateId,
          version: nextVersion,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: seafarerProfiles.userId,
          set: {
            dateOfBirth: nextDateOfBirth,
            homeCityVi: nextHomeCity,
            nearestPortCode: nextNearestPort,
            seamanBookNumber: nextSeamanBook,
            passportNumber: nextPassport,
            currentRankCode: nextRankCode,
            certificateGradeVi: nextCertGrade,
            englishLevelVi: nextEnglish,
            isAvailable: nextIsAvailable,
            seaStatus: nextSeaStatus,
            estimatedSignOffDate: nextEstimatedSignOffDate,
            readyToJoinDate: nextReadyDate,
            preferredRoute: nextPreferredRoute,
            preferredVesselTypes,
            expectedSalaryMin: nextExpectedSalaryMin,
            expectedCurrency: nextExpectedCurrency,
            bio: nextBio,
            defaultCoverNote: nextDefaultCoverNote,
            appliedTemplateId: nextAppliedTemplateId,
            version: nextVersion,
            updatedAt: now,
          },
        })
        .returning();

      const rankInfo = this.rankByCode.get(nextRankCode);
      await tx
        .update(seafarerTalents)
        .set({
          fullName: nextFullName,
          rankCode: nextRankCode,
          department: rankInfo?.department ?? 'DECK',
          certificateGradeVi: nextCertGrade || 'GCNKNCM Chuẩn STCW',
          preferredVesselTypes,
          preferredRoute: nextPreferredRoute,
          isAvailable: nextIsAvailable,
          ...(nextReadyDate ? { readyToJoinDate: nextReadyDate } : {}),
          ...(nextExpectedSalaryMin !== null ? { expectedSalaryMin: nextExpectedSalaryMin } : {}),
          expectedCurrency: nextExpectedCurrency,
          homeCityVi: nextHomeCity || 'Hải Phòng',
          englishLevelVi: nextEnglish || 'Giao tiếp Hàng hải cơ bản',
          updatedAt: now,
        })
        .where(eq(seafarerTalents.userId, user.sub));

      const [userRow] = await tx.select().from(users).where(eq(users.id, user.sub)).limit(1);

      return { userRow: userRow!, profileRow: profileRow! };
    });

    await this.bumpCacheVersions('talents:v');
    return this.mapSeafarerProfileToDto(updated.userRow, updated.profileRow);
  }

  async listSeafarerCvs(
    user: JwtUserPayload,
    queryEmail?: string,
  ): Promise<SeafarerCvDocument[]> {
    if (queryEmail && queryEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
      throw new ForbiddenException('Bạn không có quyền xem danh sách CV của thuyền viên khác');
    }

    const rows = await this.db
      .select()
      .from(seafarerCvs)
      .where(eq(seafarerCvs.seafarerId, user.sub))
      .orderBy(desc(seafarerCvs.isDefaultForApply), desc(seafarerCvs.updatedAt));

    return rows.map((r) => ({
      ...r.cvDataJson,
      id: r.id,
      cvTitle: r.cvTitle,
      isDefaultForApply: r.isDefaultForApply,
      version: r.version,
      updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt),
    }));
  }

  async saveSeafarerCv(
    user: JwtUserPayload,
    input: SaveSeafarerCvInput,
    overrideId?: string,
  ): Promise<SeafarerCvDocument> {
    const recordId = overrideId || input.id;
    const now = new Date();
    const nowIso = now.toISOString();

    const record: SeafarerCvDocument = {
      id: recordId,
      cvTitle: input.cvTitle,
      isDefaultForApply: input.isDefaultForApply,
      layoutStyle: input.layoutStyle,
      themeColor: input.themeColor,
      docLanguage: input.docLanguage,
      sourceTemplateId: input.sourceTemplateId ?? null,
      hiddenSections: input.hiddenSections,
      sectionOrder: input.sectionOrder,
      hiddenPersonalFields: input.hiddenPersonalFields ?? [],
      customPersonalFields: input.customPersonalFields ?? [],
      customSections: input.customSections ?? [],
      avatarInitialsOrUrl: input.avatarInitialsOrUrl,
      fullName: input.fullName,
      targetPositionTitle: input.targetPositionTitle,
      rankCode: input.rankCode,
      certificateGradeText: input.certificateGradeText,
      phone: input.phone,
      email: input.email || user.email,
      dateOfBirth: input.dateOfBirth,
      addressText: input.addressText,
      seamanBookNumber: input.seamanBookNumber,
      passportNumber: input.passportNumber,
      availabilityText: input.availabilityText,
      readyToJoinDate: input.readyToJoinDate,
      expectedSalaryText: input.expectedSalaryText,
      expectedSalaryMin: input.expectedSalaryMin,
      expectedCurrency: input.expectedCurrency,
      summaryText: input.summaryText,
      experiences: input.experiences,
      certificates: input.certificates,
      educations: input.educations,
      skills: input.skills,
      references: input.references,
      updatedAt: nowIso,
    };

    const saved = await this.db.transaction(async (tx) => {
      await tx
        .insert(seafarerProfiles)
        .values({
          userId: user.sub,
          currentRankCode: input.rankCode || 'ABLE_SEAMAN',
          isAvailable: true,
          preferredRoute: 'BOTH',
          expectedCurrency: 'VND',
        })
        .onConflictDoNothing();

      const [existingById] = await tx
        .select()
        .from(seafarerCvs)
        .where(eq(seafarerCvs.id, recordId))
        .limit(1);

      if (existingById && existingById.seafarerId !== user.sub) {
        throw new ForbiddenException('Bạn không có quyền chỉnh sửa CV của thuyền viên khác');
      }

      if (existingById && input.forceResolution === 'SERVER_WINS') {
        return {
          cv: {
            ...existingById.cvDataJson,
            id: existingById.id,
            version: existingById.version,
          } as SeafarerCvDocument,
          didWrite: false,
        };
      }

      let recordToSave: SeafarerCvDocument = { ...record };
      const nextVersion = existingById ? existingById.version + 1 : 1;

      if (
        existingById &&
        typeof input.baseVersion === 'number' &&
        input.forceResolution !== 'CLIENT_WINS' &&
        input.baseVersion < existingById.version
      ) {
        const serverCvRecord: SeafarerCvDocument & Record<string, unknown> = {
          ...existingById.cvDataJson,
          id: existingById.id,
          cvTitle: existingById.cvDataJson.cvTitle ?? existingById.cvTitle,
          isDefaultForApply:
            existingById.cvDataJson.isDefaultForApply ?? existingById.isDefaultForApply,
          hiddenSections: existingById.cvDataJson.hiddenSections ?? [],
          hiddenPersonalFields: existingById.cvDataJson.hiddenPersonalFields ?? [],
          customPersonalFields: existingById.cvDataJson.customPersonalFields ?? [],
          customSections: existingById.cvDataJson.customSections ?? [],
          experiences: existingById.cvDataJson.experiences ?? [],
          certificates: existingById.cvDataJson.certificates ?? [],
          educations: existingById.cvDataJson.educations ?? [],
          skills: existingById.cvDataJson.skills ?? [],
          references: existingById.cvDataJson.references ?? [],
        };

        const rawBase = input.baseSnapshot ?? null;
        const normalizedBase =
          rawBase && 'cvTitle' in rawBase
            ? {
                hiddenPersonalFields: [],
                customPersonalFields: [],
                customSections: [],
                ...rawBase,
              }
            : rawBase;

        const mergeRes = threeWayMergeRecord({
          fields: CV_MERGE_FIELDS,
          baseSnapshot: normalizedBase,
          serverRecord: serverCvRecord,
          clientRecord: record as SeafarerCvDocument & Record<string, unknown>,
        });

        if (mergeRes.hasConflict) {
          throw new ConflictException({
            message: 'Bản CV này đã được chỉnh sửa trên một thiết bị khác',
            conflict: {
              conflictId: `conflict_cv_${recordId}_${existingById.version}`,
              entityType: 'CV',
              entityId: recordId,
              kind: 'FIELD_CONFLICT',
              labelVi: existingById.cvTitle,
              serverVersion: existingById.version,
              clientBaseVersion: input.baseVersion,
              conflictingFields: mergeRes.conflictingFields,
              clientRecord: record as unknown as Record<string, unknown>,
              serverRecord: existingById.cvDataJson as unknown as Record<string, unknown>,
              detectedAt: nowIso,
            } satisfies SyncConflictItemDto,
          });
        }

        recordToSave = {
          ...record,
          ...(mergeRes.merged as SeafarerCvDocument),
          id: recordId,
          updatedAt: nowIso,
        };
      }

      const existingCountRows = await tx
        .select({ total: count() })
        .from(seafarerCvs)
        .where(eq(seafarerCvs.seafarerId, user.sub));
      const hasAnyOther = Number(existingCountRows[0]?.total ?? 0) > (existingById ? 1 : 0);

      if (!hasAnyOther) {
        recordToSave.isDefaultForApply = true;
      }

      recordToSave.version = nextVersion;

      if (recordToSave.isDefaultForApply) {
        await tx
          .update(seafarerCvs)
          .set({ isDefaultForApply: false })
          .where(eq(seafarerCvs.seafarerId, user.sub));
      }

      await tx
        .insert(seafarerCvs)
        .values({
          id: recordId,
          seafarerId: user.sub,
          cvTitle: recordToSave.cvTitle,
          isDefaultForApply: recordToSave.isDefaultForApply,
          layoutStyle: recordToSave.layoutStyle,
          themeColor: recordToSave.themeColor,
          cvDataJson: recordToSave,
          version: nextVersion,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: seafarerCvs.id,
          set: {
            cvTitle: recordToSave.cvTitle,
            isDefaultForApply: recordToSave.isDefaultForApply,
            layoutStyle: recordToSave.layoutStyle,
            themeColor: recordToSave.themeColor,
            cvDataJson: recordToSave,
            version: nextVersion,
            updatedAt: now,
          },
        });

      await this.syncTalentDefaultCv(tx, user.sub);
      return { cv: recordToSave, didWrite: true };
    });

    if (saved.didWrite) {
      await this.bumpCacheVersions('talents:v');
    }
    return saved.cv;
  }

  async deleteSeafarerCv(
    user: JwtUserPayload,
    cvId: string,
    queryEmail?: string,
  ): Promise<{ deletedId: string; remaining: number }> {
    if (queryEmail && queryEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
      throw new ForbiddenException('Bạn không có quyền xóa CV của thuyền viên khác');
    }

    const [existing] = await this.db
      .select({ id: seafarerCvs.id, seafarerId: seafarerCvs.seafarerId })
      .from(seafarerCvs)
      .where(eq(seafarerCvs.id, cvId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy bản CV cần xóa');
    }
    if (existing.seafarerId !== user.sub) {
      throw new ForbiddenException('Bạn không có quyền xóa CV của thuyền viên khác');
    }

    const remaining = await this.db.transaction(async (tx) => {
      await tx
        .delete(seafarerCvs)
        .where(and(eq(seafarerCvs.id, cvId), eq(seafarerCvs.seafarerId, user.sub)));

      const remainingRows = await tx
        .select({
          id: seafarerCvs.id,
          isDefaultForApply: seafarerCvs.isDefaultForApply,
        })
        .from(seafarerCvs)
        .where(eq(seafarerCvs.seafarerId, user.sub))
        .orderBy(desc(seafarerCvs.updatedAt));

      if (remainingRows.length > 0 && !remainingRows.some((r) => r.isDefaultForApply)) {
        await tx
          .update(seafarerCvs)
          .set({ isDefaultForApply: true })
          .where(eq(seafarerCvs.id, remainingRows[0]!.id));
      }

      await this.syncTalentDefaultCv(tx, user.sub);
      return remainingRows.length;
    });

    await this.bumpCacheVersions('talents:v');
    return { deletedId: cvId, remaining };
  }

  private async syncTalentDefaultCv(tx: DrizzleDatabase, seafarerId: string): Promise<void> {
    const [defaultRow] = await tx
      .select({ id: seafarerCvs.id })
      .from(seafarerCvs)
      .where(eq(seafarerCvs.seafarerId, seafarerId))
      .orderBy(desc(seafarerCvs.isDefaultForApply), desc(seafarerCvs.updatedAt))
      .limit(1);

    await tx
      .update(seafarerTalents)
      .set({
        defaultCvId: defaultRow?.id ?? null,
        updatedAt: new Date(),
      })
      .where(eq(seafarerTalents.userId, seafarerId));
  }

  // =========================================================================
  // DTO Mappers
  // =========================================================================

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

  private mapCompanyRowToFullDto(
    c: typeof companies.$inferSelect,
    managedVesselCount: number,
  ): CompanyFullDto {
    return {
      ...this.mapCompanyRowToDto(c, managedVesselCount),
      licensePrivateFileKey: c.licensePrivateFileKey ?? null,
      logoPublicUrl: c.logoPublicUrl ?? null,
      contactEmail: c.contactEmail ?? null,
      contactPhone: c.contactPhone ?? null,
      address: c.address ?? null,
      kycRejectionReason: c.kycRejectionReason ?? null,
      kycSubmittedAt: c.kycSubmittedAt ? c.kycSubmittedAt.toISOString() : null,
      reviewCount: c.reviewCount ?? 0,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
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
      wageUnit: (j.wageUnit === 'PER_DAY' ? 'PER_DAY' : 'PER_MONTH') as 'PER_MONTH' | 'PER_DAY',
      victuallingAllowanceText: j.victuallingAllowanceText,
      victuallingMode:
        j.victuallingMode === 'CASH_ALLOWANCE' ? 'CASH_ALLOWANCE' : 'ONBOARD_CATERING',
      rejoiningBonusText: j.rejoiningBonusText ?? null,
      joiningPortCode: j.joiningPortCode ?? 'VN_HPH',
      workCountryCode: j.workCountryCode || resolvedLoc.country.code,
      workRegionCode: j.workRegionCode || resolvedLoc.region.code,
      crewNationalityMode,
      estimatedSignOnDate: j.estimatedSignOnDate
        ? String(j.estimatedSignOnDate).slice(0, 10)
        : '2027-01-15',
      contractMonths: j.contractMonths,
      contractToleranceText: j.contractToleranceText || `${j.contractMonths} tháng (±1)`,
      vacanciesCount: j.vacanciesCount ?? 1,
      minDwt: j.minDwt ?? null,
      minEngineKw: j.minEngineKw ?? null,
      minRankExperienceMonths: j.minRankExperienceMonths,
      minVesselTypeExperienceMonths: j.minVesselTypeExperienceMonths ?? 0,
      maxAge: j.maxAge ?? null,
      minMarlinsScore: j.minMarlinsScore ?? null,
      visaRequirement: (j.visaRequirement || 'NONE') as NonNullable<
        MaritimeJobListingDto['visaRequirement']
      >,
      cargoGearOrEngineReqVi: j.cargoGearOrEngineReqVi ?? null,
      onboardInternet: (j.onboardInternet || 'LIMITED_QUOTA') as NonNullable<
        MaritimeJobListingDto['onboardInternet']
      >,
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
      viewCount: j.viewCount,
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

  private mapTalentRowToDto(
    t: typeof seafarerTalents.$inferSelect,
    opts: {
      isContactUnlocked: boolean;
      contactPhone: string | null;
      contactEmail: string | null;
      seamanBookMasked: string | null;
      passportMasked: string | null;
    },
  ): SeafarerTalentDto {
    const rankInfo = this.rankByCode.get(t.rankCode);
    return {
      id: t.id,
      userId: t.userId ?? null,
      fullName: t.fullName,
      rankCode: t.rankCode,
      department: (t.department || rankInfo?.department || 'DECK') as MaritimeDepartment,
      certificateGradeVi: t.certificateGradeVi,
      totalSeaMonths: t.totalSeaMonths,
      preferredVesselTypes: Array.isArray(t.preferredVesselTypes)
        ? t.preferredVesselTypes
        : ['BULK_CARRIER'],
      preferredRoute: t.preferredRoute,
      isAvailable: t.isAvailable,
      readyToJoinDate: t.readyToJoinDate,
      expectedSalaryMin: t.expectedSalaryMin,
      expectedCurrency: t.expectedCurrency,
      verifiedCertCodes: Array.isArray(t.verifiedCertCodes) ? t.verifiedCertCodes : [],
      homeCityVi: t.homeCityVi,
      englishLevelVi: t.englishLevelVi,
      preferredCountries: Array.isArray(t.preferredCountries)
        ? t.preferredCountries
        : ['VN', 'SG', 'JP', 'KR'],
      isContactUnlocked: opts.isContactUnlocked,
      contactPhone: opts.isContactUnlocked ? opts.contactPhone : null,
      contactEmail: opts.isContactUnlocked ? opts.contactEmail : null,
      defaultCvId: opts.isContactUnlocked ? (t.defaultCvId ?? null) : null,
      seamanBookMasked: opts.seamanBookMasked,
      passportMasked: opts.passportMasked,
    };
  }

  private mapInvitationRowToDto(
    inv: typeof jobInvitations.$inferSelect,
    job: typeof jobPosts.$inferSelect,
    company: typeof companies.$inferSelect,
    seafarerName?: string,
  ): JobInvitationDto {
    return {
      id: inv.id,
      jobId: inv.jobId,
      jobTitle: job.title,
      companyId: inv.companyId,
      companyName: company.name,
      companyLogoUrl: company.logoPublicUrl ?? null,
      rankCode: job.rankCode,
      vesselTypeCode: job.vesselTypeCode,
      salaryText: formatMaritimeSalary(
        job.salaryMin,
        job.salaryMax,
        job.currency,
        'vi',
        job.wageUnit === 'PER_DAY' ? 'PER_DAY' : 'PER_MONTH',
      ),
      joiningPortCode: job.joiningPortCode ?? 'VN_HPH',
      talentId: inv.talentId,
      seafarerUserId: inv.seafarerUserId,
      ...(seafarerName ? { seafarerName } : {}),
      invitedByUserId: inv.invitedByUserId,
      message: inv.message ?? null,
      status: inv.status as JobInvitationDto['status'],
      applicationId: inv.applicationId ?? null,
      respondedAt: inv.respondedAt ? inv.respondedAt.toISOString() : null,
      createdAt: inv.createdAt.toISOString(),
    };
  }

  private mapInterviewRowToDto(row: typeof interviews.$inferSelect): InterviewDto {
    return {
      id: row.id,
      applicationId: row.applicationId,
      scheduledAt: row.scheduledAt.toISOString(),
      mode: row.mode as InterviewDto['mode'],
      locationOrLink: row.locationOrLink,
      interviewerName: row.interviewerName ?? null,
      notes: row.notes ?? null,
      confirmationStatus: row.confirmationStatus as InterviewDto['confirmationStatus'],
      seafarerNote: row.seafarerNote ?? null,
      createdByUserId: row.createdByUserId,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private mapOfferRowToDto(row: typeof jobOffers.$inferSelect): JobOfferDto {
    return {
      id: row.id,
      applicationId: row.applicationId,
      versionNumber: row.versionNumber ?? 1,
      previousOfferId: row.previousOfferId ?? null,
      agreedSalary: row.agreedSalary,
      currency: row.currency,
      victuallingAllowance: row.victuallingAllowance ?? null,
      joiningPortCode: row.joiningPortCode ?? null,
      portAgentName: row.portAgentName ?? null,
      portAgentContact: row.portAgentContact ?? null,
      expectedFlightDate: row.expectedFlightDate
        ? String(row.expectedFlightDate).slice(0, 10)
        : null,
      contractMonths: row.contractMonths ?? null,
      vesselDisclosedName: row.vesselDisclosedName ?? null,
      vesselDisclosedImoOrVr: row.vesselDisclosedImoOrVr ?? null,
      notes: row.notes ?? null,
      status: row.status as JobOfferDto['status'],
      respondedAt: row.respondedAt ? row.respondedAt.toISOString() : null,
      createdByUserId: row.createdByUserId,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private mapSeafarerProfileToDto(
    userRow: typeof users.$inferSelect,
    profile: typeof seafarerProfiles.$inferSelect,
  ): SeafarerBasicProfileDto {
    const seaStatus: 'ONBOARD' | 'SHORE_LEAVE' | 'READY_TO_JOIN' =
      profile.seaStatus === 'ONBOARD' || profile.seaStatus === 'SHORE_LEAVE'
        ? profile.seaStatus
        : profile.isAvailable
          ? 'READY_TO_JOIN'
          : 'ONBOARD';
    return {
      fullName: userRow.fullName,
      email: userRow.email,
      phone: userRow.phone ?? '',
      dateOfBirth: profile.dateOfBirth ? String(profile.dateOfBirth).slice(0, 10) : null,
      homeCityVi: profile.homeCityVi ?? '',
      nearestPortCode: profile.nearestPortCode ?? 'VN_HPH',
      seamanBookNumber: profile.seamanBookNumber ?? null,
      passportNumber: profile.passportNumber ?? null,
      currentRankCode: profile.currentRankCode,
      certificateGradeVi: profile.certificateGradeVi ?? '',
      englishLevelVi: profile.englishLevelVi ?? '',
      isAvailable: profile.isAvailable,
      seaStatus,
      estimatedSignOffDate: profile.estimatedSignOffDate
        ? String(profile.estimatedSignOffDate).slice(0, 10)
        : null,
      readyToJoinDate: profile.readyToJoinDate ? String(profile.readyToJoinDate).slice(0, 10) : null,
      preferredRoute: profile.preferredRoute,
      preferredVesselTypes: Array.isArray(profile.preferredVesselTypes)
        ? profile.preferredVesselTypes
        : ['BULK_CARRIER'],
      expectedSalaryMin: profile.expectedSalaryMin ?? null,
      expectedCurrency: profile.expectedCurrency,
      bio: profile.bio ?? null,
      defaultCoverNote: profile.defaultCoverNote ?? null,
      appliedTemplateId: profile.appliedTemplateId ?? null,
      version: profile.version,
      updatedAt:
        profile.updatedAt instanceof Date
          ? profile.updatedAt.toISOString()
          : String(profile.updatedAt),
    };
  }

  private mapProjectedApplicationToDto(
    row: {
      id: string;
      jobId: string;
      candidateName: string;
      candidateEmail: string;
      candidatePhone: string;
      currentRankCode: string;
      totalSeaMonths: number;
      readyToJoinDate: string | null;
      matchScore: number;
      matchResult: QualificationMatchResult | null;
      matchBreakdown: unknown;
      stage: ApplicationStage;
      source?: string;
      verifiedCertCodesAtApply?: string[];
      selfDeclaredCertCodesAtApply?: string[];
      sharePrivateDocs: boolean;
      homeCityVi: string | null;
      seamanBookNumber: string | null;
      certificateGradeVi: string | null;
      englishLevelVi: string | null;
      bio: string | null;
      templateIdUsed: string | null;
      attachedCvId: string | null;
      attachedCvTitle: string | null;
      coverNote: string | null;
      createdAt: Date | string;
      updatedAt: Date | string;
      jobTitle: string;
      jobRankCode: string;
      jobVesselTypeCode: string;
      jobSalaryMin: number;
      jobSalaryMax: number | null;
      jobCurrency: 'VND' | 'USD';
      jobJoiningPortCode: string | null;
      companyName: string;
    },
    opts?: {
      attachedCvSnapshot?: SeafarerCvDocument | null;
      unmaskSensitiveDocs?: boolean;
      applicantCertificates?: ApplicantCertificateDto[];
      applicantSeaServices?: SeaServiceLogDto[];
      interview?: InterviewDto | null;
      offer?: JobOfferDto | null;
      offerHistory?: JobOfferDto[];
      disclosedVessel?: VesselSpecDto | null;
    },
  ): JobApplicationDto & { applicantSeaServices?: SeaServiceLogDto[] } {
    const fallbackMatch: QualificationMatchResult = {
      totalScore: row.matchScore,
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

    const matchResult =
      row.matchResult ??
      (row.matchBreakdown as QualificationMatchResult | null) ??
      fallbackMatch;

    const seamanBookMasked = maskDocumentNumber(row.seamanBookNumber, 4);
    const seamanBookOut = opts?.unmaskSensitiveDocs
      ? (row.seamanBookNumber ?? null)
      : seamanBookMasked;

    return {
      id: row.id,
      jobId: row.jobId,
      jobTitle: row.jobTitle,
      companyName: row.companyName,
      rankCode: row.jobRankCode,
      vesselTypeCode: row.jobVesselTypeCode,
      salaryText: formatMaritimeSalary(row.jobSalaryMin, row.jobSalaryMax, row.jobCurrency),
      joiningPortCode: row.jobJoiningPortCode ?? 'VN_HPH',
      candidateName: row.candidateName,
      candidateEmail: row.candidateEmail,
      candidatePhone: row.candidatePhone,
      currentRankCode: row.currentRankCode,
      totalSeaMonths: row.totalSeaMonths,
      readyToJoinDate: row.readyToJoinDate ?? null,
      matchScore: row.matchScore,
      matchResult,
      stage: row.stage,
      source: (row.source as 'DIRECT_APPLY' | 'JOB_INVITATION') ?? 'DIRECT_APPLY',
      verifiedCertCodes: Array.isArray(row.verifiedCertCodesAtApply)
        ? row.verifiedCertCodesAtApply
        : [],
      selfDeclaredCertCodes: Array.isArray(row.selfDeclaredCertCodesAtApply)
        ? row.selfDeclaredCertCodesAtApply
        : [],
      sharePrivateDocs: row.sharePrivateDocs,
      homeCityVi: row.homeCityVi ?? null,
      seamanBookNumber: seamanBookOut,
      seamanBookNumberMasked: seamanBookMasked,
      certificateGradeVi: row.certificateGradeVi ?? null,
      englishLevelVi: row.englishLevelVi ?? null,
      bio: row.bio ?? null,
      templateIdUsed: row.templateIdUsed ?? null,
      attachedCvId: row.attachedCvId ?? null,
      attachedCvTitle: row.attachedCvTitle ?? null,
      ...(opts?.attachedCvSnapshot !== undefined
        ? { attachedCvSnapshot: opts.attachedCvSnapshot }
        : {}),
      ...(opts?.applicantCertificates !== undefined
        ? { applicantCertificates: opts.applicantCertificates }
        : {}),
      ...(opts?.applicantSeaServices !== undefined
        ? { applicantSeaServices: opts.applicantSeaServices }
        : {}),
      ...(opts?.interview !== undefined ? { interview: opts.interview } : {}),
      ...(opts?.offer !== undefined ? { offer: opts.offer } : {}),
      ...(opts?.offerHistory !== undefined ? { offerHistory: opts.offerHistory } : {}),
      ...(opts?.disclosedVessel !== undefined ? { disclosedVessel: opts.disclosedVessel } : {}),
      coverNote: row.coverNote ?? null,
      createdAt:
        row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
      updatedAt:
        row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt),
    };
  }

  private maskJobVesselIfHidden(job: MaritimeJobListingDto): MaritimeJobListingDto {
    if (!job.hideVesselName || !job.vessel) {
      return job;
    }
    return {
      ...job,
      vessel: {
        ...job.vessel,
        name: 'Tàu bảo mật tên thương mại',
        imoOrVrNumber: 'Hiển thị khi phỏng vấn',
      },
    };
  }

  // =========================================================================
  // 6. Recruitment Funnel & Velocity Analytics (Company & Platform)
  // =========================================================================

  async getEmployerAnalytics(user: JwtUserPayload): Promise<RecruitmentAnalyticsDto> {
    const { company } = await this.resolveEmployerContext(user.sub);
    return this.computeRecruitmentAnalytics('COMPANY', company.id);
  }

  async getPlatformAnalytics(): Promise<RecruitmentAnalyticsDto> {
    return this.computeRecruitmentAnalytics('PLATFORM');
  }

  private async computeRecruitmentAnalytics(
    scope: 'COMPANY' | 'PLATFORM',
    companyId?: string,
  ): Promise<RecruitmentAnalyticsDto> {
    const noteVi =
      'Các chỉ số tốc độ phản hồi và thời gian nhập tàu chỉ tính trên các hồ sơ có lịch sử sự kiện chuyển bước thực tế (không nội suy dữ liệu lịch sử trước khi ghi nhận sự kiện).';

    const jobRows = await this.db
      .select({
        id: jobPosts.id,
        title: jobPosts.title,
        rankCode: jobPosts.rankCode,
        status: jobPosts.status,
        viewCount: jobPosts.viewCount,
        createdAt: jobPosts.createdAt,
      })
      .from(jobPosts)
      .where(companyId ? eq(jobPosts.companyId, companyId) : undefined)
      .orderBy(desc(jobPosts.createdAt));

    if (jobRows.length === 0) {
      return {
        scope,
        companyId: companyId ?? null,
        funnel: {
          views: 0,
          applications: 0,
          shortlisted: 0,
          interviewed: 0,
          offered: 0,
          signedOn: 0,
          rejected: 0,
          withdrawn: 0,
        },
        velocity: {
          trackedApplicationsCount: 0,
          respondedApplicationsCount: 0,
          responseRatePercent: null,
          avgHoursToFirstResponse: null,
          avgDaysToSignOn: null,
          offerAcceptanceRatePercent: null,
          noteVi,
        },
        jobBreakdowns: [],
        generatedAt: new Date().toISOString(),
      };
    }

    const jobIds = jobRows.map((j) => j.id);

    const [appRows, eventRows, offerRows] = await Promise.all([
      this.db
        .select({
          id: applications.id,
          jobId: applications.jobId,
          stage: applications.stage,
          createdAt: applications.createdAt,
        })
        .from(applications)
        .where(inArray(applications.jobId, jobIds)),
      this.db
        .select()
        .from(applicationStageEvents)
        .where(
          companyId
            ? eq(applicationStageEvents.companyId, companyId)
            : inArray(applicationStageEvents.jobId, jobIds),
        )
        .orderBy(asc(applicationStageEvents.createdAt)),
      this.db
        .select({
          status: jobOffers.status,
        })
        .from(jobOffers)
        .innerJoin(applications, eq(jobOffers.applicationId, applications.id))
        .where(inArray(applications.jobId, jobIds)),
    ]);

    const eventsByAppId = new Map<string, Array<typeof applicationStageEvents.$inferSelect>>();
    for (const ev of eventRows) {
      const list = eventsByAppId.get(ev.applicationId);
      if (list) list.push(ev);
      else eventsByAppId.set(ev.applicationId, [ev]);
    }

    const appsByJobId = new Map<string, typeof appRows>();
    for (const app of appRows) {
      const list = appsByJobId.get(app.jobId);
      if (list) list.push(app);
      else appsByJobId.set(app.jobId, [app]);
    }

    const totalViews = jobRows.reduce((sum, j) => sum + Math.max(0, Number(j.viewCount ?? 0)), 0);
    let totalShortlisted = 0;
    let totalInterviewed = 0;
    let totalOffered = 0;
    let totalSignedOn = 0;
    let totalRejected = 0;
    let totalWithdrawn = 0;

    let trackedApplicationsCount = 0;
    let respondedApplicationsCount = 0;
    const responseHours: number[] = [];
    const signOnDays: number[] = [];

    const maxRankByAppId = new Map<string, number>();

    for (const app of appRows) {
      const appEvents = eventsByAppId.get(app.id) ?? [];
      let maxRank = STAGE_RANK[app.stage] ?? 0;
      for (const ev of appEvents) {
        maxRank = Math.max(
          maxRank,
          STAGE_RANK[ev.toStage] ?? 0,
          ev.fromStage ? (STAGE_RANK[ev.fromStage] ?? 0) : 0,
        );
      }
      maxRankByAppId.set(app.id, maxRank);

      if (maxRank >= 2) totalShortlisted += 1;
      if (maxRank >= 3) totalInterviewed += 1;
      if (maxRank >= 4) totalOffered += 1;
      if (maxRank >= 5) totalSignedOn += 1;
      if (app.stage === 'REJECTED') totalRejected += 1;
      if (app.stage === 'WITHDRAWN') totalWithdrawn += 1;

      if (appEvents.length > 0) {
        trackedApplicationsCount += 1;
        const appCreatedMs =
          app.createdAt instanceof Date
            ? app.createdAt.getTime()
            : new Date(String(app.createdAt)).getTime();

        const firstResponseEv = appEvents.find((ev) => {
          if (!EMPLOYER_RESPONSE_STAGES.has(ev.toStage)) return false;
          if (ev.fromStage === 'APPLIED') return true;
          if (ev.fromStage !== null && ev.fromStage !== 'WITHDRAWN') {
            const evMs =
              ev.createdAt instanceof Date
                ? ev.createdAt.getTime()
                : new Date(String(ev.createdAt)).getTime();
            return evMs >= appCreatedMs;
          }
          return false;
        });

        if (firstResponseEv) {
          respondedApplicationsCount += 1;
          const respMs =
            firstResponseEv.createdAt instanceof Date
              ? firstResponseEv.createdAt.getTime()
              : new Date(String(firstResponseEv.createdAt)).getTime();

          // Measure from the most recent APPLIED event prior to response if re-applied, else app.createdAt
          let startMs = appCreatedMs;
          for (const ev of appEvents) {
            if (ev.toStage === 'APPLIED') {
              const evMs =
                ev.createdAt instanceof Date
                  ? ev.createdAt.getTime()
                  : new Date(String(ev.createdAt)).getTime();
              if (evMs <= respMs) {
                startMs = evMs;
              }
            }
          }
          responseHours.push(Math.max(0, (respMs - startMs) / 3_600_000));
        }

        const signedOnEv = appEvents.find((ev) => ev.toStage === 'SIGNED_ON');
        if (signedOnEv) {
          const signMs =
            signedOnEv.createdAt instanceof Date
              ? signedOnEv.createdAt.getTime()
              : new Date(String(signedOnEv.createdAt)).getTime();
          signOnDays.push(Math.max(0, (signMs - appCreatedMs) / 86_400_000));
        }
      }
    }

    let acceptedOffers = 0;
    let declinedOffers = 0;
    for (const o of offerRows) {
      if (o.status === 'ACCEPTED') acceptedOffers += 1;
      else if (o.status === 'DECLINED') declinedOffers += 1;
    }
    const decidedOffers = acceptedOffers + declinedOffers;

    const funnel: RecruitmentFunnelDto = {
      views: totalViews,
      applications: appRows.length,
      shortlisted: totalShortlisted,
      interviewed: totalInterviewed,
      offered: totalOffered,
      signedOn: totalSignedOn,
      rejected: totalRejected,
      withdrawn: totalWithdrawn,
    };

    const velocity: RecruitmentVelocityMetricsDto = {
      trackedApplicationsCount,
      respondedApplicationsCount,
      responseRatePercent:
        trackedApplicationsCount > 0
          ? Math.round((respondedApplicationsCount / trackedApplicationsCount) * 100)
          : null,
      avgHoursToFirstResponse:
        responseHours.length > 0
          ? Math.round(
              (responseHours.reduce((a, b) => a + b, 0) / responseHours.length) * 10,
            ) / 10
          : null,
      avgDaysToSignOn:
        signOnDays.length > 0
          ? Math.round((signOnDays.reduce((a, b) => a + b, 0) / signOnDays.length) * 10) /
            10
          : null,
      offerAcceptanceRatePercent:
        decidedOffers > 0 ? Math.round((acceptedOffers / decidedOffers) * 100) : null,
      noteVi,
    };

    const jobBreakdowns: JobRecruitmentBreakdownDto[] = jobRows.map((job) => {
      const jobApps = appsByJobId.get(job.id) ?? [];
      const views = Math.max(0, Number(job.viewCount ?? 0));
      const applicationsCount = jobApps.length;
      let shortlistedOrBeyond = 0;
      let interviewedOrBeyond = 0;
      let offeredOrBeyond = 0;
      let signedOnCount = 0;

      for (const app of jobApps) {
        const rank = maxRankByAppId.get(app.id) ?? 0;
        if (rank >= 2) shortlistedOrBeyond += 1;
        if (rank >= 3) interviewedOrBeyond += 1;
        if (rank >= 4) offeredOrBeyond += 1;
        if (rank >= 5) signedOnCount += 1;
      }

      return {
        jobId: job.id,
        title: job.title,
        rankCode: job.rankCode,
        status: job.status,
        views,
        applications: applicationsCount,
        shortlistedOrBeyond,
        interviewedOrBeyond,
        offeredOrBeyond,
        signedOn: signedOnCount,
        conversionViewToApplyPercent:
          views > 0 ? Math.round((applicationsCount / views) * 1000) / 10 : 0,
        conversionApplyToSignOnPercent:
          applicationsCount > 0
            ? Math.round((signedOnCount / applicationsCount) * 1000) / 10
            : 0,
        createdAt:
          job.createdAt instanceof Date ? job.createdAt.toISOString() : String(job.createdAt),
      };
    });

    return {
      scope,
      companyId: companyId ?? null,
      funnel,
      velocity,
      jobBreakdowns,
      generatedAt: new Date().toISOString(),
    };
  }
}
