import { Global, INestApplication, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import express from 'express';
import helmet from 'helmet';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  buildFamilyVoyageCardText,
  buildShoreLeaveDocumentChecklist,
  calculateQualificationMatch,
  computeOfferVersionDiff,
  createBlankCvDocument,
  evaluateThreeTapQuickMatch,
  formatZaloJobShareCard,
  parseZaloRecruitmentShorthand,
} from '@crewlink/maritime-constants';
import { AdminModule } from '../src/admin/admin.module';
import { AuthModule } from '../src/auth/auth.module';
import { ChatModule } from '../src/chat/chat.module';
import { ErrorTrackerExceptionFilter } from '../src/common/filters/error-tracker.filter';
import { ErrorTrackerService } from '../src/common/services/error-tracker.service';
import { DatabaseModule, DRIZZLE_DB, DrizzleDatabase } from '../src/database/database.module';
import { companyMembers } from '../src/database/schema';
import { InfraModule } from '../src/infra/infra.module';
import { MarketplaceModule } from '../src/marketplace/marketplace.module';
import { MasterDataModule } from '../src/master-data/master-data.module';
import { NotificationsModule } from '../src/notifications/notifications.module';
import { ReviewsModule } from '../src/reviews/reviews.module';
import { StorageModule } from '../src/storage/storage.module';
import { SystemModule } from '../src/system/system.module';
import { VaultModule } from '../src/vault/vault.module';
import { WorkersModule } from '../src/workers/workers.module';

@Global()
@Module({
  providers: [Reflector],
  exports: [Reflector],
})
class TestReflectorModule {}

describe('M6 Product Strategy Upgrades (Đợt 1 + Đợt 2 + Đợt 3)', () => {
  let app: INestApplication;
  let db: DrizzleDatabase;

  let adminToken: string;
  let employerToken: string;
  let employerCompanyId: string;
  let seafarerToken: string;
  let seafarerUserId: string;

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

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'admin@crewlink.vn', password: 'Admin@123456' });
    adminToken = adminLogin.body.accessToken;

    const empReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'M6 Crewing Operations Lead',
        email: 'm6.employer@crewlink.vn',
        phone: '0909111333',
        password: 'Password123!',
        role: 'EMPLOYER',
        companyName: 'M6 Pacific Crewing Co',
        companyType: 'MANNING_AGENCY',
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
        fullName: 'Le Minh Khoa M6',
        email: 'm6.seafarer@crewlink.vn',
        phone: '0909444555',
        password: 'Password123!',
        role: 'SEAFARER',
      });
    seafarerToken = sfReg.body.accessToken;
    seafarerUserId = sfReg.body.user.id;
  });

  afterAll(async () => {
    delete process.env.OCR_PROVIDER;
    await app?.close();
  });

  it('fixes all 4 domain discrepancies in calculateQualificationMatch (rank sea time, vessel type exp, relief window, generic CoC verification)', () => {
    const baseJob = {
      rankCode: 'CHIEF_OFFICER',
      vesselTypeCode: 'OIL_TANKER',
      minDwt: 20000,
      minEngineKw: 5000,
      minRankExperienceMonths: 12,
      minVesselTypeExperienceMonths: 12,
      requiredCertCodes: ['COC_DECK_MGMT_3000GT', 'STCW_BST', 'STCW_TANKER_ADVANCED'],
      estimatedSignOnDate: '2027-03-10',
      isUrgent: true,
    };

    // Candidate A only has ABLE_SEAMAN sea time on BULK_CARRIER, generic COC_STCW_OFFICER, and late availability
    const candidateLowerRank = calculateQualificationMatch(
      baseJob,
      {
        currentRankCode: 'CHIEF_OFFICER',
        isAvailable: true,
        readyToJoinDate: '2027-04-05', // 26 days after urgent sign-on
        certificates: [
          { certTypeCode: 'COC_STCW_OFFICER', expiryDate: null },
          { certTypeCode: 'STCW_BST', expiryDate: '2029-12-31' },
          { certTypeCode: 'STCW_TANKER_ADVANCED', expiryDate: '2029-12-31' },
        ],
        seaServices: [
          {
            rankCode: 'ABLE_SEAMAN',
            vesselTypeCode: 'BULK_CARRIER',
            dwt: 28000,
            engineKw: 6500,
            monthsServed: 24,
          },
        ],
      },
      new Date('2027-02-01T00:00:00Z'),
    );

    // ABLE_SEAMAN months must NOT count toward CHIEF_OFFICER rank experience
    expect(candidateLowerRank.rankExperienceMonths).toBe(0);
    expect(candidateLowerRank.vesselTypeExperienceMonths).toBe(0);
    expect(candidateLowerRank.experienceScore).toBe(0);
    // Generic COC_STCW_OFFICER must be flagged in needsVerificationCertCodes rather than hard missing
    expect(candidateLowerRank.needsVerificationCertCodes).toContain('COC_DECK_MGMT_3000GT');
    expect(candidateLowerRank.missingOrExpiredCertCodes).not.toContain('COC_DECK_MGMT_3000GT');
    // Urgent relief window miss reduces availabilityScore below full 10
    expect(candidateLowerRank.availabilityScore).toBeLessThan(10);

    // Candidate B has actual CHIEF_OFFICER time on OIL_TANKER, exact CoC, and timely readiness
    const candidateQualified = calculateQualificationMatch(
      baseJob,
      {
        currentRankCode: 'CHIEF_OFFICER',
        isAvailable: true,
        readyToJoinDate: '2027-03-08',
        certificates: [
          { certTypeCode: 'COC_DECK_MGMT_3000GT', expiryDate: null },
          { certTypeCode: 'STCW_BST', expiryDate: '2029-12-31' },
          { certTypeCode: 'STCW_TANKER_ADVANCED', expiryDate: '2029-12-31' },
        ],
        seaServices: [
          {
            rankCode: 'CHIEF_OFFICER',
            vesselTypeCode: 'OIL_TANKER',
            dwt: 45000,
            engineKw: 8800,
            monthsServed: 18,
          },
        ],
      },
      new Date('2027-02-01T00:00:00Z'),
    );

    expect(candidateQualified.rankExperienceMonths).toBe(18);
    expect(candidateQualified.vesselTypeExperienceMonths).toBe(18);
    expect(candidateQualified.experienceScore).toBe(20);
    expect(candidateQualified.availabilityScore).toBe(10);
    expect(candidateQualified.totalScore).toBe(100);
  });

  it('parses Zalo recruitment shorthand, formats Zalo share cards, evaluates 3-tap match, builds Family Card (salary hidden by default), diffs Offers, and builds Shore-Leave checklist', () => {
    const parsed = parseZaloRecruitmentShorthand(
      'Cần gấp 01 ĐP + 01 M2 tàu hàng rời 28k DWT tuyến ĐNÁ, lương 4200 USD, ăn 11$/ngày trả tiền mặt, nhận tàu Hải Phòng 20/06, HĐ 6+-1 tháng, nhận SQ mới nâng bằng',
    );
    expect(parsed.positions.map((p) => p.rankCode)).toEqual([
      'CHIEF_OFFICER',
      'SECOND_ENGINEER',
    ]);
    expect(parsed.vesselTypeCode).toBe('BULK_CARRIER');
    expect(parsed.joiningPortCode).toBe('VN_HPH');
    expect(parsed.salaryMin).toBe(4200);
    expect(parsed.currency).toBe('USD');
    expect(parsed.victuallingMode).toBe('CASH_ALLOWANCE');
    expect(parsed.isUrgent).toBe(true);
    expect(parsed.acceptsFirstInRank).toBe(true);

    const activeCard = formatZaloJobShareCard({
      id: 'demo-123',
      rankCode: 'CHIEF_OFFICER',
      vesselTypeCode: 'BULK_CARRIER',
      companyName: 'M6 Pacific Crewing Co',
      isVerifiedCompany: true,
      dwt: 28000,
      salaryMin: 4200,
      currency: 'USD',
      victuallingAllowanceText: '11 USD/ngày',
      victuallingMode: 'CASH_ALLOWANCE',
      joiningPortCode: 'VN_HPH',
      estimatedSignOnDate: '2027-06-20',
      contractMonths: 6,
      status: 'ACTIVE',
      webBaseUrl: 'https://crewlink.vn',
    });
    expect(activeCard.shareText).toContain('ĐANG CÒN TUYỂN');
    expect(activeCard.shareText).toContain('Phụ cấp ăn tiền mặt');
    expect(activeCard.lightWebUrl).toBe('https://crewlink.vn/jobs/demo-123');

    const threeTapCadet = evaluateThreeTapQuickMatch(
      {
        rankSelection: 'CADET_NEW',
        vesselTypeCode: 'BULK_CARRIER',
        availableFromDate: '2027-05-01',
      },
      {
        rankCode: 'THIRD_OFFICER',
        vesselTypeCode: 'BULK_CARRIER',
        estimatedSignOnDate: '2027-05-15',
        acceptsCadet: true,
      },
    );
    expect(threeTapCadet.matchesHardRankFilter).toBe(true);
    expect(threeTapCadet.priorityScore).toBeGreaterThanOrEqual(80);

    const familyHiddenSalary = buildFamilyVoyageCardText({
      seafarerName: 'Lê Minh Khoa',
      vesselName: 'MV PACIFIC HORIZON',
      vesselTypeCode: 'BULK_CARRIER',
      routeLabelVi: 'Tuyến Đông Nam Á',
      joiningDate: '2027-06-20',
      joiningPortCode: 'VN_HPH',
      contractMonths: 6,
      companyName: 'M6 Pacific Crewing Co',
      agreedSalary: 4200,
      currency: 'USD',
      includeSalaryInfo: false,
    });
    expect(familyHiddenSalary).toContain('MV PACIFIC HORIZON');
    expect(familyHiddenSalary).not.toContain('4,200');

    const familyWithSalary = buildFamilyVoyageCardText({
      seafarerName: 'Lê Minh Khoa',
      vesselName: 'MV PACIFIC HORIZON',
      vesselTypeCode: 'BULK_CARRIER',
      joiningDate: '2027-06-20',
      companyName: 'M6 Pacific Crewing Co',
      agreedSalary: 4200,
      currency: 'USD',
      includeSalaryInfo: true,
    });
    expect(familyWithSalary).toContain('4,200');

    const diffs = computeOfferVersionDiff(
      {
        versionNumber: 1,
        agreedSalary: 4000,
        currency: 'USD',
        victuallingAllowance: '10 USD/ngày',
        joiningPortCode: 'VN_HPH',
        expectedFlightDate: '2027-06-20',
        vesselDisclosedName: 'MV PACIFIC HORIZON',
        vesselDisclosedImoOrVr: 'IMO 9481235',
      },
      {
        versionNumber: 2,
        agreedSalary: 4300,
        currency: 'USD',
        victuallingAllowance: '12 USD/ngày',
        joiningPortCode: 'SG_SIN',
        expectedFlightDate: '2027-06-25',
        vesselDisclosedName: 'MV PACIFIC HORIZON',
        vesselDisclosedImoOrVr: 'IMO 9481235',
      },
    );
    expect(diffs.map((d) => d.field)).toEqual([
      'agreedSalary',
      'victuallingAllowance',
      'joiningPortCode',
      'expectedFlightDate',
    ]);

    const checklist = buildShoreLeaveDocumentChecklist({
      certificates: [
        {
          id: 'c-expired',
          certTypeCode: 'MEDICAL_CERT',
          certNumber: 'MED-01',
          expiryDate: '2026-01-01',
        },
        {
          id: 'c-soon',
          certTypeCode: 'STCW_BST',
          certNumber: 'BST-02',
          expiryDate: '2027-02-15',
        },
        {
          id: 'c-mid',
          certTypeCode: 'GMDSS_GOC',
          certNumber: 'GOC-03',
          expiryDate: '2027-06-15',
        },
      ],
      readyToJoinDate: '2027-02-01',
      plannedContractMonths: 6,
      referenceDate: new Date('2027-01-10T00:00:00Z'),
    });
    expect(checklist.map((c) => c.urgency)).toEqual([
      'EXPIRED',
      'EXPIRING_90D',
      'EXPIRES_MID_CONTRACT',
    ]);
  });

  it('supports acceptsCadet vs acceptsFirstInRank filters, victuallingMode, 1-tap confirm-hiring, Versioned Offer Diff, Mandatory Staged Vessel Disclosure, Voyage Sign-off -> CV sync, and Batch Certificate OCR Drafts', async () => {
    // 1. Publish hidden-vessel job with CASH_ALLOWANCE & acceptsFirstInRank=true, acceptsCadet=false
    const pubRes = await request(app.getHttpServer())
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        hideVesselName: true,
        rankCode: 'CHIEF_OFFICER',
        vesselTypeCode: 'BULK_CARRIER',
        routeScope: 'INTERNATIONAL',
        routeLabelVi: 'Tuyến Châu Á - Thái Bình Dương',
        salaryMin: 4200,
        salaryMax: 4500,
        currency: 'USD',
        victuallingAllowanceText: '12 USD/ngày',
        victuallingMode: 'CASH_ALLOWANCE',
        joiningPortCode: 'VN_HPH',
        workCountryCode: 'VN',
        estimatedSignOnDate: '2027-06-20',
        contractMonths: 6,
        minRankExperienceMonths: 0,
        acceptsCadet: false,
        acceptsFirstInRank: true,
        acceptsNewOrCadet: true,
        isUrgent: true,
        requiredCertCodes: ['STCW_BST'],
        descriptionVi:
          'Tuyển Đại phó tàu hàng rời Supramax, chấp nhận sĩ quan mới nâng bằng lần đầu giữ chức danh.',
      });
    expect(pubRes.status).toBe(201);
    const jobId = pubRes.body.id as string;
    expect(pubRes.body.victuallingMode).toBe('CASH_ALLOWANCE');
    expect(pubRes.body.acceptsCadet).toBe(false);
    expect(pubRes.body.acceptsFirstInRank).toBe(true);
    expect(pubRes.body.hideVesselName).toBe(true);

    // 2. Filter acceptsFirstInRankOnly vs acceptsCadetOnly
    const firstInRankSearch = await request(app.getHttpServer()).get(
      '/api/v1/jobs?acceptsFirstInRankOnly=true&limit=50',
    );
    expect(firstInRankSearch.status).toBe(200);
    expect(firstInRankSearch.body.items.some((j: { id: string }) => j.id === jobId)).toBe(true);

    const cadetOnlySearch = await request(app.getHttpServer()).get(
      '/api/v1/jobs?acceptsCadetOnly=true&limit=50',
    );
    expect(cadetOnlySearch.status).toBe(200);
    expect(cadetOnlySearch.body.items.some((j: { id: string }) => j.id === jobId)).toBe(false);

    // 3. 1-tap Confirm Still Hiring pulse
    const confirmRes = await request(app.getHttpServer())
      .post(`/api/v1/employer/jobs/${jobId}/confirm-hiring`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({});
    expect(confirmRes.status).toBe(200);
    expect(typeof confirmRes.body.lastHiringConfirmedAt).toBe('string');

    // 4. Seafarer saves a Default CV & applies to the job
    const initialCv = createBlankCvDocument({
      id: 'cv-m6-default',
      cvTitle: 'CV Đại phó Quốc tế',
      isDefaultForApply: true,
      fullName: 'Le Minh Khoa M6',
      rankCode: 'CHIEF_OFFICER',
    });
    const saveCvRes = await request(app.getHttpServer())
      .post('/api/v1/seafarer/cvs')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send(initialCv);
    expect([200, 201]).toContain(saveCvRes.status);

    const applyRes = await request(app.getHttpServer())
      .post(`/api/v1/jobs/${jobId}/apply`)
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        candidateName: 'Le Minh Khoa M6',
        candidateEmail: 'm6.seafarer@crewlink.vn',
        candidatePhone: '0909444555',
        currentRankCode: 'CHIEF_OFFICER',
        totalSeaMonths: 24,
        sharePrivateDocs: true,
      });
    expect(applyRes.status).toBe(201);
    const applicationId = applyRes.body.id as string;

    // 5. Mandatory Staged Vessel Disclosure: sending Offer on hidden-vessel job without vessel name/IMO must 400
    const missingDisclosureOffer = await request(app.getHttpServer())
      .post(`/api/v1/applications/${applicationId}/offer`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        agreedSalary: 4200,
        currency: 'USD',
        victuallingAllowance: '12 USD/ngày',
        joiningPortCode: 'VN_HPH',
        expectedFlightDate: '2027-06-18',
        contractMonths: 6,
      });
    expect(missingDisclosureOffer.status).toBe(400);

    // 6. Send Offer v1 WITH mandatory disclosed vessel name & IMO
    const offerV1Res = await request(app.getHttpServer())
      .post(`/api/v1/applications/${applicationId}/offer`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        agreedSalary: 4200,
        currency: 'USD',
        victuallingAllowance: '12 USD/ngày',
        joiningPortCode: 'VN_HPH',
        expectedFlightDate: '2027-06-18',
        contractMonths: 6,
        vesselDisclosedName: 'MV PACIFIC HORIZON',
        vesselDisclosedImoOrVr: 'IMO 9481235',
      });
    expect(offerV1Res.status).toBe(201);
    expect(offerV1Res.body.versionNumber).toBe(1);

    // 7. Send revised Offer v2 -> v1 becomes SUPERSEDED, v2 links previousOfferId
    const offerV2Res = await request(app.getHttpServer())
      .post(`/api/v1/applications/${applicationId}/offer`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        agreedSalary: 4450,
        currency: 'USD',
        victuallingAllowance: '13 USD/ngày',
        joiningPortCode: 'SG_SIN',
        expectedFlightDate: '2027-06-22',
        contractMonths: 6,
        vesselDisclosedName: 'MV PACIFIC HORIZON',
        vesselDisclosedImoOrVr: 'IMO 9481235',
      });
    expect(offerV2Res.status).toBe(201);
    expect(offerV2Res.body.versionNumber).toBe(2);
    expect(offerV2Res.body.previousOfferId).toBe(offerV1Res.body.id);

    const appDetailRes = await request(app.getHttpServer())
      .get(`/api/v1/applications/${applicationId}`)
      .set('Authorization', `Bearer ${seafarerToken}`);
    expect(appDetailRes.status).toBe(200);
    expect(appDetailRes.body.offer.versionNumber).toBe(2);
    expect(appDetailRes.body.offerHistory).toHaveLength(2);
    const supersededV1 = appDetailRes.body.offerHistory.find(
      (o: { id: string }) => o.id === offerV1Res.body.id,
    );
    expect(supersededV1.status).toBe('SUPERSEDED');
    expect(appDetailRes.body.offer.disclosedVessel?.name).toBe('MV PACIFIC HORIZON');
    expect(appDetailRes.body.offer.disclosedVessel?.imoOrVrNumber).toBe('IMO 9481235');

    // 8. Accept Offer v2 -> Sea Service log records REAL vessel name & IMO, profile transitions to ONBOARD
    const acceptRes = await request(app.getHttpServer())
      .patch(`/api/v1/offers/${offerV2Res.body.id}/respond`)
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({ action: 'ACCEPT' });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.application.stage).toBe('SIGNED_ON');

    const seaLogsRes = await request(app.getHttpServer())
      .get('/api/v1/seafarer/sea-services')
      .set('Authorization', `Bearer ${seafarerToken}`);
    expect(seaLogsRes.status).toBe(200);
    const createdLeg = seaLogsRes.body.find(
      (leg: { applicationId: string | null }) => leg.applicationId === applicationId,
    );
    expect(createdLeg).toBeDefined();
    expect(createdLeg.vesselName).toBe('MV PACIFIC HORIZON');
    expect(createdLeg.imoOrVrNumber).toBe('IMO 9481235');
    expect(createdLeg.endorsementStatus).toBe('ENDORSED');

    const onboardProfileRes = await request(app.getHttpServer())
      .get('/api/v1/seafarer/profile')
      .set('Authorization', `Bearer ${seafarerToken}`);
    expect(onboardProfileRes.body.seaStatus).toBe('ONBOARD');

    // 9. Complete Voyage Sign-Off -> transitions to SHORE_LEAVE and syncs completed voyage into Default CV
    const signOffRes = await request(app.getHttpServer())
      .post(`/api/v1/seafarer/voyages/${createdLeg.id}/sign-off`)
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        signOffDate: '2027-12-22',
        restDays: 25,
        syncToDefaultCv: true,
      });
    expect(signOffRes.status).toBe(200);
    expect(signOffRes.body.seaService.signOffDate).toBe('2027-12-22');
    expect(signOffRes.body.seaService.monthsServed).toBeGreaterThanOrEqual(5);
    expect(signOffRes.body.profile.seaStatus).toBe('SHORE_LEAVE');
    expect(signOffRes.body.syncedCvId).toBe('cv-m6-default');

    const cvsAfterSignOff = await request(app.getHttpServer())
      .get('/api/v1/seafarer/cvs')
      .set('Authorization', `Bearer ${seafarerToken}`);
    const defaultCv = cvsAfterSignOff.body.find(
      (c: { id: string }) => c.id === 'cv-m6-default',
    );
    expect(
      defaultCv.experiences.some(
        (e: { vesselOrCompany: string }) =>
          e.vesselOrCompany.includes('MV PACIFIC HORIZON'),
      ),
    ).toBe(true);

    // 10. Batch Certificate OCR Draft Queue (rejects cross-tenant key, accepts owned key + text hint)
    const crossTenantDraftRes = await request(app.getHttpServer())
      .post('/api/v1/seafarer/certificates/ocr-draft')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        items: [
          {
            draftId: 'draft-cross-tenant',
            fileName: 'other_user_scan.pdf',
            privateFileKey: 'certificates/other_user/mock_key.pdf',
          },
        ],
      });
    expect(crossTenantDraftRes.status).toBe(403);

    const ocrDraftRes = await request(app.getHttpServer())
      .post('/api/v1/seafarer/certificates/ocr-draft')
      .set('Authorization', `Bearer ${seafarerToken}`)
      .send({
        items: [
          {
            draftId: 'draft-goc-1',
            fileName: 'gmdss_goc_scan.jpg',
            fileSizeBytes: 1_450_000,
            rawTextHint: 'GMDSS GOC Certificate No: VN-GOC-2026-778 Expiry: 2031-08-15',
          },
          {
            draftId: 'draft-no-hint-2',
            fileName: 'medical_scan.pdf',
            fileSizeBytes: 820_000,
            privateFileKey: `certificates/${seafarerUserId}/medical_scan.pdf`,
          },
        ],
      });
    expect(ocrDraftRes.status).toBe(200);
    expect(ocrDraftRes.body.items).toHaveLength(2);
    const gocDraft = ocrDraftRes.body.items[0];
    expect(gocDraft.requiresManualReview).toBe(true);
    expect(gocDraft.suggestedCertTypeCode).toBe('STCW_GMDSS');
    expect(gocDraft.suggestedCertNumber).toContain('VN-GOC-2026-778');
    expect(gocDraft.suggestedExpiryDate).toBe('2031-08-15');
    expect(ocrDraftRes.body.items[1].requiresManualReview).toBe(true);
  });
});
