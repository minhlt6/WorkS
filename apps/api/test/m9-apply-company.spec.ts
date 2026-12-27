import { PGlite } from '@electric-sql/pglite';
import { Global, INestApplication, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import express from 'express';
import helmet from 'helmet';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AdminModule } from '../src/admin/admin.module';
import { AuthModule } from '../src/auth/auth.module';
import type { JwtUserPayload } from '../src/common/decorators/current-user.decorator';
import { ErrorTrackerExceptionFilter } from '../src/common/filters/error-tracker.filter';
import { ErrorTrackerService } from '../src/common/services/error-tracker.service';
import { DatabaseModule, DRIZZLE_DB, DrizzleDatabase } from '../src/database/database.module';
import { ensureEmbeddedSchema } from '../src/database/embedded-ddl';
import * as schema from '../src/database/schema';
import { companies, companyMembers } from '../src/database/schema';
import { deterministicUuid, seedDatabase } from '../src/database/seed';
import { CacheService } from '../src/infra/cache.service';
import { InfraModule } from '../src/infra/infra.module';
import { MarketplaceModule } from '../src/marketplace/marketplace.module';
import { MarketplaceService } from '../src/marketplace/marketplace.service';
import { MasterDataModule } from '../src/master-data/master-data.module';
import { NotificationsModule } from '../src/notifications/notifications.module';
import { NotificationsService } from '../src/notifications/notifications.service';
import { ReviewsModule } from '../src/reviews/reviews.module';
import { StorageModule } from '../src/storage/storage.module';
import { StorageService } from '../src/storage/storage.service';
import { SystemModule } from '../src/system/system.module';
import { WorkersModule } from '../src/workers/workers.module';

@Global()
@Module({
  providers: [Reflector],
  exports: [Reflector],
})
class TestReflectorModule {}

describe('M9 Public Company Profile, Employer Company Update & Query Cache', () => {
  let app: INestApplication;
  let db: DrizzleDatabase;

  let adminToken: string;
  let employerToken: string;
  let seafarerToken: string;

  let dongHaiCompanyId: string;
  let hiddenVesselJobId: string;
  let pendingCompanyId: string;
  let rejectedCompanyId: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.USE_EMBEDDED_PG = 'true';
    process.env.REDIS_DISABLED = 'true';
    process.env.S3_DISABLED = 'true';
    process.env.THROTTLE_DISABLED = 'true';

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        TestReflectorModule,
        InfraModule,
        DatabaseModule,
        AuthModule,
        StorageModule,
        NotificationsModule,
        WorkersModule,
        MasterDataModule,
        MarketplaceModule,
        ReviewsModule,
        AdminModule,
        SystemModule,
      ],
    }).compile();

    app = moduleRef.createNestApplication({ bodyParser: false });
    app.use(helmet());
    app.use(express.json({ limit: '1mb' }));
    app.useGlobalFilters(new ErrorTrackerExceptionFilter(app.get(ErrorTrackerService)));
    app.setGlobalPrefix('api/v1');
    await app.init();

    db = app.get<DrizzleDatabase>(DRIZZLE_DB);

    const [adminLogin, employerLogin, seafarerLogin] = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ identifier: 'admin@crewlink.vn', password: 'Admin@123456' }),
      request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ identifier: 'crewing@donghaishipping.vn', password: 'Employer@123456' }),
      request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ identifier: 'seafarer@crewlink.vn', password: 'Seafarer@123456' }),
    ]);

    expect(adminLogin.status).toBe(200);
    expect(employerLogin.status).toBe(200);
    expect(seafarerLogin.status).toBe(200);

    adminToken = adminLogin.body.accessToken as string;
    employerToken = employerLogin.body.accessToken as string;
    seafarerToken = seafarerLogin.body.accessToken as string;

    const employerCompanyRes = await request(app.getHttpServer())
      .get('/api/v1/employer/company')
      .set('Authorization', `Bearer ${employerToken}`);
    expect(employerCompanyRes.status).toBe(200);
    dongHaiCompanyId = employerCompanyRes.body.id as string;

    // Add a vessel and an ACTIVE job with hideVesselName=true on the verified company
    const vesselRes = await request(app.getHttpServer())
      .post('/api/v1/employer/fleet')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        name: 'MV HIDDEN SHIELD M9',
        vesselTypeCode: 'BULK_CARRIER',
        routeScope: 'INTERNATIONAL',
        imoOrVrNumber: 'IMO 9998877',
        dwt: 42000,
        engineKw: 7200,
      });
    expect(vesselRes.status).toBe(201);

    const hiddenJobRes = await request(app.getHttpServer())
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        vesselId: vesselRes.body.id as string,
        hideVesselName: true,
        rankCode: 'SECOND_OFFICER',
        vesselTypeCode: 'BULK_CARRIER',
        routeScope: 'INTERNATIONAL',
        salaryMin: 4600,
        currency: 'USD',
        joiningPortCode: 'VN_HPH',
        estimatedSignOnDate: '2027-05-15',
        descriptionVi: 'Second Officer position on hidden vessel for M9 company profile test.',
      });
    expect(hiddenJobRes.status).toBe(201);
    expect(hiddenJobRes.body.status).toBe('ACTIVE');
    hiddenVesselJobId = hiddenJobRes.body.id as string;

    // Register a PENDING company with 0 active jobs
    const pendingReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'M9 Pending Owner',
        email: 'm9.pending@crewlink.vn',
        phone: '0908111222',
        password: 'Password123!',
        role: 'EMPLOYER',
        companyName: 'M9 Pending Shipping Co',
        companyType: 'SHIPOWNER',
      });
    expect(pendingReg.status).toBe(201);
    const [pendingMember] = await db
      .select({ companyId: companyMembers.companyId })
      .from(companyMembers)
      .where(eq(companyMembers.userId, pendingReg.body.user.id as string))
      .limit(1);
    pendingCompanyId = pendingMember!.companyId;

    // Register a REJECTED company
    const rejectedReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'M9 Rejected Owner',
        email: 'm9.rejected@crewlink.vn',
        phone: '0908333444',
        password: 'Password123!',
        role: 'EMPLOYER',
        companyName: 'M9 Rejected Shipping Co',
        companyType: 'MANNING_AGENCY',
      });
    expect(rejectedReg.status).toBe(201);
    const [rejectedMember] = await db
      .select({ companyId: companyMembers.companyId })
      .from(companyMembers)
      .where(eq(companyMembers.userId, rejectedReg.body.user.id as string))
      .limit(1);
    rejectedCompanyId = rejectedMember!.companyId;

    const rejectRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/companies/${rejectedCompanyId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        verifyStatus: 'REJECTED',
        rejectionReason: 'Hồ sơ doanh nghiệp chưa hợp lệ',
      });
    expect(rejectRes.status).toBe(200);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('1. Guest GET /api/v1/companies/:id returns 200 with public profile, masked contacts, and masked hidden vessels', async () => {
    const res = await request(app.getHttpServer()).get(`/api/v1/companies/${dongHaiCompanyId}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(dongHaiCompanyId);
    expect(res.body.verifyStatus).toBe('VERIFIED');
    expect(typeof res.body.description).toBe('string');
    expect(res.body.description.length).toBeGreaterThan(0);
    expect(res.body.websiteUrl).toBe('https://donghaishipping.vn');
    expect(res.body.foundedYear).toBe(2008);

    expect(Array.isArray(res.body.fleetByVesselType)).toBe(true);
    expect(res.body.fleetByVesselType.length).toBeGreaterThan(0);
    for (const item of res.body.fleetByVesselType as Array<{
      vesselTypeCode: string;
      count: number;
    }>) {
      expect(typeof item.vesselTypeCode).toBe('string');
      expect(item.count).toBeGreaterThan(0);
    }

    expect(Array.isArray(res.body.activeJobs)).toBe(true);
    expect(res.body.activeJobs.length).toBeGreaterThan(0);
    expect(res.body.activeJobsCount).toBe(res.body.activeJobs.length);

    expect(typeof res.body.contactPhoneMasked).toBe('string');
    expect(res.body.contactPhoneMasked.length).toBeGreaterThan(0);
    expect(res.body.contactPhone).toBeNull();
    expect(res.body.contactEmail).toBeNull();
    expect(res.body.contactZalo).toBeUndefined();
    expect('contactZalo' in res.body).toBe(false);

    const activeJobs = res.body.activeJobs as Array<{
      id: string;
      hideVesselName: boolean;
      vessel: { name: string; imoOrVrNumber: string } | null;
      company: Record<string, unknown>;
    }>;

    for (const job of activeJobs) {
      expect(job.company.contactZalo).toBeUndefined();
      expect('contactZalo' in job.company).toBe(false);
    }

    const hiddenJob = activeJobs.find((j) => j.id === hiddenVesselJobId);
    expect(hiddenJob).toBeDefined();
    expect(hiddenJob!.hideVesselName).toBe(true);
    expect(hiddenJob!.vessel).not.toBeNull();
    expect(hiddenJob!.vessel!.name).toBe('Tàu bảo mật tên thương mại');
    expect(hiddenJob!.vessel!.imoOrVrNumber).toBe('Hiển thị khi phỏng vấn');
    expect(hiddenJob!.vessel!.name).not.toContain('HIDDEN SHIELD');
  });

  it('2. Logged-in seafarer GET /api/v1/companies/:id returns 200 with non-null contactPhone and contactEmail', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/companies/${dongHaiCompanyId}`)
      .set('Authorization', `Bearer ${seafarerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(dongHaiCompanyId);
    expect(res.body.contactPhone).toBe('0902000889');
    expect(res.body.contactEmail).toBe('crewing@donghaishipping.vn');
    expect(res.body.contactZalo).toBe('0902000889');
  });

  it('3. GET /api/v1/companies/:id returns 404 for REJECTED, PENDING (0 active jobs), unknown UUID, and malformed ID', async () => {
    const cases = [
      { label: 'REJECTED company', id: () => rejectedCompanyId },
      { label: 'PENDING company with 0 active jobs', id: () => pendingCompanyId },
      { label: 'unknown UUID', id: () => '00000000-0000-4000-8000-000000000999' },
      { label: 'malformed ID', id: () => 'not-a-valid-uuid' },
    ];

    for (const c of cases) {
      const res = await request(app.getHttpServer()).get(`/api/v1/companies/${c.id()}`);
      expect(res.status, `Expected 404 for ${c.label}`).toBe(404);
    }
  });

  it('4. GET /api/v1/companies/:id/reviews still returns 200 without route shadowing', async () => {
    const res = await request(app.getHttpServer()).get(
      `/api/v1/companies/${dongHaiCompanyId}/reviews`,
    );

    expect(res.status).toBe(200);
    expect(res.body.companyId).toBe(dongHaiCompanyId);
    expect(Array.isArray(res.body.items)).toBe(true);
  });

  it('5. Employer PUT /api/v1/employer/company persists description, websiteUrl, and foundedYear into GET /api/v1/companies/:id', async () => {
    const nextDescription = 'Đội tàu hàng rời Đông Hải chuyên tuyến Đông Bắc Á, hỗ trợ Starlink.';
    const nextWebsiteUrl = 'https://donghai-maritime-updated.vn';
    const nextFoundedYear = 2008;

    const putRes = await request(app.getHttpServer())
      .put('/api/v1/employer/company')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        description: nextDescription,
        websiteUrl: nextWebsiteUrl,
        foundedYear: nextFoundedYear,
      });

    expect(putRes.status).toBe(200);
    expect(putRes.body.description).toBe(nextDescription);
    expect(putRes.body.websiteUrl).toBe(nextWebsiteUrl);
    expect(putRes.body.foundedYear).toBe(nextFoundedYear);

    const getRes = await request(app.getHttpServer()).get(`/api/v1/companies/${dongHaiCompanyId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.description).toBe(nextDescription);
    expect(getRes.body.websiteUrl).toBe(nextWebsiteUrl);
    expect(getRes.body.foundedYear).toBe(nextFoundedYear);
  });

  it.each([
    { label: 'ftp websiteUrl', payload: { websiteUrl: 'ftp://example.com' } },
    { label: 'non-url websiteUrl', payload: { websiteUrl: 'not-a-url' } },
    { label: 'foundedYear below 1900', payload: { foundedYear: 1800 } },
    { label: 'foundedYear above currentYear', payload: { foundedYear: new Date().getFullYear() + 1 } },
    { label: 'description longer than 1000 chars', payload: { description: 'A'.repeat(1001) } },
  ])('6. Employer PUT /api/v1/employer/company rejects $label with 400', async ({ payload }) => {
    const res = await request(app.getHttpServer())
      .put('/api/v1/employer/company')
      .set('Authorization', `Bearer ${employerToken}`)
      .send(payload);

    expect(res.status).toBe(400);
  });

  it('7. Caches public company profile for 60s keyed on companies:v, jobs:v, and auth|guest, and invalidates on updateEmployerCompany', async () => {
    const pg = new PGlite();
    await pg.waitReady;
    await ensureEmbeddedSchema(pg);
    const cacheDb = drizzlePglite(pg, { schema }) as unknown as DrizzleDatabase;
    await seedDatabase(cacheDb);

    const devConfig = new ConfigService({
      NODE_ENV: 'development',
      REDIS_DISABLED: 'true',
      S3_DISABLED: 'true',
    });
    const cache = new CacheService(devConfig);
    await cache.onModuleInit();
    expect(cache.isQueryCacheEnabled()).toBe(true);

    const marketplace = new MarketplaceService(
      cacheDb,
      new StorageService(devConfig, cacheDb),
      new NotificationsService(cacheDb, devConfig),
      cache,
    );

    const setJsonSpy = vi.spyOn(cache, 'setJson');
    const incrSpy = vi.spyOn(cache, 'incr');

    const companyId = deterministicUuid('company:comp-donghai');
    const employerUser: JwtUserPayload = {
      sub: deterministicUuid('user:crewing@donghaishipping.vn'),
      email: 'crewing@donghaishipping.vn',
      role: 'EMPLOYER',
    };
    const seafarerUser: JwtUserPayload = {
      sub: deterministicUuid('user:seafarer@crewlink.vn'),
      email: 'seafarer@crewlink.vn',
      role: 'SEAFARER',
    };

    // Cold guest fetch populates guest cache key with 60s TTL
    const guestCold = await marketplace.getPublicCompanyProfile(companyId);
    expect(guestCold.contactPhone).toBeNull();
    expect(guestCold.contactEmail).toBeNull();
    expect(guestCold.contactZalo).toBeUndefined();

    const guestCacheCall = setJsonSpy.mock.calls.find(
      ([k]) => typeof k === 'string' && k.startsWith(`marketplace:company:${companyId}:`),
    );
    expect(guestCacheCall).toBeDefined();
    const guestCacheKey1 = guestCacheCall![0] as string;
    expect(guestCacheKey1).toMatch(
      new RegExp(`^marketplace:company:${companyId}:v[^:]+:[^:]+:guest$`),
    );
    expect(guestCacheCall![2]).toBe(60);

    // Cold auth fetch populates separate auth cache key with 60s TTL
    const authCold = await marketplace.getPublicCompanyProfile(companyId, seafarerUser);
    expect(authCold.contactPhone).toBe('0902000889');
    expect(authCold.contactEmail).toBe('crewing@donghaishipping.vn');

    const authCacheCall = setJsonSpy.mock.calls.find(
      ([k]) =>
        typeof k === 'string' &&
        k.startsWith(`marketplace:company:${companyId}:`) &&
        k.endsWith(':auth'),
    );
    expect(authCacheCall).toBeDefined();
    const authCacheKey1 = authCacheCall![0] as string;
    expect(authCacheKey1).not.toBe(guestCacheKey1);
    expect(authCacheCall![2]).toBe(60);

    // Direct DB write without version bump should still serve cached DTOs for both guest and auth
    await cacheDb
      .update(companies)
      .set({ description: 'Direct SQL bypass without cache bump' })
      .where(eq(companies.id, companyId));

    const guestWarm = await marketplace.getPublicCompanyProfile(companyId);
    expect(guestWarm.description).toBe(guestCold.description);
    expect(guestWarm.contactPhone).toBeNull();
    expect(guestWarm.contactEmail).toBeNull();

    const authWarm = await marketplace.getPublicCompanyProfile(companyId, seafarerUser);
    expect(authWarm.description).toBe(authCold.description);
    expect(authWarm.contactPhone).toBe('0902000889');
    expect(authWarm.contactEmail).toBe('crewing@donghaishipping.vn');

    // Employer profile update bumps companies:v and jobs:v, invalidating prior cache keys
    setJsonSpy.mockClear();
    incrSpy.mockClear();

    const updatedDesc = 'Mô tả mới sau khi cập nhật hồ sơ doanh nghiệp M9';
    await marketplace.updateEmployerCompany(employerUser, {
      description: updatedDesc,
      websiteUrl: 'https://donghai-revalidated.vn',
      foundedYear: 2010,
    });

    expect(incrSpy).toHaveBeenCalledWith('companies:v');
    expect(incrSpy).toHaveBeenCalledWith('jobs:v');

    const guestAfterUpdate = await marketplace.getPublicCompanyProfile(companyId);
    expect(guestAfterUpdate.description).toBe(updatedDesc);
    expect(guestAfterUpdate.websiteUrl).toBe('https://donghai-revalidated.vn');
    expect(guestAfterUpdate.foundedYear).toBe(2010);
    expect(guestAfterUpdate.contactPhone).toBeNull();
    expect(guestAfterUpdate.contactEmail).toBeNull();
    expect(guestAfterUpdate.contactZalo).toBeUndefined();

    const guestCacheKey2 = setJsonSpy.mock.calls.find(
      ([k]) => typeof k === 'string' && k.startsWith(`marketplace:company:${companyId}:`),
    )?.[0] as string | undefined;
    expect(guestCacheKey2).toBeDefined();
    expect(guestCacheKey2).not.toBe(guestCacheKey1);

    const authAfterUpdate = await marketplace.getPublicCompanyProfile(companyId, seafarerUser);
    expect(authAfterUpdate.description).toBe(updatedDesc);
    expect(authAfterUpdate.contactPhone).toBe('0902000889');
    expect(authAfterUpdate.contactEmail).toBe('crewing@donghaishipping.vn');

    await cache.onModuleDestroy();
    await pg.close();
  });
});
