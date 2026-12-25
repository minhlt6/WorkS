import { Global, INestApplication, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import express from 'express';
import helmet from 'helmet';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AuthModule } from '../src/auth/auth.module';
import { ChatGateway } from '../src/chat/chat.gateway';
import { ChatModule } from '../src/chat/chat.module';
import { ErrorTrackerExceptionFilter } from '../src/common/filters/error-tracker.filter';
import { ErrorTrackerService } from '../src/common/services/error-tracker.service';
import { DatabaseModule, DRIZZLE_DB, DrizzleDatabase } from '../src/database/database.module';
import {
  companyMembers,
  notifications,
  seaServiceLogs,
  seafarerCertificates,
  seafarerProfiles,
  seafarerTalents,
} from '../src/database/schema';
import { InfraModule } from '../src/infra/infra.module';
import { MarketplaceModule } from '../src/marketplace/marketplace.module';
import { NotificationsModule } from '../src/notifications/notifications.module';
import { StorageModule } from '../src/storage/storage.module';
import { WorkersModule } from '../src/workers/workers.module';
import { WorkersService } from '../src/workers/workers.service';

@Global()
@Module({
  providers: [Reflector],
  exports: [Reflector],
})
class TestReflectorModule {}

describe('M4 Lifecycle (Interview/Offer/SIGNED_ON), Chat, Notifications & Workers', () => {
  let app: INestApplication;
  let db: DrizzleDatabase;
  let workersService: WorkersService;
  let chatGateway: ChatGateway;

  let employerToken: string;
  let employerCompanyId: string;
  let seafarer1Token: string;
  let seafarer1Id: string;
  let seafarer2Token: string;
  let seafarer2Id: string;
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
        MarketplaceModule,
        ChatModule,
      ],
    }).compile();

    app = moduleRef.createNestApplication({ bodyParser: false });
    app.use(helmet());
    app.use(express.json({ limit: '1mb' }));
    app.useGlobalFilters(new ErrorTrackerExceptionFilter(app.get(ErrorTrackerService)));
    app.setGlobalPrefix('api/v1');
    await app.init();

    db = app.get<DrizzleDatabase>(DRIZZLE_DB);
    workersService = app.get(WorkersService);
    chatGateway = app.get(ChatGateway);

    const empLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'crewing@donghaishipping.vn', password: 'Employer@123456' });
    employerToken = empLogin.body.accessToken;

    const [empMember] = await db
      .select({ companyId: companyMembers.companyId })
      .from(companyMembers)
      .where(eq(companyMembers.userId, empLogin.body.user.id))
      .limit(1);
    employerCompanyId = empMember!.companyId;

    const s1 = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Le Van Cuong Lifecycle',
        email: 'm4.seafarer1.lc@crewlink.vn',
        phone: '0906111222',
        password: 'Password123!',
        role: 'SEAFARER',
      });
    seafarer1Token = s1.body.accessToken;
    seafarer1Id = s1.body.user.id;

    // Seed seafarerTalents row for s1
    await db.insert(seafarerTalents).values({
      userId: seafarer1Id,
      fullName: 'Le Van Cuong Lifecycle',
      rankCode: 'SECOND_OFFICER',
      department: 'DECK',
      isAvailable: true,
      totalSeaMonths: 12,
      verifiedCertCodes: ['COC_STCW_OFFICER', 'STCW_BST'],
    });

    const s2 = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Pham Van Outsider',
        email: 'm4.seafarer2.lc@crewlink.vn',
        phone: '0906222333',
        password: 'Password123!',
        role: 'SEAFARER',
      });
    seafarer2Token = s2.body.accessToken;
    seafarer2Id = s2.body.user.id;

    const jobRes = await request(app.getHttpServer())
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        rankCode: 'SECOND_OFFICER',
        vesselTypeCode: 'BULK_CARRIER',
        routeScope: 'INTERNATIONAL',
        salaryMin: 4800,
        currency: 'USD',
        joiningPortCode: 'VN_HPH',
        estimatedSignOnDate: '2027-05-01',
        contractMonths: 6,
        minRankExperienceMonths: 6,
        requiredCertCodes: ['COC_STCW_OFFICER', 'STCW_BST'],
        descriptionVi: 'Second Officer lifecycle test vacancy.',
      });
    expect(jobRes.status).toBe(201);
    jobId = jobRes.body.id;

    const applyRes = await request(app.getHttpServer())
      .post(`/api/v1/jobs/${jobId}/apply`)
      .set('Authorization', `Bearer ${seafarer1Token}`)
      .send({
        candidateName: 'Le Van Cuong Lifecycle',
        candidateEmail: 'm4.seafarer1.lc@crewlink.vn',
        candidatePhone: '0906111222',
        currentRankCode: 'SECOND_OFFICER',
      });
    expect(applyRes.status).toBe(201);
    applicationId = applyRes.body.id;
  });

  afterAll(async () => {
    delete process.env.EXPO_PUSH_ENABLED;
    await app?.close();
  });

  it('completes Interview -> Confirm -> Digital Offer -> ACCEPT -> SIGNED_ON (disables isAvailable & appends seaServiceLogs idempotently)', async () => {
    // 1. Schedule Interview -> stage moves to INTERVIEW
    const interviewRes = await request(app.getHttpServer())
      .post(`/api/v1/applications/${applicationId}/interview`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        scheduledAt: '2027-04-20T09:00:00.000Z',
        mode: 'ONLINE',
        locationOrLink: 'https://meet.google.com/crewlink-test',
        interviewerName: 'Capt. Nguyen',
        notes: 'Chuẩn bị sổ thuyền viên bản gốc',
      });
    expect(interviewRes.status).toBe(201);
    const interviewId = interviewRes.body.id as string;

    // Seafarer confirms interview
    const confirmRes = await request(app.getHttpServer())
      .patch(`/api/v1/interviews/${interviewId}/confirm`)
      .set('Authorization', `Bearer ${seafarer1Token}`)
      .send({ confirmationStatus: 'CONFIRMED', seafarerNote: 'Tôi sẽ tham gia đúng giờ' });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.confirmationStatus).toBe('CONFIRMED');

    // 2. Send Digital Offer -> stage moves to OFFERED
    const offerRes = await request(app.getHttpServer())
      .post(`/api/v1/applications/${applicationId}/offer`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        agreedSalary: 5100,
        currency: 'USD',
        victuallingAllowance: '12 USD/ngày',
        joiningPortCode: 'SG_SIN',
        portAgentName: 'Singapore Maritime Agent',
        portAgentContact: '+65 6555 8899',
        expectedFlightDate: '2027-04-28',
        contractMonths: 6,
      });
    expect(offerRes.status).toBe(201);
    const offerId = offerRes.body.id as string;

    // 3. Seafarer accepts Offer -> SIGNED_ON + isAvailable=false + seaServiceLogs appended
    const acceptRes = await request(app.getHttpServer())
      .patch(`/api/v1/offers/${offerId}/respond`)
      .set('Authorization', `Bearer ${seafarer1Token}`)
      .send({ action: 'ACCEPT' });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.offer.status).toBe('ACCEPTED');
    expect(acceptRes.body.application.stage).toBe('SIGNED_ON');

    const [profile] = await db
      .select({ isAvailable: seafarerProfiles.isAvailable, totalSeaMonths: seafarerProfiles.totalSeaMonths })
      .from(seafarerProfiles)
      .where(eq(seafarerProfiles.userId, seafarer1Id))
      .limit(1);
    expect(profile!.isAvailable).toBe(false);
    expect(profile!.totalSeaMonths).toBe(6);

    const [talent] = await db
      .select({ isAvailable: seafarerTalents.isAvailable, totalSeaMonths: seafarerTalents.totalSeaMonths })
      .from(seafarerTalents)
      .where(eq(seafarerTalents.userId, seafarer1Id))
      .limit(1);
    expect(talent!.isAvailable).toBe(false);
    expect(talent!.totalSeaMonths).toBe(6);

    // Calling PATCH /applications/:id/stage -> SIGNED_ON again must be idempotent (no duplicate seaServiceLogs)
    const stagePatch = await request(app.getHttpServer())
      .patch(`/api/v1/applications/${applicationId}/stage`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ stage: 'SIGNED_ON' });
    expect(stagePatch.status).toBe(200);

    const seaLogs = await db
      .select()
      .from(seaServiceLogs)
      .where(eq(seaServiceLogs.applicationId, applicationId));
    expect(seaLogs).toHaveLength(1);
    expect(seaLogs[0]!.signOnDate).toBe('2027-04-28');
  });

  it('supports 1-1 Chat REST + WebSocket room authorization and rejects non-participants (403)', async () => {
    const threadRes = await request(app.getHttpServer())
      .post('/api/v1/chat/threads')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ applicationId });
    expect(threadRes.status).toBe(200);
    const threadId = threadRes.body.id as string;

    // Non-participant seafarer2 blocked (403)
    const outsiderMsgs = await request(app.getHttpServer())
      .get(`/api/v1/chat/threads/${threadId}/messages`)
      .set('Authorization', `Bearer ${seafarer2Token}`);
    expect(outsiderMsgs.status).toBe(403);

    const outsiderSend = await request(app.getHttpServer())
      .post(`/api/v1/chat/threads/${threadId}/messages`)
      .set('Authorization', `Bearer ${seafarer2Token}`)
      .send({ body: 'Unauthorized message' });
    expect(outsiderSend.status).toBe(403);

    // Employer sends message
    const msg1Res = await request(app.getHttpServer())
      .post(`/api/v1/chat/threads/${threadId}/messages`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ body: 'Xin chào thuyền viên, gửi bạn vé máy bay dự kiến.' });
    expect(msg1Res.status).toBe(201);
    expect(msg1Res.body.body).toContain('vé máy bay');

    // Seafarer lists threads & marks read
    const threadsList = await request(app.getHttpServer())
      .get('/api/v1/chat/threads')
      .set('Authorization', `Bearer ${seafarer1Token}`);
    expect(threadsList.status).toBe(200);
    const t = (threadsList.body as Array<{ id: string; unreadCount: number }>).find(
      (item) => item.id === threadId,
    );
    expect(t).toBeDefined();
    expect(t!.unreadCount).toBe(1);

    const readRes = await request(app.getHttpServer())
      .patch(`/api/v1/chat/threads/${threadId}/read`)
      .set('Authorization', `Bearer ${seafarer1Token}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.readCount).toBe(1);

    // Gateway rejects non-participant join_thread and allows participant
    const fakeJoin = vi.fn();
    const fakeSocketOutsider = {
      data: { user: { sub: seafarer2Id, email: 'm4.seafarer2.lc@crewlink.vn', role: 'SEAFARER' } },
      join: fakeJoin,
    };
    const outsiderWsJoin = await chatGateway.handleJoinThread(
      fakeSocketOutsider as never,
      { threadId },
    );
    expect(outsiderWsJoin.joined).toBe(false);
    expect(fakeJoin).not.toHaveBeenCalled();

    const fakeSocketParticipant = {
      data: { user: { sub: seafarer1Id, email: 'm4.seafarer1.lc@crewlink.vn', role: 'SEAFARER' } },
      join: fakeJoin,
    };
    const participantWsJoin = await chatGateway.handleJoinThread(
      fakeSocketParticipant as never,
      { threadId },
    );
    expect(participantWsJoin.joined).toBe(true);
    expect(fakeJoin).toHaveBeenCalledWith(`thread:${threadId}`);
  });

  it('registers push token, dispatches Expo Push via fetch when enabled, and marks notifications read', async () => {
    const regPush = await request(app.getHttpServer())
      .post('/api/v1/notifications/push-token')
      .set('Authorization', `Bearer ${seafarer1Token}`)
      .send({
        expoPushToken: 'ExponentPushToken[m4-test-token-001]',
        platform: 'android',
      });
    expect(regPush.status).toBe(200);

    process.env.EXPO_PUSH_ENABLED = 'true';
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue({ ok: true, status: 200, text: async () => '' } as never);

    try {
      const notifListBefore = await request(app.getHttpServer())
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${seafarer1Token}`);
      expect(notifListBefore.status).toBe(200);
      expect(notifListBefore.body.items.length).toBeGreaterThan(0);
      const firstId = notifListBefore.body.items[0].id as string;

      const markOne = await request(app.getHttpServer())
        .patch(`/api/v1/notifications/${firstId}/read`)
        .set('Authorization', `Bearer ${seafarer1Token}`);
      expect(markOne.status).toBe(200);
      expect(markOne.body.isRead).toBe(true);

      const markAll = await request(app.getHttpServer())
        .post('/api/v1/notifications/read-all')
        .set('Authorization', `Bearer ${seafarer1Token}`);
      expect(markAll.status).toBe(200);

      // Trigger a worker cert-expiry scan -> dispatches Expo Push
      const expiringDate = new Date(Date.now() + 25 * 86_400_000)
        .toISOString()
        .slice(0, 10);
      const [cert] = await db
        .insert(seafarerCertificates)
        .values({
          seafarerId: seafarer1Id,
          certTypeCode: 'MEDICAL_FITNESS_MLC',
          certNumber: 'MLC-EXP-01',
          expiryDate: expiringDate,
          verifyStatus: 'VERIFIED',
        })
        .returning();

      const scanRes = await workersService.runCertExpiryScan();
      expect(scanRes.alerted).toBeGreaterThanOrEqual(1);
      expect(fetchSpy).toHaveBeenCalledWith(
        'https://exp.host/--/api/v2/push/send',
        expect.objectContaining({ method: 'POST' }),
      );

      const [updatedCert] = await db
        .select({ lastExpiryAlertDays: seafarerCertificates.lastExpiryAlertDays })
        .from(seafarerCertificates)
        .where(eq(seafarerCertificates.id, cert!.id))
        .limit(1);
      expect(updatedCert!.lastExpiryAlertDays).toBe(30);

      // Re-running scan in the same bracket does not double-alert
      const scanRes2 = await workersService.runCertExpiryScan();
      expect(scanRes2.alerted).toBe(0);
    } finally {
      fetchSpy.mockRestore();
      process.env.EXPO_PUSH_ENABLED = 'false';
    }

    const delPush = await request(app.getHttpServer())
      .delete('/api/v1/notifications/push-token')
      .set('Authorization', `Bearer ${seafarer1Token}`)
      .send({ expoPushToken: 'ExponentPushToken[m4-test-token-001]' });
    expect(delPush.status).toBe(200);
  });

  it('runs WorkersService job-alert-match and auto-close-expired-jobs deterministically', async () => {
    // 1. Setup seafarer2 as available SECOND_OFFICER with matching certs and sea service
    await db
      .update(seafarerProfiles)
      .set({ currentRankCode: 'SECOND_OFFICER', isAvailable: true })
      .where(eq(seafarerProfiles.userId, seafarer2Id));

    await db.insert(seafarerCertificates).values([
      {
        seafarerId: seafarer2Id,
        certTypeCode: 'COC_STCW_OFFICER',
        certNumber: 'COC-S2-ALERT',
        expiryDate: '2029-12-31',
        verifyStatus: 'VERIFIED',
      },
      {
        seafarerId: seafarer2Id,
        certTypeCode: 'STCW_BST',
        certNumber: 'BST-S2-ALERT',
        expiryDate: '2029-12-31',
        verifyStatus: 'VERIFIED',
      },
    ]);

    await db.insert(seaServiceLogs).values({
      seafarerId: seafarer2Id,
      vesselName: 'MV ALERT STAR',
      vesselTypeCode: 'BULK_CARRIER',
      rankCode: 'SECOND_OFFICER',
      dwt: 32000,
      engineKw: 6000,
      signOnDate: '2024-01-01',
      signOffDate: '2025-01-01',
      monthsServed: 12,
    });

    const alertRes = await workersService.runJobAlertMatch(jobId);
    expect(alertRes.matchedCount).toBeGreaterThanOrEqual(1);

    const s2Alerts = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, seafarer2Id));
    expect(s2Alerts.some((n) => n.type === 'JOB_ALERT')).toBe(true);

    // 2. Auto-close expired job
    const pastJobRes = await request(app.getHttpServer())
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        rankCode: 'OILER',
        vesselTypeCode: 'BULK_CARRIER',
        routeScope: 'BOTH',
        salaryMin: 1800,
        currency: 'USD',
        joiningPortCode: 'VN_HPH',
        estimatedSignOnDate: '2020-01-01',
        descriptionVi: 'Past sign-on date job to auto-close.',
      });
    expect(pastJobRes.status).toBe(201);
    const pastJobId = pastJobRes.body.id as string;

    const closeRes = await workersService.runAutoCloseExpiredJobs();
    expect(closeRes.closedJobIds).toContain(pastJobId);

    const guestPast = await request(app.getHttpServer()).get(
      `/api/v1/jobs/${pastJobId}`,
    );
    expect(guestPast.status).toBe(404);
  });
});
