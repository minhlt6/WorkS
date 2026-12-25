import { Global, INestApplication, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { createBlankCvDocument } from '@crewlink/maritime-constants';
import { eq } from 'drizzle-orm';
import express from 'express';
import * as fs from 'fs';
import helmet from 'helmet';
import * as path from 'path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module';
import { AuthModule } from '../src/auth/auth.module';
import { ErrorTrackerExceptionFilter } from '../src/common/filters/error-tracker.filter';
import { AppThrottlerGuard } from '../src/common/guards/app-throttler.guard';
import { ErrorTrackerService } from '../src/common/services/error-tracker.service';
import { DatabaseModule, DRIZZLE_DB, DrizzleDatabase } from '../src/database/database.module';
import { companies, jobPosts } from '../src/database/schema';
import { InfraModule } from '../src/infra/infra.module';
import { MarketplaceModule } from '../src/marketplace/marketplace.module';
import { NotificationsModule } from '../src/notifications/notifications.module';
import { StorageModule } from '../src/storage/storage.module';
import { SystemModule } from '../src/system/system.module';
import { WorkersModule } from '../src/workers/workers.module';

@Global()
@Module({
  providers: [Reflector],
  exports: [Reflector],
})
class TestReflectorModule {}

describe('M4 Security, Zero-RAM SQL Search, CV Snapshot Cap, PII Masking & Infra', () => {
  let app: INestApplication;
  let db: DrizzleDatabase;

  let seafarerToken: string;
  let employerToken: string;
  let activeJobId: string;
  let seededCompanyId: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.USE_EMBEDDED_PG = 'true';
    process.env.REDIS_DISABLED = 'true';
    process.env.S3_DISABLED = 'true';
    process.env.THROTTLE_DISABLED = 'false';

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
        TestReflectorModule,
        InfraModule,
        DatabaseModule,
        AuthModule,
        StorageModule,
        NotificationsModule,
        WorkersModule,
        MarketplaceModule,
        SystemModule,
      ],
      providers: [
        {
          provide: APP_GUARD,
          useClass: AppThrottlerGuard,
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication({ bodyParser: false });
    app.use(helmet());
    app.use(express.json({ limit: '1mb' }));
    app.useGlobalFilters(new ErrorTrackerExceptionFilter(app.get(ErrorTrackerService)));
    app.setGlobalPrefix('api/v1');
    await app.init();

    db = app.get<DrizzleDatabase>(DRIZZLE_DB);

    const sfReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Security Test Seafarer',
        email: 'm4.sec.sf@crewlink.vn',
        phone: '0908111222',
        password: 'Password123!',
        role: 'SEAFARER',
      });
    seafarerToken = sfReg.body.accessToken;

    const empLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'crewing@donghaishipping.vn', password: 'Employer@123456' });
    employerToken = empLogin.body.accessToken;

    const [comp] = await db
      .select({ id: companies.id })
      .from(companies)
      .where(eq(companies.verifyStatus, 'VERIFIED'))
      .limit(1);
    seededCompanyId = comp!.id;

    const jobsRes = await request(app.getHttpServer()).get('/api/v1/jobs');
    activeJobId = jobsRes.body.items[0].id;
  });

  afterAll(async () => {
    process.env.THROTTLE_DISABLED = 'true';
    await app?.close();
  });

  it('reads newly inserted DB job row immediately without RAM reload and supports multilingual SQL search (?q=Tanker, ?q=Chief Officer, CJK)', async () => {
    // 1. Existing seeded multilingual search
    const tankerRes = await request(app.getHttpServer())
      .get('/api/v1/jobs')
      .query({ q: 'Tanker' });
    expect(tankerRes.status).toBe(200);
    expect(tankerRes.body.total).toBeGreaterThanOrEqual(1);

    const coRes = await request(app.getHttpServer())
      .get('/api/v1/jobs')
      .query({ q: 'Chief Officer' });
    expect(coRes.status).toBe(200);
    expect(coRes.body.total).toBeGreaterThanOrEqual(1);

    // CJK search for Oil Tanker ('油轮')
    const cjkRes = await request(app.getHttpServer())
      .get('/api/v1/jobs')
      .query({ q: '油轮' });
    expect(cjkRes.status).toBe(200);
    expect(cjkRes.body.total).toBeGreaterThanOrEqual(1);

    // 2. Insert a brand-new job row directly into PostgreSQL/PGlite bypassing MarketplaceService
    const uniqueTitle = 'Direct DB SQL Insertion Master 99999';
    const [inserted] = await db
      .insert(jobPosts)
      .values({
        companyId: seededCompanyId,
        title: uniqueTitle,
        rankCode: 'MASTER',
        department: 'DECK',
        vesselTypeCode: 'BULK_CARRIER',
        routeScope: 'INTERNATIONAL',
        salaryMin: 9900,
        currency: 'USD',
        joiningPortCode: 'VN_HPH',
        status: 'ACTIVE',
      })
      .returning();

    const directSearch = await request(app.getHttpServer())
      .get('/api/v1/jobs')
      .query({ q: 'Direct DB SQL Insertion' });
    expect(directSearch.status).toBe(200);
    expect(
      (directSearch.body.items as Array<{ id: string }>).some(
        (j) => j.id === inserted!.id,
      ),
    ).toBe(true);
  });

  it('masks PII on GET /talents and preserves removed template route -> 404', async () => {
    const removedTplPath = ['/api/v1/', 'profile', '-', 'templates'].join('');
    const tplRes = await request(app.getHttpServer()).get(removedTplPath);
    expect(tplRes.status).toBe(404);

    const talentsRes = await request(app.getHttpServer())
      .get('/api/v1/talents')
      .set('Authorization', `Bearer ${employerToken}`);
    expect(talentsRes.status).toBe(200);
    expect(talentsRes.body.length).toBeGreaterThan(0);

    const ununlocked = (talentsRes.body as Array<Record<string, unknown>>).find(
      (t) => t.isContactUnlocked === false,
    );
    expect(ununlocked).toBeDefined();
    expect(ununlocked!.contactPhone).toBeNull();
    expect(ununlocked!.contactEmail).toBeNull();
    expect(String(ununlocked!.seamanBookMasked)).toContain('••••');
  });

  it('accepts draft empty-string CV skeleton in ApplyToJobSchema and rejects >256KB attachedCvSnapshot (400)', async () => {
    const draftSkeleton = {
      ...createBlankCvDocument(),
      rankCode: '',
    };
    expect(draftSkeleton.fullName).toBe('');
    expect(draftSkeleton.rankCode).toBe('');

    const okApply = await request(app.getHttpServer())
      .post(`/api/v1/jobs/${activeJobId}/apply`)
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        candidateName: 'Security Test Seafarer',
        candidateEmail: 'm4.sec.sf@crewlink.vn',
        candidatePhone: '0908111222',
        currentRankCode: 'CHIEF_OFFICER',
        attachedCvId: draftSkeleton.id,
        attachedCvTitle: draftSkeleton.cvTitle,
        attachedCvSnapshot: draftSkeleton,
      });
    expect(okApply.status).toBe(201);

    // Oversize snapshot (> 256 KB) must fail ZodValidationPipe with 400
    const hugeSnapshot = {
      ...draftSkeleton,
      experiences: Array.from({ length: 45 }, (_, i) => ({
        id: `exp-${i}`,
        vesselOrCompany: 'MV HUGE TEST',
        roleTitle: 'Chief Officer',
        vesselSpecs: 'Bulk',
        periodText: '2025',
        monthsServed: 6,
        vesselTypeCode: 'BULK_CARRIER',
        rankCode: 'CHIEF_OFFICER',
        dwt: 30000,
        engineKw: 5000,
        achievementsText: 'X'.repeat(1900),
      })),
      customSections: Array.from({ length: 20 }, (_, sIdx) => ({
        id: `sec-${sIdx}`,
        title: 'Big Section',
        items: Array.from({ length: 25 }, (__, iIdx) => ({
          id: `item-${sIdx}-${iIdx}`,
          title: 'Item',
          subtitle: 'Sub',
          periodText: '2025',
          descriptionText: 'Y'.repeat(500),
        })),
      })),
    };

    const hugeApply = await request(app.getHttpServer())
      .post(`/api/v1/jobs/${activeJobId}/apply`)
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        candidateName: 'Security Test Seafarer',
        candidateEmail: 'm4.sec.sf@crewlink.vn',
        candidatePhone: '0908111222',
        currentRankCode: 'CHIEF_OFFICER',
        attachedCvSnapshot: hugeSnapshot,
      });
    expect(hugeApply.status).toBe(400);
  });

  it('enforces rate-limiting (429) on OTP burst, serves deep /system/health, and includes valid multi-stage Dockerfiles', async () => {
    for (let i = 0; i < 5; i++) {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({ email: 'm4.burst.sec@crewlink.vn', purpose: 'VERIFY_EMAIL' });
      expect(res.status).toBe(200);
    }
    const throttled = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({ email: 'm4.burst.sec@crewlink.vn', purpose: 'VERIFY_EMAIL' });
    expect(throttled.status).toBe(429);

    const healthRes = await request(app.getHttpServer()).get('/api/v1/system/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.checks.database.status).toBe('up');
    expect(healthRes.body.checks.redis).toBeDefined();
    expect(healthRes.body.checks.s3).toBeDefined();

    const repoRoot = path.resolve(__dirname, '..', '..', '..');
    const apiDockerfile = path.join(repoRoot, 'apps', 'api', 'Dockerfile');
    const webDockerfile = path.join(repoRoot, 'apps', 'web-admin', 'Dockerfile');
    expect(fs.existsSync(apiDockerfile)).toBe(true);
    expect(fs.existsSync(webDockerfile)).toBe(true);

    const apiDfText = fs.readFileSync(apiDockerfile, 'utf8');
    const webDfText = fs.readFileSync(webDockerfile, 'utf8');
    expect(apiDfText).toContain('AS builder');
    expect(apiDfText).toContain('AS runner');
    expect(apiDfText).toContain('HEALTHCHECK');
    expect(webDfText).toContain('AS builder');
    expect(webDfText).toContain('AS runner');
    expect(webDfText).toContain('HEALTHCHECK');

    // Verify full AppModule (all M2+M3+M4 modules) boots cleanly without DI/route conflicts
    const fullModuleRef = await Test.createTestingModule({
      imports: [TestReflectorModule, AppModule],
    }).compile();
    const fullApp = fullModuleRef.createNestApplication();
    fullApp.setGlobalPrefix('api/v1');
    await fullApp.init();
    try {
      const fullHealth = await request(fullApp.getHttpServer()).get('/api/v1/system/health');
      expect(fullHealth.status).toBe(200);
      const fullCatalog = await request(fullApp.getHttpServer()).get('/api/v1/master-data/catalog');
      expect(fullCatalog.status).toBe(200);
    } finally {
      await fullApp.close();
    }
  });
});
