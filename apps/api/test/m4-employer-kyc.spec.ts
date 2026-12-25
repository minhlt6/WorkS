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
import { companyMembers, quotaLedgers } from '../src/database/schema';
import { InfraModule } from '../src/infra/infra.module';
import { MarketplaceModule } from '../src/marketplace/marketplace.module';
import { NotificationsModule } from '../src/notifications/notifications.module';
import { StorageModule } from '../src/storage/storage.module';
import { WorkersModule } from '../src/workers/workers.module';

@Global()
@Module({
  providers: [Reflector],
  exports: [Reflector],
})
class TestReflectorModule {}

describe('M4 Employer KYC Gate, Job Lifecycle, Fleet Edit/Delete, Members RBAC & Quota', () => {
  let app: INestApplication;
  let db: DrizzleDatabase;

  let adminToken: string;
  let ownerToken: string;
  let ownerCompanyId: string;
  let recruiterToken: string;
  let viewerToken: string;
  let seafarerToken: string;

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

    const ownerReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Owner KYC Corp',
        email: 'm4.owner.kyc@crewlink.vn',
        phone: '0905111222',
        password: 'Password123!',
        role: 'EMPLOYER',
        companyName: 'Vinalines Test Maritime',
        companyType: 'SHIPOWNER',
      });
    ownerToken = ownerReg.body.accessToken;

    const [ownerMember] = await db
      .select({ companyId: companyMembers.companyId })
      .from(companyMembers)
      .where(eq(companyMembers.userId, ownerReg.body.user.id))
      .limit(1);
    ownerCompanyId = ownerMember!.companyId;

    // Register two standalone employer users, then remove their auto-created memberships so they can be invited
    const recReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Recruiter Invite',
        email: 'm4.recruiter.kyc@crewlink.vn',
        phone: '0905222333',
        password: 'Password123!',
        role: 'EMPLOYER',
        companyName: 'Temp Recruiter Co',
        companyType: 'SHIPOWNER',
      });
    expect(recReg.status).toBe(201);
    recruiterToken = recReg.body.accessToken;
    await db.delete(companyMembers).where(eq(companyMembers.userId, recReg.body.user.id));

    const viewReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Viewer Invite',
        email: 'm4.viewer.kyc@crewlink.vn',
        phone: '0905333444',
        password: 'Password123!',
        role: 'EMPLOYER',
        companyName: 'Temp Viewer Co',
        companyType: 'SHIPOWNER',
      });
    expect(viewReg.status).toBe(201);
    viewerToken = viewReg.body.accessToken;
    await db.delete(companyMembers).where(eq(companyMembers.userId, viewReg.body.user.id));

    const sfReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Seafarer NonMember',
        email: 'm4.seafarer.kyc@crewlink.vn',
        phone: '0905444555',
        password: 'Password123!',
        role: 'SEAFARER',
      });
    seafarerToken = sfReg.body.accessToken;
    expect(seafarerToken).toBeTruthy();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('enforces PENDING_KYC job gate, Guest 404, Admin override, KYC verify auto-promotion, and rejectionReason', async () => {
    // 1. Update company KYC profile with licensePrivateFileKey & logoPublicUrl
    const compUpdate = await request(app.getHttpServer())
      .put('/api/v1/employer/company')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        taxCode: '0208889991',
        contactZalo: '0905111222',
        address: '12 Le Loi, Hai Phong',
        licensePrivateFileKey: `company-kyc/${ownerCompanyId}/business_license.pdf`,
        logoPublicUrl: `http://127.0.0.1:9000/crewlink-public-media/company-logos/${ownerCompanyId}/logo.png`,
      });
    expect(compUpdate.status).toBe(200);
    expect(compUpdate.body.kycSubmittedAt).toBeTruthy();
    expect(compUpdate.body.verifyStatus).toBe('PENDING');

    // Cross-company license prefix rejected (403)
    const badPrefix = await request(app.getHttpServer())
      .put('/api/v1/employer/company')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        licensePrivateFileKey: 'company-kyc/00000000-0000-0000-0000-000000000001/hack.pdf',
      });
    expect(badPrefix.status).toBe(403);

    // 2. PENDING company POST /jobs -> PENDING_KYC (201), hidden from Guest
    const job1Res = await request(app.getHttpServer())
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        rankCode: 'MASTER',
        vesselTypeCode: 'BULK_CARRIER',
        routeScope: 'INTERNATIONAL',
        salaryMin: 8500,
        currency: 'USD',
        joiningPortCode: 'VN_HPH',
        estimatedSignOnDate: '2027-03-01',
        descriptionVi: 'Master position waiting for KYC verification.',
      });
    expect(job1Res.status).toBe(201);
    expect(job1Res.body.status).toBe('PENDING_KYC');
    const pendingJob1Id = job1Res.body.id as string;

    const job2Res = await request(app.getHttpServer())
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        rankCode: 'CHIEF_ENGINEER',
        vesselTypeCode: 'OIL_TANKER',
        routeScope: 'INTERNATIONAL',
        salaryMin: 9500,
        currency: 'USD',
        joiningPortCode: 'SG_SIN',
        estimatedSignOnDate: '2027-03-05',
        descriptionVi: 'Chief Engineer position waiting for KYC verification.',
      });
    expect(job2Res.status).toBe(201);
    expect(job2Res.body.status).toBe('PENDING_KYC');
    const pendingJob2Id = job2Res.body.id as string;

    // Guest GET /jobs/:id -> 404
    const guestCheck = await request(app.getHttpServer()).get(
      `/api/v1/jobs/${pendingJob1Id}`,
    );
    expect(guestCheck.status).toBe(404);

    // Employer trying to activate PENDING_KYC job -> 403
    const empActivate = await request(app.getHttpServer())
      .patch(`/api/v1/employer/jobs/${pendingJob1Id}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'ACTIVE' });
    expect(empActivate.status).toBe(403);

    // Admin override PATCH /admin/jobs/:id/status -> ACTIVE
    const adminOverride = await request(app.getHttpServer())
      .patch(`/api/v1/admin/jobs/${pendingJob1Id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' });
    expect(adminOverride.status).toBe(200);
    expect(adminOverride.body.status).toBe('ACTIVE');

    const guestAfterOverride = await request(app.getHttpServer()).get(
      `/api/v1/jobs/${pendingJob1Id}`,
    );
    expect(guestAfterOverride.status).toBe(200);

    // Admin rejects with rejectionReason, then verifies -> auto-promotes pendingJob2Id
    const rejectRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/companies/${ownerCompanyId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        verifyStatus: 'REJECTED',
        rejectionReason: 'Bản scan GPKD bị mờ con dấu',
      });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.kycRejectionReason).toBe('Bản scan GPKD bị mờ con dấu');

    const verifyRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/companies/${ownerCompanyId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verifyStatus: 'VERIFIED' });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.verifyStatus).toBe('VERIFIED');
    expect(verifyRes.body.kycRejectionReason).toBeNull();

    // pendingJob2Id must now be ACTIVE and visible to Guest
    const guestJob2 = await request(app.getHttpServer()).get(
      `/api/v1/jobs/${pendingJob2Id}`,
    );
    expect(guestJob2.status).toBe(200);
    expect(guestJob2.body.status).toBe('ACTIVE');
  });

  it('supports company_members RBAC (OWNER/RECRUITER/VIEWER) and blocks invalid invites or removing last OWNER', async () => {
    // 1. Invite unregistered email -> 404
    const notFoundInvite = await request(app.getHttpServer())
      .post('/api/v1/employer/members/invite')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'nobody.here@crewlink.vn', memberRole: 'RECRUITER' });
    expect(notFoundInvite.status).toBe(404);

    // 2. Invite SEAFARER -> 409
    const seafarerInvite = await request(app.getHttpServer())
      .post('/api/v1/employer/members/invite')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'm4.seafarer.kyc@crewlink.vn', memberRole: 'RECRUITER' });
    expect(seafarerInvite.status).toBe(409);

    // 3. Invite RECRUITER and VIEWER -> 201
    const recInvite = await request(app.getHttpServer())
      .post('/api/v1/employer/members/invite')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'm4.recruiter.kyc@crewlink.vn', memberRole: 'RECRUITER' });
    expect(recInvite.status).toBe(201);
    expect(recInvite.body.memberRole).toBe('RECRUITER');

    const viewInvite = await request(app.getHttpServer())
      .post('/api/v1/employer/members/invite')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'm4.viewer.kyc@crewlink.vn', memberRole: 'VIEWER' });
    expect(viewInvite.status).toBe(201);
    const viewerMemberId = viewInvite.body.id as string;

    // 4. VIEWER blocked (403) on write actions & RECRUITER blocked on member invite
    const viewerPostJob = await request(app.getHttpServer())
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({
        rankCode: 'BOSUN',
        vesselTypeCode: 'BULK_CARRIER',
        routeScope: 'BOTH',
        salaryMin: 2000,
        currency: 'USD',
        joiningPortCode: 'VN_HPH',
        estimatedSignOnDate: '2027-04-01',
        descriptionVi: 'Viewer should not post.',
      });
    expect(viewerPostJob.status).toBe(403);

    const recInviteOther = await request(app.getHttpServer())
      .post('/api/v1/employer/members/invite')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ email: 'someone@crewlink.vn', memberRole: 'VIEWER' });
    expect(recInviteOther.status).toBe(403);

    // 5. OWNER cannot remove last OWNER (409)
    const membersRes = await request(app.getHttpServer())
      .get('/api/v1/employer/members')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(membersRes.status).toBe(200);
    const ownerMember = (membersRes.body as Array<{ id: string; memberRole: string }>).find(
      (m) => m.memberRole === 'OWNER',
    )!;

    const delLastOwner = await request(app.getHttpServer())
      .delete(`/api/v1/employer/members/${ownerMember.id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(delLastOwner.status).toBe(409);

    // OWNER updates VIEWER -> RECRUITER and removes
    const patchMember = await request(app.getHttpServer())
      .patch(`/api/v1/employer/members/${viewerMemberId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ memberRole: 'RECRUITER' });
    expect(patchMember.status).toBe(200);
    expect(patchMember.body.memberRole).toBe('RECRUITER');

    const delMember = await request(app.getHttpServer())
      .delete(`/api/v1/employer/members/${viewerMemberId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(delMember.status).toBe(200);
  });

  it('manages Fleet edit/delete (409 when active job references vessel), Job edit/duplicate, and Quota enforcement (402)', async () => {
    // 1. Add vessel -> attach to job -> delete blocked (409) -> close job -> delete succeeds
    const vesselRes = await request(app.getHttpServer())
      .post('/api/v1/employer/fleet')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({
        name: 'MV KYCTEST ONE',
        vesselTypeCode: 'BULK_CARRIER',
        routeScope: 'INTERNATIONAL',
        imoOrVrNumber: 'IMO 9876543',
        dwt: 35000,
        engineKw: 6500,
      });
    expect(vesselRes.status).toBe(201);
    const vesselId = vesselRes.body.id as string;

    const patchVessel = await request(app.getHttpServer())
      .patch(`/api/v1/employer/fleet/${vesselId}`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ dwt: 37500 });
    expect(patchVessel.status).toBe(200);
    expect(patchVessel.body.dwt).toBe(37500);

    // Set urgentPostCredits = 1, activeJobPostQuota = 3
    await db
      .update(quotaLedgers)
      .set({ urgentPostCredits: 1, activeJobPostQuota: 10 })
      .where(eq(quotaLedgers.companyId, ownerCompanyId));

    const urgentJobRes = await request(app.getHttpServer())
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({
        vesselId,
        rankCode: 'SECOND_OFFICER',
        vesselTypeCode: 'BULK_CARRIER',
        routeScope: 'INTERNATIONAL',
        salaryMin: 4800,
        currency: 'USD',
        joiningPortCode: 'VN_HPH',
        estimatedSignOnDate: '2027-04-10',
        isUrgent: true,
        descriptionVi: 'Urgent 2/O vacancy consuming 1 urgentPostCredit.',
      });
    expect(urgentJobRes.status).toBe(201);
    const urgentJobId = urgentJobRes.body.id as string;

    const quotaAfter = await request(app.getHttpServer())
      .get('/api/v1/employer/quota')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(quotaAfter.status).toBe(200);
    expect(quotaAfter.body.urgentPostCredits).toBe(0);

    // Updating already-urgent job must NOT charge urgentPostCredits again
    const editSameUrgent = await request(app.getHttpServer())
      .patch(`/api/v1/employer/jobs/${urgentJobId}`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ salaryMin: 5000, isUrgent: true });
    expect(editSameUrgent.status).toBe(200);
    expect(editSameUrgent.body.salaryMin).toBe(5000);

    // Duplicating an urgent job when urgentPostCredits === 0 -> 402
    const dupUrgentFail = await request(app.getHttpServer())
      .post(`/api/v1/employer/jobs/${urgentJobId}/duplicate`)
      .set('Authorization', `Bearer ${recruiterToken}`);
    expect(dupUrgentFail.status).toBe(402);

    // Deleting vessel referenced by ACTIVE job -> 409
    const delVesselConflict = await request(app.getHttpServer())
      .delete(`/api/v1/employer/fleet/${vesselId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(delVesselConflict.status).toBe(409);

    // Close job -> vessel deletion succeeds
    const closeJob = await request(app.getHttpServer())
      .patch(`/api/v1/employer/jobs/${urgentJobId}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'CLOSED' });
    expect(closeJob.status).toBe(200);

    const delVesselOk = await request(app.getHttpServer())
      .delete(`/api/v1/employer/fleet/${vesselId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(delVesselOk.status).toBe(200);
  });
});
