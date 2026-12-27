import type { QualificationMatchResult, SeafarerCvDocument } from '@crewlink/maritime-constants';
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

// 1. Enums nghiệp vụ Hàng hải & Hệ thống
export const userRoleEnum = pgEnum('user_role', ['SEAFARER', 'EMPLOYER', 'ADMIN']);
export const accountStatusEnum = pgEnum('account_status', [
  'ACTIVE',
  'PENDING_VERIFICATION',
  'SUSPENDED',
  'DELETED',
]);
export const verificationStatusEnum = pgEnum('verification_status', [
  'UNVERIFIED',
  'PENDING',
  'VERIFIED',
  'REJECTED',
]);
export const companyTypeEnum = pgEnum('company_type', ['SHIPOWNER', 'MANNING_AGENCY']);
export const routeScopeEnum = pgEnum('route_scope', ['DOMESTIC_VRSB', 'INTERNATIONAL', 'BOTH']);
export const currencyEnum = pgEnum('currency_code', ['VND', 'USD']);
export const jobStatusEnum = pgEnum('job_status', [
  'DRAFT',
  'PENDING_KYC',
  'ACTIVE',
  'PAUSED',
  'CLOSED',
]);
export const applicationStageEnum = pgEnum('application_stage', [
  'APPLIED',
  'SHORTLISTED',
  'INTERVIEW',
  'OFFERED',
  'SIGNED_ON',
  'REJECTED',
  'WITHDRAWN',
]);

// 2. Tài khoản, Refresh Token, OTP & Đặt lại mật khẩu
export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    fullName: varchar('full_name', { length: 120 }).notNull(),
    email: varchar('email', { length: 180 }).notNull().unique(),
    phone: varchar('phone', { length: 24 }).unique(),
    passwordHash: text('password_hash').notNull(),
    role: userRoleEnum('role').notNull(),
    status: accountStatusEnum('status').default('ACTIVE').notNull(),
    emailVerified: boolean('email_verified').default(false).notNull(),
    phoneVerified: boolean('phone_verified').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('users_role_idx').on(t.role)],
);

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    deviceName: varchar('device_name', { length: 120 }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('refresh_tokens_user_idx').on(t.userId),
    index('refresh_tokens_expires_idx').on(t.expiresAt),
  ],
);

export const otpCodes = pgTable(
  'otp_codes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: varchar('email', { length: 180 }),
    targetPhone: varchar('target_phone', { length: 30 }),
    codeHash: text('code_hash').notNull(),
    purpose: varchar('purpose', { length: 40 }).notNull(),
    channel: varchar('channel', { length: 30 }).default('EMAIL').notNull(),
    attempts: integer('attempts').default(0).notNull(),
    maxAttempts: integer('max_attempts').default(5).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('otp_codes_email_purpose_idx').on(t.email, t.purpose),
    index('otp_codes_phone_purpose_idx').on(t.targetPhone, t.purpose),
  ],
);

export const passwordResetTokens = pgTable(
  'password_reset_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('password_reset_tokens_user_idx').on(t.userId)],
);

// 3. Từ điển Dữ liệu gốc Hàng hải (Master Data có thể mở rộng bởi Admin)
export const masterRanks = pgTable('master_ranks', {
  code: varchar('code', { length: 40 }).primaryKey(),
  department: varchar('department', { length: 20 }).notNull(),
  nameVi: varchar('name_vi', { length: 120 }).notNull(),
  nameEn: varchar('name_en', { length: 120 }).notNull(),
  shortCode: varchar('short_code', { length: 16 }).notNull(),
  isOfficer: boolean('is_officer').default(false).notNull(),
  seniorityOrder: integer('seniority_order').default(100).notNull(),
  applicableRoute: routeScopeEnum('applicable_route').default('BOTH').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
});

export const masterVesselTypes = pgTable('master_vessel_types', {
  code: varchar('code', { length: 40 }).primaryKey(),
  nameVi: varchar('name_vi', { length: 140 }).notNull(),
  nameEn: varchar('name_en', { length: 140 }).notNull(),
  requiresTankerEndorsement: boolean('requires_tanker_endorsement').default(false).notNull(),
  typicalRoute: routeScopeEnum('typical_route').default('BOTH').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
});

export const masterCertificateTypes = pgTable('master_certificate_types', {
  code: varchar('code', { length: 50 }).primaryKey(),
  category: varchar('category', { length: 40 }).notNull(),
  nameVi: varchar('name_vi', { length: 180 }).notNull(),
  nameEn: varchar('name_en', { length: 180 }).notNull(),
  stcwRef: varchar('stcw_ref', { length: 80 }),
  applicableRoute: routeScopeEnum('applicable_route').default('BOTH').notNull(),
  hasExpiry: boolean('has_expiry').default(true).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
});

export const masterPorts = pgTable('master_ports', {
  code: varchar('code', { length: 30 }).primaryKey(),
  nameVi: varchar('name_vi', { length: 140 }).notNull(),
  nameEn: varchar('name_en', { length: 140 }).notNull(),
  countryCode: varchar('country_code', { length: 4 }).notNull(),
  isDomesticVn: boolean('is_domestic_vn').default(true).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
});

// 4. Phân hệ Thuyền viên (Seafarer Profile, Digital Certificate Vault & CV)
export const seafarerProfiles = pgTable('seafarer_profiles', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  dateOfBirth: date('date_of_birth'),
  homeCityVi: varchar('home_city_vi', { length: 120 }).default('Hải Phòng'),
  nearestPortCode: varchar('nearest_port_code', { length: 30 }).default('VN_HPH'),
  seamanBookNumber: varchar('seaman_book_number', { length: 60 }),
  passportNumber: varchar('passport_number', { length: 60 }),
  currentRankCode: varchar('current_rank_code', { length: 40 }).default('ABLE_SEAMAN').notNull(),
  certificateGradeVi: varchar('certificate_grade_vi', { length: 200 }),
  englishLevelVi: varchar('english_level_vi', { length: 160 }),
  isAvailable: boolean('is_available').default(true).notNull(),
  seaStatus: varchar('sea_status', { length: 24 }).default('READY_TO_JOIN').notNull(),
  estimatedSignOffDate: date('estimated_sign_off_date'),
  readyToJoinDate: date('ready_to_join_date'),
  totalSeaMonths: integer('total_sea_months').default(0).notNull(),
  preferredRoute: routeScopeEnum('preferred_route').default('BOTH').notNull(),
  preferredVesselTypes: jsonb('preferred_vessel_types').$type<string[]>().default(['BULK_CARRIER']),
  preferredCountries: jsonb('preferred_countries').$type<string[]>().default(['VN', 'SG', 'JP', 'KR']),
  expectedSalaryMin: integer('expected_salary_min'),
  expectedCurrency: currencyEnum('expected_currency').default('VND').notNull(),
  bio: text('bio'),
  defaultCoverNote: text('default_cover_note'),
  appliedTemplateId: varchar('applied_template_id', { length: 80 }),
  version: integer('version').default(1).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index('seafarer_profiles_avail_rank_idx').on(t.isAvailable, t.currentRankCode),
]);

export const seafarerCertificates = pgTable(
  'seafarer_certificates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    seafarerId: uuid('seafarer_id')
      .notNull()
      .references(() => seafarerProfiles.userId, { onDelete: 'cascade' }),
    certTypeCode: varchar('cert_type_code', { length: 50 }).notNull(),
    certNumber: varchar('cert_number', { length: 100 }).notNull(),
    issuingAuthority: varchar('issuing_authority', { length: 160 }),
    issueDate: date('issue_date'),
    expiryDate: date('expiry_date'),
    privateFileKey: varchar('private_file_key', { length: 512 }),
    fileSizeBytes: integer('file_size_bytes'),
    verifyStatus: verificationStatusEnum('verify_status').default('PENDING').notNull(),
    verifiedByAdminId: uuid('verified_by_admin_id').references(() => users.id),
    rejectionReason: text('rejection_reason'),
    ocrExtractedJson: jsonb('ocr_extracted_json').$type<Record<string, unknown> | null>(),
    lastExpiryAlertDays: integer('last_expiry_alert_days'),
    version: integer('version').default(1).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('seafarer_certs_seafarer_idx').on(t.seafarerId),
    index('seafarer_certs_expiry_idx').on(t.expiryDate),
    index('seafarer_certs_seafarer_verify_idx').on(t.seafarerId, t.verifyStatus),
    index('seafarer_certs_verify_updated_idx').on(t.verifyStatus, t.updatedAt),
    index('seafarer_certs_seafarer_type_num_idx').on(t.seafarerId, t.certTypeCode, t.certNumber),
  ],
);

export const seafarerCvs = pgTable(
  'seafarer_cvs',
  {
    id: varchar('id', { length: 100 }).primaryKey(),
    seafarerId: uuid('seafarer_id')
      .notNull()
      .references(() => seafarerProfiles.userId, { onDelete: 'cascade' }),
    cvTitle: varchar('cv_title', { length: 200 }).notNull(),
    isDefaultForApply: boolean('is_default_for_apply').default(false).notNull(),
    layoutStyle: varchar('layout_style', { length: 60 }).default('topcv-modern-split').notNull(),
    themeColor: varchar('theme_color', { length: 40 }).default('TOPCV_GREEN').notNull(),
    cvDataJson: jsonb('cv_data_json').$type<SeafarerCvDocument>().notNull(),
    version: integer('version').default(1).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('seafarer_cvs_seafarer_idx').on(t.seafarerId),
    index('seafarer_cvs_seafarer_default_updated_idx').on(
      t.seafarerId,
      t.isDefaultForApply,
      t.updatedAt,
    ),
  ],
);

export const seafarerTalents = pgTable(
  'seafarer_talents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .unique(),
    fullName: varchar('full_name', { length: 120 }).notNull(),
    rankCode: varchar('rank_code', { length: 40 }).notNull(),
    department: varchar('department', { length: 20 }).default('DECK').notNull(),
    certificateGradeVi: varchar('certificate_grade_vi', { length: 200 })
      .default('GCNKNCM Chuẩn STCW')
      .notNull(),
    totalSeaMonths: integer('total_sea_months').default(0).notNull(),
    preferredVesselTypes: jsonb('preferred_vessel_types')
      .$type<string[]>()
      .default(['BULK_CARRIER'])
      .notNull(),
    preferredRoute: routeScopeEnum('preferred_route').default('BOTH').notNull(),
    isAvailable: boolean('is_available').default(true).notNull(),
    readyToJoinDate: varchar('ready_to_join_date', { length: 30 }).default('2027-01-01').notNull(),
    expectedSalaryMin: integer('expected_salary_min').default(0).notNull(),
    expectedCurrency: currencyEnum('expected_currency').default('VND').notNull(),
    verifiedCertCodes: jsonb('verified_cert_codes').$type<string[]>().default([]).notNull(),
    homeCityVi: varchar('home_city_vi', { length: 120 }).default('Hải Phòng').notNull(),
    englishLevelVi: varchar('english_level_vi', { length: 160 })
      .default('Giao tiếp Hàng hải cơ bản')
      .notNull(),
    preferredCountries: jsonb('preferred_countries')
      .$type<string[]>()
      .default(['VN', 'SG', 'JP', 'KR'])
      .notNull(),
    defaultCvId: varchar('default_cv_id', { length: 100 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('seafarer_talents_available_idx').on(t.isAvailable, t.rankCode),
    index('seafarer_talents_avail_dept_updated_idx').on(
      t.isAvailable,
      t.department,
      t.updatedAt,
    ),
  ],
);

// 5. Phân hệ Nhà tuyển dụng (Chủ tàu / Công ty cung ứng, Đội tàu & Hạn mức B2B)
export const companies = pgTable('companies', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 200 }).notNull(),
  shortCode: varchar('short_code', { length: 16 }).default('CRW').notNull(),
  companyType: companyTypeEnum('company_type').default('SHIPOWNER').notNull(),
  taxCode: varchar('tax_code', { length: 40 }),
  locationVi: varchar('location_vi', { length: 200 }).default('Hải Phòng / TP.HCM').notNull(),
  rating: doublePrecision('rating').default(4.7).notNull(),
  reviewCount: integer('review_count').default(0).notNull(),
  licensePrivateFileKey: varchar('license_private_file_key', { length: 512 }),
  logoPublicUrl: varchar('logo_public_url', { length: 512 }),
  contactEmail: varchar('contact_email', { length: 180 }),
  contactPhone: varchar('contact_phone', { length: 30 }),
  contactPhoneMasked: varchar('contact_phone_masked', { length: 40 }),
  contactZalo: varchar('contact_zalo', { length: 40 }),
  address: text('address'),
  description: text('description'),
  websiteUrl: varchar('website_url', { length: 255 }),
  foundedYear: integer('founded_year'),
  verifyStatus: verificationStatusEnum('verify_status').default('PENDING').notNull(),
  verifiedByAdminId: uuid('verified_by_admin_id').references(() => users.id),
  kycRejectionReason: text('kyc_rejection_reason'),
  kycSubmittedAt: timestamp('kyc_submitted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index('companies_verify_status_created_idx').on(t.verifyStatus, t.createdAt),
]);

export const companyMembers = pgTable(
  'company_members',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    memberRole: varchar('member_role', { length: 30 }).default('OWNER').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('company_members_user_idx').on(t.userId),
    uniqueIndex('company_members_company_user_uidx').on(t.companyId, t.userId),
  ],
);

export const quotaLedgers = pgTable('quota_ledgers', {
  companyId: uuid('company_id')
    .primaryKey()
    .references(() => companies.id, { onDelete: 'cascade' }),
  planCode: varchar('plan_code', { length: 40 }).default('FREE_COMMUNITY_V1').notNull(),
  activeJobPostQuota: integer('active_job_post_quota').default(50).notNull(),
  cvUnlockCredits: integer('cv_unlock_credits').default(100).notNull(),
  urgentPostCredits: integer('urgent_post_credits').default(10).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const vessels = pgTable('vessels', {
  id: uuid('id').defaultRandom().primaryKey(),
  companyId: uuid('company_id')
    .notNull()
    .references(() => companies.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 140 }).notNull(),
  vesselTypeCode: varchar('vessel_type_code', { length: 40 }).notNull(),
  routeScope: routeScopeEnum('route_scope').default('BOTH').notNull(),
  imoOrVrNumber: varchar('imo_or_vr_number', { length: 40 }),
  flagState: varchar('flag_state', { length: 60 }).default('Việt Nam'),
  dwt: integer('dwt'),
  grt: integer('grt'),
  engineKw: integer('engine_kw'),
  mainEngineMake: varchar('main_engine_make', { length: 80 }),
  buildYear: integer('build_year'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index('vessels_company_created_idx').on(t.companyId, t.createdAt),
]);

// 6. Tin Tuyển dụng, Đơn Ứng tuyển, Lịch sử đi biển & Kiểm soát Quyền truy cập Giấy tờ nhạy cảm
export const jobPosts = pgTable(
  'job_posts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    vesselId: uuid('vessel_id').references(() => vessels.id, { onDelete: 'set null' }),
    title: varchar('title', { length: 200 }).notNull(),
    hideVesselName: boolean('hide_vessel_name').default(false).notNull(),
    rankCode: varchar('rank_code', { length: 40 }).notNull(),
    department: varchar('department', { length: 20 }).default('DECK').notNull(),
    vesselTypeCode: varchar('vessel_type_code', { length: 40 }).notNull(),
    routeScope: routeScopeEnum('route_scope').default('BOTH').notNull(),
    routeLabelVi: varchar('route_label_vi', { length: 240 })
      .default('Tuyến Nội địa / Châu Á')
      .notNull(),
    salaryMin: integer('salary_min').notNull(),
    salaryMax: integer('salary_max'),
    currency: currencyEnum('currency').default('VND').notNull(),
    wageUnit: varchar('wage_unit', { length: 20 }).default('PER_MONTH').notNull(),
    victuallingAllowanceText: varchar('victualling_allowance_text', { length: 120 })
      .default('10 USD/ngày (hoặc 130.000đ/ngày)')
      .notNull(),
    victuallingMode: varchar('victualling_mode', { length: 30 })
      .default('ONBOARD_CATERING')
      .notNull(),
    rejoiningBonusText: varchar('rejoining_bonus_text', { length: 160 }),
    joiningPortCode: varchar('joining_port_code', { length: 30 }),
    workCountryCode: varchar('work_country_code', { length: 8 }).default('VN').notNull(),
    workRegionCode: varchar('work_region_code', { length: 30 }).default('VIETNAM').notNull(),
    crewNationalityMode: varchar('crew_nationality_mode', { length: 30 })
      .default('VIETNAM_CREW')
      .notNull(),
    estimatedSignOnDate: date('estimated_sign_on_date'),
    contractMonths: integer('contract_months').default(6).notNull(),
    contractToleranceText: varchar('contract_tolerance_text', { length: 100 })
      .default('6 tháng (±1)')
      .notNull(),
    vacanciesCount: integer('vacancies_count').default(1).notNull(),
    minDwt: integer('min_dwt'),
    minEngineKw: integer('min_engine_kw'),
    minRankExperienceMonths: integer('min_rank_experience_months').default(6).notNull(),
    minVesselTypeExperienceMonths: integer('min_vessel_type_experience_months')
      .default(0)
      .notNull(),
    maxAge: integer('max_age'),
    minMarlinsScore: integer('min_marlins_score'),
    visaRequirement: varchar('visa_requirement', { length: 40 }).default('NONE').notNull(),
    cargoGearOrEngineReqVi: varchar('cargo_gear_or_engine_req_vi', { length: 240 }),
    onboardInternet: varchar('onboard_internet', { length: 30 })
      .default('LIMITED_QUOTA')
      .notNull(),
    acceptsNewOrCadet: boolean('accepts_new_or_cadet').default(false).notNull(),
    acceptsCadet: boolean('accepts_cadet').default(false).notNull(),
    acceptsFirstInRank: boolean('accepts_first_in_rank').default(false).notNull(),
    englishRequirementVi: varchar('english_requirement_vi', { length: 240 })
      .default('Giao tiếp hàng hải cơ bản')
      .notNull(),
    isUrgent: boolean('is_urgent').default(false).notNull(),
    highlightsVi: jsonb('highlights_vi').$type<string[]>().default([]).notNull(),
    description: text('description'),
    welfareVi: jsonb('welfare_vi').$type<string[]>().default([]).notNull(),
    appliedCount: integer('applied_count').default(0).notNull(),
    viewCount: integer('view_count').default(0).notNull(),
    status: jobStatusEnum('status').default('ACTIVE').notNull(),
    lastHiringConfirmedAt: timestamp('last_hiring_confirmed_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('job_posts_rank_status_idx').on(t.rankCode, t.status),
    index('job_posts_vessel_type_idx').on(t.vesselTypeCode),
    index('job_posts_status_urgent_created_idx').on(t.status, t.isUrgent, t.createdAt),
    index('job_posts_company_status_created_idx').on(t.companyId, t.status, t.createdAt),
    index('job_posts_status_dept_created_idx').on(t.status, t.department, t.createdAt),
    index('job_posts_status_country_idx').on(t.status, t.workCountryCode),
    index('job_posts_status_sign_on_idx').on(t.status, t.estimatedSignOnDate),
    index('job_posts_vessel_status_idx').on(t.vesselId, t.status),
  ],
);

export const jobRequiredCerts = pgTable(
  'job_required_certs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    jobId: uuid('job_id')
      .notNull()
      .references(() => jobPosts.id, { onDelete: 'cascade' }),
    certTypeCode: varchar('cert_type_code', { length: 50 }).notNull(),
    isMandatory: boolean('is_mandatory').default(true).notNull(),
  },
  (t) => [index('job_required_certs_job_idx').on(t.jobId)],
);

export const seafarerSavedJobs = pgTable(
  'seafarer_saved_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    seafarerId: uuid('seafarer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    jobId: uuid('job_id')
      .notNull()
      .references(() => jobPosts.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('seafarer_saved_jobs_seafarer_job_uidx').on(t.seafarerId, t.jobId)],
);

export const applications = pgTable(
  'applications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    jobId: uuid('job_id')
      .notNull()
      .references(() => jobPosts.id, { onDelete: 'cascade' }),
    seafarerId: uuid('seafarer_id')
      .notNull()
      .references(() => seafarerProfiles.userId, { onDelete: 'cascade' }),
    candidateName: varchar('candidate_name', { length: 120 }).default('').notNull(),
    candidateEmail: varchar('candidate_email', { length: 180 }).default('').notNull(),
    candidatePhone: varchar('candidate_phone', { length: 30 }).default('').notNull(),
    currentRankCode: varchar('current_rank_code', { length: 40 }).default('ABLE_SEAMAN').notNull(),
    totalSeaMonths: integer('total_sea_months').default(0).notNull(),
    readyToJoinDate: varchar('ready_to_join_date', { length: 30 }),
    matchScore: integer('match_score').default(0).notNull(),
    matchBreakdown: jsonb('match_breakdown'),
    matchResult: jsonb('match_result').$type<QualificationMatchResult | null>(),
    stage: applicationStageEnum('stage').default('APPLIED').notNull(),
    source: varchar('source', { length: 30 }).default('DIRECT_APPLY').notNull(),
    verifiedCertCodesAtApply: jsonb('verified_cert_codes_at_apply')
      .$type<string[]>()
      .default([])
      .notNull(),
    selfDeclaredCertCodesAtApply: jsonb('self_declared_cert_codes_at_apply')
      .$type<string[]>()
      .default([])
      .notNull(),
    sharePrivateDocs: boolean('share_private_docs').default(true).notNull(),
    homeCityVi: varchar('home_city_vi', { length: 120 }),
    seamanBookNumber: varchar('seaman_book_number', { length: 60 }),
    certificateGradeVi: varchar('certificate_grade_vi', { length: 200 }),
    englishLevelVi: varchar('english_level_vi', { length: 160 }),
    bio: text('bio'),
    templateIdUsed: varchar('template_id_used', { length: 80 }),
    attachedCvId: varchar('attached_cv_id', { length: 100 }),
    attachedCvTitle: varchar('attached_cv_title', { length: 200 }),
    coverNote: text('cover_note'),
    attachedCvJson: jsonb('attached_cv_json').$type<SeafarerCvDocument | null>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('applications_job_idx').on(t.jobId),
    index('applications_seafarer_idx').on(t.seafarerId),
    uniqueIndex('applications_job_seafarer_uidx').on(t.jobId, t.seafarerId),
    index('applications_job_score_created_idx').on(t.jobId, t.matchScore, t.createdAt),
    index('applications_created_idx').on(t.createdAt),
  ],
);

export const seaServiceLogs = pgTable(
  'sea_service_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    seafarerId: uuid('seafarer_id')
      .notNull()
      .references(() => seafarerProfiles.userId, { onDelete: 'cascade' }),
    vesselName: varchar('vessel_name', { length: 140 }).notNull(),
    vesselTypeCode: varchar('vessel_type_code', { length: 40 }).notNull(),
    imoOrVrNumber: varchar('imo_or_vr_number', { length: 40 }),
    flagState: varchar('flag_state', { length: 60 }),
    dwt: integer('dwt'),
    grt: integer('grt'),
    engineKw: integer('engine_kw'),
    mainEngineMake: varchar('main_engine_make', { length: 80 }),
    rankCode: varchar('rank_code', { length: 40 }).notNull(),
    companyName: varchar('company_name', { length: 160 }),
    signOnDate: date('sign_on_date').notNull(),
    signOffDate: date('sign_off_date'),
    monthsServed: integer('months_served').default(0).notNull(),
    endorsementStatus: varchar('endorsement_status', { length: 24 }).default('UNVERIFIED').notNull(),
    endorsedByCompanyId: uuid('endorsed_by_company_id').references(() => companies.id, {
      onDelete: 'set null',
    }),
    endorsedAt: timestamp('endorsed_at', { withTimezone: true }),
    applicationId: uuid('application_id').references(() => applications.id, {
      onDelete: 'set null',
    }),
    version: integer('version').default(1).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('sea_service_seafarer_idx').on(t.seafarerId),
    index('sea_service_seafarer_signon_idx').on(t.seafarerId, t.signOnDate),
    index('sea_service_application_idx').on(t.applicationId),
  ],
);

export const jobInvitations = pgTable(
  'job_invitations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    jobId: uuid('job_id')
      .notNull()
      .references(() => jobPosts.id, { onDelete: 'cascade' }),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    talentId: uuid('talent_id')
      .notNull()
      .references(() => seafarerTalents.id, { onDelete: 'cascade' }),
    seafarerUserId: uuid('seafarer_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    invitedByUserId: uuid('invited_by_user_id')
      .notNull()
      .references(() => users.id),
    message: text('message'),
    status: varchar('status', { length: 24 }).default('PENDING').notNull(),
    applicationId: uuid('application_id').references(() => applications.id, {
      onDelete: 'set null',
    }),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('job_invitations_job_seafarer_uidx').on(t.jobId, t.seafarerUserId),
    index('job_invitations_seafarer_status_idx').on(t.seafarerUserId, t.status),
    index('job_invitations_company_status_idx').on(t.companyId, t.status),
    index('job_invitations_application_idx').on(t.applicationId),
  ],
);

export const cvUnlocks = pgTable(
  'cv_unlocks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    seafarerUserId: uuid('seafarer_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    unlockedByUserId: uuid('unlocked_by_user_id')
      .notNull()
      .references(() => users.id),
    creditsSpent: integer('credits_spent').default(1).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('cv_unlocks_company_seafarer_uidx').on(t.companyId, t.seafarerUserId)],
);

export const documentAccessGrants = pgTable(
  'document_access_grants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    seafarerId: uuid('seafarer_id')
      .notNull()
      .references(() => seafarerProfiles.userId, { onDelete: 'cascade' }),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    applicationId: uuid('application_id').references(() => applications.id, {
      onDelete: 'set null',
    }),
    grantedVia: varchar('granted_via', { length: 30 }).default('JOB_APPLICATION').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('doc_grants_seafarer_company_idx').on(t.seafarerId, t.companyId),
    index('doc_grants_application_idx').on(t.applicationId),
  ],
);

export const documentAuditLogs = pgTable(
  'document_audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorUserId: uuid('actor_user_id')
      .notNull()
      .references(() => users.id),
    seafarerId: uuid('seafarer_id').references(() => users.id),
    privateFileKey: varchar('private_file_key', { length: 512 }).notNull(),
    action: varchar('action', { length: 40 }).notNull(),
    ipAddress: varchar('ip_address', { length: 64 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('doc_audit_logs_seafarer_created_idx').on(t.seafarerId, t.createdAt),
    index('doc_audit_logs_created_idx').on(t.createdAt),
  ],
);

// 7. Giao tiếp Chat 1-1, Thông báo Đa kênh, Phỏng vấn, Offer, Đánh giá & Báo cáo MLC 2006
export const chatThreads = pgTable(
  'chat_threads',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    applicationId: uuid('application_id')
      .references(() => applications.id, { onDelete: 'cascade' })
      .unique(),
    invitationId: uuid('invitation_id')
      .references(() => jobInvitations.id, { onDelete: 'cascade' })
      .unique(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    seafarerUserId: uuid('seafarer_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }),
    lastMessagePreview: varchar('last_message_preview', { length: 240 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('chat_threads_company_idx').on(t.companyId),
    index('chat_threads_seafarer_idx').on(t.seafarerUserId),
    index('chat_threads_company_last_msg_idx').on(t.companyId, t.lastMessageAt),
    index('chat_threads_seafarer_last_msg_idx').on(t.seafarerUserId, t.lastMessageAt),
  ],
);

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    threadId: uuid('thread_id')
      .notNull()
      .references(() => chatThreads.id, { onDelete: 'cascade' }),
    senderUserId: uuid('sender_user_id')
      .notNull()
      .references(() => users.id),
    body: text('body'),
    attachmentFileKey: varchar('attachment_file_key', { length: 512 }),
    attachmentMime: varchar('attachment_mime', { length: 100 }),
    attachmentName: varchar('attachment_name', { length: 200 }),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('chat_messages_thread_created_idx').on(t.threadId, t.createdAt),
    index('chat_messages_thread_read_idx').on(t.threadId, t.readAt),
  ],
);

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 40 }).notNull(),
    titleVi: varchar('title_vi', { length: 200 }).notNull(),
    titleEn: varchar('title_en', { length: 200 }).notNull(),
    bodyVi: text('body_vi').notNull(),
    bodyEn: text('body_en').notNull(),
    dataJson: jsonb('data_json').$type<Record<string, unknown> | null>(),
    isRead: boolean('is_read').default(false).notNull(),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('notifications_user_read_created_idx').on(t.userId, t.isRead, t.createdAt)],
);

export const pushTokens = pgTable(
  'push_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expoPushToken: varchar('expo_push_token', { length: 255 }).notNull().unique(),
    platform: varchar('platform', { length: 16 }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('push_tokens_user_idx').on(t.userId)],
);

export const pushDeliveries = pgTable(
  'push_deliveries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    notificationId: uuid('notification_id')
      .notNull()
      .references(() => notifications.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expoPushToken: varchar('expo_push_token', { length: 255 }).notNull(),
    status: varchar('status', { length: 32 }).default('PENDING').notNull(),
    expoTicketId: varchar('expo_ticket_id', { length: 120 }),
    attemptCount: integer('attempt_count').default(0).notNull(),
    nextRetryAt: timestamp('next_retry_at', { withTimezone: true }),
    errorCode: varchar('error_code', { length: 80 }),
    lastError: text('last_error'),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('push_deliveries_status_retry_idx').on(t.status, t.nextRetryAt),
    index('push_deliveries_ticket_idx').on(t.expoTicketId),
    index('push_deliveries_notification_idx').on(t.notificationId),
  ],
);

export const jobViewEvents = pgTable(
  'job_view_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    jobId: uuid('job_id')
      .notNull()
      .references(() => jobPosts.id, { onDelete: 'cascade' }),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    viewerUserId: uuid('viewer_user_id').references(() => users.id, { onDelete: 'set null' }),
    viewerFingerprint: varchar('viewer_fingerprint', { length: 120 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('job_view_events_job_viewer_idx').on(t.jobId, t.viewerFingerprint, t.createdAt),
    index('job_view_events_company_created_idx').on(t.companyId, t.createdAt),
  ],
);

export const applicationStageEvents = pgTable(
  'application_stage_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    jobId: uuid('job_id')
      .notNull()
      .references(() => jobPosts.id, { onDelete: 'cascade' }),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    fromStage: applicationStageEnum('from_stage'),
    toStage: applicationStageEnum('to_stage').notNull(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('app_stage_events_app_created_idx').on(t.applicationId, t.createdAt),
    index('app_stage_events_company_created_idx').on(t.companyId, t.createdAt),
  ],
);

export const interviews = pgTable(
  'interviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
    mode: varchar('mode', { length: 20 }).notNull(),
    locationOrLink: varchar('location_or_link', { length: 400 }).notNull(),
    interviewerName: varchar('interviewer_name', { length: 120 }).notNull(),
    notes: text('notes'),
    confirmationStatus: varchar('confirmation_status', { length: 24 }).default('PENDING').notNull(),
    seafarerNote: text('seafarer_note'),
    createdByUserId: uuid('created_by_user_id')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('interviews_application_idx').on(t.applicationId)],
);

export const jobOffers = pgTable(
  'job_offers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    versionNumber: integer('version_number').default(1).notNull(),
    previousOfferId: uuid('previous_offer_id'),
    agreedSalary: integer('agreed_salary').notNull(),
    currency: currencyEnum('currency').notNull(),
    victuallingAllowance: varchar('victualling_allowance', { length: 120 }),
    joiningPortCode: varchar('joining_port_code', { length: 30 }),
    portAgentName: varchar('port_agent_name', { length: 160 }),
    portAgentContact: varchar('port_agent_contact', { length: 160 }),
    expectedFlightDate: date('expected_flight_date'),
    contractMonths: integer('contract_months').notNull(),
    vesselDisclosedName: varchar('vessel_disclosed_name', { length: 140 }),
    vesselDisclosedImoOrVr: varchar('vessel_disclosed_imo_or_vr', { length: 40 }),
    notes: text('notes'),
    status: varchar('status', { length: 24 }).default('PENDING').notNull(),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
    createdByUserId: uuid('created_by_user_id')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('job_offers_application_idx').on(t.applicationId),
    index('job_offers_app_version_idx').on(t.applicationId, t.versionNumber),
  ],
);

export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    reviewerUserId: uuid('reviewer_user_id')
      .notNull()
      .references(() => users.id),
    reviewerRole: userRoleEnum('reviewer_role').notNull(),
    targetType: varchar('target_type', { length: 20 }).notNull(),
    targetId: uuid('target_id').notNull(),
    rating: integer('rating').notNull(),
    paidOnTime: boolean('paid_on_time'),
    vesselSafety: boolean('vessel_safety'),
    noIllegalFee: boolean('no_illegal_fee'),
    comment: text('comment'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('reviews_application_reviewer_uidx').on(t.applicationId, t.reviewerUserId),
    index('reviews_target_idx').on(t.targetType, t.targetId),
  ],
);

export const mlcReports = pgTable(
  'mlc_reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reporterUserId: uuid('reporter_user_id')
      .notNull()
      .references(() => users.id),
    jobId: uuid('job_id').references(() => jobPosts.id, { onDelete: 'set null' }),
    companyId: uuid('company_id').references(() => companies.id, { onDelete: 'set null' }),
    reasonCode: varchar('reason_code', { length: 40 }).notNull(),
    description: text('description').notNull(),
    status: varchar('status', { length: 24 }).default('OPEN').notNull(),
    adminNote: text('admin_note'),
    resolvedByAdminId: uuid('resolved_by_admin_id').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('mlc_reports_status_idx').on(t.status, t.createdAt)],
);

// 8. Quản lý Phiên bản Native & Kênh OTA (Hỗ trợ cập nhật không cần tải lại)
export const appVersionPolicies = pgTable('app_version_policies', {
  platform: varchar('platform', { length: 16 }).primaryKey(),
  minNativeVersion: varchar('min_native_version', { length: 24 }).default('1.0.0').notNull(),
  latestNativeVersion: varchar('latest_native_version', { length: 24 }).default('1.0.0').notNull(),
  otaChannel: varchar('ota_channel', { length: 40 }).default('production').notNull(),
  storeOrApkUrl: varchar('store_or_apk_url', { length: 512 }),
  releaseNotesVi: text('release_notes_vi'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
