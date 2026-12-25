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
  documentAccessGrants,
  jobPosts,
  quotaLedgers,
  seaServiceLogs,
  seafarerCertificates,
  seafarerTalents,
} from '../src/database/schema';
import { InfraModule } from '../src/infra/infra.module';
import { MarketplaceModule } from '../src/marketplace/marketplace.module';
import { NotificationsModule } from '../src/notifications/notifications.module';
import { StorageModule } from '../src/storage/storage.module';
import { VaultModule } from '../src/vault/vault.module';
import { WorkersModule } from '../src/workers/workers.module';

@Global()
@Module({
  providers: [Reflector],
  exports: [Reflector],
})
class TestReflectorModule {}

describe('M4 Marketplace R1: Talents Invite/Unlock, Anti-Duplicate Apply, Server Match & Grants', () => {
  let app: INestApplication;
  let db: DrizzleDatabase;

  let adminToken: string;
  let verifiedEmployerToken: string;
  let verifiedCompanyId: string;
  let pendingEmployerToken: string;
  let seafarer1Token: string;
  let seafarer1Id: string;
  let seafarer2Token: string;
  let seafarer2Id: string;
  let verifiedJobId: string;
  let seafarer1TalentId: string;
  let nullUserTalentId: string;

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
        MarketplaceModule,
        VaultModule,
        AdminModule,
      ],
    }).compile();

    app = moduleRef.createNestApplication({ bodyParser: false });
    app.use(helmet());
    app.use(express.json({ limit: '1mb' }));
    app.useGlobalFilters(new ErrorTrackerExceptionFilter(app.get(ErrorTrackerService)));
    app.setGlobalPrefix('api/v1');
    await app.init();

    db = app.get<DrizzleDatabase>(DRIZZLE_DB);

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'admin@crewlink.vn', password: 'Admin@123456' });
    adminToken = adminLogin.body.accessToken;

    const empLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'crewing@donghaishipping.vn', password: 'Employer@123456' });
    verifiedEmployerToken = empLogin.body.accessToken;

    const [empMember] = await db
      .select({ companyId: companyMembers.companyId })
      .from(companyMembers)
      .where(eq(companyMembers.userId, empLogin.body.user.id))
      .limit(1);
    verifiedCompanyId = empMember!.companyId;

    const pendingEmp = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Pending Employer R1',
        email: 'm4.pending.emp.r1@crewlink.vn',
        phone: '0904111222',
        password: 'Password123!',
        role: 'EMPLOYER',
        companyName: 'Pending Marine R1',
        companyType: 'MANNING_AGENCY',
      });
    pendingEmployerToken = pendingEmp.body.accessToken;

    const s1 = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Nguyen Van Hung R1',
        email: 'm4.seafarer1.r1@crewlink.vn',
        phone: '0904222333',
        password: 'Password123!',
        role: 'SEAFARER',
      });
    seafarer1Token = s1.body.accessToken;
    seafarer1Id = s1.body.user.id;

    // Update seafarer1 profile with sensitive numbers
    await request(app.getHttpServer())
      .put('/api/v1/seafarer/profile')
      .set('Authorization', `Bearer ${seafarer1Token}`)
      .send({
        seamanBookNumber: 'VN-HP-998877',
        passportNumber: 'P-VN-776655',
        currentRankCode: 'CHIEF_OFFICER',
        certificateGradeVi: 'GCNKNCM Sĩ quan Boong',
        englishLevelVi: 'Marlins 85%',
        isAvailable: true,
        preferredRoute: 'INTERNATIONAL',
        preferredVesselTypes: ['BULK_CARRIER'],
        expectedSalaryMin: 7000,
        expectedCurrency: 'USD',
      });

    // Save a default CV -> must sync defaultCvId onto seafarerTalents
    await request(app.getHttpServer())
      .post('/api/v1/seafarer/cvs')
      .set('Authorization', `Bearer ${seafarer1Token}`)
      .send({
        id: 'cv-m4-r1-s1',
        cvTitle: 'CV Chief Officer M4 R1',
        isDefaultForApply: true,
        fullName: 'Nguyen Van Hung R1',
        rankCode: 'CHIEF_OFFICER',
      });

    // Publish talent listing for seafarer1
    const talRes = await request(app.getHttpServer())
      .post('/api/v1/talents')
      .set('Authorization', `Bearer ${seafarer1Token}`)
      .send({
        fullName: 'Nguyen Van Hung R1',
        rankCode: 'CHIEF_OFFICER',
        totalSeaMonths: 99, // server must override with DB seaServiceLogs (0)
        preferredVesselTypes: ['BULK_CARRIER'],
        preferredRoute: 'INTERNATIONAL',
        isAvailable: true,
        readyToJoinDate: '2027-01-10',
        expectedSalaryMin: 7000,
        expectedCurrency: 'USD',
        verifiedCertCodes: ['FAKE_CLIENT_CERT'], // server must ignore client-supplied verifiedCertCodes
      });
    expect(talRes.status).toBe(201);
    expect(talRes.body.totalSeaMonths).toBe(0);
    expect(talRes.body.verifiedCertCodes).toEqual([]);
    expect(talRes.body.defaultCvId).toBe('cv-m4-r1-s1');
    seafarer1TalentId = talRes.body.id;

    // Register seafarer2 (no sea services, mixed certs)
    const s2 = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Tran Van Long R1',
        email: 'm4.seafarer2.r1@crewlink.vn',
        phone: '0904333444',
        password: 'Password123!',
        role: 'SEAFARER',
      });
    seafarer2Token = s2.body.accessToken;
    seafarer2Id = s2.body.user.id;

    // Insert an unlinked talent (userId = null) for 422 checks
    const [nullTalent] = await db
      .insert(seafarerTalents)
      .values({
        userId: null,
        fullName: 'Legacy Unlinked Seafarer',
        rankCode: 'BOSUN',
        department: 'DECK',
        totalSeaMonths: 12,
        isAvailable: true,
      })
      .returning();
    nullUserTalentId = nullTalent!.id;

    // Create a job owned by verified company
    const jobRes = await request(app.getHttpServer())
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${verifiedEmployerToken}`)
      .send({
        rankCode: 'CHIEF_OFFICER',
        vesselTypeCode: 'BULK_CARRIER',
        routeScope: 'INTERNATIONAL',
        salaryMin: 6800,
        salaryMax: 7500,
        currency: 'USD',
        joiningPortCode: 'VN_HPH',
        estimatedSignOnDate: '2027-02-15',
        contractMonths: 6,
        minRankExperienceMonths: 12,
        requiredCertCodes: ['COC_STCW_OFFICER', 'STCW_BST'],
        descriptionVi: 'Test job for M4 R1 verification.',
      });
    expect(jobRes.status).toBe(201);
    verifiedJobId = jobRes.body.id;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('returns 200 masked view for ADMIN on GET /talents and masks PII until unlocked', async () => {
    const adminTalentsRes = await request(app.getHttpServer())
      .get('/api/v1/talents')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminTalentsRes.status).toBe(200);
    const s1Admin = (adminTalentsRes.body as Array<Record<string, unknown>>).find(
      (t) => t.id === seafarer1TalentId,
    );
    expect(s1Admin).toBeDefined();
    expect(s1Admin!.isContactUnlocked).toBe(false);
    expect(s1Admin!.contactPhone).toBeNull();
    expect(s1Admin!.contactEmail).toBeNull();
    expect(s1Admin!.defaultCvId).toBeNull();
    expect(String(s1Admin!.seamanBookMasked)).toContain('••••');
    expect(String(s1Admin!.seamanBookMasked)).not.toBe('VN-HP-998877');
  });

  it('enforces 422 on null userId, 403 on PENDING unlock, atomic & idempotent cvUnlockCredits deduction', async () => {
    // 1. 422 when talent.userId is null
    const inviteNull = await request(app.getHttpServer())
      .post(`/api/v1/talents/${nullUserTalentId}/invite`)
      .set('Authorization', `Bearer ${verifiedEmployerToken}`)
      .send({ jobId: verifiedJobId });
    expect(inviteNull.status).toBe(422);

    const unlockNull = await request(app.getHttpServer())
      .post(`/api/v1/talents/${nullUserTalentId}/unlock`)
      .set('Authorization', `Bearer ${verifiedEmployerToken}`);
    expect(unlockNull.status).toBe(422);

    // 2. PENDING company rejected (403) on unlock
    const pendingUnlock = await request(app.getHttpServer())
      .post(`/api/v1/talents/${seafarer1TalentId}/unlock`)
      .set('Authorization', `Bearer ${pendingEmployerToken}`);
    expect(pendingUnlock.status).toBe(403);

    // 3. VERIFIED company unlocks seafarer1 -> deducts 1 credit
    const [ledgerBefore] = await db
      .select()
      .from(quotaLedgers)
      .where(eq(quotaLedgers.companyId, verifiedCompanyId))
      .limit(1);

    const unlock1 = await request(app.getHttpServer())
      .post(`/api/v1/talents/${seafarer1TalentId}/unlock`)
      .set('Authorization', `Bearer ${verifiedEmployerToken}`);
    expect(unlock1.status).toBe(200);
    expect(unlock1.body.alreadyUnlocked).toBe(false);
    expect(unlock1.body.creditsRemaining).toBe(ledgerBefore!.cvUnlockCredits - 1);
    expect(unlock1.body.contactPhone).toBe('0904222333');
    expect(unlock1.body.contactEmail).toBe('m4.seafarer1.r1@crewlink.vn');
    expect(unlock1.body.seamanBookNumber).toBe('VN-HP-998877');
    expect(unlock1.body.defaultCvId).toBe('cv-m4-r1-s1');
    expect(unlock1.body.defaultCv?.cvTitle).toBe('CV Chief Officer M4 R1');

    // 4. Repeat unlock is idempotent (0 extra deduction)
    const unlock2 = await request(app.getHttpServer())
      .post(`/api/v1/talents/${seafarer1TalentId}/unlock`)
      .set('Authorization', `Bearer ${verifiedEmployerToken}`);
    expect(unlock2.status).toBe(200);
    expect(unlock2.body.alreadyUnlocked).toBe(true);
    expect(unlock2.body.creditsRemaining).toBe(ledgerBefore!.cvUnlockCredits - 1);
  });

  it('completes Job Invitation -> ACCEPT -> SHORTLISTED + 409 duplicate invite', async () => {
    const inviteRes = await request(app.getHttpServer())
      .post(`/api/v1/talents/${seafarer1TalentId}/invite`)
      .set('Authorization', `Bearer ${verifiedEmployerToken}`)
      .send({
        jobId: verifiedJobId,
        message: 'Mời bạn tham gia tàu Bulk tuyến Đông Bắc Á',
      });
    expect(inviteRes.status).toBe(201);
    expect(inviteRes.body.status).toBe('PENDING');
    const invitationId = inviteRes.body.id as string;

    // Duplicate invite -> 409
    const dupInvite = await request(app.getHttpServer())
      .post(`/api/v1/talents/${seafarer1TalentId}/invite`)
      .set('Authorization', `Bearer ${verifiedEmployerToken}`)
      .send({ jobId: verifiedJobId });
    expect(dupInvite.status).toBe(409);

    // Seafarer lists invitations
    const listInvRes = await request(app.getHttpServer())
      .get('/api/v1/seafarer/invitations')
      .set('Authorization', `Bearer ${seafarer1Token}`);
    expect(listInvRes.status).toBe(200);
    expect(
      (listInvRes.body as Array<{ id: string }>).some((i) => i.id === invitationId),
    ).toBe(true);

    // Seafarer accepts invitation -> SHORTLISTED application + grant + chat thread
    const respondRes = await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invitationId}/respond`)
      .set('Authorization', `Bearer ${seafarer1Token}`)
      .send({ action: 'ACCEPT', coverNote: 'Tôi đồng ý nhận lời mời' });
    expect(respondRes.status).toBe(200);
    expect(respondRes.body.invitation.status).toBe('ACCEPTED');
    expect(respondRes.body.application.stage).toBe('SHORTLISTED');
    expect(respondRes.body.application.source).toBe('JOB_INVITATION');
  });

  it('blocks duplicate apply (409), allows update & withdraw (decrementing appliedCount), and computes server Match without fake seaServices', async () => {
    // Seed DB certs for seafarer2: 1 VERIFIED, 1 PENDING, 1 REJECTED
    await db.insert(seafarerCertificates).values([
      {
        seafarerId: seafarer2Id,
        certTypeCode: 'COC_STCW_OFFICER',
        certNumber: 'COC-S2-01',
        expiryDate: '2029-12-31',
        privateFileKey: `certificates/${seafarer2Id}/coc.pdf`,
        verifyStatus: 'VERIFIED',
      },
      {
        seafarerId: seafarer2Id,
        certTypeCode: 'STCW_BST',
        certNumber: 'BST-S2-01',
        expiryDate: '2029-12-31',
        privateFileKey: `certificates/${seafarer2Id}/bst.pdf`,
        verifyStatus: 'PENDING',
      },
      {
        seafarerId: seafarer2Id,
        certTypeCode: 'STCW_ECDIS',
        certNumber: 'ECDIS-S2-BAD',
        expiryDate: '2029-12-31',
        verifyStatus: 'REJECTED',
      },
    ]);

    const [jobBefore] = await db
      .select({ appliedCount: jobPosts.appliedCount })
      .from(jobPosts)
      .where(eq(jobPosts.id, verifiedJobId))
      .limit(1);

    // Apply with client-fabricated seaServices and totalSeaMonths=60 -> server must ignore and compute 0
    const applyRes = await request(app.getHttpServer())
      .post(`/api/v1/jobs/${verifiedJobId}/apply`)
      .set('Authorization', `Bearer ${seafarer2Token}`)
      .send({
        candidateName: 'Tran Van Long R1',
        candidateEmail: 'm4.seafarer2.r1@crewlink.vn',
        candidatePhone: '0904333444',
        currentRankCode: 'CHIEF_OFFICER',
        totalSeaMonths: 60,
        seamanBookNumber: 'VN-HP-554433',
        sharePrivateDocs: true,
        certificates: [
          { certTypeCode: 'STCW_ECDIS', expiryDate: '2029-12-31' }, // rejected in DB -> excluded
          { certTypeCode: 'STCW_AFF', expiryDate: '2029-12-31' }, // self-declared
        ],
        seaServices: [
          {
            rankCode: 'CHIEF_OFFICER',
            vesselTypeCode: 'BULK_CARRIER',
            dwt: 40000,
            monthsServed: 60,
          },
        ],
      });
    expect(applyRes.status).toBe(201);
    const appId = applyRes.body.id as string;
    expect(applyRes.body.totalSeaMonths).toBe(0);
    expect(applyRes.body.matchResult.experienceScore).toBe(0);
    expect(applyRes.body.verifiedCertCodes).toEqual(['COC_STCW_OFFICER']);
    expect(applyRes.body.selfDeclaredCertCodes).toContain('STCW_BST');
    expect(applyRes.body.selfDeclaredCertCodes).toContain('STCW_AFF');
    expect(applyRes.body.selfDeclaredCertCodes).not.toContain('STCW_ECDIS');

    // Duplicate apply -> 409
    const dupApply = await request(app.getHttpServer())
      .post(`/api/v1/jobs/${verifiedJobId}/apply`)
      .set('Authorization', `Bearer ${seafarer2Token}`)
      .send({
        candidateName: 'Tran Van Long R1',
        candidateEmail: 'm4.seafarer2.r1@crewlink.vn',
        candidatePhone: '0904333444',
        currentRankCode: 'CHIEF_OFFICER',
      });
    expect(dupApply.status).toBe(409);

    // Employer list omits attachedCvSnapshot and masks seamanBookNumber
    const empList = await request(app.getHttpServer())
      .get('/api/v1/applications')
      .set('Authorization', `Bearer ${verifiedEmployerToken}`);
    expect(empList.status).toBe(200);
    const listedApp = (empList.body as Array<Record<string, unknown>>).find(
      (a) => a.id === appId,
    );
    expect(listedApp).toBeDefined();
    expect(listedApp!.attachedCvSnapshot).toBeUndefined();
    expect(String(listedApp!.seamanBookNumber)).toContain('••••');

    // Employer detail exposes applicantCertificates + applicantSeaServices
    await db.insert(seaServiceLogs).values({
      seafarerId: seafarer2Id,
      vesselName: 'MV SEA SERVICE DETAIL',
      vesselTypeCode: 'BULK_CARRIER',
      rankCode: 'CHIEF_OFFICER',
      signOnDate: '2025-02-01',
      monthsServed: 6,
    });

    const empDetail = await request(app.getHttpServer())
      .get(`/api/v1/applications/${appId}`)
      .set('Authorization', `Bearer ${verifiedEmployerToken}`);
    expect(empDetail.status).toBe(200);
    expect(empDetail.body.seamanBookNumber).toBe('VN-HP-554433');
    expect(Array.isArray(empDetail.body.applicantSeaServices)).toBe(true);
    expect(empDetail.body.applicantSeaServices[0].vesselName).toBe('MV SEA SERVICE DETAIL');
    const certs = empDetail.body.applicantCertificates as Array<{
      certTypeCode: string;
      privateFileKey: string | null;
    }>;
    const coc = certs.find((c) => c.certTypeCode === 'COC_STCW_OFFICER');
    expect(coc?.privateFileKey).toBe(`certificates/${seafarer2Id}/coc.pdf`);

    // Seafarer updates application while APPLIED (changing rank via attachedCvSnapshot recalculates matchScore)
    const putApp = await request(app.getHttpServer())
      .put(`/api/v1/applications/${appId}`)
      .set('Authorization', `Bearer ${seafarer2Token}`)
      .send({
        coverNote: 'Updated cover note',
        attachedCvSnapshot: { rankCode: 'SECOND_OFFICER', fullName: 'Tran Van Long R1' },
      });
    expect(putApp.status).toBe(200);
    expect(putApp.body.coverNote).toBe('Updated cover note');
    expect(putApp.body.currentRankCode).toBe('SECOND_OFFICER');
    expect(putApp.body.matchScore).toBeLessThan(applyRes.body.matchScore);

    // Seafarer withdraws application -> decrements appliedCount & revokes grant
    const withdrawRes = await request(app.getHttpServer())
      .post(`/api/v1/applications/${appId}/withdraw`)
      .set('Authorization', `Bearer ${seafarer2Token}`);
    expect(withdrawRes.status).toBe(200);
    expect(withdrawRes.body.stage).toBe('WITHDRAWN');

    const [jobAfterWithdraw] = await db
      .select({ appliedCount: jobPosts.appliedCount })
      .from(jobPosts)
      .where(eq(jobPosts.id, verifiedJobId))
      .limit(1);
    expect(jobAfterWithdraw!.appliedCount).toBe(jobBefore!.appliedCount);

    const [grantRow] = await db
      .select({ revokedAt: documentAccessGrants.revokedAt })
      .from(documentAccessGrants)
      .where(eq(documentAccessGrants.applicationId, appId))
      .limit(1);
    expect(grantRow!.revokedAt).not.toBeNull();

    // Employer detail after revoke hides privateFileKey & masks seamanBookNumber
    const empDetailAfterRevoke = await request(app.getHttpServer())
      .get(`/api/v1/applications/${appId}`)
      .set('Authorization', `Bearer ${verifiedEmployerToken}`);
    expect(empDetailAfterRevoke.status).toBe(200);
    expect(String(empDetailAfterRevoke.body.seamanBookNumber)).toContain('••••');
    const cocAfter = (
      empDetailAfterRevoke.body.applicantCertificates as Array<{
        certTypeCode: string;
        privateFileKey: string | null;
      }>
    ).find((c) => c.certTypeCode === 'COC_STCW_OFFICER');
    expect(cocAfter?.privateFileKey).toBeNull();

    // Guard WITHDRAWN applications on stage, interview, and offer (409)
    const withdrawnStage = await request(app.getHttpServer())
      .patch(`/api/v1/applications/${appId}/stage`)
      .set('Authorization', `Bearer ${verifiedEmployerToken}`)
      .send({ stage: 'SHORTLISTED' });
    expect(withdrawnStage.status).toBe(409);

    const withdrawnInterview = await request(app.getHttpServer())
      .post(`/api/v1/applications/${appId}/interview`)
      .set('Authorization', `Bearer ${verifiedEmployerToken}`)
      .send({
        scheduledAt: '2027-04-01T09:00:00.000Z',
        mode: 'ONLINE',
        locationOrLink: 'https://meet.google.com/withdrawn-check',
      });
    expect(withdrawnInterview.status).toBe(409);

    const withdrawnOffer = await request(app.getHttpServer())
      .post(`/api/v1/applications/${appId}/offer`)
      .set('Authorization', `Bearer ${verifiedEmployerToken}`)
      .send({ agreedSalary: 6800, currency: 'USD' });
    expect(withdrawnOffer.status).toBe(409);

    // Re-apply after WITHDRAWN succeeds
    const reApplyRes = await request(app.getHttpServer())
      .post(`/api/v1/jobs/${verifiedJobId}/apply`)
      .set('Authorization', `Bearer ${seafarer2Token}`)
      .send({
        candidateName: 'Tran Van Long R1',
        candidateEmail: 'm4.seafarer2.r1@crewlink.vn',
        candidatePhone: '0904333444',
        currentRankCode: 'CHIEF_OFFICER',
      });
    expect(reApplyRes.status).toBe(201);
    expect(reApplyRes.body.stage).toBe('APPLIED');
  });
});
