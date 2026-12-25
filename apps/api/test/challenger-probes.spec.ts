import { Global, INestApplication, Module } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { createBlankCvDocument } from '@crewlink/maritime-constants';
import { and, eq } from 'drizzle-orm';
import express from 'express';
import helmet from 'helmet';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module';
import {
  EmailAndZaloReadyOtpProvider,
  OTP_DELIVERY_PROVIDER,
  OtpDeliveryPayload,
} from '../src/auth/otp.provider';
import { ErrorTrackerExceptionFilter } from '../src/common/filters/error-tracker.filter';
import { ErrorTrackerService } from '../src/common/services/error-tracker.service';
import { DatabaseModule, DRIZZLE_DB, DrizzleDatabase } from '../src/database/database.module';
import {
  applications,
  chatThreads,
  companyMembers,
  cvUnlocks,
  documentAccessGrants,
  jobPosts,
  otpCodes,
  quotaLedgers,
  seaServiceLogs,
  seafarerCertificates,
  seafarerTalents,
  users,
} from '../src/database/schema';

@Global()
@Module({
  providers: [Reflector],
  exports: [Reflector],
})
class TestReflectorModule {}

class CapturingOtpProvider extends EmailAndZaloReadyOtpProvider {
  public sentPayloads: OtpDeliveryPayload[] = [];

  override async sendOtp(payload: OtpDeliveryPayload): Promise<void> {
    this.sentPayloads.push(payload);
    await super.sendOtp(payload);
  }

  getLatestCode(target: string): string | undefined {
    const match = [...this.sentPayloads]
      .reverse()
      .find((p) => p.recipientEmail === target || p.recipientPhone === target);
    return match?.code;
  }
}

describe('Gate 2 Challenger Probes: Concurrency Races, IDOR, RBAC & Input Boundaries', () => {
  let app: INestApplication;
  let db: DrizzleDatabase;
  let otpCapture: CapturingOtpProvider;

  let adminToken: string;
  let empAToken: string;
  let empACompanyId: string;
  let empBToken: string;
  let empBCompanyId: string;
  let viewerAToken: string;

  let sfAToken: string;
  let sfAId: string;
  let sfATalentId: string;
  let sfBToken: string;
  let sfBId: string;
  let sfCToken: string;
  let sfCId: string;

  let empAActiveJobId: string;
  let empAUrgentJobId: string;
  let empBActiveJobId: string;
  let threadABId: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.USE_EMBEDDED_PG = 'true';
    process.env.REDIS_DISABLED = 'true';
    process.env.S3_DISABLED = 'true';
    process.env.THROTTLE_DISABLED = 'true';

    otpCapture = new CapturingOtpProvider();

    const moduleRef = await Test.createTestingModule({
      imports: [TestReflectorModule, AppModule],
    })
      .overrideProvider(OTP_DELIVERY_PROVIDER)
      .useValue(otpCapture)
      .compile();

    app = moduleRef.createNestApplication({ bodyParser: false });
    app.use(helmet());
    app.use(express.json({ limit: '1mb' }));
    app.useGlobalFilters(new ErrorTrackerExceptionFilter(app.get(ErrorTrackerService)));
    app.setGlobalPrefix('api/v1');
    await app.init();

    db = app.get<DrizzleDatabase>(DRIZZLE_DB);

    // 1. Admin login
    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'admin@crewlink.vn', password: 'Admin@123456' });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.accessToken;

    // 2. Employer A (VERIFIED)
    const empAReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Challenger Employer A',
        email: 'challenger.emp.a@crewlink.vn',
        phone: '0910000001',
        password: 'Password123!',
        role: 'EMPLOYER',
        companyName: 'Challenger Shipping A',
        companyType: 'SHIPOWNER',
      });
    expect(empAReg.status).toBe(201);
    empAToken = empAReg.body.accessToken;
    const [mA] = await db
      .select({ companyId: companyMembers.companyId })
      .from(companyMembers)
      .where(eq(companyMembers.userId, empAReg.body.user.id))
      .limit(1);
    empACompanyId = mA!.companyId;

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/companies/${empACompanyId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verifyStatus: 'VERIFIED' });

    // 3. Employer B (VERIFIED)
    const empBReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Challenger Employer B',
        email: 'challenger.emp.b@crewlink.vn',
        phone: '0910000002',
        password: 'Password123!',
        role: 'EMPLOYER',
        companyName: 'Challenger Shipping B',
        companyType: 'MANNING_AGENCY',
      });
    expect(empBReg.status).toBe(201);
    empBToken = empBReg.body.accessToken;
    const [mB] = await db
      .select({ companyId: companyMembers.companyId })
      .from(companyMembers)
      .where(eq(companyMembers.userId, empBReg.body.user.id))
      .limit(1);
    empBCompanyId = mB!.companyId;

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/companies/${empBCompanyId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verifyStatus: 'VERIFIED' });

    // 4. VIEWER member of Company A
    const viewerReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Challenger Viewer A',
        email: 'challenger.viewer.a@crewlink.vn',
        phone: '0910000003',
        password: 'Password123!',
        role: 'EMPLOYER',
        companyName: 'Temp Viewer Co',
        companyType: 'SHIPOWNER',
      });
    expect(viewerReg.status).toBe(201);
    viewerAToken = viewerReg.body.accessToken;
    await db.delete(companyMembers).where(eq(companyMembers.userId, viewerReg.body.user.id));
    const inviteViewerRes = await request(app.getHttpServer())
      .post('/api/v1/employer/members/invite')
      .set('Authorization', `Bearer ${empAToken}`)
      .send({ email: 'challenger.viewer.a@crewlink.vn', memberRole: 'VIEWER' });
    expect(inviteViewerRes.status).toBe(201);

    // 5. Seafarers A, B, C
    const sfAReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Challenger Seafarer A',
        email: 'challenger.sf.a@crewlink.vn',
        phone: '0910000011',
        password: 'Password123!',
        role: 'SEAFARER',
      });
    expect(sfAReg.status).toBe(201);
    sfAToken = sfAReg.body.accessToken;
    sfAId = sfAReg.body.user.id;

    const talARes = await request(app.getHttpServer())
      .post('/api/v1/talents')
      .set('Authorization', `Bearer ${sfAToken}`)
      .send({
        fullName: 'Challenger Seafarer A',
        rankCode: 'CHIEF_OFFICER',
        totalSeaMonths: 24,
        preferredVesselTypes: ['BULK_CARRIER'],
        preferredRoute: 'INTERNATIONAL',
        isAvailable: true,
        readyToJoinDate: '2027-01-15',
        expectedSalaryMin: 6500,
        expectedCurrency: 'USD',
      });
    expect(talARes.status).toBe(201);
    sfATalentId = talARes.body.id;

    const sfBReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Challenger Seafarer B',
        email: 'challenger.sf.b@crewlink.vn',
        phone: '0910000012',
        password: 'Password123!',
        role: 'SEAFARER',
      });
    expect(sfBReg.status).toBe(201);
    sfBToken = sfBReg.body.accessToken;
    sfBId = sfBReg.body.user.id;

    const sfCReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Challenger Seafarer C',
        email: 'challenger.sf.c@crewlink.vn',
        phone: '0910000013',
        password: 'Password123!',
        role: 'SEAFARER',
      });
    expect(sfCReg.status).toBe(201);
    sfCToken = sfCReg.body.accessToken;
    sfCId = sfCReg.body.user.id;

    // 6. Seed Jobs for Employer A and Employer B
    const jobARes = await request(app.getHttpServer())
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${empAToken}`)
      .send({
        rankCode: 'CHIEF_OFFICER',
        vesselTypeCode: 'BULK_CARRIER',
        routeScope: 'INTERNATIONAL',
        salaryMin: 6500,
        currency: 'USD',
        joiningPortCode: 'VN_HPH',
        estimatedSignOnDate: '2027-05-01',
        isUrgent: false,
        descriptionVi: 'Challenger Employer A active job for probes.',
      });
    expect(jobARes.status).toBe(201);
    empAActiveJobId = jobARes.body.id;

    const jobAUrgentRes = await request(app.getHttpServer())
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${empAToken}`)
      .send({
        rankCode: 'MASTER',
        vesselTypeCode: 'OIL_TANKER',
        routeScope: 'INTERNATIONAL',
        salaryMin: 9000,
        currency: 'USD',
        joiningPortCode: 'SG_SIN',
        estimatedSignOnDate: '2027-05-15',
        isUrgent: true,
        descriptionVi: 'Challenger Employer A urgent job for quota probes.',
      });
    expect(jobAUrgentRes.status).toBe(201);
    empAUrgentJobId = jobAUrgentRes.body.id;

    const jobBRes = await request(app.getHttpServer())
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${empBToken}`)
      .send({
        rankCode: 'SECOND_OFFICER',
        vesselTypeCode: 'CONTAINER',
        routeScope: 'INTERNATIONAL',
        salaryMin: 4500,
        currency: 'USD',
        joiningPortCode: 'VN_SGN',
        estimatedSignOnDate: '2027-05-20',
        descriptionVi: 'Challenger Employer B active job for IDOR probes.',
      });
    expect(jobBRes.status).toBe(201);
    empBActiveJobId = jobBRes.body.id;

    // 7. Create a chat thread between Employer B and Seafarer B
    const [threadRow] = await db
      .insert(chatThreads)
      .values({
        companyId: empBCompanyId,
        seafarerUserId: sfBId,
      })
      .returning();
    threadABId = threadRow!.id;
  });

  afterAll(async () => {
    await app?.close();
  });

  // =========================================================================
  // 1. CONCURRENCY RACES
  // =========================================================================

  describe('1. Concurrency Races', () => {
    it('1a. Parallel burst of POST /talents/:id/unlock when cvUnlockCredits === 1 deducts at most 1 credit, never negative, never double-charges', async () => {
      // Set Employer A cvUnlockCredits strictly to 1
      await db
        .update(quotaLedgers)
        .set({ cvUnlockCredits: 1 })
        .where(eq(quotaLedgers.companyId, empACompanyId));

      const burstSize = 8;
      const responses = await Promise.all(
        Array.from({ length: burstSize }, () =>
          request(app.getHttpServer())
            .post(`/api/v1/talents/${sfATalentId}/unlock`)
            .set('Authorization', `Bearer ${empAToken}`),
        ),
      );

      // Every response must be 200 (either initial unlock or idempotent repeat), never 500 or 402 when unlocking the SAME talent!
      const statuses = responses.map((r) => r.status);
      for (const s of statuses) {
        expect([200]).toContain(s);
      }

      const [ledger] = await db
        .select()
        .from(quotaLedgers)
        .where(eq(quotaLedgers.companyId, empACompanyId))
        .limit(1);
      expect(ledger!.cvUnlockCredits).toBe(0);
      expect(ledger!.cvUnlockCredits).toBeGreaterThanOrEqual(0);

      const unlockRows = await db
        .select()
        .from(cvUnlocks)
        .where(
          and(
            eq(cvUnlocks.companyId, empACompanyId),
            eq(cvUnlocks.seafarerUserId, sfAId),
          ),
        );
      expect(unlockRows).toHaveLength(1);
    });

    it('1b. Parallel burst of POST /talents/:id/unlock across 2 DIFFERENT talents when cvUnlockCredits === 1 allows only 1 unlock and never goes negative', async () => {
      const talBRes = await request(app.getHttpServer())
        .post('/api/v1/talents')
        .set('Authorization', `Bearer ${sfBToken}`)
        .send({
          fullName: 'Challenger Seafarer B',
          rankCode: 'SECOND_OFFICER',
          totalSeaMonths: 12,
          preferredVesselTypes: ['CONTAINER'],
          preferredRoute: 'INTERNATIONAL',
          isAvailable: true,
          readyToJoinDate: '2027-02-01',
          expectedSalaryMin: 4500,
          expectedCurrency: 'USD',
        });
      expect(talBRes.status).toBe(201);
      const sfBTalentId = talBRes.body.id as string;

      const talCRes = await request(app.getHttpServer())
        .post('/api/v1/talents')
        .set('Authorization', `Bearer ${sfCToken}`)
        .send({
          fullName: 'Challenger Seafarer C',
          rankCode: 'THIRD_OFFICER',
          totalSeaMonths: 6,
          preferredVesselTypes: ['BULK_CARRIER'],
          preferredRoute: 'BOTH',
          isAvailable: true,
          readyToJoinDate: '2027-02-15',
          expectedSalaryMin: 3000,
          expectedCurrency: 'USD',
        });
      expect(talCRes.status).toBe(201);
      const sfCTalentId = talCRes.body.id as string;

      await db
        .update(quotaLedgers)
        .set({ cvUnlockCredits: 1 })
        .where(eq(quotaLedgers.companyId, empBCompanyId));

      const [r1, r2] = await Promise.all([
        request(app.getHttpServer())
          .post(`/api/v1/talents/${sfBTalentId}/unlock`)
          .set('Authorization', `Bearer ${empBToken}`),
        request(app.getHttpServer())
          .post(`/api/v1/talents/${sfCTalentId}/unlock`)
          .set('Authorization', `Bearer ${empBToken}`),
      ]);

      const sortedStatuses = [r1.status, r2.status].sort((a, b) => a - b);
      expect(sortedStatuses).toEqual([200, 402]);

      const [ledgerB] = await db
        .select()
        .from(quotaLedgers)
        .where(eq(quotaLedgers.companyId, empBCompanyId))
        .limit(1);
      expect(ledgerB!.cvUnlockCredits).toBe(0);
    });

    it('1c. Parallel burst of POST /jobs/:id/apply by the same seafarer creates only 1 application, appliedCount === 1, others get 409', async () => {
      const [jobBefore] = await db
        .select({ appliedCount: jobPosts.appliedCount })
        .from(jobPosts)
        .where(eq(jobPosts.id, empAActiveJobId))
        .limit(1);

      const burstSize = 6;
      const responses = await Promise.all(
        Array.from({ length: burstSize }, () =>
          request(app.getHttpServer())
            .post(`/api/v1/jobs/${empAActiveJobId}/apply`)
            .set('Authorization', `Bearer ${sfAToken}`)
            .send({
              candidateName: 'Challenger Seafarer A',
              candidateEmail: 'challenger.sf.a@crewlink.vn',
              candidatePhone: '0910000011',
              currentRankCode: 'CHIEF_OFFICER',
            }),
        ),
      );

      const created = responses.filter((r) => r.status === 201);
      const conflicts = responses.filter((r) => r.status === 409);
      const unexpected = responses.filter((r) => r.status !== 201 && r.status !== 409);

      expect(unexpected).toEqual([]);
      expect(created).toHaveLength(1);
      expect(conflicts).toHaveLength(burstSize - 1);

      const apps = await db
        .select()
        .from(applications)
        .where(
          and(
            eq(applications.jobId, empAActiveJobId),
            eq(applications.seafarerId, sfAId),
          ),
        );
      expect(apps).toHaveLength(1);

      const [jobAfter] = await db
        .select({ appliedCount: jobPosts.appliedCount })
        .from(jobPosts)
        .where(eq(jobPosts.id, empAActiveJobId))
        .limit(1);
      expect(jobAfter!.appliedCount).toBe(jobBefore!.appliedCount + 1);
    });

    it('1d. Parallel burst of POST /auth/otp/verify wrong attempts locks at maxAttempts = 5 without allowing bypass', async () => {
      const email = 'challenger.otp.race@crewlink.vn';
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          fullName: 'OTP Race Seafarer',
          email,
          phone: '0910000099',
          password: 'Password123!',
          role: 'SEAFARER',
        });

      const reqRes = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({ email, purpose: 'VERIFY_EMAIL' });
      expect(reqRes.status).toBe(200);

      const realCode = otpCapture.getLatestCode(email)!;
      const wrongCode = realCode === '000000' ? '111111' : '000000';

      // Send 6 parallel wrong verification attempts concurrently
      const wrongBurst = await Promise.all(
        Array.from({ length: 6 }, () =>
          request(app.getHttpServer())
            .post('/api/v1/auth/otp/verify')
            .send({ email, code: wrongCode, purpose: 'VERIFY_EMAIL' }),
        ),
      );

      for (const r of wrongBurst) {
        expect(r.status).toBe(400);
      }

      const [otpRow] = await db
        .select()
        .from(otpCodes)
        .where(eq(otpCodes.email, email))
        .limit(1);

      // Must have reached 5 attempts and locked (consumedAt !== null) without lost updates
      expect(otpRow!.attempts).toBeGreaterThanOrEqual(5);
      expect(otpRow!.consumedAt).not.toBeNull();

      // Now try the REAL code: must be rejected (400), no bypass allowed!
      const realAttempt = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify')
        .send({ email, code: realCode, purpose: 'VERIFY_EMAIL' });
      expect(realAttempt.status).toBe(400);
    });

    it('1e. Parallel burst of POST /jobs/:id/apply after WITHDRAWN restores APPLIED once and increments appliedCount by 1 (not double-counted)', async () => {
      // Seafarer B applies to Emp A active job, then withdraws
      const initApply = await request(app.getHttpServer())
        .post(`/api/v1/jobs/${empAActiveJobId}/apply`)
        .set('Authorization', `Bearer ${sfBToken}`)
        .send({
          candidateName: 'Challenger Seafarer B',
          candidateEmail: 'challenger.sf.b@crewlink.vn',
          candidatePhone: '0910000012',
          currentRankCode: 'SECOND_OFFICER',
        });
      expect(initApply.status).toBe(201);
      const appId = initApply.body.id as string;

      const withdrawRes = await request(app.getHttpServer())
        .post(`/api/v1/applications/${appId}/withdraw`)
        .set('Authorization', `Bearer ${sfBToken}`);
      expect(withdrawRes.status).toBe(200);

      const [jobBefore] = await db
        .select({ appliedCount: jobPosts.appliedCount })
        .from(jobPosts)
        .where(eq(jobPosts.id, empAActiveJobId))
        .limit(1);

      const burstSize = 6;
      const reApplyBurst = await Promise.all(
        Array.from({ length: burstSize }, () =>
          request(app.getHttpServer())
            .post(`/api/v1/jobs/${empAActiveJobId}/apply`)
            .set('Authorization', `Bearer ${sfBToken}`)
            .send({
              candidateName: 'Challenger Seafarer B',
              candidateEmail: 'challenger.sf.b@crewlink.vn',
              candidatePhone: '0910000012',
              currentRankCode: 'SECOND_OFFICER',
            }),
        ),
      );

      const created = reApplyBurst.filter((r) => r.status === 201);
      const conflicts = reApplyBurst.filter((r) => r.status === 409);
      const unexpected = reApplyBurst.filter((r) => r.status !== 201 && r.status !== 409);

      expect(unexpected).toEqual([]);
      expect(created).toHaveLength(1);
      expect(conflicts).toHaveLength(burstSize - 1);

      const [jobAfter] = await db
        .select({ appliedCount: jobPosts.appliedCount })
        .from(jobPosts)
        .where(eq(jobPosts.id, empAActiveJobId))
        .limit(1);
      expect(jobAfter!.appliedCount).toBe(jobBefore!.appliedCount + 1);
    });

    it('1f. Parallel burst of POST /auth/refresh with same refresh token rotates atomically (only 1 succeeds, others get 401)', async () => {
      const loginRes = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ identifier: 'challenger.sf.a@crewlink.vn', password: 'Password123!' });
      expect(loginRes.status).toBe(200);
      const refreshToken = loginRes.body.refreshToken as string;

      const burst = await Promise.all(
        Array.from({ length: 6 }, () =>
          request(app.getHttpServer())
            .post('/api/v1/auth/refresh')
            .send({ refreshToken }),
        ),
      );

      const ok = burst.filter((r) => r.status === 200);
      const unauth = burst.filter((r) => r.status === 401);
      expect(ok).toHaveLength(1);
      expect(unauth).toHaveLength(5);
    });

    it('1g. Parallel burst of POST /talents/:id/unlock for same talent when cvUnlockCredits === 5 deducts exactly 1 credit with zero 500s', async () => {
      await db
        .update(quotaLedgers)
        .set({ cvUnlockCredits: 5 })
        .where(eq(quotaLedgers.companyId, empBCompanyId));

      const burst = await Promise.all(
        Array.from({ length: 6 }, () =>
          request(app.getHttpServer())
            .post(`/api/v1/talents/${sfATalentId}/unlock`)
            .set('Authorization', `Bearer ${empBToken}`),
        ),
      );

      expect(burst.every((r) => r.status === 200)).toBe(true);

      const [ledgerB] = await db
        .select()
        .from(quotaLedgers)
        .where(eq(quotaLedgers.companyId, empBCompanyId))
        .limit(1);
      expect(ledgerB!.cvUnlockCredits).toBe(4);
    });
  });

  // =========================================================================
  // 2. AUTHORIZATION & IDOR PROBES
  // =========================================================================

  describe('2. Authorization & IDOR Probes', () => {
    it('2a. Employer A cannot presign-view Employer B KYC, Seafarer cert without grant, with revoked/expired grant, or another thread chat attachment', async () => {
      // Use sfCId (never unlocked or applied to Employer B) for grant-isolation probes
      const sfCCertKey = `certificates/${sfCId}/secret_coc.pdf`;
      await db.insert(seafarerCertificates).values({
        seafarerId: sfCId,
        certTypeCode: 'COC_STCW_OFFICER',
        certNumber: 'CHALL-COC-01',
        privateFileKey: sfCCertKey,
        verifyStatus: 'VERIFIED',
      });

      // 1. Employer A -> Employer B KYC license
      const kycIdor = await request(app.getHttpServer())
        .post('/api/v1/storage/presign-view')
        .set('Authorization', `Bearer ${empAToken}`)
        .send({ privateFileKey: `company-kyc/${empBCompanyId}/license.pdf` });
      expect(kycIdor.status).toBe(403);

      // 2. Employer A -> another thread's chat-attachments (belongs to Emp B & Seafarer B)
      const chatIdor = await request(app.getHttpServer())
        .post('/api/v1/storage/presign-view')
        .set('Authorization', `Bearer ${empAToken}`)
        .send({ privateFileKey: `chat-attachments/${threadABId}/private.pdf` });
      expect(chatIdor.status).toBe(403);

      // 3. Employer B -> Seafarer C cert WITHOUT grant
      const noGrantRes = await request(app.getHttpServer())
        .post('/api/v1/storage/presign-view')
        .set('Authorization', `Bearer ${empBToken}`)
        .send({ privateFileKey: sfCCertKey });
      expect(noGrantRes.status).toBe(403);

      // 4. Employer B -> Seafarer C cert WITH EXPIRED grant
      const [expiredGrant] = await db
        .insert(documentAccessGrants)
        .values({
          seafarerId: sfCId,
          companyId: empBCompanyId,
          grantedVia: 'CV_UNLOCK',
          expiresAt: new Date(Date.now() - 60_000),
        })
        .returning();

      const expiredRes = await request(app.getHttpServer())
        .post('/api/v1/storage/presign-view')
        .set('Authorization', `Bearer ${empBToken}`)
        .send({ privateFileKey: sfCCertKey });
      expect(expiredRes.status).toBe(403);

      await db
        .delete(documentAccessGrants)
        .where(eq(documentAccessGrants.id, expiredGrant!.id));

      // 5. Employer B -> Seafarer C cert WITH REVOKED grant
      const [revokedGrant] = await db
        .insert(documentAccessGrants)
        .values({
          seafarerId: sfCId,
          companyId: empBCompanyId,
          grantedVia: 'CV_UNLOCK',
          expiresAt: new Date(Date.now() + 86_400_000),
          revokedAt: new Date(Date.now() - 10_000),
        })
        .returning();

      const revokedRes = await request(app.getHttpServer())
        .post('/api/v1/storage/presign-view')
        .set('Authorization', `Bearer ${empBToken}`)
        .send({ privateFileKey: sfCCertKey });
      expect(revokedRes.status).toBe(403);

      await db
        .delete(documentAccessGrants)
        .where(eq(documentAccessGrants.id, revokedGrant!.id));
    });

    it('2b. Employer A cannot endorse a seaServiceLog belonging to a seafarer who never applied to Employer A', async () => {
      const [sfCLog] = await db
        .insert(seaServiceLogs)
        .values({
          seafarerId: sfCId,
          vesselName: 'MV STRANGER SHIP',
          vesselTypeCode: 'BULK_CARRIER',
          rankCode: 'THIRD_OFFICER',
          signOnDate: '2025-01-01',
          monthsServed: 6,
        })
        .returning();

      const res = await request(app.getHttpServer())
        .post(`/api/v1/employer/sea-services/${sfCLog!.id}/endorse`)
        .set('Authorization', `Bearer ${empAToken}`)
        .send({ status: 'ENDORSED' });
      expect(res.status).toBe(403);
    });

    it('2c. VIEWER company member is blocked (403) from all mutating employer actions', async () => {
      // Create a fleet vessel owned by Employer A to test DELETE /employer/fleet/:id
      const vesselRes = await request(app.getHttpServer())
        .post('/api/v1/employer/fleet')
        .set('Authorization', `Bearer ${empAToken}`)
        .send({
          name: 'MV VIEWER TARGET',
          vesselTypeCode: 'BULK_CARRIER',
          routeScope: 'INTERNATIONAL',
          imoOrVrNumber: 'IMO 9112233',
          dwt: 28000,
          engineKw: 5000,
        });
      expect(vesselRes.status).toBe(201);
      const vesselId = vesselRes.body.id as string;

      const postJob = await request(app.getHttpServer())
        .post('/api/v1/jobs')
        .set('Authorization', `Bearer ${viewerAToken}`)
        .send({
          rankCode: 'BOSUN',
          vesselTypeCode: 'BULK_CARRIER',
          routeScope: 'BOTH',
          salaryMin: 2000,
          currency: 'USD',
          joiningPortCode: 'VN_HPH',
          estimatedSignOnDate: '2027-06-01',
          descriptionVi: 'Viewer should be forbidden from posting.',
        });
      expect(postJob.status).toBe(403);

      const putCompany = await request(app.getHttpServer())
        .put('/api/v1/employer/company')
        .set('Authorization', `Bearer ${viewerAToken}`)
        .send({ locationVi: 'Hacked HQ' });
      expect(putCompany.status).toBe(403);

      const unlockTalent = await request(app.getHttpServer())
        .post(`/api/v1/talents/${sfATalentId}/unlock`)
        .set('Authorization', `Bearer ${viewerAToken}`);
      expect(unlockTalent.status).toBe(403);

      const inviteTalent = await request(app.getHttpServer())
        .post(`/api/v1/talents/${sfATalentId}/invite`)
        .set('Authorization', `Bearer ${viewerAToken}`)
        .send({ jobId: empAActiveJobId });
      expect(inviteTalent.status).toBe(403);

      const deleteFleet = await request(app.getHttpServer())
        .delete(`/api/v1/employer/fleet/${vesselId}`)
        .set('Authorization', `Bearer ${viewerAToken}`);
      expect(deleteFleet.status).toBe(403);
    });

    it('2d. Seafarer A cannot confirm/respond to Seafarer B interview/offer, withdraw Seafarer B application, or review before SIGNED_ON', async () => {
      // Seafarer B applies to Employer B's job
      const applyB = await request(app.getHttpServer())
        .post(`/api/v1/jobs/${empBActiveJobId}/apply`)
        .set('Authorization', `Bearer ${sfBToken}`)
        .send({
          candidateName: 'Challenger Seafarer B',
          candidateEmail: 'challenger.sf.b@crewlink.vn',
          candidatePhone: '0910000012',
          currentRankCode: 'SECOND_OFFICER',
        });
      expect(applyB.status).toBe(201);
      const appBId = applyB.body.id as string;

      // Employer B schedules interview & creates offer for Seafarer B
      const interviewRes = await request(app.getHttpServer())
        .post(`/api/v1/applications/${appBId}/interview`)
        .set('Authorization', `Bearer ${empBToken}`)
        .send({
          scheduledAt: '2027-04-20T09:00:00.000Z',
          mode: 'ONLINE',
          locationOrLink: 'https://meet.google.com/abc-defg-hij',
          interviewerName: 'Capt B',
        });
      expect(interviewRes.status).toBe(201);
      const interviewBId = interviewRes.body.id as string;

      const offerRes = await request(app.getHttpServer())
        .post(`/api/v1/applications/${appBId}/offer`)
        .set('Authorization', `Bearer ${empBToken}`)
        .send({
          agreedSalary: 4800,
          currency: 'USD',
          joiningPortCode: 'VN_SGN',
          expectedFlightDate: '2027-05-18',
          contractMonths: 6,
        });
      expect(offerRes.status).toBe(201);
      const offerBId = offerRes.body.id as string;

      // Seafarer A tries to confirm Seafarer B's interview -> 403
      const confirmIdor = await request(app.getHttpServer())
        .patch(`/api/v1/interviews/${interviewBId}/confirm`)
        .set('Authorization', `Bearer ${sfAToken}`)
        .send({ confirmationStatus: 'CONFIRMED' });
      expect(confirmIdor.status).toBe(403);

      // Seafarer A tries to respond to Seafarer B's offer -> 403
      const offerIdor = await request(app.getHttpServer())
        .patch(`/api/v1/offers/${offerBId}/respond`)
        .set('Authorization', `Bearer ${sfAToken}`)
        .send({ action: 'ACCEPT' });
      expect(offerIdor.status).toBe(403);

      // Seafarer A tries to withdraw Seafarer B's application -> 403
      const withdrawIdor = await request(app.getHttpServer())
        .post(`/api/v1/applications/${appBId}/withdraw`)
        .set('Authorization', `Bearer ${sfAToken}`);
      expect(withdrawIdor.status).toBe(403);

      // Seafarer B tries to review Employer B BEFORE SIGNED_ON (currently OFFERED) -> 409
      const preReview = await request(app.getHttpServer())
        .post(`/api/v1/applications/${appBId}/reviews`)
        .set('Authorization', `Bearer ${sfBToken}`)
        .send({ rating: 5, paidOnTime: true, vesselSafety: true, noIllegalFee: true });
      expect(preReview.status).toBe(409);
    });

    it('2e. Guest (401) and non-admin Seafarer/Employer (403) are blocked from all /admin/* endpoints', async () => {
      const endpoints: Array<{ method: 'get' | 'patch' | 'post' | 'put'; path: string; body?: object }> = [
        { method: 'get', path: '/api/v1/admin/overview' },
        { method: 'get', path: '/api/v1/admin/users' },
        { method: 'get', path: '/api/v1/admin/audit-logs' },
        { method: 'get', path: '/api/v1/admin/reports' },
        { method: 'get', path: '/api/v1/admin/certificates' },
        {
          method: 'patch',
          path: `/api/v1/admin/companies/${empACompanyId}/verify`,
          body: { verifyStatus: 'VERIFIED' },
        },
        {
          method: 'post',
          path: '/api/v1/admin/master-data/ports',
          body: {
            code: 'HACK_PORT',
            nameVi: 'Hack',
            nameEn: 'Hack',
            countryCode: 'VN',
          },
        },
        {
          method: 'put',
          path: '/api/v1/admin/app-version-policies/android',
          body: { minNativeVersion: '9.9.9', latestNativeVersion: '9.9.9' },
        },
      ];

      for (const ep of endpoints) {
        const http = request(app.getHttpServer());
        const guestReq = http[ep.method](ep.path);
        const guestRes = ep.body ? await guestReq.send(ep.body) : await guestReq;
        expect(guestRes.status).toBe(401);

        const sfReq = http[ep.method](ep.path).set('Authorization', `Bearer ${sfAToken}`);
        const sfRes = ep.body ? await sfReq.send(ep.body) : await sfReq;
        expect(sfRes.status).toBe(403);

        const empReq = http[ep.method](ep.path).set('Authorization', `Bearer ${empAToken}`);
        const empRes = ep.body ? await empReq.send(ep.body) : await empReq;
        expect(empRes.status).toBe(403);
      }
    });
  });

  // =========================================================================
  // 3. INPUT & PAYLOAD BOUNDARY PROBES
  // =========================================================================

  describe('3. Input & Payload Boundary Probes', () => {
    it('3a. PresignUploadSchema rejects 10MB+1 bytes, .svg/.html/.exe, path traversal ../../etc/passwd(.pdf), and missing threadId', async () => {
      // 10MB + 1
      const oversize = await request(app.getHttpServer())
        .post('/api/v1/storage/presign-upload')
        .set('Authorization', `Bearer ${sfAToken}`)
        .send({
          folder: 'certificates',
          fileName: 'valid.pdf',
          contentType: 'application/pdf',
          fileSizeBytes: 10 * 1024 * 1024 + 1,
        });
      expect(oversize.status).toBe(400);

      // Disallowed extensions (.svg, .html, .exe)
      for (const badFile of ['xss.svg', 'phish.html', 'malware.exe']) {
        const extRes = await request(app.getHttpServer())
          .post('/api/v1/storage/presign-upload')
          .set('Authorization', `Bearer ${sfAToken}`)
          .send({
            folder: 'certificates',
            fileName: badFile,
            contentType: 'application/pdf',
            fileSizeBytes: 1024,
          });
        expect(extRes.status).toBe(400);
      }

      // Path traversal without valid extension -> 400
      const traversalNoExt = await request(app.getHttpServer())
        .post('/api/v1/storage/presign-upload')
        .set('Authorization', `Bearer ${sfAToken}`)
        .send({
          folder: 'certificates',
          fileName: '../../etc/passwd',
          contentType: 'application/pdf',
          fileSizeBytes: 1024,
        });
      expect(traversalNoExt.status).toBe(400);

      // Path traversal WITH .pdf extension -> must either reject 400 or sanitize so key has NO '..'
      const traversalWithExt = await request(app.getHttpServer())
        .post('/api/v1/storage/presign-upload')
        .set('Authorization', `Bearer ${sfAToken}`)
        .send({
          folder: 'certificates',
          fileName: '../../etc/passwd.pdf',
          contentType: 'application/pdf',
          fileSizeBytes: 1024,
        });
      if (traversalWithExt.status === 200) {
        expect(String(traversalWithExt.body.fileKey)).not.toContain('..');
      } else {
        expect(traversalWithExt.status).toBe(400);
      }

      // Missing threadId for chat-attachments -> 400
      const missingThread = await request(app.getHttpServer())
        .post('/api/v1/storage/presign-upload')
        .set('Authorization', `Bearer ${sfAToken}`)
        .send({
          folder: 'chat-attachments',
          fileName: 'doc.pdf',
          contentType: 'application/pdf',
          fileSizeBytes: 1024,
        });
      expect(missingThread.status).toBe(400);
    });

    it('3b. ApplyToJobSchema accepts draft skeleton with empty strings and exact 256KB, rejects 256KB + 1 byte attachedCvSnapshot (400)', async () => {
      const draftSkeleton = {
        ...createBlankCvDocument(),
        fullName: '',
        rankCode: '',
      };

      const okRes = await request(app.getHttpServer())
        .post(`/api/v1/jobs/${empAActiveJobId}/apply`)
        .set('Authorization', `Bearer ${sfCToken}`)
        .send({
          candidateName: 'Challenger Seafarer C',
          candidateEmail: 'challenger.sf.c@crewlink.vn',
          candidatePhone: '0910000013',
          currentRankCode: 'THIRD_OFFICER',
          attachedCvId: draftSkeleton.id,
          attachedCvTitle: draftSkeleton.cvTitle,
          attachedCvSnapshot: draftSkeleton,
        });
      expect(okRes.status).toBe(201);

      // Build an attachedCvSnapshot within per-field limits that is EXACTLY 262144 bytes (256 KB) -> must pass
      const baseForBoundary = {
        ...draftSkeleton,
        experiences: Array.from({ length: 45 }, (_, i) => ({
          id: `exp-${i}`,
          vesselOrCompany: 'V'.repeat(180),
          roleTitle: 'R'.repeat(140),
          vesselSpecs: 'S'.repeat(220),
          periodText: 'P'.repeat(80),
          monthsServed: 6,
          vesselTypeCode: 'BULK_CARRIER',
          rankCode: 'THIRD_OFFICER',
          dwt: 30000,
          engineKw: 5000,
          achievementsText: 'A'.repeat(1900),
        })),
        certificates: Array.from({ length: 60 }, (_, i) => ({
          id: `cert-${i}`,
          certTypeCode: 'STCW_BST',
          title: 'T'.repeat(180),
          certNumber: 'C'.repeat(100),
          issuer: 'I'.repeat(180),
          expiryText: '2030-01-01',
        })),
        customSections: Array.from({ length: 20 }, (_, sIdx) => ({
          id: `sec-${sIdx}`,
          title: 'Sec',
          items: Array.from({ length: 13 }, (__, iIdx) => ({
            id: `item-${sIdx}-${iIdx}`,
            title: 'It',
            subtitle: 'Sub',
            periodText: '2025',
            descriptionText: 'D'.repeat(300),
          })),
        })),
      };
      const baseLen = new TextEncoder().encode(JSON.stringify(baseForBoundary)).length;
      const diff = 262144 - baseLen;
      expect(diff).toBeGreaterThan(0);
      expect(diff).toBeLessThan(3000);

      const exact256Kb = {
        ...baseForBoundary,
        summaryText: 'Z'.repeat(diff),
      };
      expect(new TextEncoder().encode(JSON.stringify(exact256Kb)).length).toBe(262144);

      const exact256Res = await request(app.getHttpServer())
        .post(`/api/v1/jobs/${empBActiveJobId}/apply`)
        .set('Authorization', `Bearer ${sfCToken}`)
        .send({
          candidateName: 'Challenger Seafarer C',
          candidateEmail: 'challenger.sf.c@crewlink.vn',
          candidatePhone: '0910000013',
          currentRankCode: 'THIRD_OFFICER',
          attachedCvSnapshot: exact256Kb,
        });
      expect(exact256Res.status).toBe(201);

      // Now 256KB + 1 byte (262145 bytes) -> must fail with 400
      const overByOneByte = {
        ...baseForBoundary,
        summaryText: 'Z'.repeat(diff + 1),
      };
      expect(new TextEncoder().encode(JSON.stringify(overByOneByte)).length).toBe(262145);

      const rejectRes = await request(app.getHttpServer())
        .post(`/api/v1/jobs/${empAUrgentJobId}/apply`)
        .set('Authorization', `Bearer ${sfCToken}`)
        .send({
          candidateName: 'Challenger Seafarer C',
          candidateEmail: 'challenger.sf.c@crewlink.vn',
          candidatePhone: '0910000013',
          currentRankCode: 'THIRD_OFFICER',
          attachedCvSnapshot: overByOneByte,
        });
      expect(rejectRes.status).toBe(400);
    });

    it('3c. Re-apply after WITHDRAWN succeeds cleanly, restores APPLIED, and keeps appliedCount accurate', async () => {
      const [jobBefore] = await db
        .select({ appliedCount: jobPosts.appliedCount })
        .from(jobPosts)
        .where(eq(jobPosts.id, empAActiveJobId))
        .limit(1);

      const [existingApp] = await db
        .select({ id: applications.id })
        .from(applications)
        .where(
          and(
            eq(applications.jobId, empAActiveJobId),
            eq(applications.seafarerId, sfCId),
          ),
        )
        .limit(1);

      const withdrawRes = await request(app.getHttpServer())
        .post(`/api/v1/applications/${existingApp!.id}/withdraw`)
        .set('Authorization', `Bearer ${sfCToken}`);
      expect(withdrawRes.status).toBe(200);
      expect(withdrawRes.body.stage).toBe('WITHDRAWN');

      const [jobAfterWithdraw] = await db
        .select({ appliedCount: jobPosts.appliedCount })
        .from(jobPosts)
        .where(eq(jobPosts.id, empAActiveJobId))
        .limit(1);
      expect(jobAfterWithdraw!.appliedCount).toBe(jobBefore!.appliedCount - 1);

      const reApplyRes = await request(app.getHttpServer())
        .post(`/api/v1/jobs/${empAActiveJobId}/apply`)
        .set('Authorization', `Bearer ${sfCToken}`)
        .send({
          candidateName: 'Challenger Seafarer C',
          candidateEmail: 'challenger.sf.c@crewlink.vn',
          candidatePhone: '0910000013',
          currentRankCode: 'THIRD_OFFICER',
          coverNote: 'Re-applying cleanly after withdrawal',
        });
      expect(reApplyRes.status).toBe(201);
      expect(reApplyRes.body.id).toBe(existingApp!.id);
      expect(reApplyRes.body.stage).toBe('APPLIED');

      const [jobAfterReApply] = await db
        .select({ appliedCount: jobPosts.appliedCount })
        .from(jobPosts)
        .where(eq(jobPosts.id, empAActiveJobId))
        .limit(1);
      expect(jobAfterReApply!.appliedCount).toBe(jobBefore!.appliedCount);
    });

    it('3d. Urgent credit exhaustion (urgentPostCredits === 0) returns 402 on duplicate of urgent job, POST /jobs isUrgent, and PATCH job isUrgent', async () => {
      await db
        .update(quotaLedgers)
        .set({ urgentPostCredits: 0 })
        .where(eq(quotaLedgers.companyId, empACompanyId));

      // Duplicate urgent job -> 402
      const dupUrgent = await request(app.getHttpServer())
        .post(`/api/v1/employer/jobs/${empAUrgentJobId}/duplicate`)
        .set('Authorization', `Bearer ${empAToken}`);
      expect(dupUrgent.status).toBe(402);

      // POST /jobs with isUrgent: true -> 402
      const postUrgent = await request(app.getHttpServer())
        .post('/api/v1/jobs')
        .set('Authorization', `Bearer ${empAToken}`)
        .send({
          rankCode: 'BOSUN',
          vesselTypeCode: 'BULK_CARRIER',
          routeScope: 'BOTH',
          salaryMin: 2200,
          currency: 'USD',
          joiningPortCode: 'VN_HPH',
          estimatedSignOnDate: '2027-07-01',
          isUrgent: true,
          descriptionVi: 'Urgent job should be rejected with 402 when credits = 0.',
        });
      expect(postUrgent.status).toBe(402);

      // PATCH /employer/jobs/:id setting isUrgent: true on non-urgent job -> 402
      const patchUrgent = await request(app.getHttpServer())
        .patch(`/api/v1/employer/jobs/${empAActiveJobId}`)
        .set('Authorization', `Bearer ${empAToken}`)
        .send({ isUrgent: true });
      expect(patchUrgent.status).toBe(402);
    });
  });

  // =========================================================================
  // 4. SECURITY REGRESSION PROBES (POST-M3 FIXES)
  // =========================================================================

  describe('4. Security Regression Probes (Post-M3 Fixes)', () => {
    it('4a. Cross-target RESET_PASSWORD attempt (victimEmail + attackerPhone + channel: SMS) is rejected (400)', async () => {
      const victimEmail = 'challenger.victim.reset@crewlink.vn';
      const victimPhone = '0919000111';
      const attackerPhone = '0919000222';

      const victimReg = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          fullName: 'Reset Victim',
          email: victimEmail,
          phone: victimPhone,
          password: 'VictimPassword123!',
          role: 'SEAFARER',
        });
      expect(victimReg.status).toBe(201);

      const attackerReg = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          fullName: 'Reset Attacker',
          email: 'challenger.attacker.reset@crewlink.vn',
          phone: attackerPhone,
          password: 'AttackerPassword123!',
          role: 'SEAFARER',
        });
      expect(attackerReg.status).toBe(201);

      // 1. Cross-target OTP request (victimEmail + attackerPhone + SMS) -> 400
      const crossReqRes = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({
          email: victimEmail,
          phone: attackerPhone,
          purpose: 'RESET_PASSWORD',
          channel: 'SMS',
        });
      expect(crossReqRes.status).toBe(400);

      // 2. Even if attacker requests SMS OTP for their own phone, verify/reset combining victimEmail + attackerPhone must fail (400)
      const attackerSmsReq = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({
          phone: attackerPhone,
          purpose: 'RESET_PASSWORD',
          channel: 'SMS',
        });
      expect(attackerSmsReq.status).toBe(200);
      const attackerCode = otpCapture.getLatestCode(attackerPhone)!;
      expect(attackerCode).toMatch(/^\d{6}$/);

      const crossVerifyRes = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify')
        .send({
          email: victimEmail,
          phone: attackerPhone,
          code: attackerCode,
          purpose: 'RESET_PASSWORD',
        });
      expect(crossVerifyRes.status).toBe(400);

      // Victim can still log in with original password
      const victimLogin = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ identifier: victimEmail, password: 'VictimPassword123!' });
      expect(victimLogin.status).toBe(200);
    });

    it('4b. Unauthenticated VERIFY_PHONE hijack attempt (victimEmail + attackerPhone) is rejected (400) and does not overwrite victim phone', async () => {
      const victimEmail = 'challenger.victim.phone@crewlink.vn';
      const victimOriginalPhone = '0919000333';
      const attackerNewPhone = '0919000444';

      const victimReg = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          fullName: 'Phone Victim',
          email: victimEmail,
          phone: victimOriginalPhone,
          password: 'Password123!',
          role: 'SEAFARER',
        });
      expect(victimReg.status).toBe(201);
      const victimUserId = victimReg.body.user.id as string;

      // Unauthenticated request mixing victimEmail + attackerNewPhone -> 400
      const hijackReqRes = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({
          email: victimEmail,
          phone: attackerNewPhone,
          purpose: 'VERIFY_PHONE',
          channel: 'SMS',
        });
      expect(hijackReqRes.status).toBe(400);

      // Unauthenticated request with unregistered attackerNewPhone alone -> 400
      const unregPhoneReqRes = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({
          phone: attackerNewPhone,
          purpose: 'VERIFY_PHONE',
          channel: 'SMS',
        });
      expect(unregPhoneReqRes.status).toBe(400);

      // Unauthenticated verifyOtp mixing victimEmail + attackerNewPhone -> 400
      const hijackVerifyRes = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify')
        .send({
          email: victimEmail,
          phone: attackerNewPhone,
          code: '123456',
          purpose: 'VERIFY_PHONE',
        });
      expect(hijackVerifyRes.status).toBe(400);

      // Victim phone and phoneVerified remain untouched in DB
      const [victimRow] = await db
        .select({ phone: users.phone, phoneVerified: users.phoneVerified })
        .from(users)
        .where(eq(users.id, victimUserId))
        .limit(1);
      expect(victimRow!.phone).toBe(victimOriginalPhone);
      expect(victimRow!.phoneVerified).toBe(false);
    });

    it('4c. Modifying expiryDate on an already-VERIFIED certificate resets verifyStatus to PENDING and removes it from verifiedCertCodes', async () => {
      const createCertRes = await request(app.getHttpServer())
        .post('/api/v1/seafarer/certificates')
        .set('Authorization', `Bearer ${sfAToken}`)
        .send({
          certTypeCode: 'STCW_AFF',
          certNumber: 'AFF-EXP-REG-01',
          issuingAuthority: 'Vinamarine',
          issueDate: '2024-01-01',
          expiryDate: '2029-01-01',
        });
      expect(createCertRes.status).toBe(201);
      const certId = createCertRes.body.id as string;

      // Admin verifies the certificate
      const verifyRes = await request(app.getHttpServer())
        .patch(`/api/v1/admin/certificates/${certId}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ verifyStatus: 'VERIFIED' });
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.verifyStatus).toBe('VERIFIED');

      const [talentVerified] = await db
        .select({ verifiedCertCodes: seafarerTalents.verifiedCertCodes })
        .from(seafarerTalents)
        .where(eq(seafarerTalents.id, sfATalentId))
        .limit(1);
      expect(talentVerified!.verifiedCertCodes).toContain('STCW_AFF');

      // Seafarer modifies ONLY expiryDate (extending validity) -> must reset verifyStatus to PENDING
      const updateRes = await request(app.getHttpServer())
        .put(`/api/v1/seafarer/certificates/${certId}`)
        .set('Authorization', `Bearer ${sfAToken}`)
        .send({
          certTypeCode: 'STCW_AFF',
          certNumber: 'AFF-EXP-REG-01',
          issuingAuthority: 'Vinamarine',
          issueDate: '2024-01-01',
          expiryDate: '2035-01-01',
        });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.expiryDate).toBe('2035-01-01');
      expect(updateRes.body.verifyStatus).toBe('PENDING');

      const [talentAfterReset] = await db
        .select({ verifiedCertCodes: seafarerTalents.verifiedCertCodes })
        .from(seafarerTalents)
        .where(eq(seafarerTalents.id, sfATalentId))
        .limit(1);
      expect(talentAfterReset!.verifiedCertCodes).not.toContain('STCW_AFF');
    });
  });
});
