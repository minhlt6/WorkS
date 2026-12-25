import { PGlite } from '@electric-sql/pglite';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import {
  CV_UI_DICTIONARIES,
  EXTRA_UI_DICTIONARIES,
  LEGAL_TERMS_CONTENT,
  LIFECYCLE_DICTIONARIES,
  PRIVACY_POLICY_CONTENT,
  SUPPORTED_LANGUAGES,
  UI_DICTIONARIES,
} from '@crewlink/maritime-constants';
import type { DrizzleDatabase } from '../src/database/database.module';
import { ensureEmbeddedSchema } from '../src/database/embedded-ddl';
import * as schema from '../src/database/schema';
import { deterministicUuid, seedDatabase } from '../src/database/seed';

const API_ROOT = resolve(__dirname, '..');
const REPO_ROOT = resolve(API_ROOT, '../..');

function collectFiles(rootDir: string, exts: Set<string>): string[] {
  if (!existsSync(rootDir)) return [];
  const skip = new Set(['node_modules', '.next', '.expo', '.turbo', 'dist', 'build', 'web-build', '.git', '.pgdata']);
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      if (skip.has(entry)) continue;
      const full = join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) {
        walk(full);
      } else if (exts.has(extname(entry))) {
        out.push(full);
      }
    }
  };
  walk(rootDir);
  return out;
}

function normalizePath(raw: string): string {
  const withoutTemplateQuery = raw.replace(/\$\{qs[\s\S]*$/g, '');
  const withoutQuery = withoutTemplateQuery.split('?')[0] ?? withoutTemplateQuery;
  const trimmed = withoutQuery.replace(/^\/+|\/+$/g, '');
  if (!trimmed) return '/';
  return (
    '/' +
    trimmed
      .split('/')
      .map((seg) => (seg.startsWith(':') || seg.startsWith('${') ? ':param' : seg))
      .join('/')
  );
}

interface ExtractedRoute {
  method: string;
  path: string;
  file: string;
}

function extractControllerRoutes(): ExtractedRoute[] {
  const controllerFiles = collectFiles(join(API_ROOT, 'src'), new Set(['.ts'])).filter((f) =>
    f.endsWith('.controller.ts'),
  );
  const routes: ExtractedRoute[] = [];

  for (const file of controllerFiles) {
    const src = readFileSync(file, 'utf8');
    const ctrlMatch = src.match(/@Controller\(([^)]*)\)/);
    let prefix = '';
    if (ctrlMatch && ctrlMatch[1]) {
      const inner = ctrlMatch[1].trim();
      const strMatch = inner.match(/^['"`]([^'"`]*)['"`]$/);
      if (strMatch) prefix = strMatch[1] ?? '';
    }

    const methodRegex = /@(Get|Post|Put|Patch|Delete)\(([^)]*)\)/g;
    let match: RegExpExecArray | null;
    while ((match = methodRegex.exec(src)) !== null) {
      const method = match[1]!.toUpperCase();
      const arg = match[2]!.trim();
      let subPath = '';
      if (arg) {
        const strMatch = arg.match(/^['"`]([^'"`]*)['"`]$/);
        if (strMatch) subPath = strMatch[1] ?? '';
      }
      const joined = [prefix, subPath].filter(Boolean).join('/');
      routes.push({
        method,
        path: normalizePath(joined),
        file: file.replace(REPO_ROOT + '\\', '').replace(REPO_ROOT + '/', ''),
      });
    }
  }
  return routes;
}

function collectLeafKeys(obj: unknown, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  if (typeof obj === 'string') {
    out.set(prefix, obj);
    return out;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, i) => {
      for (const [k, v] of collectLeafKeys(item, `${prefix}[${i}]`)) {
        out.set(k, v);
      }
    });
    return out;
  }
  if (obj && typeof obj === 'object') {
    for (const [key, val] of Object.entries(obj)) {
      const next = prefix ? `${prefix}.${key}` : key;
      for (const [k, v] of collectLeafKeys(val, next)) {
        out.set(k, v);
      }
    }
  }
  return out;
}

function extractBalancedSlice(text: string, openBraceIdx: number): string {
  let depth = 0;
  for (let i = openBraceIdx; i < text.length; i++) {
    const ch = text[i];
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(openBraceIdx, i + 1);
    }
  }
  return text.slice(openBraceIdx, openBraceIdx + 300);
}

describe('Gate 2 Challenger: Cross-Workspace Contracts, Infra/Docker, Migration & Static Integrity', () => {
  it('1. Verifies every mobile & web-admin HTTP endpoint matches an @Controller route & method in apps/api', () => {
    const backendRoutes = extractControllerRoutes();
    const backendSet = new Set(backendRoutes.map((r) => `${r.method} ${r.path}`));

    const clientFiles = [
      ...collectFiles(join(REPO_ROOT, 'apps/mobile/src'), new Set(['.ts', '.tsx'])),
      ...collectFiles(join(REPO_ROOT, 'apps/mobile/app'), new Set(['.ts', '.tsx'])),
      ...collectFiles(join(REPO_ROOT, 'apps/web-admin/src'), new Set(['.ts', '.tsx'])),
    ];

    const calls: Array<{ method: string; path: string; source: string }> = [];

    for (const file of clientFiles) {
      const content = readFileSync(file, 'utf8');
      const rel = file.replace(REPO_ROOT + '\\', '').replace(REPO_ROOT + '/', '');

      // Match apiRequest<...>(path, { ... }) or adminFetch<...>(path, { ... })
      const reqRegex = /(?:apiRequest|adminFetch)(?:<[^>]*>)?\(\s*(['"`])(\/[^'"`]+)\1\s*(?:,\s*(\{))?/g;
      let m: RegExpExecArray | null;
      while ((m = reqRegex.exec(content)) !== null) {
        const rawPath = m[2]!;
        const opts = m[3] ? extractBalancedSlice(content, m.index + m[0].length - 1) : '';
        const ternaryMatch = opts.match(
          /method:\s*[^'"]*\?\s*['"](GET|POST|PUT|PATCH|DELETE)['"]\s*:\s*['"](GET|POST|PUT|PATCH|DELETE)['"]/i,
        );
        const methodMatch = opts.match(/method:\s*['"](GET|POST|PUT|PATCH|DELETE)['"]/i);
        const methods = ternaryMatch
          ? [ternaryMatch[1]!.toUpperCase(), ternaryMatch[2]!.toUpperCase()]
          : [methodMatch ? methodMatch[1]!.toUpperCase() : 'GET'];

        for (const method of methods) {
          calls.push({ method, path: normalizePath(rawPath), source: rel });
        }
      }

      // Match ternary path in apiRequest(cond ? `/a/${id}` : '/a', { method: id ? 'PUT' : 'POST' })
      const ternaryPathRegex =
        /apiRequest(?:<[^>]*>)?\(\s*[^'"`]*\?\s*(['"`])(\/[^'"`]+)\1\s*:\s*(['"`])(\/[^'"`]+)\3\s*,\s*(\{)/g;
      while ((m = ternaryPathRegex.exec(content)) !== null) {
        const pathA = m[2]!;
        const pathB = m[4]!;
        const opts = extractBalancedSlice(content, m.index + m[0].length - 1);
        const ternaryMethod = opts.match(
          /method:\s*[^'"]*\?\s*['"](GET|POST|PUT|PATCH|DELETE)['"]\s*:\s*['"](GET|POST|PUT|PATCH|DELETE)['"]/i,
        );
        if (ternaryMethod) {
          calls.push({ method: ternaryMethod[1]!.toUpperCase(), path: normalizePath(pathA), source: rel });
          calls.push({ method: ternaryMethod[2]!.toUpperCase(), path: normalizePath(pathB), source: rel });
        }
      }

      // Match direct fetch(`${API}/...`)
      const directFetchRegex =
        /fetch\(\s*`\$\{(?:API_BASE_URL|ADMIN_API_URL)\}(\/[^`]+)`\s*(?:,\s*(\{))?/g;
      while ((m = directFetchRegex.exec(content)) !== null) {
        const rawPath = m[1]!;
        const opts = m[2] ? extractBalancedSlice(content, m.index + m[0].length - 1) : '';
        const methodMatch = opts.match(/method:\s*['"](GET|POST|PUT|PATCH|DELETE)['"]/i);
        const method = methodMatch ? methodMatch[1]!.toUpperCase() : 'GET';
        calls.push({ method, path: normalizePath(rawPath), source: rel });
      }
    }

    expect(calls.length).toBeGreaterThan(50);

    const missing = calls.filter((c) => !backendSet.has(`${c.method} ${c.path}`));
    expect(missing).toEqual([]);
  });

  it('2. Verifies Socket.IO client contract in [threadId].tsx matches ChatGateway 1-to-1', () => {
    const mobileChat = readFileSync(
      join(REPO_ROOT, 'apps/mobile/app/chat/[threadId].tsx'),
      'utf8',
    );
    const gateway = readFileSync(join(API_ROOT, 'src/chat/chat.gateway.ts'), 'utf8');

    expect(gateway).toContain("namespace: '/ws'");
    expect(mobileChat).toContain('`${getApiOrigin()}/ws`');
    expect(mobileChat).toContain('auth: { token }');
    expect(gateway).toContain('client.handshake.auth?.token');

    expect(mobileChat).toContain("emit('join_thread', { threadId })");
    expect(gateway).toContain("@SubscribeMessage('join_thread')");

    expect(mobileChat).toContain("emit('leave_thread', { threadId })");
    expect(gateway).toContain("@SubscribeMessage('leave_thread')");

    expect(mobileChat).toContain("socket.on('chat:message'");
    expect(gateway).toContain(".emit('chat:message', message)");
  });

  it('3. Verifies Dockerfile, .dockerignore, .env.example, docker-compose.yml & migration paths', () => {
    const apiDockerfile = readFileSync(join(API_ROOT, 'Dockerfile'), 'utf8');
    const webDockerfile = readFileSync(join(REPO_ROOT, 'apps/web-admin/Dockerfile'), 'utf8');
    const dockerignore = readFileSync(join(REPO_ROOT, '.dockerignore'), 'utf8');
    const envExample = readFileSync(join(REPO_ROOT, '.env.example'), 'utf8');
    const composeYml = readFileSync(join(REPO_ROOT, 'docker-compose.yml'), 'utf8');
    const apiPkg = JSON.parse(readFileSync(join(API_ROOT, 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>;
    };
    const nextConfig = readFileSync(join(REPO_ROOT, 'apps/web-admin/next.config.mjs'), 'utf8');

    expect(existsSync(join(API_ROOT, 'drizzle/meta/_journal.json'))).toBe(true);
    const sqlFiles = readdirSync(join(API_ROOT, 'drizzle')).filter((f) => f.endsWith('.sql'));
    expect(sqlFiles.length).toBeGreaterThanOrEqual(1);
    expect(existsSync(join(API_ROOT, 'drizzle.config.ts'))).toBe(true);

    expect(apiPkg.dependencies.postgres).toBeDefined();
    expect(apiPkg.dependencies['drizzle-orm']).toBeDefined();
    expect(apiDockerfile).toContain("require('drizzle-orm/postgres-js/migrator')");
    expect(apiDockerfile).toContain('COPY --from=builder --chown=nestjs:nodejs /app/apps/api/drizzle ./drizzle');
    expect(apiDockerfile).toContain('node dist/src/main.js');

    expect(nextConfig).toContain("process.env.NEXT_OUTPUT_STANDALONE === '1' ? 'standalone' : undefined");
    expect(webDockerfile).toContain('ENV NEXT_OUTPUT_STANDALONE=1');
    expect(webDockerfile).toContain('COPY --from=builder --chown=nextjs:nodejs /app/apps/web-admin/.next/standalone ./');
    expect(webDockerfile).toContain('COPY --from=builder --chown=nextjs:nodejs /app/apps/web-admin/.next/static ./apps/web-admin/.next/static');
    expect(webDockerfile).toContain('CMD ["node", "apps/web-admin/server.js"]');

    expect(dockerignore).not.toMatch(/^drizzle$/m);
    expect(dockerignore).not.toMatch(/^packages$/m);

    expect(composeYml).toContain('RUN_MIGRATIONS: "true"');
    expect(composeYml).toContain('dockerfile: apps/api/Dockerfile');
    expect(composeYml).toContain('dockerfile: apps/web-admin/Dockerfile');
    expect(envExample).toContain('DATABASE_URL=');
    expect(envExample).toContain('REDIS_HOST=');
    expect(envExample).toContain('S3_PRIVATE_BUCKET=');
  });

  it('4a. Probes embedded-ddl.ts + seed.ts upgrade on accurate pre-M2 .pgdata schema', async () => {
    const pg = new PGlite();
    await pg.waitReady;

    const oldCompanyId = deterministicUuid('company:comp-donghai');
    const oldTal2Id = deterministicUuid('talent:tal-02');

    await pg.exec(`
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
        phone_verified boolean NOT NULL DEFAULT false,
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
      CREATE TABLE master_ports (
        code varchar(30) PRIMARY KEY,
        name_vi varchar(140) NOT NULL,
        name_en varchar(140) NOT NULL,
        country_code varchar(4) NOT NULL,
        is_domestic_vn boolean NOT NULL DEFAULT true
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
      CREATE TABLE seafarer_certificates (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        seafarer_id uuid NOT NULL REFERENCES seafarer_profiles(user_id) ON DELETE CASCADE,
        cert_type_code varchar(50) NOT NULL,
        cert_number varchar(100) NOT NULL,
        issuing_authority varchar(160),
        issue_date date,
        expiry_date date,
        private_file_key varchar(512),
        verify_status verification_status NOT NULL DEFAULT 'PENDING',
        verified_by_admin_id uuid REFERENCES users(id),
        last_expiry_alert_days integer,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE seafarer_talents (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        full_name varchar(120) NOT NULL,
        rank_code varchar(40) NOT NULL,
        department varchar(20) NOT NULL DEFAULT 'DECK',
        certificate_grade_vi varchar(200) NOT NULL DEFAULT 'GCNKNCM',
        total_sea_months integer NOT NULL DEFAULT 0,
        preferred_vessel_types jsonb NOT NULL DEFAULT '["BULK_CARRIER"]'::jsonb,
        preferred_route route_scope NOT NULL DEFAULT 'BOTH',
        is_available boolean NOT NULL DEFAULT true,
        ready_to_join_date varchar(30) NOT NULL DEFAULT '2027-01-01',
        expected_salary_min integer NOT NULL DEFAULT 0,
        expected_currency currency_code NOT NULL DEFAULT 'VND',
        verified_cert_codes jsonb NOT NULL DEFAULT '[]'::jsonb,
        home_city_vi varchar(120) NOT NULL DEFAULT 'Hải Phòng',
        english_level_vi varchar(160) NOT NULL DEFAULT 'Basic',
        preferred_countries jsonb NOT NULL DEFAULT '["VN"]'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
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
      CREATE TABLE company_members (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        member_role varchar(30) NOT NULL DEFAULT 'OWNER',
        created_at timestamptz NOT NULL DEFAULT now()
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
      CREATE TABLE sea_service_logs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        seafarer_id uuid NOT NULL REFERENCES seafarer_profiles(user_id) ON DELETE CASCADE,
        vessel_name varchar(140) NOT NULL,
        vessel_type_code varchar(40) NOT NULL,
        imo_or_vr_number varchar(40),
        flag_state varchar(60),
        dwt integer,
        grt integer,
        engine_kw integer,
        main_engine_make varchar(80),
        rank_code varchar(40) NOT NULL,
        company_name varchar(160),
        sign_on_date date NOT NULL,
        sign_off_date date,
        months_served integer NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      INSERT INTO companies (id, name, verify_status) VALUES ('${oldCompanyId}', 'Old Dong Hai', 'VERIFIED');
      INSERT INTO seafarer_talents (id, user_id, full_name, rank_code) VALUES ('${oldTal2Id}', NULL, 'Old Talent 2', 'SECOND_ENGINEER');
    `);

    await ensureEmbeddedSchema(pg);
    const db = drizzlePglite(pg, { schema }) as unknown as DrizzleDatabase;
    await seedDatabase(db);
    // Second pass verifies idempotency
    await ensureEmbeddedSchema(pg);
    await seedDatabase(db);

    const [tal2] = await db
      .select()
      .from(schema.seafarerTalents)
      .where(eq(schema.seafarerTalents.id, oldTal2Id))
      .limit(1);
    expect(tal2?.userId).toBeTruthy();
    expect(tal2?.defaultCvId).toBeTruthy();

    await db.insert(schema.otpCodes).values({
      email: null,
      targetPhone: '0909888777',
      codeHash: 'abc',
      purpose: 'VERIFY_PHONE',
      channel: 'SMS',
      expiresAt: new Date(Date.now() + 60_000),
    });

    await db.insert(schema.jobPosts).values({
      companyId: oldCompanyId,
      title: 'Upgraded Pending KYC Job',
      rankCode: 'CHIEF_OFFICER',
      vesselTypeCode: 'BULK_CARRIER',
      salaryMin: 5000,
      currency: 'USD',
      status: 'PENDING_KYC',
    });

    await pg.close();
  });

  it('4b. Deduplicates pre-M2 duplicate (job_id, seafarer_id) applications, retaining latest row, during embedded-ddl.ts upgrade', async () => {
    const pg = new PGlite();
    await pg.waitReady;

    const uid = deterministicUuid('probe:dup-user');
    const cid = deterministicUuid('probe:dup-company');
    const jid = deterministicUuid('probe:dup-job');

    await ensureEmbeddedSchema(pg);
    // Drop unique index to simulate pre-M2 non-unique index with duplicate rows
    await pg.exec(`
      DROP INDEX IF EXISTS applications_job_seafarer_uidx;
      CREATE INDEX applications_job_seafarer_idx ON applications (job_id, seafarer_id);
      INSERT INTO users (id, full_name, email, password_hash, role) VALUES ('${uid}', 'Dup Test', 'dup@test.vn', 'h', 'SEAFARER');
      INSERT INTO seafarer_profiles (user_id) VALUES ('${uid}');
      INSERT INTO companies (id, name) VALUES ('${cid}', 'Dup Co');
      INSERT INTO job_posts (id, company_id, title, rank_code, vessel_type_code, salary_min, currency)
        VALUES ('${jid}', '${cid}', 'Dup Job', 'CHIEF_OFFICER', 'BULK_CARRIER', 5000, 'USD');
      INSERT INTO applications (job_id, seafarer_id, cover_note, created_at)
        VALUES ('${jid}', '${uid}', 'older-app', '2026-01-01T00:00:00Z');
      INSERT INTO applications (job_id, seafarer_id, cover_note, created_at)
        VALUES ('${jid}', '${uid}', 'latest-app', '2026-02-01T00:00:00Z');
    `);

    await expect(ensureEmbeddedSchema(pg)).resolves.toBeUndefined();

    const db = drizzlePglite(pg, { schema }) as unknown as DrizzleDatabase;
    const remaining = await db
      .select({ coverNote: schema.applications.coverNote })
      .from(schema.applications)
      .where(eq(schema.applications.jobId, jid));

    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.coverNote).toBe('latest-app');

    // Unique index must reject subsequent duplicate inserts
    await expect(
      pg.exec(`INSERT INTO applications (job_id, seafarer_id) VALUES ('${jid}', '${uid}');`),
    ).rejects.toThrow();

    await pg.close();
  });

  it('5a. Passes R3 Static Audit with zero banned identifiers across all 4 workspaces', () => {
    const targetRoots = [
      join(REPO_ROOT, 'apps/mobile'),
      join(REPO_ROOT, 'apps/web-admin'),
      join(REPO_ROOT, 'apps/api/src'),
      join(REPO_ROOT, 'packages/maritime-constants'),
    ];
    const allFiles = targetRoots.flatMap((d) =>
      collectFiles(d, new Set(['.ts', '.tsx', '.js', '.jsx'])),
    );

    const j = (...parts: string[]) => parts.join('');
    const ju = (...parts: string[]) => parts.join('_');
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wb = (terms: string[], flags = '') =>
      new RegExp(`\\b(${terms.map(esc).join('|')})\\b`, flags);

    const forbidden: Array<{ name: string; regex: RegExp }> = [
      {
        name: 'banned_demo_email',
        regex: new RegExp(esc(j('haidang', '.seafarer', '@crewlink.vn'))),
      },
      {
        name: 'banned_demo_name',
        regex: new RegExp(esc(j('Nguyễn ', 'Hải ', 'Đăng'))),
      },
      {
        name: 'banned_demo_seaman_book',
        regex: new RegExp(esc(j('VN-HP-', '2024889'))),
      },
      {
        name: 'banned_demo_phone',
        regex: new RegExp(esc(j('0912', '686899'))),
      },
      {
        name: 'banned_demo_certs',
        regex: wb([ju('DEFAULT', 'DEMO', 'CERTS')]),
      },
      {
        name: 'banned_sample_raw_cv',
        regex: wb([ju('SAMPLE', 'RAW', 'CV', 'SNIPPETS')]),
      },
      {
        name: 'banned_cv_gallery_presets',
        regex: wb([ju('CV', 'GALLERY', 'PRESETS')]),
      },
      {
        name: 'banned_apply_profile_template',
        regex: wb([j('apply', 'Profile', 'Template')]),
      },
      {
        name: 'banned_profile_templates_endpoint',
        regex: wb([j('list', 'Profile', 'Templates'), j('profile', '-', 'templates')]),
      },
      {
        name: 'banned_default_vault_constants',
        regex: wb([
          ju('DEFAULT', 'SEA', 'SERVICES'),
          ju('INITIAL', 'DEFAULT', 'CV'),
          ju('DEFAULT', 'RECENT', 'SEARCHES'),
        ]),
      },
      {
        name: 'banned_matching_template_helpers',
        regex: wb([
          j('handle', 'Apply', 'Matching', 'Template'),
          j('quick', 'Template', 'Prompt'),
        ]),
      },
      {
        name: 'banned_auth_bypass_identifiers',
        regex: wb(
          [
            j('quick', 'Login'),
            j('demo', 'Login'),
            j('bypass', 'Auth'),
            j('impersonate', 'User'),
            j('x-', 'impersonate'),
          ],
          'i',
        ),
      },
    ];

    const hits: string[] = [];
    for (const file of allFiles) {
      const content = readFileSync(file, 'utf8');
      for (const pat of forbidden) {
        if (pat.regex.test(content)) {
          hits.push(`${pat.name} in ${file.replace(REPO_ROOT, '')}`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it('5b. Verifies 5-language (vi, en, zh, ja, ko) dictionary parity across all maritime-constants & m5-i18n dictionaries', () => {
    const langs = SUPPORTED_LANGUAGES.map((l) => l.code);
    expect(langs).toEqual(['vi', 'en', 'zh', 'ja', 'ko']);

    const dicts: Array<{ name: string; record: Record<string, unknown> }> = [
      { name: 'UI_DICTIONARIES', record: UI_DICTIONARIES },
      { name: 'EXTRA_UI_DICTIONARIES', record: EXTRA_UI_DICTIONARIES },
      { name: 'LIFECYCLE_DICTIONARIES', record: LIFECYCLE_DICTIONARIES },
      { name: 'CV_UI_DICTIONARIES', record: CV_UI_DICTIONARIES },
      { name: 'LEGAL_TERMS_CONTENT', record: LEGAL_TERMS_CONTENT },
      { name: 'PRIVACY_POLICY_CONTENT', record: PRIVACY_POLICY_CONTENT },
    ];

    for (const d of dicts) {
      const viLeaves = collectLeafKeys(d.record.vi);
      expect(viLeaves.size).toBeGreaterThan(0);

      for (const lang of langs) {
        expect(d.record[lang], `${d.name} missing ${lang}`).toBeDefined();
        const leaves = collectLeafKeys(d.record[lang]);
        const missingKeys = [...viLeaves.keys()].filter((k) => !leaves.has(k));
        const emptyKeys = [...leaves.entries()]
          .filter(([, v]) => typeof v !== 'string' || v.trim().length === 0)
          .map(([k]) => k);

        expect(missingKeys, `${d.name}.${lang} missing keys`).toEqual([]);
        expect(emptyKeys, `${d.name}.${lang} empty values`).toEqual([]);
      }
    }

    const m5Src = readFileSync(join(REPO_ROOT, 'apps/mobile/src/constants/m5-i18n.ts'), 'utf8');
    const tupleMatches = m5Src.matchAll(/^\s*(\w+):\s*\[([^\]]+)\],/gm);
    let tupleCount = 0;
    for (const tm of tupleMatches) {
      tupleCount += 1;
      const items = tm[2]!
        .split(/',\s*'/)
        .map((s) => s.replace(/^'|'$/g, '').trim())
        .filter(Boolean);
      expect(items.length, `m5-i18n key ${tm[1]} must have 5 translations`).toBe(5);
    }
    expect(tupleCount).toBeGreaterThan(30);
  });
});
