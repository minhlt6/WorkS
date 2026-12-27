import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import {
  calculateQualificationMatch,
  MARITIME_RANKS,
} from '@crewlink/maritime-constants';
import { Queue, Worker, type ConnectionOptions } from 'bullmq';
import { and, eq, gte, inArray, isNotNull, lt, lte } from 'drizzle-orm';
import { DRIZZLE_DB, DrizzleDatabase } from '../database/database.module';
import {
  jobPosts,
  jobRequiredCerts,
  notifications,
  seaServiceLogs,
  seafarerCertificates,
  seafarerProfiles,
  users,
} from '../database/schema';
import { CacheService } from '../infra/cache.service';
import { NotificationsService } from '../notifications/notifications.service';

const QUEUE_MAINTENANCE = 'crewlink-maintenance';
const QUEUE_JOB_ALERTS = 'crewlink-job-alerts';

@Injectable()
export class WorkersService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WorkersService.name);
  private maintenanceQueue: Queue | null = null;
  private jobAlertsQueue: Queue | null = null;
  private maintenanceWorker: Worker | null = null;
  private jobAlertsWorker: Worker | null = null;
  private bullMqActive = false;

  constructor(
    @Inject(DRIZZLE_DB) private readonly db: DrizzleDatabase,
    private readonly notifications: NotificationsService,
    @Optional() private readonly cache?: CacheService,
    @Optional() private readonly config?: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.cache?.isRedisReady()) {
      this.logger.log(
        'Redis không bật hoặc chưa sẵn sàng; WorkersModule chạy ở chế độ @Cron / trực tiếp.',
      );
      return;
    }

    try {
      const connection = this.buildBullConnection();
      this.maintenanceQueue = new Queue(QUEUE_MAINTENANCE, { connection });
      this.jobAlertsQueue = new Queue(QUEUE_JOB_ALERTS, { connection });

      this.maintenanceWorker = new Worker(
        QUEUE_MAINTENANCE,
        async (job) => {
          if (job.name === 'cert-expiry-scan') {
            return this.runCertExpiryScan();
          }
          if (job.name === 'auto-close-expired-jobs') {
            return this.runAutoCloseExpiredJobs();
          }
          if (job.name === 'push-retry-scan') {
            return this.runPushRetryScan();
          }
          if (job.name === 'push-receipt-poll') {
            return this.runPushReceiptPoll();
          }
          return null;
        },
        { connection },
      );

      this.jobAlertsWorker = new Worker(
        QUEUE_JOB_ALERTS,
        async (job) => {
          const jobId = (job.data as { jobId?: string })?.jobId;
          if (jobId) {
            return this.runJobAlertMatch(jobId);
          }
          return null;
        },
        { connection },
      );

      this.maintenanceWorker.on('error', (err) => {
        this.logger.warn(`BullMQ maintenanceWorker error: ${err.message}`);
      });
      this.jobAlertsWorker.on('error', (err) => {
        this.logger.warn(`BullMQ jobAlertsWorker error: ${err.message}`);
      });

      await this.maintenanceQueue.upsertJobScheduler(
        'repeat-cert-expiry-scan',
        { pattern: '0 2 * * *' },
        {
          name: 'cert-expiry-scan',
          data: {},
          opts: { removeOnComplete: 10, removeOnFail: 20 },
        },
      );
      await this.maintenanceQueue.upsertJobScheduler(
        'repeat-auto-close-expired-jobs',
        { pattern: '0 3 * * *' },
        {
          name: 'auto-close-expired-jobs',
          data: {},
          opts: { removeOnComplete: 10, removeOnFail: 20 },
        },
      );
      await this.maintenanceQueue.upsertJobScheduler(
        'repeat-push-retry-scan',
        { pattern: '*/5 * * * *' },
        {
          name: 'push-retry-scan',
          data: {},
          opts: { removeOnComplete: 10, removeOnFail: 20 },
        },
      );
      await this.maintenanceQueue.upsertJobScheduler(
        'repeat-push-receipt-poll',
        { pattern: '*/5 * * * *' },
        {
          name: 'push-receipt-poll',
          data: {},
          opts: { removeOnComplete: 10, removeOnFail: 20 },
        },
      );

      this.bullMqActive = true;
      this.logger.log('Đã khởi tạo BullMQ Queues & Workers trên Redis.');
    } catch (err) {
      this.bullMqActive = false;
      this.logger.warn(
        `Không thể khởi tạo BullMQ (${err instanceof Error ? err.message : String(err)}); dùng @Cron fallback.`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.bullMqActive = false;
    const closers = [
      this.maintenanceWorker?.close(),
      this.jobAlertsWorker?.close(),
      this.maintenanceQueue?.close(),
      this.jobAlertsQueue?.close(),
    ].filter(Boolean);

    if (closers.length > 0) {
      await Promise.race([
        Promise.allSettled(closers),
        new Promise<void>((resolve) => setTimeout(resolve, 1500)),
      ]);
    }
  }

  @Cron('0 2 * * *')
  async handleCertExpiryCron(): Promise<void> {
    if (this.bullMqActive) return;
    await this.runCertExpiryScan();
  }

  @Cron('0 3 * * *')
  async handleAutoCloseCron(): Promise<void> {
    if (this.bullMqActive) return;
    await this.runAutoCloseExpiredJobs();
  }

  @Cron('*/5 * * * *')
  async handlePushDeliveryCron(): Promise<void> {
    if (this.bullMqActive) return;
    await this.runPushRetryScan();
    await this.runPushReceiptPoll();
  }

  async runPushRetryScan(
    referenceDate: Date = new Date(),
  ): Promise<{ processed: number; succeeded: number; failedPermanent: number }> {
    return this.notifications.processPendingPushRetries(referenceDate);
  }

  async runPushReceiptPoll(): Promise<{
    checked: number;
    delivered: number;
    prunedTokens: number;
  }> {
    return this.notifications.pollExpoPushReceipts();
  }

  async enqueueJobAlertMatch(jobId: string): Promise<void> {
    if (this.bullMqActive && this.jobAlertsQueue) {
      try {
        await this.jobAlertsQueue.add(
          'job-alert-match',
          { jobId },
          {
            jobId: `job-alert:${jobId}`,
            removeOnComplete: 50,
            removeOnFail: 20,
          },
        );
        return;
      } catch (err) {
        this.logger.warn(
          `Enqueue job-alert-match lỗi: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
    // Non-blocking fallback when BullMQ is inactive
    void this.runJobAlertMatch(jobId).catch((err) => {
      this.logger.warn(
        `runJobAlertMatch fallback lỗi: ${err instanceof Error ? err.message : String(err)}`,
      );
    });
  }

  async runCertExpiryScan(
    referenceDate: Date = new Date(),
  ): Promise<{ scanned: number; alerted: number }> {
    const refDayStart = Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate(),
    );
    const minDateStr = new Date(refDayStart).toISOString().slice(0, 10);
    const maxDateStr = new Date(refDayStart + 90 * 86_400_000).toISOString().slice(0, 10);

    const rows = await this.db
      .select({
        id: seafarerCertificates.id,
        seafarerId: seafarerCertificates.seafarerId,
        certTypeCode: seafarerCertificates.certTypeCode,
        certNumber: seafarerCertificates.certNumber,
        expiryDate: seafarerCertificates.expiryDate,
        lastExpiryAlertDays: seafarerCertificates.lastExpiryAlertDays,
        userEmail: users.email,
        userPhone: users.phone,
        userFullName: users.fullName,
      })
      .from(seafarerCertificates)
      .innerJoin(users, eq(seafarerCertificates.seafarerId, users.id))
      .where(
        and(
          gte(seafarerCertificates.expiryDate, minDateStr),
          lte(seafarerCertificates.expiryDate, maxDateStr),
        ),
      );

    let alerted = 0;
    const updatedByBracket = new Map<number, string[]>();

    for (const cert of rows) {
      if (!cert.expiryDate) continue;
      const expStr = String(cert.expiryDate).slice(0, 10);
      const parsed = Date.parse(`${expStr}T00:00:00.000Z`);
      if (Number.isNaN(parsed)) continue;

      const daysLeft = Math.ceil((parsed - refDayStart) / 86_400_000);
      if (daysLeft < 0 || daysLeft > 90) continue;

      const bracket = daysLeft <= 30 ? 30 : daysLeft <= 60 ? 60 : 90;
      if (
        cert.lastExpiryAlertDays !== null &&
        cert.lastExpiryAlertDays <= bracket
      ) {
        continue;
      }

      await this.notifications.createAndDispatch({
        userId: cert.seafarerId,
        type: 'CERT_EXPIRY',
        titleVi: `Chứng chỉ ${cert.certTypeCode} sắp hết hạn (${daysLeft} ngày)`,
        titleEn: `Certificate ${cert.certTypeCode} expiring in ${daysLeft} days`,
        bodyVi: `Chứng chỉ ${cert.certTypeCode} (${cert.certNumber}) sẽ hết hạn vào ngày ${expStr}. Vui lòng gia hạn và cập nhật bản scan mới vào Ví STCW.`,
        bodyEn: `Your certificate ${cert.certTypeCode} (${cert.certNumber}) expires on ${expStr}. Please renew and upload the updated document to your STCW Vault.`,
        dataJson: {
          certificateId: cert.id,
          certTypeCode: cert.certTypeCode,
          expiryDate: expStr,
          daysLeft,
          bracket,
        },
        email: cert.userEmail,
        phone: cert.userPhone,
        sendEmail: true,
      });

      const list = updatedByBracket.get(bracket);
      if (list) list.push(cert.id);
      else updatedByBracket.set(bracket, [cert.id]);
      alerted += 1;
    }

    if (updatedByBracket.size > 0) {
      const now = new Date();
      await Promise.all(
        Array.from(updatedByBracket.entries()).map(([bracket, ids]) =>
          this.db
            .update(seafarerCertificates)
            .set({
              lastExpiryAlertDays: bracket,
              updatedAt: now,
            })
            .where(inArray(seafarerCertificates.id, ids)),
        ),
      );
    }

    return { scanned: rows.length, alerted };
  }

  async runJobAlertMatch(
    jobId: string,
  ): Promise<{ matchedCount: number; notifiedCount: number }> {
    const [job] = await this.db
      .select()
      .from(jobPosts)
      .where(and(eq(jobPosts.id, jobId), eq(jobPosts.status, 'ACTIVE')))
      .limit(1);

    if (!job) {
      return { matchedCount: 0, notifiedCount: 0 };
    }

    const reqCertRows = await this.db
      .select({ certTypeCode: jobRequiredCerts.certTypeCode })
      .from(jobRequiredCerts)
      .where(eq(jobRequiredCerts.jobId, job.id));
    const requiredCertCodes = reqCertRows.map((r) => r.certTypeCode);

    const sameDeptRanks = MARITIME_RANKS.filter(
      (r) => r.department === job.department,
    ).map((r) => r.code);

    const candidateRanks = Array.from(new Set([job.rankCode, ...sameDeptRanks]));

    const candidates = await this.db
      .select({
        userId: seafarerProfiles.userId,
        currentRankCode: seafarerProfiles.currentRankCode,
        isAvailable: seafarerProfiles.isAvailable,
        readyToJoinDate: seafarerProfiles.readyToJoinDate,
        userEmail: users.email,
        userPhone: users.phone,
      })
      .from(seafarerProfiles)
      .innerJoin(users, eq(seafarerProfiles.userId, users.id))
      .where(
        and(
          eq(seafarerProfiles.isAvailable, true),
          eq(users.status, 'ACTIVE'),
          inArray(seafarerProfiles.currentRankCode, candidateRanks),
        ),
      );

    if (candidates.length === 0) {
      return { matchedCount: 0, notifiedCount: 0 };
    }

    const candidateIds = candidates.map((c) => c.userId);
    const [allCerts, allSeaLogs, existingAlerts] = await Promise.all([
      this.db
        .select({
          seafarerId: seafarerCertificates.seafarerId,
          certTypeCode: seafarerCertificates.certTypeCode,
          expiryDate: seafarerCertificates.expiryDate,
        })
        .from(seafarerCertificates)
        .where(inArray(seafarerCertificates.seafarerId, candidateIds)),
      this.db
        .select({
          seafarerId: seaServiceLogs.seafarerId,
          rankCode: seaServiceLogs.rankCode,
          vesselTypeCode: seaServiceLogs.vesselTypeCode,
          dwt: seaServiceLogs.dwt,
          engineKw: seaServiceLogs.engineKw,
          monthsServed: seaServiceLogs.monthsServed,
        })
        .from(seaServiceLogs)
        .where(inArray(seaServiceLogs.seafarerId, candidateIds)),
      this.db
        .select({
          userId: notifications.userId,
          dataJson: notifications.dataJson,
        })
        .from(notifications)
        .where(
          and(
            inArray(notifications.userId, candidateIds),
            eq(notifications.type, 'JOB_ALERT'),
          ),
        ),
    ]);

    const certsByUser = new Map<
      string,
      Array<{ certTypeCode: string; expiryDate?: string | null }>
    >();
    for (const c of allCerts) {
      const list = certsByUser.get(c.seafarerId);
      const item = {
        certTypeCode: c.certTypeCode,
        expiryDate: c.expiryDate ? String(c.expiryDate).slice(0, 10) : null,
      };
      if (list) list.push(item);
      else certsByUser.set(c.seafarerId, [item]);
    }

    const logsByUser = new Map<
      string,
      Array<{
        rankCode: string;
        vesselTypeCode: string;
        dwt?: number | null;
        engineKw?: number | null;
        monthsServed: number;
      }>
    >();
    for (const l of allSeaLogs) {
      const list = logsByUser.get(l.seafarerId);
      const item = {
        rankCode: l.rankCode,
        vesselTypeCode: l.vesselTypeCode,
        dwt: l.dwt,
        engineKw: l.engineKw,
        monthsServed: l.monthsServed,
      };
      if (list) list.push(item);
      else logsByUser.set(l.seafarerId, [item]);
    }

    const alreadyAlertedUsers = new Set<string>();
    for (const a of existingAlerts) {
      if ((a.dataJson as { jobId?: string } | null)?.jobId === job.id) {
        alreadyAlertedUsers.add(a.userId);
      }
    }

    let matchedCount = 0;
    let notifiedCount = 0;

    for (const cand of candidates) {
      const match = calculateQualificationMatch(
        {
          rankCode: job.rankCode,
          vesselTypeCode: job.vesselTypeCode,
          minDwt: job.minDwt,
          minEngineKw: job.minEngineKw,
          minRankExperienceMonths: job.minRankExperienceMonths,
          minVesselTypeExperienceMonths: job.minVesselTypeExperienceMonths ?? 0,
          estimatedSignOnDate: job.estimatedSignOnDate
            ? String(job.estimatedSignOnDate).slice(0, 10)
            : null,
          isUrgent: job.isUrgent,
          requiredCertCodes,
        },
        {
          currentRankCode: cand.currentRankCode,
          isAvailable: cand.isAvailable,
          readyToJoinDate: cand.readyToJoinDate
            ? String(cand.readyToJoinDate).slice(0, 10)
            : null,
          certificates: certsByUser.get(cand.userId) ?? [],
          seaServices: logsByUser.get(cand.userId) ?? [],
        },
      );

      if (match.totalScore >= 80) {
        matchedCount += 1;
        if (!alreadyAlertedUsers.has(cand.userId)) {
          await this.notifications.createAndDispatch({
            userId: cand.userId,
            type: 'JOB_ALERT',
            titleVi: `Gợi ý việc làm phù hợp ${match.totalScore}%: ${job.title}`,
            titleEn: `Job Alert (${match.totalScore}% match): ${job.title}`,
            bodyVi: `Vị trí ${job.title} có mức độ phù hợp ${match.totalScore}% với hồ sơ STCW và kinh nghiệm đi biển của bạn.`,
            bodyEn: `The position ${job.title} matches ${match.totalScore}% of your STCW certificates and sea service profile.`,
            dataJson: {
              jobId: job.id,
              matchScore: match.totalScore,
            },
            email: cand.userEmail,
            phone: cand.userPhone,
          });
          notifiedCount += 1;
        }
      }
    }

    return { matchedCount, notifiedCount };
  }

  async runAutoCloseExpiredJobs(
    referenceDate: Date = new Date(),
  ): Promise<{ closedCount: number; closedJobIds: string[] }> {
    const todayStr = referenceDate.toISOString().slice(0, 10);

    const closed = await this.db
      .update(jobPosts)
      .set({
        status: 'CLOSED',
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(jobPosts.status, 'ACTIVE'),
          isNotNull(jobPosts.estimatedSignOnDate),
          lt(jobPosts.estimatedSignOnDate, todayStr),
        ),
      )
      .returning({ id: jobPosts.id });

    if (closed.length > 0) {
      await this.cache?.incr('jobs:v');
    }

    return {
      closedCount: closed.length,
      closedJobIds: closed.map((r) => r.id),
    };
  }

  private buildBullConnection(): ConnectionOptions {
    const redisUrl = this.config?.get<string>('REDIS_URL') ?? process.env.REDIS_URL;
    if (redisUrl) {
      try {
        const parsed = new URL(redisUrl);
        return {
          host: parsed.hostname,
          port: Number(parsed.port || 6379),
          password: parsed.password || undefined,
          username: parsed.username || undefined,
          maxRetriesPerRequest: null,
        };
      } catch {
        // Fallback to host/port below
      }
    }
    return {
      host: this.config?.get<string>('REDIS_HOST') ?? process.env.REDIS_HOST ?? '127.0.0.1',
      port: Number(this.config?.get<string>('REDIS_PORT') ?? process.env.REDIS_PORT ?? 6379),
      password: this.config?.get<string>('REDIS_PASSWORD') ?? process.env.REDIS_PASSWORD ?? undefined,
      maxRetriesPerRequest: null,
    };
  }
}
