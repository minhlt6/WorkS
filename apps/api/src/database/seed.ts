import * as bcrypt from 'bcryptjs';
import { createHash } from 'crypto';
import { inArray, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import {
  buildCvFromTalentDto,
  CERTIFICATE_TYPES,
  createCvDocumentFromLayoutOption,
  MARITIME_PORTS,
  MARITIME_RANKS,
  VESSEL_TYPES,
} from '@crewlink/maritime-constants';
import {
  buildInitialApplications,
  buildInitialJobs,
  INITIAL_COMPANIES,
  INITIAL_TALENTS,
  INITIAL_VESSELS,
} from '../marketplace/marketplace.seed-data';
import type { DrizzleDatabase } from './database.module';
import * as schema from './schema';
import {
  appVersionPolicies,
  applications,
  companies,
  companyMembers,
  jobPosts,
  jobRequiredCerts,
  masterCertificateTypes,
  masterPorts,
  masterRanks,
  masterVesselTypes,
  quotaLedgers,
  seaServiceLogs,
  seafarerCertificates,
  seafarerCvs,
  seafarerProfiles,
  seafarerTalents,
  users,
  vessels,
} from './schema';

export function deterministicUuid(seedKey: string): string {
  const hash = createHash('sha256').update(`crewlink-vn:${seedKey}`).digest();
  const bytes = Buffer.from(hash.subarray(0, 16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function futureDateIso(monthsAhead: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + monthsAhead);
  return d.toISOString().slice(0, 10);
}

export async function seedDatabase(db: DrizzleDatabase): Promise<void> {
  // 1. Master Data batch upserts (idempotent & updates expanded catalog labels)
  if (MARITIME_RANKS.length > 0) {
    await db
      .insert(masterRanks)
      .values(
        MARITIME_RANKS.map((r) => ({
          code: r.code,
          department: r.department,
          nameVi: r.nameVi,
          nameEn: r.nameEn,
          shortCode: r.shortCode,
          isOfficer: r.isOfficer,
          seniorityOrder: r.seniorityOrder,
          applicableRoute: r.applicableRoute,
        })),
      )
      .onConflictDoUpdate({
        target: masterRanks.code,
        set: {
          department: sql`excluded.department`,
          nameVi: sql`excluded.name_vi`,
          nameEn: sql`excluded.name_en`,
          shortCode: sql`excluded.short_code`,
          isOfficer: sql`excluded.is_officer`,
          seniorityOrder: sql`excluded.seniority_order`,
          applicableRoute: sql`excluded.applicable_route`,
        },
      });
  }

  if (VESSEL_TYPES.length > 0) {
    await db
      .insert(masterVesselTypes)
      .values(
        VESSEL_TYPES.map((v) => ({
          code: v.code,
          nameVi: v.nameVi,
          nameEn: v.nameEn,
          requiresTankerEndorsement: v.requiresTankerEndorsement,
          typicalRoute: v.typicalRoute,
        })),
      )
      .onConflictDoUpdate({
        target: masterVesselTypes.code,
        set: {
          nameVi: sql`excluded.name_vi`,
          nameEn: sql`excluded.name_en`,
          requiresTankerEndorsement: sql`excluded.requires_tanker_endorsement`,
          typicalRoute: sql`excluded.typical_route`,
        },
      });
  }

  if (CERTIFICATE_TYPES.length > 0) {
    await db
      .insert(masterCertificateTypes)
      .values(
        CERTIFICATE_TYPES.map((c) => ({
          code: c.code,
          category: c.category,
          nameVi: c.nameVi,
          nameEn: c.nameEn,
          stcwRef: c.stcwRef ?? null,
          applicableRoute: c.applicableRoute,
          hasExpiry: c.hasExpiry,
        })),
      )
      .onConflictDoUpdate({
        target: masterCertificateTypes.code,
        set: {
          category: sql`excluded.category`,
          nameVi: sql`excluded.name_vi`,
          nameEn: sql`excluded.name_en`,
          stcwRef: sql`excluded.stcw_ref`,
          applicableRoute: sql`excluded.applicable_route`,
          hasExpiry: sql`excluded.has_expiry`,
        },
      });
  }

  if (MARITIME_PORTS.length > 0) {
    await db
      .insert(masterPorts)
      .values(
        MARITIME_PORTS.map((p) => ({
          code: p.code,
          nameVi: p.nameVi,
          nameEn: p.nameEn,
          countryCode: p.countryCode,
          isDomesticVn: p.isDomesticVn,
          isActive: true,
        })),
      )
      .onConflictDoNothing();
  }

  // 2. App Version & OTA policies
  await db
    .insert(appVersionPolicies)
    .values([
      {
        platform: 'android',
        minNativeVersion: '1.0.0',
        latestNativeVersion: '1.0.0',
        otaChannel: 'production',
        releaseNotesVi: 'Phiên bản khởi tạo CrewLink VN hỗ trợ cập nhật OTA không cần tải lại.',
      },
      {
        platform: 'ios',
        minNativeVersion: '1.0.0',
        latestNativeVersion: '1.0.0',
        otaChannel: 'production',
        releaseNotesVi: 'Phiên bản khởi tạo CrewLink VN hỗ trợ cập nhật OTA không cần tải lại.',
      },
    ])
    .onConflictDoNothing();

  // 3. Seeded Users (ADMIN, EMPLOYER, SEAFARER + all INITIAL_TALENTS users)
  const adminId = deterministicUuid('user:admin@crewlink.vn');
  const employerId = deterministicUuid('user:crewing@donghaishipping.vn');
  const seafarerId = deterministicUuid('user:seafarer@crewlink.vn');
  const demoApplicantId = deterministicUuid('user:quan.chiefofficer@crewlink.vn');

  const talentUserMeta = INITIAL_TALENTS.map((talent, idx) => {
    if (talent.id === 'tal-01') {
      return {
        talent,
        userId: demoApplicantId,
        email: 'quan.chiefofficer@crewlink.vn',
        phone: '0912888999',
        defaultCvId: 'cv-demo-quan-01',
      };
    }
    const email = `talent.${talent.id}@crewlink.vn`;
    return {
      talent,
      userId: deterministicUuid(`user:${email}`),
      email,
      phone: `09130000${String(idx + 1).padStart(2, '0')}`,
      defaultCvId: `talent-cv-${talent.id}`,
    };
  });

  const seededEmails = [
    'admin@crewlink.vn',
    'crewing@donghaishipping.vn',
    'seafarer@crewlink.vn',
    ...talentUserMeta.map((m) => m.email),
  ];

  const existingUsers = await db
    .select({ email: users.email })
    .from(users)
    .where(inArray(users.email, seededEmails));
  const existingEmailSet = new Set(existingUsers.map((u) => u.email.toLowerCase()));

  if (existingEmailSet.size < seededEmails.length) {
    const needsAdmin = !existingEmailSet.has('admin@crewlink.vn');
    const needsEmployer = !existingEmailSet.has('crewing@donghaishipping.vn');
    const needsAnySeafarer =
      !existingEmailSet.has('seafarer@crewlink.vn') ||
      talentUserMeta.some((m) => !existingEmailSet.has(m.email.toLowerCase()));

    const [adminHash, employerHash, seafarerHash] = await Promise.all([
      needsAdmin ? bcrypt.hash('Admin@123456', 10) : Promise.resolve(''),
      needsEmployer ? bcrypt.hash('Employer@123456', 10) : Promise.resolve(''),
      needsAnySeafarer ? bcrypt.hash('Seafarer@123456', 10) : Promise.resolve(''),
    ]);

    const userRows: (typeof users.$inferInsert)[] = [];
    if (needsAdmin) {
      userRows.push({
        id: adminId,
        fullName: 'Quản trị viên CrewLink VN',
        email: 'admin@crewlink.vn',
        phone: '0901000001',
        passwordHash: adminHash,
        role: 'ADMIN',
        status: 'ACTIVE',
        emailVerified: true,
      });
    }
    if (needsEmployer) {
      userRows.push({
        id: employerId,
        fullName: 'Phòng Thuyền viên Đông Hải Shipping',
        email: 'crewing@donghaishipping.vn',
        phone: '0902000002',
        passwordHash: employerHash,
        role: 'EMPLOYER',
        status: 'ACTIVE',
        emailVerified: true,
      });
    }
    if (!existingEmailSet.has('seafarer@crewlink.vn')) {
      userRows.push({
        id: seafarerId,
        fullName: 'Nguyễn Văn Biển',
        email: 'seafarer@crewlink.vn',
        phone: '0903000003',
        passwordHash: seafarerHash,
        role: 'SEAFARER',
        status: 'ACTIVE',
        emailVerified: true,
      });
    }
    for (const meta of talentUserMeta) {
      if (!existingEmailSet.has(meta.email.toLowerCase())) {
        userRows.push({
          id: meta.userId,
          fullName: meta.talent.fullName,
          email: meta.email,
          phone: meta.phone,
          passwordHash: seafarerHash,
          role: 'SEAFARER',
          status: 'ACTIVE',
          emailVerified: true,
        });
      }
    }

    if (userRows.length > 0) {
      await db.insert(users).values(userRows).onConflictDoNothing();
    }
  }

  // 4. Seafarer Profiles, Certificates, Sea Service Logs & Default CVs
  const profileRows: (typeof seafarerProfiles.$inferInsert)[] = [
    {
      userId: seafarerId,
      dateOfBirth: '1993-05-20',
      homeCityVi: 'Hải Phòng',
      nearestPortCode: 'VN_HPH',
      seamanBookNumber: 'VN-HP-2026003',
      passportNumber: 'P-VN-9026003',
      currentRankCode: 'CHIEF_OFFICER',
      certificateGradeVi: 'GCNKNCM Sĩ quan Quản lý Boong >= 3,000 GT (STCW II/2)',
      englishLevelVi: 'Marlins 82% • Giao tiếp Hàng hải & PSC tốt',
      isAvailable: true,
      readyToJoinDate: '2027-01-03',
      totalSeaMonths: 36,
      preferredRoute: 'INTERNATIONAL',
      preferredVesselTypes: ['BULK_CARRIER', 'GENERAL_CARGO'],
      preferredCountries: ['VN', 'SG', 'JP', 'KR'],
      expectedSalaryMin: 6800,
      expectedCurrency: 'USD',
      bio: 'Đại phó có 36 tháng kinh nghiệm đi biển trên đội tàu Bulk Carrier & General Cargo tuyến Đông Bắc Á, thành thạo lập Stowage Plan, ECDIS và kiểm tra PSC/ISM.',
      defaultCoverNote:
        'Tôi đã sẵn sàng nhập tàu theo kế hoạch của quý công ty với đầy đủ chứng chỉ STCW còn hạn.',
    },
    ...talentUserMeta.map((meta, idx) => {
      const t = meta.talent;
      const numSuffix = String(2023418 + idx * 103);
      return {
        userId: meta.userId,
        dateOfBirth: idx === 0 ? '1991-09-12' : `199${(idx % 6) + 1}-0${(idx % 8) + 1}-15`,
        homeCityVi: t.homeCityVi,
        nearestPortCode: t.homeCityVi.includes('Hồ Chí Minh') || t.homeCityVi.includes('Vũng Tàu') ? 'VN_SGN' : 'VN_HPH',
        seamanBookNumber: `VN-HP-${numSuffix}`,
        passportNumber: `P-VN-88${numSuffix.slice(-5)}`,
        currentRankCode: t.rankCode,
        certificateGradeVi: t.certificateGradeVi,
        englishLevelVi: t.englishLevelVi,
        isAvailable: t.isAvailable,
        readyToJoinDate: t.readyToJoinDate,
        totalSeaMonths: t.totalSeaMonths,
        preferredRoute: t.preferredRoute,
        preferredVesselTypes: t.preferredVesselTypes,
        preferredCountries: t.preferredCountries,
        expectedSalaryMin: t.expectedSalaryMin,
        expectedCurrency: t.expectedCurrency,
        bio:
          idx === 0
            ? 'Đại phó có 46 tháng đi biển tàu Bulk Carrier & General Cargo tuyến Đông Bắc Á, thành thạo Stowage Plan và làm việc với PSC.'
            : `${t.certificateGradeVi} với ${t.totalSeaMonths} tháng kinh nghiệm đi biển thực tế (${t.englishLevelVi}).`,
      };
    }),
  ];

  await db.insert(seafarerProfiles).values(profileRows).onConflictDoNothing();

  const certRowsToInsert: (typeof seafarerCertificates.$inferInsert)[] = [
    {
      id: deterministicUuid('seafarer-cert:seafarer:SEAMAN_BOOK'),
      seafarerId,
      certTypeCode: 'SEAMAN_BOOK',
      certNumber: 'VN-HP-2026003',
      issuingAuthority: 'Cục Hàng hải Việt Nam',
      issueDate: '2022-04-15',
      expiryDate: '2029-04-15',
      verifyStatus: 'VERIFIED',
      verifiedByAdminId: adminId,
    },
    {
      id: deterministicUuid('seafarer-cert:seafarer:PASSPORT'),
      seafarerId,
      certTypeCode: 'PASSPORT',
      certNumber: 'P-VN-9026003',
      issuingAuthority: 'Cục Quản lý XNC Việt Nam',
      issueDate: '2021-06-10',
      expiryDate: '2031-06-10',
      verifyStatus: 'VERIFIED',
      verifiedByAdminId: adminId,
    },
    {
      id: deterministicUuid('seafarer-cert:seafarer:COC_STCW_OFFICER'),
      seafarerId,
      certTypeCode: 'COC_STCW_OFFICER',
      certNumber: 'COC-II2-2025-881',
      issuingAuthority: 'Cục Hàng hải Việt Nam',
      issueDate: '2024-02-01',
      expiryDate: '2029-02-01',
      verifyStatus: 'VERIFIED',
      verifiedByAdminId: adminId,
    },
    {
      id: deterministicUuid('seafarer-cert:seafarer:STCW_BST'),
      seafarerId,
      certTypeCode: 'STCW_BST',
      certNumber: 'BST-2023-4410',
      issuingAuthority: 'Trung tâm Huấn luyện Hàng hải VMU',
      issueDate: '2023-08-12',
      expiryDate: '2028-08-12',
      verifyStatus: 'VERIFIED',
      verifiedByAdminId: adminId,
    },
    {
      id: deterministicUuid('seafarer-cert:seafarer:STCW_AFF'),
      seafarerId,
      certTypeCode: 'STCW_AFF',
      certNumber: 'AFF-2023-4411',
      issuingAuthority: 'Trung tâm Huấn luyện Hàng hải VMU',
      issueDate: '2023-08-12',
      expiryDate: '2028-08-12',
      verifyStatus: 'VERIFIED',
      verifiedByAdminId: adminId,
    },
    {
      id: deterministicUuid('seafarer-cert:seafarer:STCW_ECDIS'),
      seafarerId,
      certTypeCode: 'STCW_ECDIS',
      certNumber: 'ECDIS-2022-9102',
      issuingAuthority: 'Trung tâm Huấn luyện Hàng hải VMU',
      issueDate: '2022-11-05',
      expiryDate: null,
      verifyStatus: 'VERIFIED',
      verifiedByAdminId: adminId,
    },
    {
      id: deterministicUuid('seafarer-cert:seafarer:MEDICAL_FITNESS_MLC'),
      seafarerId,
      certTypeCode: 'MEDICAL_FITNESS_MLC',
      certNumber: 'MLC-2026-0712',
      issuingAuthority: 'Bệnh viện Giao thông Vận tải Hải Phòng',
      issueDate: '2026-06-01',
      expiryDate: '2028-06-01',
      verifyStatus: 'VERIFIED',
      verifiedByAdminId: adminId,
    },
  ];

  for (const meta of talentUserMeta) {
    meta.talent.verifiedCertCodes.forEach((certCode, cIdx) => {
      const certMeta = CERTIFICATE_TYPES.find((c) => c.code === certCode);
      certRowsToInsert.push({
        id: deterministicUuid(`seafarer-cert:${meta.talent.id}:${certCode}`),
        seafarerId: meta.userId,
        certTypeCode: certCode,
        certNumber: `${certCode.replace(/_/g, '-').slice(0, 10)}-${meta.talent.id.toUpperCase()}-${cIdx + 1}`,
        issuingAuthority: 'Cục Hàng hải Việt Nam / Trung tâm HL STCW',
        issueDate: '2024-01-15',
        expiryDate: certMeta?.hasExpiry === false ? null : futureDateIso(24 + cIdx * 3),
        verifyStatus: 'VERIFIED',
        verifiedByAdminId: adminId,
      });
    });
  }

  await db.insert(seafarerCertificates).values(certRowsToInsert).onConflictDoNothing();

  const seaServiceRowsToInsert: (typeof seaServiceLogs.$inferInsert)[] = [
    {
      id: deterministicUuid('sea-log:seafarer:1'),
      seafarerId,
      vesselName: 'MV PACIFIC PRIDE',
      vesselTypeCode: 'BULK_CARRIER',
      imoOrVrNumber: 'IMO 9487123',
      flagState: 'Panama',
      dwt: 35200,
      grt: 22100,
      engineKw: 6500,
      mainEngineMake: 'MAN B&W 6S46MC',
      rankCode: 'CHIEF_OFFICER',
      companyName: 'Đông Hải Shipping',
      signOnDate: '2025-03-01',
      signOffDate: '2026-01-15',
      monthsServed: 10,
      endorsementStatus: 'ENDORSED',
    },
    {
      id: deterministicUuid('sea-log:seafarer:2'),
      seafarerId,
      vesselName: 'MV EASTERN GLORY',
      vesselTypeCode: 'BULK_CARRIER',
      imoOrVrNumber: 'IMO 9390112',
      flagState: 'Singapore',
      dwt: 31800,
      grt: 19800,
      engineKw: 6100,
      mainEngineMake: 'MAN B&W 6S42MC',
      rankCode: 'CHIEF_OFFICER',
      companyName: 'Pacific Marine Manning',
      signOnDate: '2024-02-01',
      signOffDate: '2024-12-01',
      monthsServed: 10,
      endorsementStatus: 'ENDORSED',
    },
    ...talentUserMeta.map((meta, idx) => ({
      id: deterministicUuid(`sea-log:${meta.talent.id}:1`),
      seafarerId: meta.userId,
      vesselName: meta.talent.department === 'ENGINE' ? `MT PACIFIC STAR ${idx + 1}` : `MV ASIA HORIZON ${idx + 1}`,
      vesselTypeCode: meta.talent.preferredVesselTypes[0] ?? 'BULK_CARRIER',
      imoOrVrNumber: `IMO 958${1200 + idx}`,
      flagState: 'Singapore',
      dwt: 34000,
      grt: 21500,
      engineKw: 6400,
      mainEngineMake: 'MAN B&W 6S46MC',
      rankCode: meta.talent.rankCode,
      companyName: 'Pacific Marine Manning',
      signOnDate: '2024-06-01',
      signOffDate: '2025-12-01',
      monthsServed: Math.min(18, Math.max(6, meta.talent.totalSeaMonths)),
      endorsementStatus: 'ENDORSED',
    })),
  ];

  await db.insert(seaServiceLogs).values(seaServiceRowsToInsert).onConflictDoNothing();

  // Default Seafarer CVs for seafarer@crewlink.vn + all INITIAL_TALENTS
  const bienDefaultCv = createCvDocumentFromLayoutOption('preset-topcv-deck', {
    id: 'cv-demo-bien-01',
    cvTitle: 'CV Đại phó Tàu Bulk Quốc tế — Nguyễn Văn Biển',
    isDefaultForApply: true,
    layoutStyle: 'topcv-modern-split',
    themeColor: 'TOPCV_GREEN',
    rankCode: 'CHIEF_OFFICER',
    certificateGradeText: 'GCNKNCM Sĩ quan Quản lý Boong >= 3,000 GT (STCW II/2)',
    fullName: 'Nguyễn Văn Biển',
    phone: '0903000003',
    email: 'seafarer@crewlink.vn',
    addressText: 'Hải Phòng, Việt Nam',
    seamanBookNumber: 'VN-HP-2026003',
    passportNumber: 'P-VN-9026003',
    readyToJoinDate: '2027-01-03',
    expectedSalaryMin: 6800,
    expectedCurrency: 'USD',
    summaryText:
      'Đại phó có 36 tháng kinh nghiệm đi biển trên đội tàu Bulk Carrier & General Cargo tuyến Đông Bắc Á, thành thạo lập Stowage Plan, ECDIS và kiểm tra PSC/ISM.',
  });

  const cvRowsToInsert: (typeof seafarerCvs.$inferInsert)[] = [
    {
      id: bienDefaultCv.id,
      seafarerId,
      cvTitle: bienDefaultCv.cvTitle,
      isDefaultForApply: true,
      layoutStyle: bienDefaultCv.layoutStyle,
      themeColor: bienDefaultCv.themeColor,
      cvDataJson: bienDefaultCv,
    },
    ...talentUserMeta.map((meta, idx) => {
      const built = buildCvFromTalentDto(meta.talent);
      const cvDoc =
        meta.talent.id === 'tal-01'
          ? createCvDocumentFromLayoutOption('preset-topcv-deck', {
              id: meta.defaultCvId,
              cvTitle: 'CV Đại phó Tàu Bulk Quốc tế — Trần Minh Quân',
              isDefaultForApply: true,
              layoutStyle: 'topcv-modern-split',
              themeColor: 'TOPCV_GREEN',
              rankCode: 'CHIEF_OFFICER',
              certificateGradeText: meta.talent.certificateGradeVi,
              fullName: meta.talent.fullName,
              phone: meta.phone,
              email: meta.email,
              addressText: meta.talent.homeCityVi,
              seamanBookNumber: 'VN-HP-2023418',
              passportNumber: 'P-VN-8823418',
              readyToJoinDate: meta.talent.readyToJoinDate,
              expectedSalaryMin: meta.talent.expectedSalaryMin,
              expectedCurrency: meta.talent.expectedCurrency,
              summaryText:
                'Đại phó có 46 tháng đi biển tàu Bulk Carrier & General Cargo tuyến Đông Bắc Á, thành thạo Stowage Plan và làm việc với PSC.',
            })
          : {
              ...built,
              id: meta.defaultCvId,
              isDefaultForApply: true,
              phone: meta.phone,
              email: meta.email,
              seamanBookNumber: `VN-HP-${2023418 + idx * 103}`,
              passportNumber: `P-VN-88${String(2023418 + idx * 103).slice(-5)}`,
            };
      return {
        id: cvDoc.id,
        seafarerId: meta.userId,
        cvTitle: cvDoc.cvTitle,
        isDefaultForApply: true,
        layoutStyle: cvDoc.layoutStyle,
        themeColor: cvDoc.themeColor,
        cvDataJson: cvDoc,
      };
    }),
  ];

  await db.insert(seafarerCvs).values(cvRowsToInsert).onConflictDoNothing();

  // 5. Companies, Company Membership (crewing@donghaishipping.vn -> comp-donghai) & Quota Ledgers
  const companyIdMap = new Map<string, string>();
  const companyRows = INITIAL_COMPANIES.map((c) => {
    const uuid = deterministicUuid(`company:${c.id}`);
    companyIdMap.set(c.id, uuid);
    return {
      id: uuid,
      name: c.name,
      shortCode: c.shortCode,
      companyType: c.companyType,
      taxCode: c.taxCode,
      locationVi: c.locationVi,
      rating: c.rating,
      contactEmail: c.id === 'comp-donghai' ? 'crewing@donghaishipping.vn' : null,
      contactPhone: c.contactZalo ?? null,
      contactPhoneMasked: c.contactPhoneMasked,
      contactZalo: c.contactZalo ?? null,
      address: c.locationVi,
      description: c.description ?? null,
      websiteUrl: c.websiteUrl ?? null,
      foundedYear: c.foundedYear ?? null,
      verifyStatus: c.verifyStatus,
      verifiedByAdminId: c.verifyStatus === 'VERIFIED' ? adminId : null,
    };
  });

  await db
    .insert(companies)
    .values(companyRows)
    .onConflictDoUpdate({
      target: companies.id,
      set: {
        description: sql`COALESCE(${companies.description}, excluded.description)`,
        websiteUrl: sql`COALESCE(${companies.websiteUrl}, excluded.website_url)`,
        foundedYear: sql`COALESCE(${companies.foundedYear}, excluded.founded_year)`,
      },
    });

  const dongHaiCompanyId = companyIdMap.get('comp-donghai')!;
  await db
    .insert(companyMembers)
    .values({
      id: deterministicUuid('company-member:donghai:employer'),
      companyId: dongHaiCompanyId,
      userId: employerId,
      memberRole: 'OWNER',
    })
    .onConflictDoNothing();

  await db
    .insert(quotaLedgers)
    .values(
      companyRows.map((c) => ({
        companyId: c.id,
        planCode: 'FREE_COMMUNITY_V1',
        activeJobPostQuota: 50,
        cvUnlockCredits: 100,
        urgentPostCredits: 10,
      })),
    )
    .onConflictDoNothing();

  // 6. Vessels
  const vesselIdMap = new Map<string, string>();
  const vesselRows = INITIAL_VESSELS.map((v) => {
    const uuid = deterministicUuid(`vessel:${v.id}`);
    vesselIdMap.set(v.id, uuid);
    return {
      id: uuid,
      companyId: companyIdMap.get(v.companyId) ?? dongHaiCompanyId,
      name: v.name,
      vesselTypeCode: v.vesselTypeCode,
      routeScope: v.routeScope,
      imoOrVrNumber: v.imoOrVrNumber,
      flagState: v.flagState,
      dwt: v.dwt,
      grt: v.grt,
      engineKw: v.engineKw,
      mainEngineMake: v.mainEngineMake,
      buildYear: v.buildYear,
    };
  });
  await db.insert(vessels).values(vesselRows).onConflictDoNothing();

  // 7. Job Posts & Required Certificates
  const seedJobs = buildInitialJobs(INITIAL_COMPANIES, INITIAL_VESSELS);
  const jobIdMap = new Map<string, string>();
  const jobRows: (typeof jobPosts.$inferInsert)[] = [];
  const certRows: (typeof jobRequiredCerts.$inferInsert)[] = [];

  for (const job of seedJobs) {
    const jobUuid = deterministicUuid(`job:${job.id}`);
    jobIdMap.set(job.id, jobUuid);
    jobRows.push({
      id: jobUuid,
      companyId: companyIdMap.get(job.company.id) ?? dongHaiCompanyId,
      vesselId: job.vessel ? (vesselIdMap.get(job.vessel.id) ?? null) : null,
      title: job.title,
      hideVesselName: job.hideVesselName,
      rankCode: job.rankCode,
      department: job.department,
      vesselTypeCode: job.vesselTypeCode,
      routeScope: job.routeScope,
      routeLabelVi: job.routeLabelVi,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      currency: job.currency,
      wageUnit: job.wageUnit ?? 'PER_MONTH',
      victuallingAllowanceText: job.victuallingAllowanceText,
      victuallingMode: job.victuallingMode ?? 'ONBOARD_CATERING',
      rejoiningBonusText: job.rejoiningBonusText ?? null,
      joiningPortCode: job.joiningPortCode,
      workCountryCode: job.workCountryCode,
      workRegionCode: job.workRegionCode,
      crewNationalityMode: job.crewNationalityMode,
      estimatedSignOnDate: job.estimatedSignOnDate,
      contractMonths: job.contractMonths,
      contractToleranceText: job.contractToleranceText,
      vacanciesCount: job.vacanciesCount ?? 1,
      minDwt: job.minDwt,
      minEngineKw: job.minEngineKw,
      minRankExperienceMonths: job.minRankExperienceMonths,
      minVesselTypeExperienceMonths: job.minVesselTypeExperienceMonths ?? 0,
      maxAge: job.maxAge ?? null,
      minMarlinsScore: job.minMarlinsScore ?? null,
      visaRequirement: job.visaRequirement ?? 'NONE',
      cargoGearOrEngineReqVi: job.cargoGearOrEngineReqVi ?? null,
      onboardInternet: job.onboardInternet ?? 'LIMITED_QUOTA',
      acceptsNewOrCadet: job.acceptsNewOrCadet,
      acceptsCadet:
        job.acceptsCadet !== undefined ? job.acceptsCadet : Boolean(job.acceptsNewOrCadet),
      acceptsFirstInRank:
        job.acceptsFirstInRank !== undefined
          ? job.acceptsFirstInRank
          : Boolean(job.acceptsNewOrCadet),
      lastHiringConfirmedAt: new Date(job.lastHiringConfirmedAt ?? job.createdAt),
      englishRequirementVi: job.englishRequirementVi,
      isUrgent: job.isUrgent,
      highlightsVi: job.highlightsVi,
      description: job.descriptionVi,
      welfareVi: job.welfareVi,
      appliedCount: job.appliedCount,
      status: job.status,
      createdAt: new Date(job.createdAt),
      updatedAt: new Date(job.createdAt),
    });

    for (const certCode of job.requiredCertCodes) {
      certRows.push({
        id: deterministicUuid(`job-cert:${job.id}:${certCode}`),
        jobId: jobUuid,
        certTypeCode: certCode,
        isMandatory: true,
      });
    }
  }

  await db
    .insert(jobPosts)
    .values(jobRows)
    .onConflictDoUpdate({
      target: jobPosts.id,
      set: {
        wageUnit: sql`excluded.wage_unit`,
        victuallingMode: sql`excluded.victualling_mode`,
        rejoiningBonusText: sql`COALESCE(${jobPosts.rejoiningBonusText}, excluded.rejoining_bonus_text)`,
        vacanciesCount: sql`CASE WHEN ${jobPosts.vacanciesCount} <= 1 THEN excluded.vacancies_count ELSE ${jobPosts.vacanciesCount} END`,
        minVesselTypeExperienceMonths: sql`CASE WHEN ${jobPosts.minVesselTypeExperienceMonths} = 0 THEN excluded.min_vessel_type_experience_months ELSE ${jobPosts.minVesselTypeExperienceMonths} END`,
        maxAge: sql`COALESCE(${jobPosts.maxAge}, excluded.max_age)`,
        minMarlinsScore: sql`COALESCE(${jobPosts.minMarlinsScore}, excluded.min_marlins_score)`,
        visaRequirement: sql`CASE WHEN ${jobPosts.visaRequirement} = 'NONE' THEN excluded.visa_requirement ELSE ${jobPosts.visaRequirement} END`,
        cargoGearOrEngineReqVi: sql`COALESCE(${jobPosts.cargoGearOrEngineReqVi}, excluded.cargo_gear_or_engine_req_vi)`,
        onboardInternet: sql`CASE WHEN ${jobPosts.onboardInternet} = 'LIMITED_QUOTA' THEN excluded.onboard_internet ELSE ${jobPosts.onboardInternet} END`,
        acceptsCadet: sql`excluded.accepts_cadet`,
        acceptsFirstInRank: sql`excluded.accepts_first_in_rank`,
        lastHiringConfirmedAt: sql`COALESCE(${jobPosts.lastHiringConfirmedAt}, excluded.last_hiring_confirmed_at)`,
      },
    });
  if (certRows.length > 0) {
    await db.insert(jobRequiredCerts).values(certRows).onConflictDoNothing();
  }

  // 8. Seafarer Talents Directory (all entries linked to real users & default CVs)
  const talentRows: (typeof seafarerTalents.$inferInsert)[] = talentUserMeta.map((meta) => {
    const t = meta.talent;
    return {
      id: deterministicUuid(`talent:${t.id}`),
      userId: meta.userId,
      fullName: t.fullName,
      rankCode: t.rankCode,
      department: t.department,
      certificateGradeVi: t.certificateGradeVi,
      totalSeaMonths: t.totalSeaMonths,
      preferredVesselTypes: t.preferredVesselTypes,
      preferredRoute: t.preferredRoute,
      isAvailable: t.isAvailable,
      readyToJoinDate: t.readyToJoinDate,
      expectedSalaryMin: t.expectedSalaryMin,
      expectedCurrency: t.expectedCurrency,
      verifiedCertCodes: t.verifiedCertCodes,
      homeCityVi: t.homeCityVi,
      englishLevelVi: t.englishLevelVi,
      preferredCountries: t.preferredCountries,
      defaultCvId: meta.defaultCvId,
    };
  });

  await db
    .insert(seafarerTalents)
    .values(talentRows)
    .onConflictDoUpdate({
      target: seafarerTalents.id,
      set: {
        userId: sql`COALESCE(${seafarerTalents.userId}, excluded.user_id)`,
        defaultCvId: sql`COALESCE(${seafarerTalents.defaultCvId}, excluded.default_cv_id)`,
      },
    });

  // 9. Initial Application (Trần Minh Quân -> Bulk Carrier job at Đông Hải Shipping)
  const seedApps = buildInitialApplications(seedJobs);
  if (seedApps.length > 0) {
    const appRows: (typeof applications.$inferInsert)[] = seedApps.map((app) => ({
      id: deterministicUuid(`application:${app.id}`),
      jobId: jobIdMap.get(app.jobId) ?? jobIdMap.get('job-co-bulk-38k')!,
      seafarerId: demoApplicantId,
      candidateName: app.candidateName,
      candidateEmail: app.candidateEmail,
      candidatePhone: app.candidatePhone,
      currentRankCode: app.currentRankCode,
      totalSeaMonths: app.totalSeaMonths,
      readyToJoinDate: app.readyToJoinDate,
      matchScore: app.matchScore,
      matchBreakdown: app.matchResult,
      matchResult: app.matchResult,
      stage: app.stage,
      source: 'DIRECT_APPLY',
      verifiedCertCodesAtApply: INITIAL_TALENTS[0]?.verifiedCertCodes ?? [],
      selfDeclaredCertCodesAtApply: [],
      sharePrivateDocs: app.sharePrivateDocs,
      homeCityVi: app.homeCityVi ?? null,
      seamanBookNumber: app.seamanBookNumber ?? null,
      certificateGradeVi: app.certificateGradeVi ?? null,
      englishLevelVi: app.englishLevelVi ?? null,
      bio: app.bio ?? null,
      templateIdUsed: app.templateIdUsed ?? null,
      attachedCvId: app.attachedCvId ?? null,
      attachedCvTitle: app.attachedCvTitle ?? null,
      coverNote: app.coverNote ?? null,
      attachedCvJson: app.attachedCvSnapshot ?? null,
      createdAt: new Date(app.createdAt),
      updatedAt: new Date(app.updatedAt),
    }));
    await db.insert(applications).values(appRows).onConflictDoNothing();
  }
}

async function runCliSeed() {
  const dbUrl =
    process.env.DATABASE_URL ??
    'postgresql://crewlink:crewlink_dev_password@localhost:5432/crewlink_db';

  const sqlClient = postgres(dbUrl, { max: 1, connect_timeout: 5 });
  const db = drizzle(sqlClient, { schema });

  console.log('Đang nạp dữ liệu CrewLink VN (Master Data + 3 vai trò + Đội tàu + Tin tuyển dụng)...');
  await seedDatabase(db);
  console.log('Hoàn tất nạp dữ liệu CrewLink VN!');
  await sqlClient.end();
}

const isDirectExecution =
  typeof require !== 'undefined' &&
  typeof module !== 'undefined' &&
  require.main === module;

if (isDirectExecution) {
  runCliSeed().catch((err) => {
    console.error('Lỗi khi chạy seed:', err);
    process.exit(1);
  });
}
