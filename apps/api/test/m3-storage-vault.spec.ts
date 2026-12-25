import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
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
import { ErrorTrackerExceptionFilter } from '../src/common/filters/error-tracker.filter';
import { ErrorTrackerService } from '../src/common/services/error-tracker.service';
import { DatabaseModule, DRIZZLE_DB, DrizzleDatabase } from '../src/database/database.module';
import {
  applications,
  chatThreads,
  companies,
  companyMembers,
  documentAccessGrants,
  documentAuditLogs,
  jobPosts,
  seafarerCertificates,
  seafarerProfiles,
  seafarerTalents,
} from '../src/database/schema';
import { InfraModule } from '../src/infra/infra.module';
import { StorageModule } from '../src/storage/storage.module';
import { StorageService } from '../src/storage/storage.service';
import { VaultModule } from '../src/vault/vault.module';

@Global()
@Module({
  providers: [Reflector],
  exports: [Reflector],
})
class TestReflectorModule {}

describe('M3 Private Vault S3, StorageController & Seafarer Vault Sync', () => {
  let app: INestApplication;
  let db: DrizzleDatabase;
  let storageService: StorageService;

  let seafarer1Token: string;
  let seafarer1Id: string;
  let seafarer2Token: string;
  let seafarer2Id: string;
  let employer1Token: string;
  let employer1Id: string;
  let employer1CompanyId: string;
  let employer2Token: string;
  let seededJobId: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.USE_EMBEDDED_PG = 'true';
    process.env.REDIS_DISABLED = 'true';
    process.env.S3_DISABLED = 'false';
    process.env.THROTTLE_DISABLED = 'true';

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        TestReflectorModule,
        InfraModule,
        DatabaseModule,
        AuthModule,
        StorageModule,
        VaultModule,
      ],
    }).compile();

    app = moduleRef.createNestApplication({ bodyParser: false });
    app.use(helmet());
    app.use(express.json({ limit: '1mb' }));
    app.useGlobalFilters(new ErrorTrackerExceptionFilter(app.get(ErrorTrackerService)));
    app.setGlobalPrefix('api/v1');
    await app.init();

    db = app.get<DrizzleDatabase>(DRIZZLE_DB);
    storageService = app.get(StorageService);

    // Register test actors
    const s1 = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      fullName: 'Seafarer Vault One',
      email: 'm3.seafarer1@crewlink.vn',
      phone: '0901111222',
      password: 'Password123!',
      role: 'SEAFARER',
    });
    seafarer1Token = s1.body.accessToken;
    seafarer1Id = s1.body.user.id;

    // Seed a seafarerTalents row for seafarer1 so we can verify talent syncs
    await db.insert(seafarerTalents).values({
      userId: seafarer1Id,
      fullName: 'Seafarer Vault One',
      rankCode: 'CHIEF_OFFICER',
      department: 'DECK',
      totalSeaMonths: 0,
      verifiedCertCodes: [],
    });

    const s2 = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      fullName: 'Seafarer Vault Two',
      email: 'm3.seafarer2@crewlink.vn',
      phone: '0901111333',
      password: 'Password123!',
      role: 'SEAFARER',
    });
    seafarer2Token = s2.body.accessToken;
    seafarer2Id = s2.body.user.id;

    const e1 = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      fullName: 'Employer Vault One',
      email: 'm3.employer1@crewlink.vn',
      phone: '0902222333',
      password: 'Password123!',
      role: 'EMPLOYER',
      companyName: 'M3 Shipping Co',
      companyType: 'SHIPOWNER',
    });
    employer1Token = e1.body.accessToken;
    employer1Id = e1.body.user.id;

    const [e1Member] = await db
      .select({ companyId: companyMembers.companyId })
      .from(companyMembers)
      .where(eq(companyMembers.userId, employer1Id))
      .limit(1);
    employer1CompanyId = e1Member!.companyId;

    const e2 = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      fullName: 'Employer Vault Two',
      email: 'm3.employer2@crewlink.vn',
      phone: '0902222444',
      password: 'Password123!',
      role: 'EMPLOYER',
      companyName: 'Unrelated Maritime Co',
      companyType: 'MANNING_AGENCY',
    });
    employer2Token = e2.body.accessToken;

    const [anyJob] = await db.select({ id: jobPosts.id }).from(jobPosts).limit(1);
    seededJobId = anyJob!.id;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('rejects .exe, >10MB, and unauthorized folders on POST /storage/presign-upload while supporting company-logos and certificates', async () => {
    // 1. Reject .exe file
    const exeRes = await request(app.getHttpServer())
      .post('/api/v1/storage/presign-upload')
      .set('Authorization', `Bearer ${seafarer1Token}`)
      .send({
        folder: 'certificates',
        fileName: 'payload.exe',
        contentType: 'application/pdf',
        fileSizeBytes: 1024,
      });
    expect(exeRes.status).toBe(400);

    // 2. Reject > 10MB file
    const oversizeRes = await request(app.getHttpServer())
      .post('/api/v1/storage/presign-upload')
      .set('Authorization', `Bearer ${seafarer1Token}`)
      .send({
        folder: 'certificates',
        fileName: 'huge.pdf',
        contentType: 'application/pdf',
        fileSizeBytes: 10 * 1024 * 1024 + 1,
      });
    expect(oversizeRes.status).toBe(400);

    // 3. Reject employer uploading to certificates
    const roleMismatchRes = await request(app.getHttpServer())
      .post('/api/v1/storage/presign-upload')
      .set('Authorization', `Bearer ${employer1Token}`)
      .send({
        folder: 'certificates',
        fileName: 'cert.pdf',
        contentType: 'application/pdf',
        fileSizeBytes: 2048,
      });
    expect(roleMismatchRes.status).toBe(403);

    // 4. Seafarer valid certificates presign
    const certPresign = await request(app.getHttpServer())
      .post('/api/v1/storage/presign-upload')
      .set('Authorization', `Bearer ${seafarer1Token}`)
      .send({
        folder: 'certificates',
        fileName: 'stcw_bst.pdf',
        contentType: 'application/pdf',
        fileSizeBytes: 4096,
      });
    expect(certPresign.status).toBe(200);
    expect(certPresign.body.fileKey).toMatch(
      new RegExp(`^certificates/${seafarer1Id}/\\d+_stcw_bst\\.pdf$`),
    );
    expect(certPresign.body.uploadUrl).toContain('http');

    // 5. Employer company-logos routes to public bucket with publicUrl
    const logoPresign = await request(app.getHttpServer())
      .post('/api/v1/storage/presign-upload')
      .set('Authorization', `Bearer ${employer1Token}`)
      .send({
        folder: 'company-logos',
        fileName: 'logo.png',
        contentType: 'image/png',
        fileSizeBytes: 4096,
      });
    expect(logoPresign.status).toBe(200);
    expect(logoPresign.body.fileKey).toMatch(
      new RegExp(`^company-logos/${employer1CompanyId}/\\d+_logo\\.png$`),
    );
    expect(logoPresign.body.bucket).toBe(storageService.getPublicBucketName());
    expect(logoPresign.body.publicUrl).toContain(logoPresign.body.fileKey);
  });

  it('validates magic bytes on POST /storage/verify-object and deletes spoofed S3 objects', async () => {
    const spoofedPngKey = `certificates/${seafarer1Id}/spoofed.png`;
    const validPdfKey = `certificates/${seafarer1Id}/valid.pdf`;
    const deletedKeys: string[] = [];

    const sendSpy = vi
      .spyOn(storageService.getS3Client(), 'send')
      .mockImplementation(async (command: unknown) => {
        if (command instanceof HeadObjectCommand) {
          const key = command.input.Key!;
          return {
            ContentLength: 2048,
            ContentType: key.endsWith('.png') ? 'image/png' : 'application/pdf',
          } as never;
        }
        if (command instanceof GetObjectCommand) {
          const key = command.input.Key!;
          if (key === spoofedPngKey) {
            // Spoofed executable/text bytes inside a .png file
            return {
              Body: {
                transformToByteArray: async () =>
                  new Uint8Array(Buffer.from('MZ_NOT_A_PNG_FILE')),
              },
            } as never;
          }
          return {
            Body: {
              transformToByteArray: async () =>
                new Uint8Array(Buffer.from('%PDF-1.4\n1 0 obj')),
            },
          } as never;
        }
        if (command instanceof DeleteObjectCommand) {
          deletedKeys.push(command.input.Key!);
          return {} as never;
        }
        return {} as never;
      });

    try {
      // Spoofed PNG must fail 400 and trigger DeleteObjectCommand
      const spoofRes = await request(app.getHttpServer())
        .post('/api/v1/storage/verify-object')
        .set('Authorization', `Bearer ${seafarer1Token}`)
        .send({
          fileKey: spoofedPngKey,
          expectedFolder: 'certificates',
        });
      expect(spoofRes.status).toBe(400);
      expect(deletedKeys).toContain(spoofedPngKey);

      // Valid PDF must pass 200
      const validRes = await request(app.getHttpServer())
        .post('/api/v1/storage/verify-object')
        .set('Authorization', `Bearer ${seafarer1Token}`)
        .send({
          fileKey: validPdfKey,
          expectedFolder: 'certificates',
        });
      expect(validRes.status).toBe(200);
      expect(validRes.body.verified).toBe(true);
      expect(validRes.body.contentType).toBe('application/pdf');
      expect(validRes.body.sizeBytes).toBe(2048);

      // Cross-user prefix must fail 403
      const crossUserRes = await request(app.getHttpServer())
        .post('/api/v1/storage/verify-object')
        .set('Authorization', `Bearer ${seafarer2Token}`)
        .send({
          fileKey: validPdfKey,
          expectedFolder: 'certificates',
        });
      expect(crossUserRes.status).toBe(403);
    } finally {
      sendSpy.mockRestore();
    }
  });

  it('enforces presign-view ownership, logs documentAuditLogs, and revokes employer access via /seafarer/document-access/:grantId/revoke', async () => {
    // Mock S3 HeadObject/GetObject for creating certificate with privateFileKey
    const sendSpy = vi
      .spyOn(storageService.getS3Client(), 'send')
      .mockImplementation(async (command: unknown) => {
        if (command instanceof HeadObjectCommand) {
          return { ContentLength: 1024, ContentType: 'application/pdf' } as never;
        }
        if (command instanceof GetObjectCommand) {
          return {
            Body: {
              transformToByteArray: async () => new Uint8Array(Buffer.from('%PDF-1.7')),
            },
          } as never;
        }
        return {} as never;
      });

    try {
      const privateFileKey = `certificates/${seafarer1Id}/coc_master.pdf`;
      const certRes = await request(app.getHttpServer())
        .post('/api/v1/seafarer/certificates')
        .set('Authorization', `Bearer ${seafarer1Token}`)
        .send({
          certTypeCode: 'COC_MASTER',
          certNumber: 'VN-COC-9901',
          issuingAuthority: 'Vinamarine',
          issueDate: '2024-01-10',
          expiryDate: '2029-01-10',
          privateFileKey,
        });
      expect(certRes.status).toBe(201);

      // Create an application & active documentAccessGrant for employer1CompanyId
      const [appRow] = await db
        .insert(applications)
        .values({
          jobId: seededJobId,
          seafarerId: seafarer1Id,
          candidateName: 'Seafarer Vault One',
          candidateEmail: 'm3.seafarer1@crewlink.vn',
          candidatePhone: '0901111222',
          currentRankCode: 'CHIEF_OFFICER',
          sharePrivateDocs: true,
        })
        .returning();

      const [grantRow] = await db
        .insert(documentAccessGrants)
        .values({
          seafarerId: seafarer1Id,
          companyId: employer1CompanyId,
          applicationId: appRow!.id,
          grantedVia: 'JOB_APPLICATION',
          expiresAt: new Date(Date.now() + 86400_000),
        })
        .returning();

      // 1. Unrelated seafarer2 and unrelated employer2 are blocked (403)
      const s2View = await request(app.getHttpServer())
        .post('/api/v1/storage/presign-view')
        .set('Authorization', `Bearer ${seafarer2Token}`)
        .send({ privateFileKey });
      expect(s2View.status).toBe(403);

      const e2View = await request(app.getHttpServer())
        .post('/api/v1/storage/presign-view')
        .set('Authorization', `Bearer ${employer2Token}`)
        .send({ privateFileKey });
      expect(e2View.status).toBe(403);

      // Cross-folder company-kyc by unrelated employer2 -> 403
      const e2KycView = await request(app.getHttpServer())
        .post('/api/v1/storage/presign-view')
        .set('Authorization', `Bearer ${employer2Token}`)
        .send({ privateFileKey: `company-kyc/${employer1CompanyId}/license.pdf` });
      expect(e2KycView.status).toBe(403);

      // Cross-folder chat-attachments by non-participant -> 403
      const [threadRow] = await db
        .insert(chatThreads)
        .values({
          applicationId: appRow!.id,
          companyId: employer1CompanyId,
          seafarerUserId: seafarer1Id,
        })
        .returning();
      const nonParticipantChatView = await request(app.getHttpServer())
        .post('/api/v1/storage/presign-view')
        .set('Authorization', `Bearer ${employer2Token}`)
        .send({ privateFileKey: `chat-attachments/${threadRow!.id}/doc.pdf` });
      expect(nonParticipantChatView.status).toBe(403);

      // 2. Authorized employer1 gets presigned view URL and writes documentAuditLogs
      const e1View = await request(app.getHttpServer())
        .post('/api/v1/storage/presign-view')
        .set('Authorization', `Bearer ${employer1Token}`)
        .send({ privateFileKey });
      expect(e1View.status).toBe(200);
      expect(e1View.body.viewUrl).toContain(privateFileKey);

      const logs = await db
        .select()
        .from(documentAuditLogs)
        .where(eq(documentAuditLogs.privateFileKey, privateFileKey));
      expect(logs.length).toBeGreaterThanOrEqual(1);
      expect(logs[0]!.actorUserId).toBe(employer1Id);
      expect(logs[0]!.action).toBe('VIEW_PRIVATE_DOCUMENT');

      // 3. Seafarer views document-access history (grants + auditLogs)
      const accessRes = await request(app.getHttpServer())
        .get('/api/v1/seafarer/document-access')
        .set('Authorization', `Bearer ${seafarer1Token}`);
      expect(accessRes.status).toBe(200);
      expect(accessRes.body.grants.some((g: { id: string }) => g.id === grantRow!.id)).toBe(true);
      expect(
        accessRes.body.auditLogs.some(
          (l: { privateFileKey: string; actorUserId: string }) =>
            l.privateFileKey === privateFileKey && l.actorUserId === employer1Id,
        ),
      ).toBe(true);

      // 4. Seafarer revokes grant -> application.sharePrivateDocs=false & employer1 gets 403
      const revokeRes = await request(app.getHttpServer())
        .post(`/api/v1/seafarer/document-access/${grantRow!.id}/revoke`)
        .set('Authorization', `Bearer ${seafarer1Token}`);
      expect(revokeRes.status).toBe(200);
      expect(revokeRes.body.revokedAt).toBeTruthy();

      const [updatedApp] = await db
        .select({ sharePrivateDocs: applications.sharePrivateDocs })
        .from(applications)
        .where(eq(applications.id, appRow!.id))
        .limit(1);
      expect(updatedApp!.sharePrivateDocs).toBe(false);

      const revokedViewRes = await request(app.getHttpServer())
        .post('/api/v1/storage/presign-view')
        .set('Authorization', `Bearer ${employer1Token}`)
        .send({ privateFileKey });
      expect(revokedViewRes.status).toBe(403);
    } finally {
      sendSpy.mockRestore();
    }
  });

  it('syncs local_* and tpl_cert_* outbox items idempotently via POST /seafarer/vault/sync and persists across fresh login', async () => {
    const syncPayload = {
      certificates: [
        {
          id: 'local_cert_101',
          clientTempId: 'local_cert_101',
          certTypeCode: 'STCW_BST',
          certNumber: 'BST-2025-101',
          issuingAuthority: 'Vietnam Maritime University',
          issueDate: '2025-02-01',
          expiryDate: '2030-02-01',
        },
        {
          id: 'tpl_cert_102',
          certTypeCode: 'GMDSS_GOC',
          certNumber: 'GOC-2025-102',
          issuingAuthority: 'Vinamarine',
          issueDate: '2025-03-01',
          expiryDate: '2030-03-01',
        },
      ],
      seaServices: [
        {
          id: 'local_sea_201',
          clientTempId: 'local_sea_201',
          vesselName: 'MV Hai Phong Star',
          vesselTypeCode: 'BULK_CARRIER',
          rankCode: 'CHIEF_OFFICER',
          dwt: 52000,
          engineKw: 8500,
          signOnDate: '2023-01-15',
          signOffDate: '2023-09-15',
          monthsServed: 8,
        },
      ],
      savedJobIds: [seededJobId],
    };

    const syncRes1 = await request(app.getHttpServer())
      .post('/api/v1/seafarer/vault/sync')
      .set('Authorization', `Bearer ${seafarer2Token}`)
      .send(syncPayload);
    expect(syncRes1.status).toBe(200);

    const mappedCert1 = syncRes1.body.idMappings['local_cert_101'];
    const mappedCert2 = syncRes1.body.idMappings['tpl_cert_102'];
    const mappedSea1 = syncRes1.body.idMappings['local_sea_201'];

    expect(mappedCert1).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(mappedCert2).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(mappedSea1).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(syncRes1.body.savedJobIds).toContain(seededJobId);

    // Re-sync same batch must be idempotent (same UUID mappings, no duplicates)
    const syncRes2 = await request(app.getHttpServer())
      .post('/api/v1/seafarer/vault/sync')
      .set('Authorization', `Bearer ${seafarer2Token}`)
      .send(syncPayload);
    expect(syncRes2.status).toBe(200);
    expect(syncRes2.body.idMappings['local_cert_101']).toBe(mappedCert1);
    expect(syncRes2.body.idMappings['tpl_cert_102']).toBe(mappedCert2);
    expect(syncRes2.body.idMappings['local_sea_201']).toBe(mappedSea1);
    expect(syncRes2.body.certificates).toHaveLength(2);
    expect(syncRes2.body.seaServices).toHaveLength(1);

    // Verify seafarerProfiles.totalSeaMonths was recomputed
    const [profile] = await db
      .select({ totalSeaMonths: seafarerProfiles.totalSeaMonths })
      .from(seafarerProfiles)
      .where(eq(seafarerProfiles.userId, seafarer2Id))
      .limit(1);
    expect(profile!.totalSeaMonths).toBe(8);

    // Verify verifiedCertCodes sync on seafarer1 (mark cert verified in DB, then sync)
    await db
      .update(seafarerCertificates)
      .set({ verifyStatus: 'VERIFIED' })
      .where(eq(seafarerCertificates.seafarerId, seafarer1Id));

    await request(app.getHttpServer())
      .post('/api/v1/seafarer/vault/sync')
      .set('Authorization', `Bearer ${seafarer1Token}`)
      .send({
        certificates: [],
        seaServices: [
          {
            vesselName: 'MV Vinalines Glory',
            vesselTypeCode: 'CONTAINER',
            rankCode: 'CHIEF_OFFICER',
            signOnDate: '2024-02-01',
            monthsServed: 11,
          },
        ],
      });

    const [s1Talent] = await db
      .select({
        totalSeaMonths: seafarerTalents.totalSeaMonths,
        verifiedCertCodes: seafarerTalents.verifiedCertCodes,
      })
      .from(seafarerTalents)
      .where(eq(seafarerTalents.userId, seafarer1Id))
      .limit(1);
    expect(s1Talent!.totalSeaMonths).toBe(11);
    expect(s1Talent!.verifiedCertCodes).toContain('COC_MASTER');

    // Fresh login session sees all persisted certs, sea-services & saved-jobs
    const freshLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        identifier: 'm3.seafarer2@crewlink.vn',
        password: 'Password123!',
      });
    expect(freshLogin.status).toBe(200);
    const freshToken = freshLogin.body.accessToken as string;

    const certsAfterLogin = await request(app.getHttpServer())
      .get('/api/v1/seafarer/certificates')
      .set('Authorization', `Bearer ${freshToken}`);
    expect(certsAfterLogin.status).toBe(200);
    expect(certsAfterLogin.body).toHaveLength(2);

    const seaAfterLogin = await request(app.getHttpServer())
      .get('/api/v1/seafarer/sea-services')
      .set('Authorization', `Bearer ${freshToken}`);
    expect(seaAfterLogin.status).toBe(200);
    expect(seaAfterLogin.body).toHaveLength(1);

    const savedAfterLogin = await request(app.getHttpServer())
      .get('/api/v1/seafarer/saved-jobs')
      .set('Authorization', `Bearer ${freshToken}`);
    expect(savedAfterLogin.status).toBe(200);
    expect(savedAfterLogin.body.savedJobIds).toContain(seededJobId);

    // Also test DELETE /seafarer/saved-jobs/:jobId
    const unsaveRes = await request(app.getHttpServer())
      .delete(`/api/v1/seafarer/saved-jobs/${seededJobId}`)
      .set('Authorization', `Bearer ${freshToken}`);
    expect(unsaveRes.status).toBe(200);
    expect(unsaveRes.body.savedJobIds).not.toContain(seededJobId);
  });

  it('resets verifyStatus to PENDING and re-syncs verifiedCertCodes when editing expiryDate on a VERIFIED certificate', async () => {
    // 1. Create a certificate and mark it VERIFIED in DB
    const createdCert = await request(app.getHttpServer())
      .post('/api/v1/seafarer/certificates')
      .set('Authorization', `Bearer ${seafarer2Token}`)
      .send({
        certTypeCode: 'PSCRB',
        certNumber: 'PSCRB-2026-001',
        issuingAuthority: 'Vinamarine',
        issueDate: '2025-01-01',
        expiryDate: '2030-01-01',
      });
    expect(createdCert.status).toBe(201);
    const certId = createdCert.body.id as string;

    await db
      .update(seafarerCertificates)
      .set({ verifyStatus: 'VERIFIED' })
      .where(eq(seafarerCertificates.id, certId));

    // Ensure seafarer2 has a talent row synced
    await db
      .insert(seafarerTalents)
      .values({
        userId: seafarer2Id,
        fullName: 'Seafarer Vault Two',
        rankCode: 'ABLE_SEAMAN',
        department: 'DECK',
        verifiedCertCodes: ['PSCRB'],
      })
      .onConflictDoUpdate({
        target: seafarerTalents.userId,
        set: { verifiedCertCodes: ['PSCRB'] },
      });

    // 2. Edit expiryDate via PUT /seafarer/certificates/:id -> verifyStatus resets to PENDING
    const editedRes = await request(app.getHttpServer())
      .put(`/api/v1/seafarer/certificates/${certId}`)
      .set('Authorization', `Bearer ${seafarer2Token}`)
      .send({
        certTypeCode: 'PSCRB',
        certNumber: 'PSCRB-2026-001',
        issuingAuthority: 'Vinamarine',
        issueDate: '2025-01-01',
        expiryDate: '2031-06-15',
      });
    expect(editedRes.status).toBe(200);
    expect(editedRes.body.verifyStatus).toBe('PENDING');

    const [talentAfterPut] = await db
      .select({ verifiedCertCodes: seafarerTalents.verifiedCertCodes })
      .from(seafarerTalents)
      .where(eq(seafarerTalents.userId, seafarer2Id))
      .limit(1);
    expect(talentAfterPut!.verifiedCertCodes).not.toContain('PSCRB');

    // 3. Re-verify in DB, then edit expiryDate via /seafarer/vault/sync -> also resets to PENDING
    await db
      .update(seafarerCertificates)
      .set({ verifyStatus: 'VERIFIED' })
      .where(eq(seafarerCertificates.id, certId));

    const syncEditRes = await request(app.getHttpServer())
      .post('/api/v1/seafarer/vault/sync')
      .set('Authorization', `Bearer ${seafarer2Token}`)
      .send({
        certificates: [
          {
            id: certId,
            certTypeCode: 'PSCRB',
            certNumber: 'PSCRB-2026-001',
            expiryDate: '2032-12-31',
          },
        ],
        seaServices: [],
      });
    expect(syncEditRes.status).toBe(200);
    const updatedFromSync = syncEditRes.body.certificates.find(
      (c: { id: string }) => c.id === certId,
    );
    expect(updatedFromSync.verifyStatus).toBe('PENDING');

    // 4. Reject path traversal filename on presign-upload with 400
    const traversalRes = await request(app.getHttpServer())
      .post('/api/v1/storage/presign-upload')
      .set('Authorization', `Bearer ${seafarer2Token}`)
      .send({
        folder: 'certificates',
        fileName: '../../etc/passwd.pdf',
        contentType: 'application/pdf',
        fileSizeBytes: 1024,
      });
    expect(traversalRes.status).toBe(400);
  });
});
