import { PGlite } from '@electric-sql/pglite';
import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { and, eq } from 'drizzle-orm';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import express from 'express';
import helmet from 'helmet';
import { Logger as PinoLogger } from 'nestjs-pino';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module';
import { ErrorTrackerExceptionFilter } from '../src/common/filters/error-tracker.filter';
import { ErrorTrackerService } from '../src/common/services/error-tracker.service';
import { DatabaseModule, DRIZZLE_DB, DrizzleDatabase } from '../src/database/database.module';
import { ensureEmbeddedSchema } from '../src/database/embedded-ddl';
import * as schema from '../src/database/schema';
import {
  appVersionPolicies,
  companies,
  quotaLedgers,
  seafarerCertificates,
  seafarerCvs,
  seafarerProfiles,
  seafarerTalents,
} from '../src/database/schema';
import { seedDatabase } from '../src/database/seed';
import { CacheService } from '../src/infra/cache.service';
import { InfraModule } from '../src/infra/infra.module';
import { INITIAL_COMPANIES, INITIAL_TALENTS } from '../src/marketplace/marketplace.seed-data';
import { SystemModule } from '../src/system/system.module';

describe('M2 Infra, Schema, Seed & Deep Healthcheck', () => {
  let app: INestApplication;
  let db: DrizzleDatabase;
  let cache: CacheService;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.USE_EMBEDDED_PG = 'true';
    process.env.REDIS_DISABLED = 'true';
    process.env.S3_DISABLED = 'true';
    process.env.THROTTLE_DISABLED = 'true';

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        InfraModule,
        DatabaseModule,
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
  });

  afterAll(async () => {
    await app?.close();
  });

  it('seeds all INITIAL_TALENTS with real users, profiles, verified certs, default CVs, and company quotas', async () => {
    const talents = await db.select().from(seafarerTalents);
    expect(talents.length).toBeGreaterThanOrEqual(INITIAL_TALENTS.length);

    for (const talent of talents) {
      expect(talent.userId).toBeTruthy();
      expect(talent.defaultCvId).toBeTruthy();

      const [profile] = await db
        .select()
        .from(seafarerProfiles)
        .where(eq(seafarerProfiles.userId, talent.userId!))
        .limit(1);
      expect(profile).toBeDefined();

      const certs = await db
        .select()
        .from(seafarerCertificates)
        .where(eq(seafarerCertificates.seafarerId, talent.userId!));
      expect(certs.length).toBeGreaterThan(0);

      const cvs = await db
        .select()
        .from(seafarerCvs)
        .where(eq(seafarerCvs.seafarerId, talent.userId!));
      expect(cvs.some((c) => c.id === talent.defaultCvId && c.isDefaultForApply)).toBe(true);
    }

    const seededCompanies = await db.select().from(companies);
    const quotas = await db.select().from(quotaLedgers);
    expect(seededCompanies.length).toBeGreaterThanOrEqual(INITIAL_COMPANIES.length);
    expect(quotas.length).toBeGreaterThanOrEqual(INITIAL_COMPANIES.length);
    for (const q of quotas) {
      expect(q.cvUnlockCredits).toBeGreaterThan(0);
      expect(q.urgentPostCredits).toBeGreaterThan(0);
    }
  });

  it('upgrades legacy .pgdata schema (users without phone_verified, otp_codes NOT NULL email, duplicate applications)', async () => {
    const rawPg = new PGlite();
    await rawPg.waitReady;
    const legacyUserId = '11111111-1111-4111-8111-111111111111';
    const legacyCompanyId = '22222222-2222-4222-8222-222222222222';
    const legacyJobId = '33333333-3333-4333-8333-333333333333';

    await rawPg.exec(`
      DO $$ BEGIN CREATE TYPE user_role AS ENUM ('SEAFARER', 'EMPLOYER', 'ADMIN'); EXCEPTION WHEN duplicate_object THEN null; END $$;
      DO $$ BEGIN CREATE TYPE account_status AS ENUM ('ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED', 'DELETED'); EXCEPTION WHEN duplicate_object THEN null; END $$;
      DO $$ BEGIN CREATE TYPE verification_status AS ENUM ('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED'); EXCEPTION WHEN duplicate_object THEN null; END $$;
      DO $$ BEGIN CREATE TYPE company_type AS ENUM ('SHIPOWNER', 'MANNING_AGENCY'); EXCEPTION WHEN duplicate_object THEN null; END $$;
      DO $$ BEGIN CREATE TYPE route_scope AS ENUM ('DOMESTIC_VRSB', 'INTERNATIONAL', 'BOTH'); EXCEPTION WHEN duplicate_object THEN null; END $$;
      DO $$ BEGIN CREATE TYPE currency_code AS ENUM ('VND', 'USD'); EXCEPTION WHEN duplicate_object THEN null; END $$;
      DO $$ BEGIN CREATE TYPE job_status AS ENUM ('DRAFT', 'ACTIVE', 'PAUSED', 'CLOSED'); EXCEPTION WHEN duplicate_object THEN null; END $$;
      DO $$ BEGIN CREATE TYPE application_stage AS ENUM ('APPLIED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'SIGNED_ON', 'REJECTED'); EXCEPTION WHEN duplicate_object THEN null; END $$;

      CREATE TABLE users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        full_name varchar(120) NOT NULL,
        email varchar(180) NOT NULL UNIQUE,
        phone varchar(24) UNIQUE,
        password_hash text NOT NULL,
        role user_role NOT NULL,
        status account_status NOT NULL DEFAULT 'ACTIVE',
        email_verified boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz
      );

      CREATE TABLE otp_codes (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email varchar(180) NOT NULL,
        code_hash text NOT NULL,
        purpose varchar(40) NOT NULL,
        channel varchar(30) NOT NULL DEFAULT 'EMAIL',
        expires_at timestamptz NOT NULL,
        consumed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE seafarer_profiles (
        user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        date_of_birth date,
        home_city_vi varchar(120) DEFAULT 'Hải Phòng',
        nearest_port_code varchar(30) DEFAULT 'VN_HPH',
        seaman_book_number varchar(60),
        passport_number varchar(60),
        current_rank_code varchar(40) NOT NULL DEFAULT 'ABLE_SEAMAN',
        certificate_grade_vi varchar(200),
        english_level_vi varchar(160),
        is_available boolean NOT NULL DEFAULT true,
        ready_to_join_date date,
        total_sea_months integer NOT NULL DEFAULT 0,
        preferred_route route_scope NOT NULL DEFAULT 'BOTH',
        preferred_vessel_types jsonb DEFAULT '["BULK_CARRIER"]'::jsonb,
        preferred_countries jsonb DEFAULT '["VN","SG","JP","KR"]'::jsonb,
        expected_salary_min integer,
        expected_currency currency_code NOT NULL DEFAULT 'VND',
        bio text,
        default_cover_note text,
        applied_template_id varchar(80),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE companies (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name varchar(200) NOT NULL,
        company_type company_type NOT NULL DEFAULT 'SHIPOWNER',
        tax_code varchar(40),
        license_private_file_key varchar(512),
        logo_public_url varchar(512),
        contact_email varchar(180),
        contact_phone varchar(30),
        address text,
        verify_status verification_status NOT NULL DEFAULT 'PENDING',
        verified_by_admin_id uuid REFERENCES users(id),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE vessels (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        name varchar(140) NOT NULL,
        vessel_type_code varchar(40) NOT NULL,
        route_scope route_scope NOT NULL DEFAULT 'BOTH',
        imo_or_vr_number varchar(40),
        flag_state varchar(60) DEFAULT 'Việt Nam',
        dwt integer,
        grt integer,
        engine_kw integer,
        main_engine_make varchar(80),
        build_year integer,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE job_posts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        vessel_id uuid REFERENCES vessels(id) ON DELETE SET NULL,
        title varchar(200) NOT NULL,
        hide_vessel_name boolean NOT NULL DEFAULT false,
        rank_code varchar(40) NOT NULL,
        vessel_type_code varchar(40) NOT NULL,
        route_scope route_scope NOT NULL DEFAULT 'BOTH',
        salary_min integer NOT NULL,
        salary_max integer,
        currency currency_code NOT NULL DEFAULT 'VND',
        joining_port_code varchar(30),
        estimated_sign_on_date date,
        contract_months integer NOT NULL DEFAULT 6,
        min_dwt integer,
        min_engine_kw integer,
        min_rank_experience_months integer NOT NULL DEFAULT 6,
        is_urgent boolean NOT NULL DEFAULT false,
        description text,
        status job_status NOT NULL DEFAULT 'ACTIVE',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE applications (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        job_id uuid NOT NULL REFERENCES job_posts(id) ON DELETE CASCADE,
        seafarer_id uuid NOT NULL REFERENCES seafarer_profiles(user_id) ON DELETE CASCADE,
        match_score integer NOT NULL DEFAULT 0,
        match_breakdown jsonb,
        stage application_stage NOT NULL DEFAULT 'APPLIED',
        cover_note text,
        attached_cv_json jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX applications_job_seafarer_idx ON applications (job_id, seafarer_id);

      INSERT INTO users (id, full_name, email, password_hash, role)
      VALUES ('${legacyUserId}', 'Legacy Seafarer', 'legacy@crewlink.vn', 'hash', 'SEAFARER');
      INSERT INTO seafarer_profiles (user_id) VALUES ('${legacyUserId}');
      INSERT INTO companies (id, name) VALUES ('${legacyCompanyId}', 'Legacy Co');
      INSERT INTO job_posts (id, company_id, title, rank_code, vessel_type_code, salary_min)
      VALUES ('${legacyJobId}', '${legacyCompanyId}', 'Legacy Job', 'ABLE_SEAMAN', 'BULK_CARRIER', 1500);

      INSERT INTO applications (id, job_id, seafarer_id, cover_note, created_at)
      VALUES
        ('44444444-4444-4444-8444-444444444441', '${legacyJobId}', '${legacyUserId}', 'older', '2026-01-01T00:00:00Z'),
        ('44444444-4444-4444-8444-444444444442', '${legacyJobId}', '${legacyUserId}', 'newer', '2026-02-01T00:00:00Z');
    `);

    await ensureEmbeddedSchema(rawPg);
    const upgradedDb = drizzlePglite(rawPg, { schema }) as unknown as DrizzleDatabase;
    await seedDatabase(upgradedDb);

    const [legacyUser] = await upgradedDb
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, legacyUserId))
      .limit(1);
    expect(legacyUser).toBeDefined();
    expect(legacyUser!.phoneVerified).toBe(false);

    const dedupedApps = await upgradedDb
      .select()
      .from(schema.applications)
      .where(
        and(
          eq(schema.applications.jobId, legacyJobId),
          eq(schema.applications.seafarerId, legacyUserId),
        ),
      );
    expect(dedupedApps).toHaveLength(1);
    expect(dedupedApps[0]!.coverNote).toBe('newer');

    // Phone-only OTP insert (email = null) must succeed after upgrade
    await upgradedDb.insert(schema.otpCodes).values({
      email: null,
      targetPhone: '0909123456',
      codeHash: 'hash',
      purpose: 'VERIFY_PHONE',
      channel: 'SMS',
      expiresAt: new Date(Date.now() + 60_000),
    });

    const rows = await upgradedDb.select().from(schema.otpCodes);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.email).toBeNull();
    expect(rows[0]!.maxAttempts).toBe(5);
    await rawPg.close();
  });

  it('provides CacheService in-memory fallback with TTL, JSON, and incr', async () => {
    await cache.set('m2:key', 'hello', 60);
    expect(await cache.get('m2:key')).toBe('hello');

    await cache.setJson('m2:json', { ok: true, count: 2 }, 60);
    expect(await cache.getJson<{ ok: boolean; count: number }>('m2:json')).toEqual({
      ok: true,
      count: 2,
    });

    const v1 = await cache.incr('m2:counter');
    const v2 = await cache.incr('m2:counter');
    expect(v1).toBe(1);
    expect(v2).toBe(2);

    await cache.del('m2:key');
    expect(await cache.get('m2:key')).toBeNull();
  });

  it('serves deep healthcheck and cache-backed app-version policy via SWC NestJS DI', async () => {
    const healthRes = await request(app.getHttpServer()).get('/api/v1/system/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('degraded');
    expect(healthRes.body.checks.database.status).toBe('up');
    expect(healthRes.body.checks.database.mode).toBe('pglite');
    expect(healthRes.body.checks.redis.status).toBe('disabled');
    expect(healthRes.body.checks.s3.status).toBe('degraded');

    // Update DB policy, fetch once to populate CacheService, then verify cached value is served
    const versionRes = await request(app.getHttpServer())
      .get('/api/v1/system/app-version')
      .query({ platform: 'android', currentNativeVersion: '1.0.0' });
    expect(versionRes.status).toBe(200);
    expect(versionRes.body.platform).toBe('android');
    expect(versionRes.body.requiresStoreUpgrade).toBe(false);

    const cachedPolicy = await cache.getJson<{ minNativeVersion: string }>('app_version:android');
    expect(cachedPolicy?.minNativeVersion).toBe('1.0.0');

    // Direct DB mutation without invalidating cache should still return cached 1.0.0 until invalidated
    await db
      .update(appVersionPolicies)
      .set({ minNativeVersion: '2.0.0' })
      .where(eq(appVersionPolicies.platform, 'android'));

    const cachedVersionRes = await request(app.getHttpServer())
      .get('/api/v1/system/app-version')
      .query({ platform: 'android', currentNativeVersion: '1.0.0' });
    expect(cachedVersionRes.body.minNativeVersion).toBe('1.0.0');

    await cache.del('app_version:android');
    const refreshedVersionRes = await request(app.getHttpServer())
      .get('/api/v1/system/app-version')
      .query({ platform: 'android', currentNativeVersion: '1.0.0' });
    expect(refreshedVersionRes.body.minNativeVersion).toBe('2.0.0');
    expect(refreshedVersionRes.body.requiresStoreUpgrade).toBe(true);
  });

  it('boots full AppModule including PinoLogger DI without duplicate @nestjs/core errors', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    const fullApp = moduleRef.createNestApplication({
      bufferLogs: true,
      bodyParser: false,
    });
    fullApp.useLogger(fullApp.get(PinoLogger));
    fullApp.use(helmet());
    fullApp.use(express.json({ limit: '1mb' }));
    fullApp.useGlobalFilters(
      new ErrorTrackerExceptionFilter(fullApp.get(ErrorTrackerService)),
    );
    fullApp.setGlobalPrefix('api/v1');
    await fullApp.init();

    const res = await request(fullApp.getHttpServer()).get('/api/v1/system/health');
    expect(res.status).toBe(200);
    expect(res.body.checks.database.status).toBe('up');

    await fullApp.close();
  });
});
