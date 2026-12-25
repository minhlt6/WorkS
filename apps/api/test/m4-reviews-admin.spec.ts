import { Global, INestApplication, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import express from 'express';
import helmet from 'helmet';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AdminModule } from '../src/admin/admin.module';
import { AuthModule } from '../src/auth/auth.module';
import { ErrorTrackerExceptionFilter } from '../src/common/filters/error-tracker.filter';
import { ErrorTrackerService } from '../src/common/services/error-tracker.service';
import { DatabaseModule, DRIZZLE_DB, DrizzleDatabase } from '../src/database/database.module';
import {
  companies,
  companyMembers,
  documentAuditLogs,
  seaServiceLogs,
  seafarerCertificates,
  seafarerTalents,
} from '../src/database/schema';
import { CacheService } from '../src/infra/cache.service';
import { InfraModule } from '../src/infra/infra.module';
import { MarketplaceModule } from '../src/marketplace/marketplace.module';
import { MasterDataModule } from '../src/master-data/master-data.module';
import { NotificationsModule } from '../src/notifications/notifications.module';
import { ReviewsModule } from '../src/reviews/reviews.module';
import { StorageModule } from '../src/storage/storage.module';
import { SystemModule } from '../src/system/system.module';
import { WorkersModule } from '../src/workers/workers.module';

@Global()
@Module({
  providers: [Reflector],
  exports: [Reflector],
})
class TestReflectorModule {}

describe('M4 Reviews, Sea Service Endorsement, MLC Reports & Admin CRUD', () => {
  let app: INestApplication;
  let db: DrizzleDatabase;
  let cache: CacheService;

  let adminToken: string;
  let employer1Token: string;
  let employer1CompanyId: string;
  let employer2Token: string;
  let seafarerToken: string;
  let seafarerId: string;
  let seafarerTalentId: string;
  let jobId: string;
  let applicationId: string;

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
    cache = app.get(CacheService);

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'admin@crewlink.vn', password: 'Admin@123456' });
    adminToken = adminLogin.body.accessToken;

    // Create dedicated VERIFIED employer1 so company rating math is isolated
    const emp1Reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Review Corp One',
        email: 'm4.emp1.rev@crewlink.vn',
        phone: '0907111222',
        password: 'Password123!',
        role: 'EMPLOYER',
        companyName: 'Review Maritime Co',
        companyType: 'SHIPOWNER',
      });
    employer1Token = emp1Reg.body.accessToken;
    const [m1] = await db
      .select({ companyId: companyMembers.companyId })
      .from(companyMembers)
      .where(eq(companyMembers.userId, emp1Reg.body.user.id))
      .limit(1);
    employer1CompanyId = m1!.companyId;

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/companies/${employer1CompanyId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verifyStatus: 'VERIFIED' });

    const emp2Reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Unrelated Corp Two',
        email: 'm4.emp2.rev@crewlink.vn',
        phone: '0907222333',
        password: 'Password123!',
        role: 'EMPLOYER',
        companyName: 'Unrelated Maritime Co',
        companyType: 'MANNING_AGENCY',
      });
    employer2Token = emp2Reg.body.accessToken;

    const sfReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Nguyen Van Nam Review',
        email: 'm4.sf.rev@crewlink.vn',
        phone: '0907333444',
        password: 'Password123!',
        role: 'SEAFARER',
      });
    seafarerToken = sfReg.body.accessToken;
    seafarerId = sfReg.body.user.id;

    const [tal] = await db
      .insert(seafarerTalents)
      .values({
        userId: seafarerId,
        fullName: 'Nguyen Van Nam Review',
        rankCode: 'CHIEF_OFFICER',
        department: 'DECK',
        isAvailable: true,
        verifiedCertCodes: [],
      })
      .returning();
    seafarerTalentId = tal!.id;

    const jobRes = await request(app.getHttpServer())
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${employer1Token}`)
      .send({
        rankCode: 'CHIEF_OFFICER',
        vesselTypeCode: 'BULK_CARRIER',
        routeScope: 'INTERNATIONAL',
        salaryMin: 7000,
        currency: 'USD',
        joiningPortCode: 'VN_HPH',
        estimatedSignOnDate: '2027-06-01',
        descriptionVi: 'Job for reviews and endorsement integration tests.',
      });
    expect(jobRes.status).toBe(201);
    jobId = jobRes.body.id;

    const applyRes = await request(app.getHttpServer())
      .post(`/api/v1/jobs/${jobId}/apply`)
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        candidateName: 'Nguyen Van Nam Review',
        candidateEmail: 'm4.sf.rev@crewlink.vn',
        candidatePhone: '0907333444',
        currentRankCode: 'CHIEF_OFFICER',
      });
    expect(applyRes.status).toBe(201);
    applicationId = applyRes.body.id;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('enforces SIGNED_ON for 2-way reviews, updates company rating, and scopes Sea Service Endorsement', async () => {
    // Review blocked before SIGNED_ON (409)
    const preReview = await request(app.getHttpServer())
      .post(`/api/v1/applications/${applicationId}/reviews`)
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({ rating: 5, paidOnTime: true, vesselSafety: true, noIllegalFee: true });
    expect(preReview.status).toBe(409);

    // Move application to SIGNED_ON
    const signOnRes = await request(app.getHttpServer())
      .patch(`/api/v1/applications/${applicationId}/stage`)
      .set('Authorization', `Bearer ${employer1Token}`)
      .send({ stage: 'SIGNED_ON' });
    expect(signOnRes.status).toBe(200);

    // Seafarer reviews Company
    const sfReview = await request(app.getHttpServer())
      .post(`/api/v1/applications/${applicationId}/reviews`)
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        rating: 4,
        paidOnTime: true,
        vesselSafety: true,
        noIllegalFee: true,
        comment: 'Trả lương đúng hạn, không thu phí môi giới',
      });
    expect(sfReview.status).toBe(201);

    // Duplicate review blocked (409)
    const dupReview = await request(app.getHttpServer())
      .post(`/api/v1/applications/${applicationId}/reviews`)
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({ rating: 5 });
    expect(dupReview.status).toBe(409);

    // Employer reviews Seafarer
    const empReview = await request(app.getHttpServer())
      .post(`/api/v1/applications/${applicationId}/reviews`)
      .set('Authorization', `Bearer ${employer1Token}`)
      .send({ rating: 5, comment: 'Sĩ quan chuyên môn rất tốt' });
    expect(empReview.status).toBe(201);

    // Check company rating updated
    const [updatedComp] = await db
      .select({ rating: companies.rating, reviewCount: companies.reviewCount })
      .from(companies)
      .where(eq(companies.id, employer1CompanyId))
      .limit(1);
    expect(updatedComp!.rating).toBe(4);
    expect(updatedComp!.reviewCount).toBe(1);

    // Public GET /companies/:id/reviews, GET /talents/:id/reviews, GET /applications/:id/reviews
    const compReviews = await request(app.getHttpServer()).get(
      `/api/v1/companies/${employer1CompanyId}/reviews`,
    );
    expect(compReviews.status).toBe(200);
    expect(compReviews.body.items).toHaveLength(1);

    const talentReviews = await request(app.getHttpServer())
      .get(`/api/v1/talents/${seafarerTalentId}/reviews`)
      .set('Authorization', `Bearer ${employer1Token}`);
    expect(talentReviews.status).toBe(200);
    expect(talentReviews.body.items).toHaveLength(1);
    expect(talentReviews.body.averageRating).toBe(5);

    const appReviews = await request(app.getHttpServer())
      .get(`/api/v1/applications/${applicationId}/reviews`)
      .set('Authorization', `Bearer ${seafarerToken}`);
    expect(appReviews.status).toBe(200);
    expect(appReviews.body).toHaveLength(2);

    // Sea Service Endorsement: unrelated employer2 -> 403, related employer1 -> 200
    const [log] = await db
      .insert(seaServiceLogs)
      .values({
        seafarerId,
        vesselName: 'MV ENDORSE TEST',
        vesselTypeCode: 'BULK_CARRIER',
        rankCode: 'CHIEF_OFFICER',
        signOnDate: '2025-01-01',
        monthsServed: 8,
      })
      .returning();

    const badEndorse = await request(app.getHttpServer())
      .post(`/api/v1/employer/sea-services/${log!.id}/endorse`)
      .set('Authorization', `Bearer ${employer2Token}`)
      .send({ status: 'ENDORSED' });
    expect(badEndorse.status).toBe(403);

    const okEndorse = await request(app.getHttpServer())
      .post(`/api/v1/employer/sea-services/${log!.id}/endorse`)
      .set('Authorization', `Bearer ${employer1Token}`)
      .send({ status: 'ENDORSED', applicationId });
    expect(okEndorse.status).toBe(200);
    expect(okEndorse.body.endorsementStatus).toBe('ENDORSED');
    expect(okEndorse.body.endorsedByCompanyId).toBe(employer1CompanyId);
  });

  it('handles MLC 2006 reports, Admin certificate verify/OCR, user suspension, dynamic master-data CRUD, audit logs, quota & OTA cache invalidation', async () => {
    // 1. MLC Report -> Admin resolves and pauses job
    const reportRes = await request(app.getHttpServer())
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        jobId,
        reasonCode: 'ILLEGAL_BROKER_FEE',
        description: 'Yêu cầu đóng phí môi giới trước khi phỏng vấn',
      });
    expect(reportRes.status).toBe(201);
    const reportId = reportRes.body.id as string;

    const adminReports = await request(app.getHttpServer())
      .get('/api/v1/admin/reports')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminReports.status).toBe(200);
    expect(
      (adminReports.body as Array<{ id: string }>).some((r) => r.id === reportId),
    ).toBe(true);

    const resolveReport = await request(app.getHttpServer())
      .patch(`/api/v1/admin/reports/${reportId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'RESOLVED',
        adminNote: 'Đã tạm dừng tin tuyển dụng để xác minh',
        pauseJob: true,
      });
    expect(resolveReport.status).toBe(200);
    expect(resolveReport.body.status).toBe('RESOLVED');

    // 2. Admin Certificate Verify + OCR
    const [cert] = await db
      .insert(seafarerCertificates)
      .values({
        seafarerId,
        certTypeCode: 'STCW_ECDIS',
        certNumber: 'ECDIS-REV-01',
        privateFileKey: `certificates/${seafarerId}/ecdis.pdf`,
        verifyStatus: 'PENDING',
      })
      .returning();

    const adminCerts = await request(app.getHttpServer())
      .get('/api/v1/admin/certificates')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminCerts.status).toBe(200);

    const ocrRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/certificates/${cert!.id}/ocr`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ocrRes.status).toBe(200);
    expect(ocrRes.body.ocrExtractedJson.status).toBe('NOT_CONFIGURED');
    expect(ocrRes.body.ocrExtractedJson.confidence).toBeNull();
    expect(ocrRes.body.ocrExtractedJson.extractedFields).toBeNull();

    const verifyCert = await request(app.getHttpServer())
      .patch(`/api/v1/admin/certificates/${cert!.id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verifyStatus: 'VERIFIED' });
    expect(verifyCert.status).toBe(200);
    expect(verifyCert.body.verifyStatus).toBe('VERIFIED');

    const [talAfterCert] = await db
      .select({ verifiedCertCodes: seafarerTalents.verifiedCertCodes })
      .from(seafarerTalents)
      .where(eq(seafarerTalents.id, seafarerTalentId))
      .limit(1);
    expect(talAfterCert!.verifiedCertCodes).toContain('STCW_ECDIS');

    // 3. Admin Dynamic Master Data CRUD (ports) -> reflects in GET /master-data/catalog
    const addPort = await request(app.getHttpServer())
      .post('/api/v1/admin/master-data/ports')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'VN_VNH_TEST',
        nameVi: 'Cảng Cửa Lò Test',
        nameEn: 'Cua Lo Test Port',
        countryCode: 'VN',
        isDomesticVn: true,
        isActive: true,
      });
    expect(addPort.status).toBe(201);

    const catalogWithPort = await request(app.getHttpServer()).get(
      '/api/v1/master-data/catalog',
    );
    expect(catalogWithPort.status).toBe(200);
    expect(
      (catalogWithPort.body.ports as Array<{ code: string }>).some(
        (p) => p.code === 'VN_VNH_TEST',
      ),
    ).toBe(true);

    const delPort = await request(app.getHttpServer())
      .delete('/api/v1/admin/master-data/ports/VN_VNH_TEST')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delPort.status).toBe(200);

    const catalogAfterDel = await request(app.getHttpServer()).get(
      '/api/v1/master-data/catalog',
    );
    expect(
      (catalogAfterDel.body.ports as Array<{ code: string }>).some(
        (p) => p.code === 'VN_VNH_TEST',
      ),
    ).toBe(false);

    // 4. Audit logs, Company Quota top-up & OTA version policy PUT (invalidates cache)
    await db.insert(documentAuditLogs).values({
      actorUserId: seafarerId,
      seafarerId,
      privateFileKey: `certificates/${seafarerId}/ecdis.pdf`,
      action: 'VIEW_PRIVATE_DOCUMENT',
    });

    const auditRes = await request(app.getHttpServer())
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.length).toBeGreaterThanOrEqual(1);

    const quotaTopUp = await request(app.getHttpServer())
      .patch(`/api/v1/admin/companies/${employer1CompanyId}/quota`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ cvUnlockCredits: 250, urgentPostCredits: 25 });
    expect(quotaTopUp.status).toBe(200);
    expect(quotaTopUp.body.cvUnlockCredits).toBe(250);

    // Populate app_version:android cache first, then PUT policy and verify invalidation
    await request(app.getHttpServer())
      .get('/api/v1/system/app-version')
      .query({ platform: 'android', currentNativeVersion: '1.0.0' });
    expect(await cache.getJson('app_version:android')).not.toBeNull();

    const putOta = await request(app.getHttpServer())
      .put('/api/v1/admin/app-version-policies/android')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        minNativeVersion: '1.5.0',
        latestNativeVersion: '1.6.0',
        otaChannel: 'production',
        releaseNotesVi: 'Bản vá bảo mật M4',
      });
    expect(putOta.status).toBe(200);
    expect(putOta.body.minNativeVersion).toBe('1.5.0');
    expect(await cache.getJson('app_version:android')).toBeNull();

    const versionCheckAfterPut = await request(app.getHttpServer())
      .get('/api/v1/system/app-version')
      .query({ platform: 'android', currentNativeVersion: '1.0.0' });
    expect(versionCheckAfterPut.body.requiresStoreUpgrade).toBe(true);

    // 5. Admin user list & suspend user blocks login
    const usersList = await request(app.getHttpServer())
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ role: 'SEAFARER' });
    expect(usersList.status).toBe(200);

    const suspendRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/users/${seafarerId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'SUSPENDED' });
    expect(suspendRes.status).toBe(200);

    const loginSuspended = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'm4.sf.rev@crewlink.vn', password: 'Password123!' });
    expect(loginSuspended.status).toBe(401);
  });
});
