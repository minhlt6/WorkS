import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type {
  CreateMlcReportInput,
  CreateReviewInput,
  EndorseSeaServiceInput,
  MlcReportDto,
  ReviewDto,
  SeaServiceLogDto,
} from '@crewlink/shared-types';
import { and, desc, eq, ne, sql } from 'drizzle-orm';
import type { JwtUserPayload } from '../common/decorators/current-user.decorator';
import { DRIZZLE_DB, DrizzleDatabase } from '../database/database.module';
import {
  applications,
  companies,
  companyMembers,
  jobPosts,
  mlcReports,
  reviews,
  seaServiceLogs,
  seafarerTalents,
  users,
} from '../database/schema';
import { CacheService } from '../infra/cache.service';
import { NotificationsService } from '../notifications/notifications.service';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(value: string | undefined | null): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

@Injectable()
export class ReviewsService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: DrizzleDatabase,
    private readonly notifications: NotificationsService,
    @Optional() private readonly cache?: CacheService,
  ) {}

  async createReview(
    user: JwtUserPayload,
    applicationId: string,
    input: CreateReviewInput,
  ): Promise<ReviewDto> {
    if (!isValidUuid(applicationId)) {
      throw new NotFoundException('Không tìm thấy hồ sơ ứng tuyển');
    }

    const [row] = await this.db
      .select({
        app: applications,
        companyId: jobPosts.companyId,
        companyName: companies.name,
      })
      .from(applications)
      .innerJoin(jobPosts, eq(applications.jobId, jobPosts.id))
      .innerJoin(companies, eq(jobPosts.companyId, companies.id))
      .where(eq(applications.id, applicationId))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Không tìm thấy hồ sơ ứng tuyển');
    }

    if (row.app.stage !== 'SIGNED_ON') {
      throw new ConflictException(
        'Chỉ được đánh giá hai chiều sau khi hợp đồng đạt trạng thái Đã nhập tàu (SIGNED_ON)',
      );
    }

    let targetType: 'COMPANY' | 'SEAFARER';
    let targetId: string;

    if (user.role === 'SEAFARER') {
      if (row.app.seafarerId !== user.sub) {
        throw new ForbiddenException('Bạn không có quyền đánh giá đơn ứng tuyển của thuyền viên khác');
      }
      targetType = 'COMPANY';
      targetId = row.companyId;
    } else if (user.role === 'EMPLOYER') {
      const { companyId, memberRole } = await this.resolveEmployerMembership(user.sub);
      if (companyId !== row.companyId) {
        throw new ForbiddenException('Bạn không có quyền đánh giá đơn ứng tuyển của doanh nghiệp khác');
      }
      if (memberRole !== 'OWNER' && memberRole !== 'RECRUITER') {
        throw new ForbiddenException('Tài khoản VIEWER không có quyền gửi đánh giá');
      }
      targetType = 'SEAFARER';
      targetId = row.app.seafarerId;
    } else {
      throw new ForbiddenException('Vai trò hiện tại không hỗ trợ gửi đánh giá');
    }

    const [existing] = await this.db
      .select({ id: reviews.id })
      .from(reviews)
      .where(
        and(
          eq(reviews.applicationId, applicationId),
          eq(reviews.reviewerUserId, user.sub),
        ),
      )
      .limit(1);

    if (existing) {
      throw new ConflictException('Bạn đã gửi đánh giá cho hợp đồng này rồi');
    }

    const inserted = await this.db.transaction(async (tx) => {
      const [rev] = await tx
        .insert(reviews)
        .values({
          applicationId,
          reviewerUserId: user.sub,
          reviewerRole: user.role,
          targetType,
          targetId,
          rating: input.rating,
          paidOnTime: input.paidOnTime ?? null,
          vesselSafety: input.vesselSafety ?? null,
          noIllegalFee: input.noIllegalFee ?? null,
          comment: input.comment?.trim() || null,
        })
        .returning();

      if (targetType === 'COMPANY') {
        const [agg] = await tx
          .select({
            reviewCount: sql<number>`count(*)::int`,
            avgRating: sql<number>`coalesce(round(avg(${reviews.rating})::numeric, 2), 4.7)::float`,
          })
          .from(reviews)
          .where(
            and(
              eq(reviews.targetType, 'COMPANY'),
              eq(reviews.targetId, targetId),
            ),
          );

        const reviewCount = Number(agg?.reviewCount ?? 0);
        const avgRating =
          reviewCount > 0 && typeof agg?.avgRating === 'number' ? agg.avgRating : 4.7;

        await tx
          .update(companies)
          .set({
            rating: avgRating,
            reviewCount,
            updatedAt: new Date(),
          })
          .where(eq(companies.id, targetId));
      }

      return rev!;
    });

    if (targetType === 'COMPANY') {
      await Promise.allSettled([
        this.cache?.incr('companies:v'),
        this.cache?.incr('jobs:v'),
      ]);
    }

    const [reviewer] = await this.db
      .select({ fullName: users.fullName })
      .from(users)
      .where(eq(users.id, user.sub))
      .limit(1);

    return this.mapReviewRowToDto(inserted, reviewer?.fullName);
  }

  async getCompanyReviews(companyId: string): Promise<{
    companyId: string;
    rating: number;
    reviewCount: number;
    items: ReviewDto[];
  }> {
    if (!isValidUuid(companyId)) {
      throw new NotFoundException('Không tìm thấy doanh nghiệp');
    }

    const [company] = await this.db
      .select()
      .from(companies)
      .where(eq(companies.id, companyId))
      .limit(1);

    if (!company) {
      throw new NotFoundException('Không tìm thấy doanh nghiệp');
    }

    const rows = await this.db
      .select({
        review: reviews,
        reviewerName: users.fullName,
      })
      .from(reviews)
      .innerJoin(users, eq(reviews.reviewerUserId, users.id))
      .where(
        and(eq(reviews.targetType, 'COMPANY'), eq(reviews.targetId, companyId)),
      )
      .orderBy(desc(reviews.createdAt));

    return {
      companyId,
      rating: company.rating,
      reviewCount: company.reviewCount,
      items: rows.map((r) => this.mapReviewRowToDto(r.review, r.reviewerName)),
    };
  }

  async getTalentReviews(talentOrUserId: string): Promise<{
    talentId: string;
    seafarerUserId: string | null;
    averageRating: number | null;
    reviewCount: number;
    items: ReviewDto[];
  }> {
    if (!isValidUuid(talentOrUserId)) {
      throw new NotFoundException('Không tìm thấy hồ sơ thuyền viên');
    }

    const [talent] = await this.db
      .select()
      .from(seafarerTalents)
      .where(eq(seafarerTalents.id, talentOrUserId))
      .limit(1);

    const seafarerUserId = talent ? talent.userId : talentOrUserId;
    if (!talent) {
      const [userExists] = await this.db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, talentOrUserId))
        .limit(1);
      if (!userExists) {
        throw new NotFoundException('Không tìm thấy hồ sơ thuyền viên');
      }
    }

    if (!seafarerUserId) {
      return {
        talentId: talentOrUserId,
        seafarerUserId: null,
        averageRating: null,
        reviewCount: 0,
        items: [],
      };
    }

    const rows = await this.db
      .select({
        review: reviews,
        reviewerName: users.fullName,
      })
      .from(reviews)
      .innerJoin(users, eq(reviews.reviewerUserId, users.id))
      .where(
        and(
          eq(reviews.targetType, 'SEAFARER'),
          eq(reviews.targetId, seafarerUserId),
        ),
      )
      .orderBy(desc(reviews.createdAt));

    const reviewCount = rows.length;
    const averageRating =
      reviewCount > 0
        ? Math.round(
            (rows.reduce((sum, r) => sum + r.review.rating, 0) / reviewCount) * 100,
          ) / 100
        : null;

    return {
      talentId: talent?.id ?? talentOrUserId,
      seafarerUserId,
      averageRating,
      reviewCount,
      items: rows.map((r) => this.mapReviewRowToDto(r.review, r.reviewerName)),
    };
  }

  async getApplicationReviews(
    user: JwtUserPayload,
    applicationId: string,
  ): Promise<ReviewDto[]> {
    if (!isValidUuid(applicationId)) {
      throw new NotFoundException('Không tìm thấy hồ sơ ứng tuyển');
    }

    const [row] = await this.db
      .select({
        seafarerId: applications.seafarerId,
        companyId: jobPosts.companyId,
      })
      .from(applications)
      .innerJoin(jobPosts, eq(applications.jobId, jobPosts.id))
      .where(eq(applications.id, applicationId))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Không tìm thấy hồ sơ ứng tuyển');
    }

    if (user.role === 'SEAFARER') {
      if (row.seafarerId !== user.sub) {
        throw new ForbiddenException('Bạn không có quyền xem đánh giá của đơn ứng tuyển khác');
      }
    } else if (user.role === 'EMPLOYER') {
      const { companyId } = await this.resolveEmployerMembership(user.sub);
      if (row.companyId !== companyId) {
        throw new ForbiddenException('Bạn không có quyền xem đánh giá của doanh nghiệp khác');
      }
    }

    const rows = await this.db
      .select({
        review: reviews,
        reviewerName: users.fullName,
      })
      .from(reviews)
      .innerJoin(users, eq(reviews.reviewerUserId, users.id))
      .where(eq(reviews.applicationId, applicationId))
      .orderBy(desc(reviews.createdAt));

    return rows.map((r) => this.mapReviewRowToDto(r.review, r.reviewerName));
  }

  async endorseSeaService(
    user: JwtUserPayload,
    seaServiceId: string,
    input: EndorseSeaServiceInput,
  ): Promise<SeaServiceLogDto> {
    if (!isValidUuid(seaServiceId)) {
      throw new NotFoundException('Không tìm thấy nhật ký đi biển');
    }

    const { companyId, companyName, memberRole } =
      await this.resolveEmployerMembership(user.sub);
    if (memberRole !== 'OWNER' && memberRole !== 'RECRUITER') {
      throw new ForbiddenException('Tài khoản VIEWER không có quyền xác nhận thâm niên');
    }

    const [seaLog] = await this.db
      .select()
      .from(seaServiceLogs)
      .where(eq(seaServiceLogs.id, seaServiceId))
      .limit(1);

    if (!seaLog) {
      throw new NotFoundException('Không tìm thấy nhật ký đi biển');
    }

    // Verify seaLog.seafarerId has a real relationship (application / SIGNED_ON) with this company
    const appConditions = [
      eq(applications.seafarerId, seaLog.seafarerId),
      eq(jobPosts.companyId, companyId),
      ne(applications.stage, 'WITHDRAWN'),
    ];
    if (input.applicationId) {
      appConditions.push(eq(applications.id, input.applicationId));
    }

    const [companyRelation] = await this.db
      .select({ id: applications.id })
      .from(applications)
      .innerJoin(jobPosts, eq(applications.jobId, jobPosts.id))
      .where(and(...appConditions))
      .limit(1);

    if (!companyRelation) {
      throw new ForbiddenException(
        'Doanh nghiệp chỉ được xác nhận nhật ký đi biển của thuyền viên có đơn ứng tuyển hoặc hợp đồng với công ty',
      );
    }

    const now = new Date();
    const [updated] = await this.db
      .update(seaServiceLogs)
      .set({
        endorsementStatus: input.status,
        endorsedByCompanyId: companyId,
        endorsedAt: now,
        ...(input.applicationId ? { applicationId: input.applicationId } : {}),
        updatedAt: now,
      })
      .where(eq(seaServiceLogs.id, seaServiceId))
      .returning();

    const row = updated ?? seaLog;
    return {
      id: row.id,
      seafarerId: row.seafarerId,
      vesselName: row.vesselName,
      vesselTypeCode: row.vesselTypeCode,
      imoOrVrNumber: row.imoOrVrNumber ?? null,
      flagState: row.flagState ?? null,
      dwt: row.dwt ?? null,
      grt: row.grt ?? null,
      engineKw: row.engineKw ?? null,
      mainEngineMake: row.mainEngineMake ?? null,
      rankCode: row.rankCode,
      companyName: row.companyName ?? null,
      signOnDate: String(row.signOnDate).slice(0, 10),
      signOffDate: row.signOffDate ? String(row.signOffDate).slice(0, 10) : null,
      monthsServed: row.monthsServed,
      endorsementStatus: row.endorsementStatus as SeaServiceLogDto['endorsementStatus'],
      endorsedByCompanyId: row.endorsedByCompanyId ?? null,
      endorsedByCompanyName: companyName,
      endorsedAt: row.endorsedAt ? row.endorsedAt.toISOString() : null,
      applicationId: row.applicationId ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async createMlcReport(
    user: JwtUserPayload,
    input: CreateMlcReportInput,
  ): Promise<MlcReportDto> {
    let resolvedCompanyId = input.companyId ?? null;
    let jobTitle: string | null = null;
    let companyName: string | null = null;

    if (input.jobId) {
      const [job] = await this.db
        .select({ id: jobPosts.id, title: jobPosts.title, companyId: jobPosts.companyId })
        .from(jobPosts)
        .where(eq(jobPosts.id, input.jobId))
        .limit(1);

      if (!job) {
        throw new NotFoundException('Không tìm thấy tin tuyển dụng cần báo cáo');
      }
      jobTitle = job.title;
      resolvedCompanyId = resolvedCompanyId ?? job.companyId;
    }

    if (resolvedCompanyId) {
      const [comp] = await this.db
        .select({ id: companies.id, name: companies.name })
        .from(companies)
        .where(eq(companies.id, resolvedCompanyId))
        .limit(1);

      if (!comp) {
        throw new NotFoundException('Không tìm thấy doanh nghiệp cần báo cáo');
      }
      companyName = comp.name;
    }

    const [created] = await this.db
      .insert(mlcReports)
      .values({
        reporterUserId: user.sub,
        jobId: input.jobId ?? null,
        companyId: resolvedCompanyId,
        reasonCode: input.reasonCode,
        description: input.description.trim(),
        status: 'OPEN',
      })
      .returning();

    const admins = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'ADMIN'));

    await Promise.allSettled(
      admins.map((admin) =>
        this.notifications.createAndDispatch({
          userId: admin.id,
          type: 'MLC_REPORT',
          titleVi: `Báo cáo vi phạm MLC 2006 mới (${input.reasonCode})`,
          titleEn: `New MLC 2006 Report (${input.reasonCode})`,
          bodyVi: `Phản ánh mới liên quan đến ${companyName ?? jobTitle ?? 'tin tuyển dụng'}: ${input.description.slice(0, 120)}`,
          bodyEn: `New report regarding ${companyName ?? jobTitle ?? 'vacancy'}: ${input.description.slice(0, 120)}`,
          dataJson: {
            reportId: created!.id,
            jobId: input.jobId ?? null,
            companyId: resolvedCompanyId,
          },
        }),
      ),
    );

    const [reporter] = await this.db
      .select({ fullName: users.fullName })
      .from(users)
      .where(eq(users.id, user.sub))
      .limit(1);

    return {
      id: created!.id,
      reporterUserId: created!.reporterUserId,
      reporterName: reporter?.fullName,
      jobId: created!.jobId ?? null,
      jobTitle,
      companyId: created!.companyId ?? null,
      companyName,
      reasonCode: created!.reasonCode as MlcReportDto['reasonCode'],
      description: created!.description,
      status: created!.status as MlcReportDto['status'],
      adminNote: created!.adminNote ?? null,
      resolvedByAdminId: created!.resolvedByAdminId ?? null,
      createdAt: created!.createdAt.toISOString(),
      updatedAt: created!.updatedAt.toISOString(),
    };
  }

  private async resolveEmployerMembership(userId: string): Promise<{
    companyId: string;
    companyName: string;
    memberRole: string;
  }> {
    const [row] = await this.db
      .select({
        companyId: companyMembers.companyId,
        companyName: companies.name,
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
    return row;
  }

  private mapReviewRowToDto(
    row: typeof reviews.$inferSelect,
    reviewerName?: string,
  ): ReviewDto {
    return {
      id: row.id,
      applicationId: row.applicationId,
      reviewerUserId: row.reviewerUserId,
      ...(reviewerName ? { reviewerName } : {}),
      reviewerRole: row.reviewerRole,
      targetType: row.targetType as 'COMPANY' | 'SEAFARER',
      targetId: row.targetId,
      rating: row.rating,
      paidOnTime: row.paidOnTime ?? null,
      vesselSafety: row.vesselSafety ?? null,
      noIllegalFee: row.noIllegalFee ?? null,
      comment: row.comment ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
