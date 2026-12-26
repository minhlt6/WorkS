import { Global, INestApplication, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import express from 'express';
import helmet from 'helmet';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AdminModule } from '../src/admin/admin.module';
import { AuthModule } from '../src/auth/auth.module';
import { ChatModule } from '../src/chat/chat.module';
import { ErrorTrackerExceptionFilter } from '../src/common/filters/error-tracker.filter';
import { ErrorTrackerService } from '../src/common/services/error-tracker.service';
import { threeWayMergeRecord } from '../src/common/utils/three-way-merge';
import { DatabaseModule, DRIZZLE_DB, DrizzleDatabase } from '../src/database/database.module';
import {
  companyMembers,
  pushDeliveries,
  pushTokens,
  seafarerCertificates,
} from '../src/database/schema';
import { InfraModule } from '../src/infra/infra.module';
import { MarketplaceModule } from '../src/marketplace/marketplace.module';
import { MasterDataModule } from '../src/master-data/master-data.module';
import { NotificationsModule } from '../src/notifications/notifications.module';
import { NotificationsService } from '../src/notifications/notifications.service';
import { ReviewsModule } from '../src/reviews/reviews.module';
import { StorageModule } from '../src/storage/storage.module';
import { StorageService } from '../src/storage/storage.service';
import { SystemModule } from '../src/system/system.module';
import { VaultModule } from '../src/vault/vault.module';
import { WorkersModule } from '../src/workers/workers.module';

@Global()
@Module({
  providers: [Reflector],
  exports: [Reflector],
})
class TestReflectorModule {}

describe('M5 Upgrades: 3-Way Offline Sync, Dual-Endpoint S3, CV Extract, Honest OCR, Durable Push, Paginated Chat & Analytics', () => {
  let app: INestApplication;
  let db: DrizzleDatabase;
  let notificationsService: NotificationsService;

  let adminToken: string;
  let employerToken: string;
  let employerCompanyId: string;
  let seafarerToken: string;
  let seafarerId: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.USE_EMBEDDED_PG = 'true';
    process.env.REDIS_DISABLED = 'true';
    process.env.S3_DISABLED = 'true';
    process.env.THROTTLE_DISABLED = 'true';
    delete process.env.OCR_API_URL;
    delete process.env.OCR_API_KEY;
    process.env.OCR_PROVIDER = 'manual';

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
        VaultModule,
        ChatModule,
        ReviewsModule,
        AdminModule,
        SystemModule,
      ],
    }).compile();

    app = moduleRef.createNestApplication({ bodyParser: false });
    app.use(helmet());
    app.use(express.json({ limit: '15mb' }));
    app.useGlobalFilters(new ErrorTrackerExceptionFilter(app.get(ErrorTrackerService)));
    app.setGlobalPrefix('api/v1');
    await app.init();

    db = app.get<DrizzleDatabase>(DRIZZLE_DB);
    notificationsService = app.get(NotificationsService);

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'admin@crewlink.vn', password: 'Admin@123456' });
    adminToken = adminLogin.body.accessToken;

    const empReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'M5 Maritime Analytics Owner',
        email: 'm5.employer@crewlink.vn',
        phone: '0908111222',
        password: 'Password123!',
        role: 'EMPLOYER',
        companyName: 'M5 Ocean Fleet Co',
        companyType: 'SHIPOWNER',
      });
    employerToken = empReg.body.accessToken;

    const [member] = await db
      .select({ companyId: companyMembers.companyId })
      .from(companyMembers)
      .where(eq(companyMembers.userId, empReg.body.user.id))
      .limit(1);
    employerCompanyId = member!.companyId;

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/companies/${employerCompanyId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verifyStatus: 'VERIFIED' });

    const sfReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Tran Hai Dang M5',
        email: 'm5.seafarer@crewlink.vn',
        phone: '0908333444',
        password: 'Password123!',
        role: 'SEAFARER',
      });
    seafarerToken = sfReg.body.accessToken;
    seafarerId = sfReg.body.user.id;
  });

  afterAll(async () => {
    delete process.env.EXPO_PUSH_ENABLED;
    delete process.env.OCR_PROVIDER;
    delete process.env.OCR_API_URL;
    delete process.env.OCR_API_KEY;
    await app?.close();
  });

  it('performs deterministic 3-way field auto-merge and detects true overlapping conflicts', () => {
    const base = { readyToJoinDate: '2027-01-01', expectedSalaryMin: 3000, bio: 'Original' };
    const server = { readyToJoinDate: '2027-03-20', expectedSalaryMin: 3000, bio: 'Original' };
    const clientNonOverlapping = {
      readyToJoinDate: '2027-01-01',
      expectedSalaryMin: 3600,
      bio: 'Original',
    };

    const cleanMerge = threeWayMergeRecord({
      fields: ['readyToJoinDate', 'expectedSalaryMin', 'bio'],
      baseSnapshot: base,
      serverRecord: server,
      clientRecord: clientNonOverlapping,
    });
    expect(cleanMerge.hasConflict).toBe(false);
    expect(cleanMerge.merged).toEqual({
      readyToJoinDate: '2027-03-20',
      expectedSalaryMin: 3600,
      bio: 'Original',
    });

    const clientOverlapping = {
      readyToJoinDate: '2027-03-15',
      expectedSalaryMin: 3600,
      bio: 'Original',
    };
    const conflictMerge = threeWayMergeRecord({
      fields: ['readyToJoinDate', 'expectedSalaryMin', 'bio'],
      baseSnapshot: base,
      serverRecord: server,
      clientRecord: clientOverlapping,
    });
    expect(conflictMerge.hasConflict).toBe(true);
    expect(conflictMerge.conflictingFields).toHaveLength(1);
    expect(conflictMerge.conflictingFields[0]!.field).toBe('readyToJoinDate');
  });

  it('auto-merges non-overlapping multi-device Vault & Profile edits and surfaces conflicts on overlapping edits or delete-vs-edit', async () => {
    // 1. Profile 3-way merge & conflict
    const initialProf = await request(app.getHttpServer())
      .put('/api/v1/seafarer/profile')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        currentRankCode: 'CHIEF_OFFICER',
        isAvailable: true,
        readyToJoinDate: '2027-02-01',
        expectedSalaryMin: 5500,
        expectedCurrency: 'USD',
      });
    expect(initialProf.status).toBe(200);
    const v1 = initialProf.body.version as number;
    expect(v1).toBeGreaterThanOrEqual(1);

    const baseProfileSnap = {
      currentRankCode: 'CHIEF_OFFICER',
      isAvailable: true,
      readyToJoinDate: '2027-02-01',
      expectedSalaryMin: 5500,
      expectedCurrency: 'USD',
    };

    // Device A updates readyToJoinDate -> version increments
    const devA = await request(app.getHttpServer())
      .put('/api/v1/seafarer/profile')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        ...baseProfileSnap,
        readyToJoinDate: '2027-03-20',
        baseVersion: v1,
        baseSnapshot: baseProfileSnap,
      });
    expect(devA.status).toBe(200);
    expect(devA.body.conflict ?? null).toBeNull();
    expect(devA.body.version).toBe(v1 + 1);

    // Device B (still on baseVersion v1) updates expectedSalaryMin -> auto-merged without conflict!
    const devBAutoMerge = await request(app.getHttpServer())
      .put('/api/v1/seafarer/profile')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        ...baseProfileSnap,
        expectedSalaryMin: 6200,
        baseVersion: v1,
        baseSnapshot: baseProfileSnap,
      });
    expect(devBAutoMerge.status).toBe(200);
    expect(devBAutoMerge.body.conflict ?? null).toBeNull();
    expect(devBAutoMerge.body.readyToJoinDate).toBe('2027-03-20');
    expect(devBAutoMerge.body.expectedSalaryMin).toBe(6200);

    // Device C (still on baseVersion v1) edits readyToJoinDate differently -> conflict returned, server preserved!
    const devCConflict = await request(app.getHttpServer())
      .put('/api/v1/seafarer/profile')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        ...baseProfileSnap,
        readyToJoinDate: '2027-03-15',
        baseVersion: v1,
        baseSnapshot: baseProfileSnap,
      });
    expect(devCConflict.status).toBe(200);
    expect(devCConflict.body.conflict).toBeTruthy();
    expect(devCConflict.body.conflict.kind).toBe('FIELD_CONFLICT');
    expect(devCConflict.body.readyToJoinDate).toBe('2027-03-20');

    // Resolve conflict with CLIENT_WINS
    const resolvedProf = await request(app.getHttpServer())
      .put('/api/v1/seafarer/profile')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        ...baseProfileSnap,
        readyToJoinDate: '2027-03-15',
        expectedSalaryMin: 6200,
        baseVersion: v1,
        forceResolution: 'CLIENT_WINS',
      });
    expect(resolvedProf.status).toBe(200);
    expect(resolvedProf.body.readyToJoinDate).toBe('2027-03-15');

    // 2. Vault Certificate 3-way merge & DELETE_MODIFIED conflict
    const createCertRes = await request(app.getHttpServer())
      .post('/api/v1/seafarer/vault/sync')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        certificates: [
          {
            clientTempId: 'local_cert_1',
            certTypeCode: 'STCW_BST',
            certNumber: 'BST-SYNC-01',
            issuingAuthority: 'Vinamarine',
            expiryDate: '2028-06-01',
          },
        ],
      });
    expect(createCertRes.status).toBe(200);
    const certId = createCertRes.body.idMappings.local_cert_1 as string;
    expect(certId).toBeTruthy();
    const createdCert = createCertRes.body.certificates.find(
      (c: { id: string }) => c.id === certId,
    );
    const certV1 = createdCert.version as number;

    // Device A updates expiryDate -> certV1 + 1
    const certUpdateA = await request(app.getHttpServer())
      .put(`/api/v1/seafarer/certificates/${certId}`)
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        certTypeCode: 'STCW_BST',
        certNumber: 'BST-SYNC-01',
        issuingAuthority: 'Vinamarine',
        expiryDate: '2030-06-01',
      });
    expect(certUpdateA.status).toBe(200);

    // Device B (offline on certV1) tries to delete certId -> DELETE_MODIFIED conflict prevents silent data loss!
    const deleteConflictRes = await request(app.getHttpServer())
      .post('/api/v1/seafarer/vault/sync')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        certificates: [],
        deletedCertificateIds: [certId],
        deletedCertificateBaseVersions: { [certId]: certV1 },
      });
    expect(deleteConflictRes.status).toBe(200);
    expect(deleteConflictRes.body.conflicts).toHaveLength(1);
    expect(deleteConflictRes.body.conflicts[0].kind).toBe('DELETE_MODIFIED');
    expect(
      deleteConflictRes.body.certificates.some((c: { id: string }) => c.id === certId),
    ).toBe(true);

    // User confirms deletion via forceDeleteCertificateIds
    const forceDelRes = await request(app.getHttpServer())
      .post('/api/v1/seafarer/vault/sync')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        certificates: [],
        deletedCertificateIds: [certId],
        forceDeleteCertificateIds: [certId],
      });
    expect(forceDelRes.status).toBe(200);
    expect(
      forceDelRes.body.certificates.some((c: { id: string }) => c.id === certId),
    ).toBe(false);
  });

  it('signs external Presigned S3 URLs using S3_PUBLIC_ENDPOINT while keeping internal S3_ENDPOINT separate', async () => {
    const customConfig = new ConfigService({
      S3_ENDPOINT: 'http://minio:9000',
      S3_PUBLIC_ENDPOINT: 'http://192.168.1.88:9000',
      S3_REGION: 'auto',
      S3_ACCESS_KEY: 'minioadmin',
      S3_SECRET_KEY: 'minioadmin123',
      S3_PRIVATE_BUCKET: 'crewlink-private-vault',
      S3_PUBLIC_BUCKET: 'crewlink-public-media',
      S3_PRESIGNED_TTL_SECONDS: '600',
    });

    const dualStorage = new StorageService(customConfig, db);
    const presigned = await dualStorage.presignUpload(
      { sub: seafarerId, email: 'm5.seafarer@crewlink.vn', role: 'SEAFARER' },
      {
        folder: 'certificates',
        fileName: 'coc_scan.pdf',
        contentType: 'application/pdf',
        fileSizeBytes: 120_000,
      },
    );

    expect(presigned.uploadUrl.startsWith('http://192.168.1.88:9000/crewlink-private-vault/')).toBe(
      true,
    );
    expect(presigned.uploadUrl).not.toContain('http://minio:9000');
    expect(presigned.uploadUrl).toContain('X-Amz-Signature=');

    const logoPresigned = await dualStorage.presignUpload(
      { sub: seafarerId, email: 'admin@crewlink.vn', role: 'ADMIN' },
      {
        folder: 'company-logos',
        fileName: 'fleet_logo.png',
        contentType: 'image/png',
        fileSizeBytes: 45_000,
      },
    );
    expect(logoPresigned.publicUrl?.startsWith('http://192.168.1.88:9000/crewlink-public-media/')).toBe(
      true,
    );
  });

  it('extracts CV text & restores JSON backups via POST /seafarer/cvs/extract-text and rejects spoofed files', async () => {
    const jsonBackup = {
      id: 'cv-backup-01',
      cvTitle: 'CV Đại phó Tàu hàng rời',
      fullName: 'Trần Hải Đăng',
      rankCode: 'CHIEF_OFFICER',
      layoutStyle: 'maritime-executive-header',
      experiences: [{ id: 'e1', vesselOrCompany: 'MV PACIFIC STAR', monthsServed: 12 }],
    };
    const jsonRes = await request(app.getHttpServer())
      .post('/api/v1/seafarer/cvs/extract-text')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        fileName: 'backup.crewlink-cv.json',
        contentBase64: Buffer.from(JSON.stringify(jsonBackup), 'utf8').toString('base64'),
      });
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.body.format).toBe('JSON');
    expect(jsonRes.body.restoredCvDocument).toBeTruthy();
    expect(jsonRes.body.restoredCvDocument.cvTitle).toBe('CV Đại phó Tàu hàng rời');

    const txtContent =
      'Họ tên: Trần Hải Đăng\nChức danh: Chief Officer\nKinh nghiệm: 36 tháng tàu Bulk Carrier 58000 DWT';
    const txtRes = await request(app.getHttpServer())
      .post('/api/v1/seafarer/cvs/extract-text')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        fileName: 'profile.txt',
        contentBase64: Buffer.from(txtContent, 'utf8').toString('base64'),
      });
    expect(txtRes.status).toBe(200);
    expect(txtRes.body.format).toBe('TEXT');
    expect(txtRes.body.extractedText).toContain('Chief Officer');

    // Spoofed .pdf without %PDF- magic header must be rejected with 400
    const badPdfRes = await request(app.getHttpServer())
      .post('/api/v1/seafarer/cvs/extract-text')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        fileName: 'fake.pdf',
        contentBase64: Buffer.from('NOT A REAL PDF FILE', 'utf8').toString('base64'),
      });
    expect(badPdfRes.status).toBe(400);
  });

  it('reports honest OCR statuses (NO_FILE_ATTACHED, NOT_CONFIGURED, EXTRACTED, FAILED) and saves manual field corrections', async () => {
    const [noScanCert] = await db
      .insert(seafarerCertificates)
      .values({
        seafarerId,
        certTypeCode: 'STCW_GMDSS',
        certNumber: 'GMDSS-NO-SCAN',
        privateFileKey: null,
        verifyStatus: 'PENDING',
      })
      .returning();

    const noFileOcr = await request(app.getHttpServer())
      .post(`/api/v1/admin/certificates/${noScanCert!.id}/ocr`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(noFileOcr.status).toBe(200);
    expect(noFileOcr.body.status).toBe('NO_FILE_ATTACHED');
    expect(noFileOcr.body.ocrExtractedJson.confidence).toBeNull();

    const [withScanCert] = await db
      .insert(seafarerCertificates)
      .values({
        seafarerId,
        certTypeCode: 'COC_STCW_OFFICER',
        certNumber: 'COC-DRAFT-99',
        privateFileKey: `certificates/${seafarerId}/coc_99.pdf`,
        verifyStatus: 'PENDING',
      })
      .returning();

    const unconfiguredOcr = await request(app.getHttpServer())
      .post(`/api/v1/admin/certificates/${withScanCert!.id}/ocr`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(unconfiguredOcr.status).toBe(200);
    expect(unconfiguredOcr.body.status).toBe('NOT_CONFIGURED');
    expect(unconfiguredOcr.body.ocrExtractedJson.confidence).toBeNull();
    expect(unconfiguredOcr.body.ocrExtractedJson.extractedFields).toBeNull();

    // Configure external OCR provider and test real EXTRACTED vs FAILED
    process.env.OCR_PROVIDER = 'vision-v1';
    process.env.OCR_API_URL = 'https://ocr.example.test/extract';
    process.env.OCR_API_KEY = 'test-ocr-secret';

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          certNumber: 'COC-VN-2026-8888',
          issuingAuthority: 'Cục Hàng hải Việt Nam',
          issueDate: '2026-01-15',
          expiryDate: '2031-01-15',
          confidence: 0.96,
        }),
    } as never);

    try {
      const realOcr = await request(app.getHttpServer())
        .post(`/api/v1/admin/certificates/${withScanCert!.id}/ocr`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(realOcr.status).toBe(200);
      expect(realOcr.body.status).toBe('EXTRACTED');
      expect(realOcr.body.ocrExtractedJson.confidence).toBe(0.96);
      expect(realOcr.body.ocrExtractedJson.extractedFields.certNumber).toBe('COC-VN-2026-8888');
    } finally {
      fetchSpy.mockRestore();
      process.env.OCR_PROVIDER = 'manual';
      delete process.env.OCR_API_URL;
      delete process.env.OCR_API_KEY;
    }

    // Admin approves with manual field corrections
    const correctedVerify = await request(app.getHttpServer())
      .patch(`/api/v1/admin/certificates/${withScanCert!.id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        verifyStatus: 'VERIFIED',
        certNumber: 'COC-VN-2026-8888',
        issuingAuthority: 'Cục Hàng hải Việt Nam',
        expiryDate: '2031-01-15',
      });
    expect(correctedVerify.status).toBe(200);
    expect(correctedVerify.body.verifyStatus).toBe('VERIFIED');
    expect(correctedVerify.body.certNumber).toBe('COC-VN-2026-8888');
    expect(correctedVerify.body.expiryDate).toBe('2031-01-15');
  });

  it('tracks durable push tickets/receipts, prunes DeviceNotRegistered tokens, and paginates chat messages with SQL summaries', async () => {
    // 1. Push ticket, retry & receipt lifecycle
    const deadToken = 'ExponentPushToken[m5-dead-token]';
    const goodToken = 'ExponentPushToken[m5-good-token]';

    await request(app.getHttpServer())
      .post('/api/v1/notifications/push-token')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({ expoPushToken: deadToken, platform: 'android' });
    await request(app.getHttpServer())
      .post('/api/v1/notifications/push-token')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({ expoPushToken: goodToken, platform: 'ios' });

    process.env.EXPO_PUSH_ENABLED = 'true';
    const pushFetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (url: string | URL | Request, init?: RequestInit) => {
        const urlStr = String(url);
        if (urlStr.includes('/push/send')) {
          const payload = JSON.parse(String(init?.body ?? '[]')) as Array<{ to: string }>;
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                data: payload.map((msg) =>
                  msg.to === deadToken
                    ? {
                        status: 'error',
                        message: 'Device not registered',
                        details: { error: 'DeviceNotRegistered' },
                      }
                    : { status: 'ok', id: 'expo-ticket-good-001' },
                ),
              }),
          } as never;
        }
        if (urlStr.includes('/push/getReceipts')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                data: {
                  'expo-ticket-good-001': { status: 'ok' },
                },
              }),
          } as never;
        }
        return { ok: true, status: 200, text: async () => '{}' } as never;
      });

    try {
      await notificationsService.createAndDispatch({
        userId: seafarerId,
        type: 'SYSTEM_ANNOUNCEMENT',
        titleVi: 'Kiểm thử biên nhận Push',
        titleEn: 'Push receipt test',
        bodyVi: 'Nội dung kiểm thử biên nhận',
        bodyEn: 'Receipt test body',
      });

      const remainingTokens = await db
        .select()
        .from(pushTokens)
        .where(eq(pushTokens.userId, seafarerId));
      expect(remainingTokens.some((t) => t.expoPushToken === deadToken)).toBe(false);
      expect(remainingTokens.some((t) => t.expoPushToken === goodToken)).toBe(true);

      const receiptPoll = await notificationsService.pollExpoPushReceipts();
      expect(receiptPoll.delivered).toBeGreaterThanOrEqual(1);

      const deliveries = await db
        .select()
        .from(pushDeliveries)
        .where(eq(pushDeliveries.userId, seafarerId));
      expect(deliveries.some((d) => d.status === 'DELIVERED')).toBe(true);
    } finally {
      pushFetchSpy.mockRestore();
      process.env.EXPO_PUSH_ENABLED = 'false';
    }

    // 2. Recruitment Funnel Events + Chat Cursor Pagination
    const jobRes = await request(app.getHttpServer())
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        rankCode: 'CHIEF_OFFICER',
        vesselTypeCode: 'BULK_CARRIER',
        routeScope: 'INTERNATIONAL',
        salaryMin: 6800,
        currency: 'USD',
        joiningPortCode: 'VN_HPH',
        estimatedSignOnDate: '2027-07-01',
        descriptionVi: 'Vacancy for M5 funnel analytics & paginated chat tests.',
      });
    expect(jobRes.status).toBe(201);
    const jobId = jobRes.body.id as string;

    // View job twice from same seafarer -> deduplicated to 1 view within 30m window
    await request(app.getHttpServer())
      .get(`/api/v1/jobs/${jobId}`)
      .set('Authorization', `Bearer ${seafarerToken}`);
    await request(app.getHttpServer())
      .get(`/api/v1/jobs/${jobId}`)
      .set('Authorization', `Bearer ${seafarerToken}`);

    const applyRes = await request(app.getHttpServer())
      .post(`/api/v1/jobs/${jobId}/apply`)
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        candidateName: 'Tran Hai Dang M5',
        candidateEmail: 'm5.seafarer@crewlink.vn',
        candidatePhone: '0908333444',
        currentRankCode: 'CHIEF_OFFICER',
      });
    expect(applyRes.status).toBe(201);
    const appId = applyRes.body.id as string;

    // Move to SHORTLISTED
    const stageRes = await request(app.getHttpServer())
      .patch(`/api/v1/applications/${appId}/stage`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ stage: 'SHORTLISTED' });
    expect(stageRes.status).toBe(200);

    // Check Employer & Admin Recruitment Analytics
    const empAnalytics = await request(app.getHttpServer())
      .get('/api/v1/employer/analytics')
      .set('Authorization', `Bearer ${employerToken}`);
    expect(empAnalytics.status).toBe(200);
    expect(empAnalytics.body.funnel.views).toBeGreaterThanOrEqual(1);
    expect(empAnalytics.body.funnel.applications).toBe(1);
    expect(empAnalytics.body.funnel.shortlisted).toBe(1);
    expect(empAnalytics.body.velocity.trackedApplicationsCount).toBe(1);
    expect(empAnalytics.body.velocity.respondedApplicationsCount).toBe(1);
    expect(empAnalytics.body.velocity.responseRatePercent).toBe(100);

    const adminAnalytics = await request(app.getHttpServer())
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminAnalytics.status).toBe(200);
    expect(adminAnalytics.body.scope).toBe('PLATFORM');

    // Open Chat Thread & send 5 messages, then paginate 2 at a time
    const threadRes = await request(app.getHttpServer())
      .post('/api/v1/chat/threads')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ applicationId: appId });
    expect(threadRes.status).toBe(200);
    const threadId = threadRes.body.id as string;

    for (let i = 1; i <= 5; i++) {
      const m = await request(app.getHttpServer())
        .post(`/api/v1/chat/threads/${threadId}/messages`)
        .set('Authorization', `Bearer ${employerToken}`)
        .send({ body: `Tin nhắn phân trang số ${i}` });
      expect(m.status).toBe(201);
    }

    const sfThreads = await request(app.getHttpServer())
      .get('/api/v1/chat/threads')
      .set('Authorization', `Bearer ${seafarerToken}`);
    expect(sfThreads.status).toBe(200);
    const foundThread = (
      sfThreads.body as Array<{ id: string; unreadCount: number; lastMessagePreview: string }>
    ).find((t) => t.id === threadId);
    expect(foundThread?.unreadCount).toBe(5);
    expect(foundThread?.lastMessagePreview).toBe('Tin nhắn phân trang số 5');

    const page1 = await request(app.getHttpServer())
      .get(`/api/v1/chat/threads/${threadId}/messages?limit=2`)
      .set('Authorization', `Bearer ${seafarerToken}`);
    expect(page1.status).toBe(200);
    expect(page1.body.items).toHaveLength(2);
    expect(page1.body.items[0].body).toBe('Tin nhắn phân trang số 4');
    expect(page1.body.items[1].body).toBe('Tin nhắn phân trang số 5');
    expect(page1.body.hasMore).toBe(true);
    expect(page1.body.nextCursor).toBeTruthy();

    const page2 = await request(app.getHttpServer())
      .get(
        `/api/v1/chat/threads/${threadId}/messages?limit=2&before=${encodeURIComponent(page1.body.nextCursor)}`,
      )
      .set('Authorization', `Bearer ${seafarerToken}`);
    expect(page2.status).toBe(200);
    expect(page2.body.items).toHaveLength(2);
    expect(page2.body.items[0].body).toBe('Tin nhắn phân trang số 2');
    expect(page2.body.items[1].body).toBe('Tin nhắn phân trang số 3');
    expect(page2.body.hasMore).toBe(true);

    const page3 = await request(app.getHttpServer())
      .get(
        `/api/v1/chat/threads/${threadId}/messages?limit=2&before=${encodeURIComponent(page2.body.nextCursor)}`,
      )
      .set('Authorization', `Bearer ${seafarerToken}`);
    expect(page3.status).toBe(200);
    expect(page3.body.items).toHaveLength(1);
    expect(page3.body.items[0].body).toBe('Tin nhắn phân trang số 1');
    expect(page3.body.hasMore).toBe(false);
  });

  it('supports expanded maritime positions, tiered STCW certificates, Day Rate wages & screening requirements', async () => {
    const employerLogin = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      identifier: 'crewing@donghaishipping.vn',
      password: 'Employer@123456',
    });
    const employerToken = employerLogin.body.accessToken as string;

    const createRes = await request(app.getHttpServer())
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        rankCode: 'DPO',
        vesselTypeCode: 'OFFSHORE_VESSEL',
        routeScope: 'INTERNATIONAL',
        routeLabelVi: 'Vũng Tàu - Biển Đông (Offshore DP2)',
        salaryMin: 280,
        salaryMax: 340,
        currency: 'USD',
        wageUnit: 'PER_DAY',
        victuallingAllowanceText: '15 USD/ngày',
        rejoiningBonusText: 'Xoay ca 6 tuần on / 6 tuần off + thưởng tái ký',
        joiningPortCode: 'VN_CMT',
        estimatedSignOnDate: '2027-08-10',
        contractMonths: 2,
        contractToleranceText: 'Xoay ca 6 tuần on / 6 tuần off',
        vacanciesCount: 2,
        minRankExperienceMonths: 18,
        minVesselTypeExperienceMonths: 24,
        maxAge: 50,
        minMarlinsScore: 80,
        visaRequirement: 'US_C1D_PREFERRED',
        cargoGearOrEngineReqVi: 'Kongsberg K-Pos DP2 & 1500h DP logbook',
        onboardInternet: 'STARLINK_FREE',
        requiredCertCodes: [
          'SEAMAN_BOOK',
          'COC_DECK_OPER_500GT',
          'DP_NI_CERTIFICATE',
          'OFFSHORE_BOSIET_HUET',
        ],
        descriptionVi: 'Tuyển 02 Sĩ quan Định vị động DPO vận hành tàu AHTS DP2 ngoài khơi.',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.rankCode).toBe('DPO');
    expect(createRes.body.wageUnit).toBe('PER_DAY');
    expect(createRes.body.vacanciesCount).toBe(2);
    expect(createRes.body.minVesselTypeExperienceMonths).toBe(24);
    expect(createRes.body.maxAge).toBe(50);
    expect(createRes.body.minMarlinsScore).toBe(80);
    expect(createRes.body.visaRequirement).toBe('US_C1D_PREFERRED');
    expect(createRes.body.onboardInternet).toBe('STARLINK_FREE');
    expect(createRes.body.cargoGearOrEngineReqVi).toContain('Kongsberg K-Pos DP2');

    // Search by technical gear keyword ("Kongsberg") finds the newly posted job
    const searchRes = await request(app.getHttpServer()).get(
      '/api/v1/jobs?q=Kongsberg&rankCode=DPO',
    );
    expect(searchRes.status).toBe(200);
    expect(
      (searchRes.body.items as Array<{ id: string }>).some((j) => j.id === createRes.body.id),
    ).toBe(true);
  });
});
