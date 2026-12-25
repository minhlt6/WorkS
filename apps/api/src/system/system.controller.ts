import { HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { Controller, Get, HttpStatus, Inject, Optional, Query, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BRAND_CONFIG } from '@crewlink/maritime-constants';
import { AppVersionCheckQuerySchema, AppVersionPolicyResponse } from '@crewlink/shared-types';
import { eq, sql } from 'drizzle-orm';
import type { Response } from 'express';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  DB_CONNECTION_HANDLE,
  DbConnectionHandle,
  DRIZZLE_DB,
  DrizzleDatabase,
} from '../database/database.module';
import { appVersionPolicies } from '../database/schema';
import { CacheService } from '../infra/cache.service';

interface CachedAppVersionPolicy {
  minNativeVersion: string;
  latestNativeVersion: string;
  otaChannel: string;
  storeOrApkUrl: string | null;
  releaseNotesVi: string | null;
}

const APP_VERSION_CACHE_TTL_SECONDS = 60;

function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

@Controller('system')
export class SystemController {
  private readonly s3Client: S3Client;
  private readonly s3PrivateBucket: string;
  private readonly s3Disabled: boolean;
  private readonly isProd: boolean;

  constructor(
    @Inject(DRIZZLE_DB) private readonly db: DrizzleDatabase,
    private readonly cache: CacheService,
    private readonly config: ConfigService,
    @Optional()
    @Inject(DB_CONNECTION_HANDLE)
    private readonly dbHandle?: DbConnectionHandle,
  ) {
    this.isProd = (this.config.get<string>('NODE_ENV') ?? 'development') === 'production';
    this.s3Disabled =
      (this.config.get<string>('S3_DISABLED') ?? '').toLowerCase() === 'true';
    this.s3PrivateBucket =
      this.config.get<string>('S3_PRIVATE_BUCKET') ?? 'crewlink-private-vault';

    this.s3Client = new S3Client({
      region: this.config.get<string>('S3_REGION') ?? 'auto',
      endpoint: this.config.get<string>('S3_ENDPOINT') ?? 'http://127.0.0.1:9000',
      forcePathStyle: true,
      maxAttempts: 1,
      credentials: {
        accessKeyId: this.config.get<string>('S3_ACCESS_KEY') ?? 'minioadmin',
        secretAccessKey: this.config.get<string>('S3_SECRET_KEY') ?? 'minioadmin123',
      },
    });
  }

  @Get('health')
  async health(@Res({ passthrough: true }) res: Response) {
    const [database, redis, s3] = await Promise.all([
      this.probeDatabase(),
      this.cache.ping(),
      this.probeS3(),
    ]);

    const healthy =
      database.status === 'up' &&
      (!this.isProd || (redis.status === 'up' && s3.status === 'up'));

    const status = !healthy
      ? 'down'
      : redis.status === 'up' && s3.status === 'up'
        ? 'ok'
        : 'degraded';

    res.status(healthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);

    return {
      status,
      service: `${BRAND_CONFIG.appName} API`,
      timestamp: new Date().toISOString(),
      checks: {
        database,
        redis,
        s3,
      },
    };
  }

  /**
   * Kiểm tra phiên bản Native tối thiểu kết hợp kênh OTA expo-updates (cached 60s trong Redis/CacheService):
   * - Nếu requiresStoreUpgrade = false -> App tự động nhận bản vá JS/UI mới qua OTA mà không cần tải lại!
   * - Nếu requiresStoreUpgrade = true -> Đã có thay đổi SDK phần cứng mới, hướng dẫn tải bản cài mới từ Store/APK.
   */
  @Get('app-version')
  async checkAppVersion(
    @Query(new ZodValidationPipe(AppVersionCheckQuerySchema))
    query: { platform: 'android' | 'ios'; currentNativeVersion: string },
  ): Promise<AppVersionPolicyResponse> {
    const cacheKey = `app_version:${query.platform}`;
    let cached = await this.cache.getJson<CachedAppVersionPolicy>(cacheKey);

    if (!cached) {
      let minNativeVersion: string = BRAND_CONFIG.defaultNativeVersion;
      let latestNativeVersion: string = BRAND_CONFIG.defaultNativeVersion;
      let otaChannel = 'production';
      let storeOrApkUrl: string | null = null;
      let releaseNotesVi: string | null = null;

      try {
        const [policy] = await this.db
          .select()
          .from(appVersionPolicies)
          .where(eq(appVersionPolicies.platform, query.platform))
          .limit(1);

        if (policy) {
          minNativeVersion = policy.minNativeVersion;
          latestNativeVersion = policy.latestNativeVersion;
          otaChannel = policy.otaChannel;
          storeOrApkUrl = policy.storeOrApkUrl;
          releaseNotesVi = policy.releaseNotesVi;
        }
      } catch {
        // Fallback mặc định khi DB chưa sẵn sàng
      }

      cached = {
        minNativeVersion,
        latestNativeVersion,
        otaChannel,
        storeOrApkUrl,
        releaseNotesVi,
      };
      await this.cache.setJson(cacheKey, cached, APP_VERSION_CACHE_TTL_SECONDS);
    }

    const requiresStoreUpgrade =
      compareSemver(query.currentNativeVersion, cached.minNativeVersion) < 0;

    return {
      platform: query.platform,
      currentNativeVersion: query.currentNativeVersion,
      minNativeVersion: cached.minNativeVersion,
      latestNativeVersion: cached.latestNativeVersion,
      requiresStoreUpgrade,
      otaChannel: cached.otaChannel,
      storeOrApkUrl: cached.storeOrApkUrl,
      releaseNotesVi: cached.releaseNotesVi,
    };
  }

  private async probeDatabase(): Promise<{
    status: 'up' | 'down';
    mode: 'postgres' | 'pglite';
    latencyMs: number;
  }> {
    const mode = this.dbHandle?.mode ?? 'postgres';
    const startedAt = Date.now();
    try {
      await Promise.race([
        this.db.execute(sql`SELECT 1`),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('DB health probe timeout')), 2000),
        ),
      ]);
      return {
        status: 'up',
        mode,
        latencyMs: Date.now() - startedAt,
      };
    } catch {
      return {
        status: 'down',
        mode,
        latencyMs: Date.now() - startedAt,
      };
    }
  }

  private async probeS3(): Promise<{
    status: 'up' | 'down' | 'degraded';
    latencyMs: number;
  }> {
    if (this.s3Disabled) {
      return {
        status: this.isProd ? 'down' : 'degraded',
        latencyMs: 0,
      };
    }

    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    try {
      await Promise.race([
        this.s3Client.send(
          new HeadBucketCommand({ Bucket: this.s3PrivateBucket }),
          { abortSignal: controller.signal },
        ),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('S3 health probe timeout')), 2000),
        ),
      ]);
      return {
        status: 'up',
        latencyMs: Date.now() - startedAt,
      };
    } catch {
      return {
        status: this.isProd ? 'down' : 'degraded',
        latencyMs: Date.now() - startedAt,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
