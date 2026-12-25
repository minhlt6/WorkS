import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { chromium, type Browser, type Page, type Request, type Response } from 'playwright-core';

interface CheckResult {
  group: 'RBAC' | 'UI_MOBILE' | 'UI_WEB_ADMIN' | 'R3_AUDIT';
  name: string;
  ok: boolean;
  durationMs: number;
  detail?: string;
}

interface VerifyAllReport {
  timestamp: string;
  apiUrl: string;
  webUrl: string;
  mobileUrl: string;
  summary: {
    total: number;
    passed: number;
    failed: number;
  };
  results: CheckResult[];
}

interface HttpResp {
  status: number;
  ok: boolean;
  json: unknown;
  text: string;
}

function parseArgs(argv: string[]) {
  const args: Record<string, string> = {};
  for (const raw of argv) {
    if (!raw.startsWith('--')) continue;
    const eq = raw.indexOf('=');
    if (eq === -1) {
      args[raw.slice(2)] = 'true';
    } else {
      args[raw.slice(2, eq)] = raw.slice(eq + 1);
    }
  }
  return {
    apiUrl: (args['api-url'] ?? 'http://localhost:4000/api/v1').replace(/\/+$/, ''),
    webUrl: (args['web-url'] ?? 'http://localhost:3000').replace(/\/+$/, ''),
    mobileUrl: (args['mobile-url'] ?? 'http://localhost:8081').replace(/\/+$/, ''),
    suite: (args.suite ?? 'all').toLowerCase(),
    out: args.out ?? 'scripts/verify/verify-all-result.json',
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

async function apiFetch(
  url: string,
  options: RequestInit & { token?: string } = {},
  timeoutMs = 15000,
): Promise<HttpResp> {
  const { token, headers, ...rest } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const reqHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(headers as Record<string, string> | undefined),
    };
    if (token) {
      reqHeaders.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(url, {
      ...rest,
      headers: reqHeaders,
      signal: controller.signal,
    });
    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: res.status, ok: res.ok, json, text };
  } finally {
    clearTimeout(timer);
  }
}

function findBrowserExecutable(): string | null {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return null;
}

async function waitForNetworkQuiescence(page: Page, quietMs = 350, maxWaitMs = 5000) {
  let inFlight = 0;
  let lastChange = Date.now();
  const isTracked = (req: Request) =>
    req.url().includes('/api/v1/') && req.resourceType() !== 'websocket';
  const onReq = (req: Request) => {
    if (!isTracked(req)) return;
    inFlight += 1;
    lastChange = Date.now();
  };
  const onDone = (req: Request) => {
    if (!isTracked(req)) return;
    inFlight = Math.max(0, inFlight - 1);
    lastChange = Date.now();
  };
  page.on('request', onReq);
  page.on('requestfinished', onDone);
  page.on('requestfailed', onDone);
  const deadline = Date.now() + maxWaitMs;
  try {
    while (Date.now() < deadline) {
      if (inFlight === 0 && Date.now() - lastChange >= quietMs) return;
      await page.waitForTimeout(50);
    }
  } finally {
    page.off('request', onReq);
    page.off('requestfinished', onDone);
    page.off('requestfailed', onDone);
  }
}

async function closeWithTimeout(fn: () => Promise<void>, label: string, ms = 3000) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      fn(),
      new Promise<void>((resolve) => {
        timer = setTimeout(() => {
          console.log(`  [warn] ${label} timed out after ${ms}ms; continuing.`);
          resolve();
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

class SuiteRunner {
  readonly results: CheckResult[] = [];

  async check(
    group: CheckResult['group'],
    name: string,
    fn: () => Promise<string | void> | string | void,
  ): Promise<boolean> {
    const start = performance.now();
    try {
      const detail = await fn();
      const durationMs = round2(performance.now() - start);
      this.results.push({ group, name, ok: true, durationMs, ...(detail ? { detail } : {}) });
      console.log(`  [PASS] [${group}] ${name} (${durationMs}ms)${detail ? ` — ${detail}` : ''}`);
      return true;
    } catch (err) {
      const durationMs = round2(performance.now() - start);
      const detail = err instanceof Error ? err.message : String(err);
      this.results.push({ group, name, ok: false, durationMs, detail });
      console.error(`  [FAIL] [${group}] ${name} (${durationMs}ms) — ${detail}`);
      return false;
    }
  }
}

interface AuthSessionPayload {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    role: 'SEAFARER' | 'EMPLOYER' | 'ADMIN';
  };
}

const SEEDED_ACCOUNTS = {
  SEAFARER: {
    email: process.env.SEAFARER_EMAIL ?? 'seafarer@crewlink.vn',
    password: process.env.SEAFARER_PASSWORD ?? 'Seafarer@123456',
  },
  EMPLOYER: {
    email: process.env.EMPLOYER_EMAIL ?? 'crewing@donghaishipping.vn',
    password: process.env.EMPLOYER_PASSWORD ?? 'Employer@123456',
  },
  ADMIN: {
    email: process.env.ADMIN_EMAIL ?? 'admin@crewlink.vn',
    password: process.env.ADMIN_PASSWORD ?? 'Admin@123456',
  },
};

function buildSampleCvPayload(id: string, ownerEmail: string, fullName: string) {
  return {
    id,
    ownerEmail,
    cvTitle: 'Verify Acceptance CV',
    isDefaultForApply: false,
    layoutStyle: 'topcv-modern-split',
    themeColor: 'TOPCV_GREEN',
    docLanguage: 'BILINGUAL',
    sourceTemplateId: null,
    hiddenSections: [],
    sectionOrder: ['SUMMARY', 'EXPERIENCE', 'CERTIFICATES', 'EDUCATION', 'SKILLS', 'REFERENCES'],
    hiddenPersonalFields: [],
    customPersonalFields: [],
    customSections: [],
    avatarInitialsOrUrl: 'VS',
    fullName,
    targetPositionTitle: 'Chief Officer',
    rankCode: 'CHIEF_OFFICER',
    certificateGradeText: 'STCW II/2',
    phone: '0903111222',
    email: ownerEmail,
    dateOfBirth: '1993-05-10',
    addressText: 'Hải Phòng',
    seamanBookNumber: 'SB-VERIFY-001',
    passportNumber: 'P-VERIFY-001',
    availabilityText: 'Ready',
    readyToJoinDate: '2027-01-10',
    expectedSalaryText: '6,800 USD/month',
    expectedSalaryMin: 6800,
    expectedCurrency: 'USD',
    summaryText: 'Experienced bulk carrier officer for black-box verification.',
    experiences: [
      {
        id: 'exp-verify-1',
        vesselOrCompany: 'MV VERIFY STAR',
        roleTitle: 'Chief Officer',
        vesselSpecs: '38,000 DWT Bulk Carrier',
        periodText: '2024 - 2026',
        monthsServed: 24,
        vesselTypeCode: 'BULK_CARRIER',
        rankCode: 'CHIEF_OFFICER',
        dwt: 38000,
        engineKw: 6800,
        achievementsText: 'Safe cargo operations.',
      },
    ],
    certificates: [
      {
        id: 'cert-verify-1',
        certTypeCode: 'COC_STCW_OFFICER',
        title: 'CoC Chief Officer',
        certNumber: 'COC-VERIFY-01',
        issuer: 'VINAMARINE',
        expiryText: '2029-12-31',
      },
    ],
    educations: [],
    skills: [],
    references: [],
  };
}

// ============================================================================
// 1. API RBAC & Guest Browsing Matrix (§3.1, §4.2, §5.3)
// ============================================================================
async function runApiRbacSuite(runner: SuiteRunner, apiUrl: string): Promise<{
  activeJobId: string | null;
  employerAppIdWithCv: string | null;
}> {
  console.log('\n=== Suite 1: API RBAC, Auth & Guest Browsing Matrix ===');

  const sessions: {
    seafarer1?: AuthSessionPayload;
    seafarer2?: AuthSessionPayload;
    employer1?: AuthSessionPayload;
    employer2?: AuthSessionPayload;
    admin1?: AuthSessionPayload;
  } = {};

  // 1.1 Seeded logins
  for (const role of ['SEAFARER', 'EMPLOYER', 'ADMIN'] as const) {
    const creds = SEEDED_ACCOUNTS[role];
    await runner.check('RBAC', `Seeded ${role} login (${creds.email})`, async () => {
      const res = await apiFetch(`${apiUrl}/auth/login`, {
        method: 'POST',
        body: JSON.stringify({
          identifier: creds.email,
          password: creds.password,
          deviceName: 'Verify-All Runner',
        }),
      });
      assert(res.status === 200, `Expected 200, got ${res.status}: ${res.text.slice(0, 200)}`);
      const payload = res.json as AuthSessionPayload;
      assert(payload?.accessToken && payload?.refreshToken, 'Missing accessToken or refreshToken');
      assert(payload.user?.role === role, `Expected role=${role}, got ${payload.user?.role}`);
      if (role === 'SEAFARER') sessions.seafarer1 = payload;
      if (role === 'EMPLOYER') sessions.employer1 = payload;
      if (role === 'ADMIN') sessions.admin1 = payload;
      return `role=${payload.user.role}`;
    });
  }

  // 1.2 Refresh token rotation
  await runner.check('RBAC', 'POST /auth/refresh rotates token & invalidates old token', async () => {
    const loginRes = await apiFetch(`${apiUrl}/auth/login`, {
      method: 'POST',
      body: JSON.stringify({
        identifier: SEEDED_ACCOUNTS.SEAFARER.email,
        password: SEEDED_ACCOUNTS.SEAFARER.password,
        deviceName: 'Verify Rotation Test',
      }),
    });
    assert(loginRes.status === 200, `Login failed: ${loginRes.status}`);
    const s = loginRes.json as AuthSessionPayload;

    const refreshRes = await apiFetch(`${apiUrl}/auth/refresh`, {
      method: 'POST',
      body: JSON.stringify({ refreshToken: s.refreshToken }),
    });
    assert(refreshRes.status === 200, `Expected 200 on refresh, got ${refreshRes.status}`);
    const rotated = refreshRes.json as AuthSessionPayload;
    assert(Boolean(rotated?.accessToken && rotated?.refreshToken), 'Missing rotated tokens');
    assert(rotated.refreshToken !== s.refreshToken, 'Refresh token did not rotate');

    const replayRes = await apiFetch(`${apiUrl}/auth/refresh`, {
      method: 'POST',
      body: JSON.stringify({ refreshToken: s.refreshToken }),
    });
    assert(replayRes.status === 401, `Expected 401 on replayed old refreshToken, got ${replayRes.status}`);
    return 'rotated + old token rejected (401)';
  });

  // 1.3 Registration rejects ADMIN role & allows fresh SEAFARER/EMPLOYER for cross-tenant tests
  await runner.check('RBAC', 'POST /auth/register rejects ADMIN role', async () => {
    const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const res = await apiFetch(`${apiUrl}/auth/register`, {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Unauthorized Admin',
        email: `bad.admin.${suffix}@crewlink.vn`,
        phone: `098${suffix.slice(-7)}`,
        password: 'Password@123',
        role: 'ADMIN',
      }),
    });
    assert(res.status === 400 || res.status === 403, `Expected 400/403, got ${res.status}`);
    return `status=${res.status}`;
  });

  const uniqueSuffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  await runner.check('RBAC', 'Register secondary SEAFARER & EMPLOYER for cross-tenant checks', async () => {
    const s2Res = await apiFetch(`${apiUrl}/auth/register`, {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Secondary Verify Seafarer',
        email: `verify.sf.${uniqueSuffix}@crewlink.vn`,
        phone: `091${uniqueSuffix.slice(-7)}`,
        password: 'Verify@123456',
        role: 'SEAFARER',
      }),
    });
    assert(s2Res.status === 200 || s2Res.status === 201, `seafarer2 register failed: ${s2Res.status} ${s2Res.text}`);
    sessions.seafarer2 = s2Res.json as AuthSessionPayload;

    const e2Res = await apiFetch(`${apiUrl}/auth/register`, {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Secondary Verify Employer',
        email: `verify.emp.${uniqueSuffix}@crewlink.vn`,
        phone: `092${uniqueSuffix.slice(-7)}`,
        password: 'Verify@123456',
        role: 'EMPLOYER',
        companyName: `Verify Shipping ${uniqueSuffix}`,
        companyType: 'MANNING_AGENCY',
      }),
    });
    assert(e2Res.status === 200 || e2Res.status === 201, `employer2 register failed: ${e2Res.status} ${e2Res.text}`);
    sessions.employer2 = e2Res.json as AuthSessionPayload;
    return 'secondary tenants created';
  });

  // 1.4 Public / Guest endpoints
  let publicJobId = '';
  await runner.check('RBAC', 'Guest GET /jobs -> 200', async () => {
    const res = await apiFetch(`${apiUrl}/jobs`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const data = res.json as { items?: Array<{ id: string }> };
    assert(Array.isArray(data?.items) && data.items.length > 0, 'Expected non-empty jobs list');
    publicJobId = data.items[0]!.id;
    return `count=${data.items.length}`;
  });

  await runner.check('RBAC', 'Guest GET /jobs/:id (active) -> 200', async () => {
    assert(publicJobId, 'No active job ID available');
    const res = await apiFetch(`${apiUrl}/jobs/${publicJobId}`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    return `id=${publicJobId}`;
  });

  await runner.check('RBAC', 'GET /profile-templates -> 404 (removed per R3)', async () => {
    const guestRes = await apiFetch(`${apiUrl}/profile-templates`);
    assert(guestRes.status === 404, `Expected 404 for Guest, got ${guestRes.status}`);
    if (sessions.seafarer1) {
      const sfRes = await apiFetch(`${apiUrl}/profile-templates`, { token: sessions.seafarer1.accessToken });
      assert(sfRes.status === 404, `Expected 404 for SEAFARER, got ${sfRes.status}`);
    }
    return '404 confirmed';
  });

  // Create test jobs for employer1 and employer2 so we have guaranteed company-owned jobs for persistence, pause->404, and cross-tenant checks
  let emp1CompanyId = '';
  let emp1JobId = '';
  let emp2JobId = '';
  let adminSampleCompanyId = '';
  let adminSampleCompanyOrigStatus = 'VERIFIED';

  if (sessions.employer1) {
    const emp1Session = sessions.employer1;
    await runner.check('RBAC', 'EMPLOYER GET /employer/fleet & POST /employer/fleet -> 200/201', async () => {
      const listRes = await apiFetch(`${apiUrl}/employer/fleet`, { token: emp1Session.accessToken });
      assert(listRes.status === 200, `GET /employer/fleet expected 200, got ${listRes.status}`);
      const fleet = listRes.json as Array<{ id: string; companyId: string }>;
      assert(Array.isArray(fleet), 'Expected fleet array');
      if (fleet[0]?.companyId) {
        emp1CompanyId = fleet[0].companyId;
      }

      const createRes = await apiFetch(`${apiUrl}/employer/fleet`, {
        method: 'POST',
        token: emp1Session.accessToken,
        body: JSON.stringify({
          name: `MV VERIFY FLEET ${uniqueSuffix.slice(-4)}`,
          vesselTypeCode: 'BULK_CARRIER',
          routeScope: 'INTERNATIONAL',
          imoOrVrNumber: `IMO 9${uniqueSuffix.slice(-6)}`,
          flagState: 'Panama',
          dwt: 32000,
          grt: 19500,
          engineKw: 6200,
          mainEngineMake: 'MAN B&W',
          buildYear: 2021,
        }),
      });
      assert(createRes.status === 201 || createRes.status === 200, `POST /employer/fleet expected 201/200, got ${createRes.status}`);
      const vessel = createRes.json as { id: string; companyId: string };
      if (!emp1CompanyId && vessel?.companyId) emp1CompanyId = vessel.companyId;
      assert(Boolean(emp1CompanyId), 'Could not determine employer1 companyId');
      return `companyId=${emp1CompanyId}`;
    });

    await runner.check('RBAC', 'EMPLOYER POST /jobs persists & appears in GET /jobs', async () => {
      const createJobRes = await apiFetch(`${apiUrl}/jobs`, {
        method: 'POST',
        token: emp1Session.accessToken,
        body: JSON.stringify({
          rankCode: 'CHIEF_OFFICER',
          vesselTypeCode: 'BULK_CARRIER',
          routeScope: 'INTERNATIONAL',
          routeLabelVi: 'Verify Route East Asia',
          salaryMin: 6900,
          salaryMax: 7400,
          currency: 'USD',
          joiningPortCode: 'VN_HPH',
          workCountryCode: 'VN',
          crewNationalityMode: 'OPEN_GLOBAL',
          estimatedSignOnDate: '2027-02-15',
          contractMonths: 6,
          isUrgent: false,
          acceptsNewOrCadet: false,
          requiredCertCodes: ['SEAMAN_BOOK', 'COC_STCW_OFFICER', 'STCW_BST'],
          highlightsVi: ['Verify highlight 1'],
          descriptionVi: 'Automated verification test vacancy for Chief Officer bulk carrier.',
          welfareVi: ['Full P&I'],
        }),
      });
      assert(
        createJobRes.status === 201 || createJobRes.status === 200,
        `POST /jobs expected 201/200, got ${createJobRes.status}: ${createJobRes.text}`,
      );
      const created = createJobRes.json as { id: string; company?: { id: string } };
      emp1JobId = created.id;
      if (!emp1CompanyId && created.company?.id) emp1CompanyId = created.company.id;

      const jobsRes = await apiFetch(`${apiUrl}/jobs`);
      assert(jobsRes.status === 200, `GET /jobs failed: ${jobsRes.status}`);
      const items = (jobsRes.json as { items: Array<{ id: string }> }).items;
      assert(items.some((j) => j.id === emp1JobId), `Created job ${emp1JobId} missing from GET /jobs`);
      return `jobId=${emp1JobId}`;
    });
  }

  if (sessions.employer2) {
    const e2JobRes = await apiFetch(`${apiUrl}/jobs`, {
      method: 'POST',
      token: sessions.employer2.accessToken,
      body: JSON.stringify({
        rankCode: 'SECOND_ENGINEER',
        vesselTypeCode: 'OIL_TANKER',
        routeScope: 'INTERNATIONAL',
        routeLabelVi: 'Verify Secondary Employer Route',
        salaryMin: 7100,
        salaryMax: 7800,
        currency: 'USD',
        joiningPortCode: 'SG_SIN',
        workCountryCode: 'SG',
        crewNationalityMode: 'OPEN_GLOBAL',
        estimatedSignOnDate: '2027-02-20',
        contractMonths: 6,
        isUrgent: false,
        acceptsNewOrCadet: false,
        requiredCertCodes: ['SEAMAN_BOOK', 'COC_STCW_ENGINEER', 'STCW_BST'],
        highlightsVi: ['Verify highlight 2'],
        descriptionVi: 'Secondary employer verification vacancy for cross-tenant testing.',
        welfareVi: ['Full P&I'],
      }),
    });
    if (e2JobRes.ok) {
      emp2JobId = (e2JobRes.json as { id: string }).id;
    }
  }

  if (sessions.admin1) {
    const overviewRes = await apiFetch(`${apiUrl}/admin/overview`, { token: sessions.admin1.accessToken });
    if (overviewRes.ok) {
      const ov = overviewRes.json as {
        companies?: Array<{ id: string; verifyStatus: string }>;
        recentApplications?: Array<{ attachedCvSnapshot?: unknown }>;
      };
      adminSampleCompanyId = ov.companies?.[0]?.id ?? emp1CompanyId;
      adminSampleCompanyOrigStatus = ov.companies?.[0]?.verifyStatus ?? 'VERIFIED';
    }
  }

  // Non-active / PAUSED job returns 404 to Guest
  if (sessions.admin1 && emp2JobId) {
    const admSession = sessions.admin1;
    await runner.check('RBAC', 'Guest GET /jobs/:id (PAUSED/non-active) -> 404', async () => {
      const pauseRes = await apiFetch(`${apiUrl}/admin/jobs/${emp2JobId}/status`, {
        method: 'PATCH',
        token: admSession.accessToken,
        body: JSON.stringify({ status: 'PAUSED' }),
      });
      assert(pauseRes.status === 200, `Admin pause failed: ${pauseRes.status}`);

      const guestPaused = await apiFetch(`${apiUrl}/jobs/${emp2JobId}`);
      assert(guestPaused.status === 404, `Expected 404 for paused job, got ${guestPaused.status}`);

      const guestMissing = await apiFetch(`${apiUrl}/jobs/00000000-0000-0000-0000-000000000000`);
      assert(guestMissing.status === 404, `Expected 404 for missing job, got ${guestMissing.status}`);

      const restoreRes = await apiFetch(`${apiUrl}/admin/jobs/${emp2JobId}/status`, {
        method: 'PATCH',
        token: admSession.accessToken,
        body: JSON.stringify({ status: 'ACTIVE' }),
      });
      assert(restoreRes.status === 200, `Admin restore failed: ${restoreRes.status}`);
      return 'paused=404, missing=404';
    });
  }

  // 1.5 Unauthenticated 401 checks across ALL protected routes
  const protectedCases: Array<{ label: string; method: string; path: string; body?: unknown }> = [
    { label: 'GET /auth/me', method: 'GET', path: '/auth/me' },
    { label: 'POST /jobs', method: 'POST', path: '/jobs', body: {} },
    { label: 'POST /jobs/:id/apply', method: 'POST', path: `/jobs/${emp1JobId || publicJobId}/apply`, body: {} },
    { label: 'GET /applications', method: 'GET', path: '/applications' },
    { label: 'GET /applications/:id', method: 'GET', path: '/applications/00000000-0000-0000-0000-000000000001' },
    { label: 'PATCH /applications/:id/stage', method: 'PATCH', path: '/applications/00000000-0000-0000-0000-000000000001/stage', body: { stage: 'SHORTLISTED' } },
    { label: 'GET /employer/fleet', method: 'GET', path: '/employer/fleet' },
    { label: 'POST /employer/fleet', method: 'POST', path: '/employer/fleet', body: {} },
    { label: 'GET /seafarer/profile', method: 'GET', path: '/seafarer/profile' },
    { label: 'PUT /seafarer/profile', method: 'PUT', path: '/seafarer/profile', body: {} },
    { label: 'GET /seafarer/cvs', method: 'GET', path: '/seafarer/cvs' },
    { label: 'POST /seafarer/cvs', method: 'POST', path: '/seafarer/cvs', body: {} },
    { label: 'PUT /seafarer/cvs/:id', method: 'PUT', path: '/seafarer/cvs/verify-cv-id', body: {} },
    { label: 'DELETE /seafarer/cvs/:id', method: 'DELETE', path: '/seafarer/cvs/verify-cv-id' },
    { label: 'GET /talents', method: 'GET', path: '/talents' },
    { label: 'POST /talents', method: 'POST', path: '/talents', body: {} },
    { label: 'GET /admin/overview', method: 'GET', path: '/admin/overview' },
    { label: 'PATCH /admin/companies/:id/verify', method: 'PATCH', path: `/admin/companies/${adminSampleCompanyId || '00000000-0000-0000-0000-000000000001'}/verify`, body: { verifyStatus: 'VERIFIED' } },
    { label: 'PATCH /admin/jobs/:id/status', method: 'PATCH', path: `/admin/jobs/${emp1JobId || publicJobId}/status`, body: { status: 'ACTIVE' } },
  ];

  await runner.check('RBAC', `Unauthenticated Guest -> 401 on all ${protectedCases.length} protected endpoints + invalid JWT`, async () => {
    const failures: string[] = [];
    for (const c of protectedCases) {
      const res = await apiFetch(`${apiUrl}${c.path}`, {
        method: c.method,
        ...(c.body !== undefined ? { body: JSON.stringify(c.body) } : {}),
      });
      if (res.status !== 401) {
        failures.push(`${c.label}=${res.status}`);
      }
    }
    const invalidJwt = await apiFetch(`${apiUrl}/auth/me`, { token: 'invalid.jwt.token' });
    if (invalidJwt.status !== 401) {
      failures.push(`invalid-jwt=${invalidJwt.status}`);
    }
    assert(failures.length === 0, `Non-401 responses: ${failures.join(', ')}`);
    return `${protectedCases.length + 1} checks = 401`;
  });

  // 1.6 SEAFARER role matrix + persistence + application snapshot payload checks
  let app1Id = '';
  let app2Id = '';
  if (sessions.seafarer1 && emp1JobId) {
    const sf1Session = sessions.seafarer1;
    const sfToken = sf1Session.accessToken;
    const sfEmail = sf1Session.user.email;

    await runner.check('RBAC', 'SEAFARER PUT /seafarer/profile persists & ignores ?email spoofing', async () => {
      const origRes = await apiFetch(`${apiUrl}/seafarer/profile`, { token: sfToken });
      assert(origRes.status === 200, `GET /seafarer/profile expected 200, got ${origRes.status}`);
      const orig = origRes.json as Record<string, unknown>;

      const updatePayload = {
        homeCityVi: 'Đà Nẵng',
        nearestPortCode: 'VN_DAD',
        currentRankCode: (orig.currentRankCode as string) || 'CHIEF_OFFICER',
        certificateGradeVi: (orig.certificateGradeVi as string) || 'GCNKNCM Sĩ quan Boong',
        englishLevelVi: (orig.englishLevelVi as string) || 'Marlins >= 75%',
        isAvailable: true,
        preferredRoute: (orig.preferredRoute as string) || 'INTERNATIONAL',
        preferredVesselTypes: Array.isArray(orig.preferredVesselTypes) && orig.preferredVesselTypes.length
          ? orig.preferredVesselTypes
          : ['BULK_CARRIER'],
        expectedSalaryMin: 7150,
        expectedCurrency: 'USD',
      };
      const putRes = await apiFetch(`${apiUrl}/seafarer/profile`, {
        method: 'PUT',
        token: sfToken,
        body: JSON.stringify(updatePayload),
      });
      assert(putRes.status === 200, `PUT /seafarer/profile expected 200, got ${putRes.status}: ${putRes.text}`);

      const readBack = await apiFetch(`${apiUrl}/seafarer/profile`, { token: sfToken });
      assert(readBack.status === 200, `Readback expected 200, got ${readBack.status}`);
      const rb = readBack.json as { homeCityVi?: string; expectedSalaryMin?: number; email?: string };
      assert(rb.homeCityVi === 'Đà Nẵng' && rb.expectedSalaryMin === 7150, `Profile did not persist: ${readBack.text}`);

      // Email spoofing check
      const spoofRes = await apiFetch(`${apiUrl}/seafarer/profile?email=other.spoof@crewlink.vn`, {
        token: sfToken,
      });
      assert(
        spoofRes.status === 403 ||
          (spoofRes.status === 200 && (spoofRes.json as { email?: string }).email === sfEmail),
        `Email spoofing leaked other user profile: ${spoofRes.status} ${spoofRes.text}`,
      );

      // Restore original values
      await apiFetch(`${apiUrl}/seafarer/profile`, {
        method: 'PUT',
        token: sfToken,
        body: JSON.stringify({
          homeCityVi: (orig.homeCityVi as string) || 'Hải Phòng',
          nearestPortCode: (orig.nearestPortCode as string) || 'VN_HPH',
          currentRankCode: (orig.currentRankCode as string) || 'CHIEF_OFFICER',
          certificateGradeVi: (orig.certificateGradeVi as string) || 'GCNKNCM Sĩ quan Boong',
          englishLevelVi: (orig.englishLevelVi as string) || 'Marlins >= 75%',
          isAvailable: Boolean(orig.isAvailable ?? true),
          preferredRoute: (orig.preferredRoute as string) || 'INTERNATIONAL',
          preferredVesselTypes: Array.isArray(orig.preferredVesselTypes) && orig.preferredVesselTypes.length
            ? orig.preferredVesselTypes
            : ['BULK_CARRIER'],
          expectedSalaryMin: (orig.expectedSalaryMin as number) || 6800,
          expectedCurrency: (orig.expectedCurrency as string) || 'USD',
        }),
      });
      return 'persisted & restored';
    });

    await runner.check('RBAC', 'SEAFARER /seafarer/cvs CRUD & cross-user ownership (403)', async () => {
      const listBefore = await apiFetch(`${apiUrl}/seafarer/cvs`, { token: sfToken });
      assert(listBefore.status === 200, `GET /seafarer/cvs expected 200, got ${listBefore.status}`);

      const cvId = `cv-verify-${uniqueSuffix}`;
      const cvBody = buildSampleCvPayload(cvId, sfEmail, sf1Session.user.fullName);
      const createRes = await apiFetch(`${apiUrl}/seafarer/cvs`, {
        method: 'POST',
        token: sfToken,
        body: JSON.stringify(cvBody),
      });
      assert(createRes.status === 201 || createRes.status === 200, `POST /seafarer/cvs expected 201/200, got ${createRes.status}: ${createRes.text}`);

      const updateRes = await apiFetch(`${apiUrl}/seafarer/cvs/${cvId}`, {
        method: 'PUT',
        token: sfToken,
        body: JSON.stringify({ ...cvBody, cvTitle: 'Verify Acceptance CV Updated' }),
      });
      assert(updateRes.status === 200, `PUT /seafarer/cvs/:id expected 200, got ${updateRes.status}`);

      if (sessions.seafarer2) {
        const crossPut = await apiFetch(`${apiUrl}/seafarer/cvs/${cvId}`, {
          method: 'PUT',
          token: sessions.seafarer2.accessToken,
          body: JSON.stringify({ ...cvBody, cvTitle: 'Hijacked' }),
        });
        assert(crossPut.status === 403, `Expected 403 on cross-user PUT /seafarer/cvs/:id, got ${crossPut.status}`);

        const crossDel = await apiFetch(`${apiUrl}/seafarer/cvs/${cvId}`, {
          method: 'DELETE',
          token: sessions.seafarer2.accessToken,
        });
        assert(crossDel.status === 403, `Expected 403 on cross-user DELETE /seafarer/cvs/:id, got ${crossDel.status}`);
      }

      const delRes = await apiFetch(`${apiUrl}/seafarer/cvs/${cvId}`, {
        method: 'DELETE',
        token: sfToken,
      });
      assert(delRes.status === 200, `DELETE /seafarer/cvs/:id expected 200, got ${delRes.status}`);
      return `cvId=${cvId} CRUD + cross-user 403`;
    });

    await runner.check('RBAC', 'SEAFARER apply + GET /applications omits snapshot + GET /applications/:id includes snapshot', async () => {
      const cvSnapshot = buildSampleCvPayload(`cv-app-${uniqueSuffix}`, sfEmail, sf1Session.user.fullName);
      const applyRes = await apiFetch(`${apiUrl}/jobs/${emp1JobId}/apply`, {
        method: 'POST',
        token: sfToken,
        body: JSON.stringify({
          candidateName: sf1Session.user.fullName,
          candidateEmail: sfEmail,
          candidatePhone: '0903111222',
          currentRankCode: 'CHIEF_OFFICER',
          totalSeaMonths: 36,
          attachedCvId: cvSnapshot.id,
          attachedCvTitle: cvSnapshot.cvTitle,
          attachedCvSnapshot: cvSnapshot,
          coverNote: 'Black-box acceptance application',
          sharePrivateDocs: true,
          certificates: [{ certTypeCode: 'COC_STCW_OFFICER', expiryDate: '2029-12-31' }],
          seaServices: [
            { rankCode: 'CHIEF_OFFICER', vesselTypeCode: 'BULK_CARRIER', dwt: 38000, engineKw: 6800, monthsServed: 24 },
          ],
        }),
      });
      assert(applyRes.status === 201 || applyRes.status === 200, `Apply expected 201/200, got ${applyRes.status}: ${applyRes.text}`);
      app1Id = (applyRes.json as { id: string }).id;

      // Secondary seafarer applies to secondary employer's job
      if (sessions.seafarer2 && emp2JobId) {
        const sf2Session = sessions.seafarer2;
        const apply2Res = await apiFetch(`${apiUrl}/jobs/${emp2JobId}/apply`, {
          method: 'POST',
          token: sf2Session.accessToken,
          body: JSON.stringify({
            candidateName: sf2Session.user.fullName,
            candidateEmail: sf2Session.user.email,
            candidatePhone: '0911223344',
            currentRankCode: 'SECOND_ENGINEER',
            totalSeaMonths: 24,
            coverNote: 'Secondary application',
            sharePrivateDocs: true,
            certificates: [],
            seaServices: [],
          }),
        });
        assert(apply2Res.status === 201 || apply2Res.status === 200, `seafarer2 apply failed: ${apply2Res.status}`);
        app2Id = (apply2Res.json as { id: string }).id;
      }

      const listRes = await apiFetch(`${apiUrl}/applications`, { token: sfToken });
      assert(listRes.status === 200, `GET /applications expected 200, got ${listRes.status}`);
      const apps = listRes.json as Array<{
        id: string;
        attachedCvId?: string | null;
        attachedCvTitle?: string | null;
        attachedCvSnapshot?: unknown;
      }>;
      const mine = apps.find((a) => a.id === app1Id);
      assert(mine, `Created application ${app1Id} not in GET /applications`);
      assert(mine.attachedCvId === cvSnapshot.id, 'attachedCvId missing from list item');
      assert(
        mine.attachedCvSnapshot === undefined || mine.attachedCvSnapshot === null,
        'GET /applications list item MUST omit attachedCvSnapshot',
      );
      if (app2Id) {
        assert(!apps.some((a) => a.id === app2Id), 'SEAFARER GET /applications leaked another user application');
      }

      const detailRes = await apiFetch(`${apiUrl}/applications/${app1Id}`, { token: sfToken });
      assert(detailRes.status === 200, `GET /applications/${app1Id} expected 200, got ${detailRes.status}`);
      const detail = detailRes.json as { attachedCvSnapshot?: { cvTitle?: string } | null };
      assert(
        Boolean(detail?.attachedCvSnapshot && detail.attachedCvSnapshot.cvTitle === cvSnapshot.cvTitle),
        'GET /applications/:id must include full attachedCvSnapshot',
      );

      if (app2Id) {
        const crossDetail = await apiFetch(`${apiUrl}/applications/${app2Id}`, { token: sfToken });
        assert(crossDetail.status === 403, `Expected 403 on another seafarer's /applications/:id, got ${crossDetail.status}`);
      }
      return `app1Id=${app1Id}`;
    });

    await runner.check('RBAC', 'SEAFARER POST /talents -> 201/200', async () => {
      const res = await apiFetch(`${apiUrl}/talents`, {
        method: 'POST',
        token: sfToken,
        body: JSON.stringify({
          fullName: sf1Session.user.fullName,
          rankCode: 'CHIEF_OFFICER',
          certificateGradeVi: 'GCNKNCM Sĩ quan Quản lý Boong',
          totalSeaMonths: 36,
          preferredVesselTypes: ['BULK_CARRIER'],
          preferredRoute: 'INTERNATIONAL',
          isAvailable: true,
          readyToJoinDate: '2027-01-15',
          expectedSalaryMin: 6800,
          expectedCurrency: 'USD',
          verifiedCertCodes: ['SEAMAN_BOOK', 'COC_STCW_OFFICER'],
        }),
      });
      assert(res.status === 201 || res.status === 200, `Expected 201/200, got ${res.status}: ${res.text}`);
      return `status=${res.status}`;
    });

    await runner.check('RBAC', 'SEAFARER forbidden endpoints -> 403', async () => {
      const forbidden: Array<{ label: string; method: string; path: string; body?: unknown }> = [
        { label: 'POST /jobs', method: 'POST', path: '/jobs', body: {} },
        { label: 'GET /employer/fleet', method: 'GET', path: '/employer/fleet' },
        { label: 'POST /employer/fleet', method: 'POST', path: '/employer/fleet', body: {} },
        { label: 'PATCH /applications/:id/stage', method: 'PATCH', path: `/applications/${app1Id}/stage`, body: { stage: 'SHORTLISTED' } },
        { label: 'GET /admin/overview', method: 'GET', path: '/admin/overview' },
        { label: 'PATCH /admin/companies/:id/verify', method: 'PATCH', path: `/admin/companies/${adminSampleCompanyId || emp1CompanyId}/verify`, body: { verifyStatus: 'VERIFIED' } },
        { label: 'PATCH /admin/jobs/:id/status', method: 'PATCH', path: `/admin/jobs/${emp1JobId}/status`, body: { status: 'ACTIVE' } },
        { label: 'GET /talents', method: 'GET', path: '/talents' },
      ];
      const failures: string[] = [];
      for (const c of forbidden) {
        const res = await apiFetch(`${apiUrl}${c.path}`, {
          method: c.method,
          token: sfToken,
          ...(c.body !== undefined ? { body: JSON.stringify(c.body) } : {}),
        });
        if (res.status !== 403) failures.push(`${c.label}=${res.status}`);
      }
      assert(failures.length === 0, `Non-403 responses: ${failures.join(', ')}`);
      return `${forbidden.length} checks = 403`;
    });
  }

  // 1.7 EMPLOYER role matrix & tenant scoping
  if (sessions.employer1 && app1Id) {
    const empToken = sessions.employer1.accessToken;

    await runner.check('RBAC', 'EMPLOYER company applications, lazy CV detail, stage PATCH & GET /talents -> 200', async () => {
      const appsRes = await apiFetch(`${apiUrl}/applications`, { token: empToken });
      assert(appsRes.status === 200, `GET /applications expected 200, got ${appsRes.status}`);
      const apps = appsRes.json as Array<{ id: string; attachedCvSnapshot?: unknown }>;
      const ownApp = apps.find((a) => a.id === app1Id);
      assert(ownApp, `Own company application ${app1Id} missing from GET /applications`);
      assert(
        ownApp.attachedCvSnapshot === undefined || ownApp.attachedCvSnapshot === null,
        'EMPLOYER GET /applications list item MUST omit attachedCvSnapshot',
      );
      if (app2Id) {
        assert(!apps.some((a) => a.id === app2Id), 'EMPLOYER GET /applications leaked another company application');
      }

      const detailRes = await apiFetch(`${apiUrl}/applications/${app1Id}`, { token: empToken });
      assert(detailRes.status === 200, `GET /applications/${app1Id} expected 200, got ${detailRes.status}`);
      assert(Boolean((detailRes.json as { attachedCvSnapshot?: unknown })?.attachedCvSnapshot), 'EMPLOYER GET /applications/:id missing attachedCvSnapshot');

      const stageRes = await apiFetch(`${apiUrl}/applications/${app1Id}/stage`, {
        method: 'PATCH',
        token: empToken,
        body: JSON.stringify({ stage: 'SHORTLISTED' }),
      });
      assert(stageRes.status === 200, `PATCH /applications/${app1Id}/stage expected 200, got ${stageRes.status}`);

      const talentsRes = await apiFetch(`${apiUrl}/talents`, { token: empToken });
      assert(talentsRes.status === 200, `GET /talents expected 200, got ${talentsRes.status}`);
      return 'applications + lazy CV + stage + talents = 200';
    });

    await runner.check('RBAC', 'EMPLOYER forbidden endpoints & cross-company tenant checks -> 403', async () => {
      const failures: string[] = [];
      const empForbidden: Array<{ label: string; method: string; path: string; body?: unknown }> = [
        { label: 'GET /seafarer/profile', method: 'GET', path: '/seafarer/profile' },
        { label: 'PUT /seafarer/profile', method: 'PUT', path: '/seafarer/profile', body: {} },
        { label: 'GET /seafarer/cvs', method: 'GET', path: '/seafarer/cvs' },
        { label: 'POST /seafarer/cvs', method: 'POST', path: '/seafarer/cvs', body: {} },
        { label: 'PUT /seafarer/cvs/:id', method: 'PUT', path: '/seafarer/cvs/some-id', body: {} },
        { label: 'DELETE /seafarer/cvs/:id', method: 'DELETE', path: '/seafarer/cvs/some-id' },
        { label: 'POST /jobs/:id/apply', method: 'POST', path: `/jobs/${emp1JobId}/apply`, body: {} },
        { label: 'GET /admin/overview', method: 'GET', path: '/admin/overview' },
        { label: 'PATCH /admin/companies/:id/verify', method: 'PATCH', path: `/admin/companies/${emp1CompanyId}/verify`, body: { verifyStatus: 'VERIFIED' } },
        { label: 'PATCH /admin/jobs/:id/status', method: 'PATCH', path: `/admin/jobs/${emp1JobId}/status`, body: { status: 'ACTIVE' } },
        { label: 'POST /talents', method: 'POST', path: '/talents', body: {} },
      ];
      for (const c of empForbidden) {
        const res = await apiFetch(`${apiUrl}${c.path}`, {
          method: c.method,
          token: empToken,
          ...(c.body !== undefined ? { body: JSON.stringify(c.body) } : {}),
        });
        if (res.status !== 403) failures.push(`${c.label}=${res.status}`);
      }

      if (sessions.employer2 && emp1CompanyId) {
        const e2Token = sessions.employer2.accessToken;
        const mismatchJob = await apiFetch(`${apiUrl}/jobs`, {
          method: 'POST',
          token: e2Token,
          body: JSON.stringify({
            companyId: emp1CompanyId,
            rankCode: 'CHIEF_OFFICER',
            vesselTypeCode: 'BULK_CARRIER',
            routeScope: 'INTERNATIONAL',
            salaryMin: 6000,
            currency: 'USD',
            joiningPortCode: 'VN_HPH',
            estimatedSignOnDate: '2027-02-25',
            descriptionVi: 'Cross-company injection attempt.',
          }),
        });
        if (mismatchJob.status !== 403) failures.push(`mismatch-companyId-POST/jobs=${mismatchJob.status}`);

        const mismatchFleetGet = await apiFetch(`${apiUrl}/employer/fleet?companyId=${emp1CompanyId}`, {
          token: e2Token,
        });
        if (mismatchFleetGet.status !== 403) failures.push(`mismatch-companyId-GET/fleet=${mismatchFleetGet.status}`);

        const mismatchFleetPost = await apiFetch(`${apiUrl}/employer/fleet`, {
          method: 'POST',
          token: e2Token,
          body: JSON.stringify({
            companyId: emp1CompanyId,
            name: 'MV HIJACK',
            vesselTypeCode: 'BULK_CARRIER',
            imoOrVrNumber: 'IMO 9999999',
            dwt: 10000,
            engineKw: 3000,
          }),
        });
        if (mismatchFleetPost.status !== 403) failures.push(`mismatch-companyId-POST/fleet=${mismatchFleetPost.status}`);

        const otherAppDetail = await apiFetch(`${apiUrl}/applications/${app1Id}`, { token: e2Token });
        if (otherAppDetail.status !== 403) failures.push(`cross-company-GET/applications/:id=${otherAppDetail.status}`);

        const otherAppStage = await apiFetch(`${apiUrl}/applications/${app1Id}/stage`, {
          method: 'PATCH',
          token: e2Token,
          body: JSON.stringify({ stage: 'REJECTED' }),
        });
        if (otherAppStage.status !== 403) failures.push(`cross-company-PATCH/applications/:id/stage=${otherAppStage.status}`);
      }

      assert(failures.length === 0, `Non-403 responses: ${failures.join(', ')}`);
      return 'all role & cross-company checks = 403';
    });
  }

  // 1.8 ADMIN role matrix
  if (sessions.admin1) {
    const admToken = sessions.admin1.accessToken;

    await runner.check('RBAC', 'ADMIN /admin/overview, /admin/companies/:id/verify, /admin/jobs/:id/status, /talents -> 200', async () => {
      const ovRes = await apiFetch(`${apiUrl}/admin/overview`, { token: admToken });
      assert(ovRes.status === 200, `GET /admin/overview expected 200, got ${ovRes.status}`);
      const ov = ovRes.json as { recentApplications?: Array<{ attachedCvSnapshot?: unknown }> };
      const hasSnap = (ov.recentApplications ?? []).some(
        (a) => a.attachedCvSnapshot !== undefined && a.attachedCvSnapshot !== null,
      );
      assert(!hasSnap, 'GET /admin/overview recentApplications must omit attachedCvSnapshot');

      if (adminSampleCompanyId) {
        const nextVerify = adminSampleCompanyOrigStatus === 'VERIFIED' ? 'PENDING' : 'VERIFIED';
        const v1 = await apiFetch(`${apiUrl}/admin/companies/${adminSampleCompanyId}/verify`, {
          method: 'PATCH',
          token: admToken,
          body: JSON.stringify({ verifyStatus: nextVerify }),
        });
        assert(v1.status === 200, `PATCH verify expected 200, got ${v1.status}`);
        // Restore
        await apiFetch(`${apiUrl}/admin/companies/${adminSampleCompanyId}/verify`, {
          method: 'PATCH',
          token: admToken,
          body: JSON.stringify({ verifyStatus: adminSampleCompanyOrigStatus }),
        });
      }

      if (emp1JobId) {
        const j1 = await apiFetch(`${apiUrl}/admin/jobs/${emp1JobId}/status`, {
          method: 'PATCH',
          token: admToken,
          body: JSON.stringify({ status: 'PAUSED', isUrgent: false }),
        });
        assert(j1.status === 200, `PATCH job status expected 200, got ${j1.status}`);
        await apiFetch(`${apiUrl}/admin/jobs/${emp1JobId}/status`, {
          method: 'PATCH',
          token: admToken,
          body: JSON.stringify({ status: 'ACTIVE', isUrgent: false }),
        });
      }

      const talRes = await apiFetch(`${apiUrl}/talents`, { token: admToken });
      assert(talRes.status === 200, `GET /talents expected 200, got ${talRes.status}`);
      return 'all admin allowed endpoints = 200';
    });

    await runner.check('RBAC', 'ADMIN forbidden seafarer & employer endpoints -> 403', async () => {
      const targetJobId = emp1JobId || publicJobId;
      const targetAppId = app1Id || '00000000-0000-0000-0000-000000000001';
      const admForbidden: Array<{ label: string; method: string; path: string; body?: unknown }> = [
        { label: 'GET /seafarer/profile', method: 'GET', path: '/seafarer/profile' },
        { label: 'PUT /seafarer/profile', method: 'PUT', path: '/seafarer/profile', body: {} },
        { label: 'GET /seafarer/cvs', method: 'GET', path: '/seafarer/cvs' },
        { label: 'POST /seafarer/cvs', method: 'POST', path: '/seafarer/cvs', body: {} },
        { label: 'PUT /seafarer/cvs/:id', method: 'PUT', path: '/seafarer/cvs/some-id', body: {} },
        { label: 'DELETE /seafarer/cvs/:id', method: 'DELETE', path: '/seafarer/cvs/some-id' },
        { label: 'POST /jobs/:id/apply', method: 'POST', path: `/jobs/${targetJobId}/apply`, body: {} },
        { label: 'POST /jobs', method: 'POST', path: '/jobs', body: {} },
        { label: 'GET /employer/fleet', method: 'GET', path: '/employer/fleet' },
        { label: 'POST /employer/fleet', method: 'POST', path: '/employer/fleet', body: {} },
        { label: 'GET /applications', method: 'GET', path: '/applications' },
        { label: 'GET /applications/:id', method: 'GET', path: `/applications/${targetAppId}` },
        { label: 'PATCH /applications/:id/stage', method: 'PATCH', path: `/applications/${targetAppId}/stage`, body: { stage: 'SHORTLISTED' } },
      ];
      const failures: string[] = [];
      for (const c of admForbidden) {
        const res = await apiFetch(`${apiUrl}${c.path}`, {
          method: c.method,
          token: admToken,
          ...(c.body !== undefined ? { body: JSON.stringify(c.body) } : {}),
        });
        if (res.status !== 403) failures.push(`${c.label}=${res.status}`);
      }
      assert(failures.length === 0, `Non-403 responses: ${failures.join(', ')}`);
      return `${admForbidden.length} checks = 403`;
    });

    // Close temporary emp2JobId so it does not linger on public job board; keep emp1JobId active during UI ATS check if needed, or close both at very end.
    if (emp2JobId) {
      await apiFetch(`${apiUrl}/admin/jobs/${emp2JobId}/status`, {
        method: 'PATCH',
        token: admToken,
        body: JSON.stringify({ status: 'CLOSED' }),
      });
    }
  }

  return { activeJobId: emp1JobId || publicJobId || null, employerAppIdWithCv: app1Id || null };
}

// ============================================================================
// 2. Headless Edge UI Routing, Guest Browsing, Role Redirect & Cache Wipe
// ============================================================================
async function getMobileNavTabPresence(page: Page) {
  return {
    findJobs: (await page.getByText(/^(Tìm Tàu|Tìm việc|Find Jobs)$/i).count()) > 0,
    myJobs: (await page.getByText(/^(Việc của tôi|My Jobs)$/i).count()) > 0,
    vault: (await page.getByText(/^(Tạo CV & Ví STCW|Hồ sơ & Ví STCW|CV & STCW Vault)$/i).count()) > 0,
    talents: (await page.getByText(/^(Sàn Thuyền viên|Ứng viên sẵn sàng|Seafarer Pool)$/i).count()) > 0,
    employer: (await page.getByText(/^(\+ Đăng tin & ATS|Nhà tuyển dụng|Post Job & ATS)$/i).count()) > 0,
    adminOta: (await page.getByText(/^(Admin & OTA)$/i).count()) > 0,
    login: (await page.getByText(/^(Đăng nhập|Login)$/i).count()) > 0,
    logout: (await page.getByText(/•\s*(Thoát|Logout)/i).count()) > 0,
  };
}

async function loginMobileUi(
  page: Page,
  mobileUrl: string,
  email: string,
  password: string,
  expectedPathRegex: RegExp,
) {
  await page.goto(`${mobileUrl}/login`, { waitUntil: 'domcontentloaded', timeout: 25000 });
  const inputs = page.locator('input');
  await inputs.nth(0).waitFor({ state: 'visible', timeout: 15000 });
  await waitForNetworkQuiescence(page, 300, 4000);

  // R3 check on /login form: inputs start empty & no quick-login buttons
  const val0 = await inputs.nth(0).inputValue();
  const val1 = await inputs.nth(1).inputValue();
  assert(val0 === '' && val1 === '', `Login inputs must not be prefilled (got "${val0}", "${val1}")`);
  const loginBodyText = await page.locator('body').innerText();
  assert(
    !/đăng nhập nhanh|quick\s*login|demo\s*login|chuyển vai trò|role\s*switcher/i.test(loginBodyText),
    'Found quick-login or role-switcher text on Mobile /login',
  );

  await inputs.nth(0).fill(email);
  await inputs.nth(1).fill(password);
  await page.getByText(/^(Đăng nhập|Login)$/).last().click();

  await page.waitForURL(expectedPathRegex, { timeout: 15000 });
  await waitForNetworkQuiescence(page, 400, 6000);
}

async function logoutMobileUi(page: Page) {
  const logoutBtn = page.getByText(/•\s*(Thoát|Logout)/i).first();
  await logoutBtn.waitFor({ state: 'visible', timeout: 8000 });
  await logoutBtn.click();
  await waitForNetworkQuiescence(page, 400, 5000);
  await page.getByText(/^(Đăng nhập|Login)$/).first().waitFor({ state: 'visible', timeout: 10000 });
}

async function runMobileUiSuite(
  runner: SuiteRunner,
  browser: Browser,
  mobileUrl: string,
  activeJobId: string | null,
) {
  console.log('\n=== Suite 2A: Mobile Web (:8081) Guest Browsing, Role Redirect & Cache Wipe ===');

  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);

  try {
    // Guest Browsing on /
    await runner.check('UI_MOBILE', 'Guest / shows only Tìm việc & Đăng nhập, hides match/save/Zalo/sample prompts', async () => {
      await page.goto(mobileUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.locator('input').first().waitFor({ state: 'visible', timeout: 20000 });
      await waitForNetworkQuiescence(page, 500, 8000);

      const text = await page.locator('body').innerText();
      assert(/Tìm Tàu|Tìm việc/i.test(text), 'Guest header missing Tìm việc/Tìm Tàu');
      assert(/Đăng nhập|Login/i.test(text), 'Guest header missing Đăng nhập');

      const forbiddenHeaderOrUi = [
        'Việc của tôi',
        'Tạo CV & Ví STCW',
        'Hồ sơ & Ví STCW',
        'Sàn Thuyền viên',
        'Ứng viên sẵn sàng',
        'Đăng tin & ATS',
        'Nhà tuyển dụng',
        'Admin & OTA',
        'Xem hồ sơ mẫu',
        'Xem mẫu hồ sơ',
        'Áp dụng hồ sơ mẫu',
        'Xem trước Bản mẫu phù hợp',
        '♡ Lưu',
        '♥ Đã lưu',
        'contactZalo',
        'Phù hợp nhất',
        'Best Match',
      ];
      const found = forbiddenHeaderOrUi.filter((label) => text.includes(label));
      assert(found.length === 0, `Guest UI leaked protected/R3 elements: ${found.join(', ')}`);
      assert(
        (await page.getByText(/^(Phù hợp nhất|Best Match)$/i).count()) === 0,
        'Guest UI leaked match_desc sort pill',
      );
      assert(!/✓\s*Khớp\s*\d+%/i.test(text), 'Guest UI leaked STCW match badge');
      assert(!/Zalo\s*:/i.test(text), 'Guest UI leaked Zalo contact');
      return 'guest header & board clean';
    });

    if (activeJobId) {
      await runner.check('UI_MOBILE', `Guest /jobs/${activeJobId} hides match/save/Zalo & Apply redirects to /login`, async () => {
        await page.goto(`${mobileUrl}/jobs/${activeJobId}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
        await waitForNetworkQuiescence(page, 400, 6000);
        const text = await page.locator('body').innerText();
        assert(!/✓\s*Khớp\s*\d+%/i.test(text) && !/Điểm khớp/i.test(text), 'Guest job detail leaked STCW match');
        assert(!/♡\s*Lưu tin|♥\s*Đã lưu/i.test(text), 'Guest job detail leaked Save button');
        assert(!/Zalo/i.test(text), 'Guest job detail leaked Zalo');
        assert(!/Xem mẫu hồ sơ|Áp dụng hồ sơ mẫu|Bản mẫu phù hợp/i.test(text), 'Guest job detail leaked sample template');

        const applyBtn = page.getByText(/Ứng tuyển/i).first();
        if ((await applyBtn.count()) > 0) {
          await applyBtn.click();
          await page.waitForURL(/\/login/, { timeout: 10000 });
        }
        return 'guest job detail clean + apply->/login';
      });
    }

    await runner.check('UI_MOBILE', 'Guest protected routes redirect to /login', async () => {
      const protectedRoutes = ['/my-jobs', '/vault', '/cv-builder', '/talents', '/dashboard', '/quick-review'];
      for (const route of protectedRoutes) {
        await page.goto(`${mobileUrl}${route}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
        await page.waitForURL(/\/login/, { timeout: 10000 });
      }
      return `${protectedRoutes.length} routes redirected to /login`;
    });

    // SEAFARER flow
    try {
      await runner.check('UI_MOBILE', 'SEAFARER login -> /vault, cross-role blocked, reload persists, logout wipes cache', async () => {
        await loginMobileUi(
          page,
          mobileUrl,
          SEEDED_ACCOUNTS.SEAFARER.email,
          SEEDED_ACCOUNTS.SEAFARER.password,
          /\/vault/,
        );
        const tabs = await getMobileNavTabPresence(page);
        assert(tabs.findJobs, 'SEAFARER missing Tìm Tàu tab');
        assert(tabs.myJobs, 'SEAFARER missing Việc của tôi tab');
        assert(tabs.vault, 'SEAFARER missing Tạo CV & Ví STCW tab');
        assert(tabs.logout, 'SEAFARER missing Logout button');
        assert(!tabs.talents && !tabs.employer && !tabs.adminOta, `SEAFARER saw non-seafarer tabs: ${JSON.stringify(tabs)}`);

        // Reload persists on /vault (RoleGuard waits for isHydrated)
        await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
        await waitForNetworkQuiescence(page, 400, 5000);
        assert(page.url().includes('/vault'), `Reload bounced away from /vault to ${page.url()}`);

        // Visiting /login or /register while logged in redirects to /vault
        await page.goto(`${mobileUrl}/login`, { waitUntil: 'domcontentloaded', timeout: 15000 });
        await page.waitForURL(/\/vault/, { timeout: 10000 });

        // Cross-role routes blocked -> /vault
        for (const blocked of ['/talents', '/dashboard', '/quick-review']) {
          await page.goto(`${mobileUrl}${blocked}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
          await page.waitForURL(/\/vault/, { timeout: 10000 });
        }

        // Logout wipes session & cache
        await logoutMobileUi(page);
        const storageAfterLogout = await page.evaluate(() => {
          const keys: string[] = [];
          for (let i = 0; i < window.localStorage.length; i += 1) {
            const k = window.localStorage.key(i);
            if (k && /crewlink_auth|crewlink_vault|recent/i.test(k)) {
              const v = window.localStorage.getItem(k);
              if (v && v !== 'null' && v !== '[]' && v !== '{}') keys.push(k);
            }
          }
          return keys;
        });
        assert(storageAfterLogout.length === 0, `Logout left storage keys: ${storageAfterLogout.join(', ')}`);

        await page.goto(`${mobileUrl}/vault`, { waitUntil: 'domcontentloaded', timeout: 15000 });
        await page.waitForURL(/\/login/, { timeout: 10000 });
        return 'seafarer isolation + reload + wipe verified';
      });
    } finally {
      await page.evaluate(() => window.localStorage.clear()).catch(() => {});
    }

    // EMPLOYER flow
    try {
      await runner.check('UI_MOBILE', 'EMPLOYER login -> /dashboard, cross-role blocked, ATS lazy CV modal works', async () => {
        await loginMobileUi(
          page,
          mobileUrl,
          SEEDED_ACCOUNTS.EMPLOYER.email,
          SEEDED_ACCOUNTS.EMPLOYER.password,
          /\/dashboard/,
        );
        const tabs = await getMobileNavTabPresence(page);
        assert(tabs.employer, 'EMPLOYER missing dashboard tab');
        assert(tabs.talents, 'EMPLOYER missing talents tab');
        assert(tabs.findJobs, 'EMPLOYER missing findJobs tab');
        assert(!tabs.myJobs && !tabs.vault && !tabs.adminOta, `EMPLOYER saw non-employer tabs: ${JSON.stringify(tabs)}`);

        for (const blocked of ['/my-jobs', '/vault', '/cv-builder', '/quick-review']) {
          await page.goto(`${mobileUrl}${blocked}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
          await page.waitForURL(/\/dashboard/, { timeout: 10000 });
        }

        // ATS lazy CV view
        const atsTab = page.getByText(/Sàng lọc Ứng viên ATS/i).first();
        await atsTab.waitFor({ state: 'visible', timeout: 8000 });
        await atsTab.click();
        await waitForNetworkQuiescence(page, 300, 4000);

        let lazyDetailCalls = 0;
        const onReq = (req: Request) => {
          if (/\/api\/v1\/applications\/[^/]+$/.test(req.url())) lazyDetailCalls += 1;
        };
        page.on('request', onReq);
        try {
          const viewCvBtn = page.getByText(/Xem Bản CV Ứng viên|Xem CV ứng viên/i).first();
          await viewCvBtn.waitFor({ state: 'visible', timeout: 8000 });
          await viewCvBtn.click();
          await waitForNetworkQuiescence(page, 300, 5000);
          const closeModalBtn = page.getByText(/✕ Đóng|Đóng/i).first();
          await closeModalBtn.waitFor({ state: 'visible', timeout: 6000 });
          assert(lazyDetailCalls >= 1, `Expected lazy GET /applications/:id call, got ${lazyDetailCalls}`);
          await closeModalBtn.click();
        } finally {
          page.off('request', onReq);
        }

        await logoutMobileUi(page);
        return `employer isolation + lazy CV (${lazyDetailCalls} call)`;
      });
    } finally {
      await page.evaluate(() => window.localStorage.clear()).catch(() => {});
    }

    // ADMIN flow on Mobile
    try {
      await runner.check('UI_MOBILE', 'ADMIN login -> /quick-review, cross-role blocked, logout', async () => {
        await loginMobileUi(
          page,
          mobileUrl,
          SEEDED_ACCOUNTS.ADMIN.email,
          SEEDED_ACCOUNTS.ADMIN.password,
          /\/quick-review/,
        );
        const tabs = await getMobileNavTabPresence(page);
        assert(tabs.adminOta, 'ADMIN missing Admin & OTA tab');
        assert(tabs.talents, 'ADMIN missing talents tab');
        assert(tabs.findJobs, 'ADMIN missing findJobs tab');
        assert(!tabs.myJobs && !tabs.vault && !tabs.employer, `ADMIN saw non-admin tabs: ${JSON.stringify(tabs)}`);

        for (const blocked of ['/my-jobs', '/vault', '/cv-builder', '/dashboard']) {
          await page.goto(`${mobileUrl}${blocked}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
          await page.waitForURL(/\/quick-review/, { timeout: 10000 });
        }

        await logoutMobileUi(page);
        return 'admin mobile isolation verified';
      });
    } finally {
      await page.evaluate(() => window.localStorage.clear()).catch(() => {});
    }
  } finally {
    await closeWithTimeout(() => context.close(), 'mobile verify context.close');
  }
}

async function runWebAdminUiSuite(
  runner: SuiteRunner,
  browser: Browser,
  webUrl: string,
) {
  console.log('\n=== Suite 2B: Web Admin (:3000) Auth Gate, Role Reject, Mutations & Logout ===');

  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);

  try {
    // 1. Unauthenticated / redirects to /login with ZERO dashboard DOM flash
    await runner.check('UI_WEB_ADMIN', 'Unauthenticated / redirects to /login with zero dashboard DOM flash', async () => {
      await page.addInitScript(() => {
        const w = window as unknown as { __dashboardFlashDetected?: boolean };
        w.__dashboardFlashDetected = false;
        const check = () => {
          const txt = document.body?.innerText ?? '';
          if (/Tin Đang Tuyển|Quản trị Tin Tuyển dụng|Thuyền viên Sẵn sàng/i.test(txt)) {
            w.__dashboardFlashDetected = true;
          }
        };
        const obs = new MutationObserver(check);
        if (document.documentElement) {
          obs.observe(document.documentElement, { childList: true, subtree: true });
        }
      });

      let unauthOverview200 = 0;
      const onRes = (res: Response) => {
        if (res.url().includes('/api/v1/admin/overview') && res.status() === 200) {
          unauthOverview200 += 1;
        }
      };
      page.on('response', onRes);
      try {
        await page.goto(webUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });
        await page.waitForURL(/\/login/, { timeout: 12000 });
        await waitForNetworkQuiescence(page, 300, 4000);
        const flashed = await page.evaluate(
          () => (window as unknown as { __dashboardFlashDetected?: boolean }).__dashboardFlashDetected,
        );
        assert(!flashed, 'Dashboard DOM flashed before /login redirect');
        assert(unauthOverview200 === 0, `Unauthenticated visit got ${unauthOverview200} 200 responses from /admin/overview`);
      } finally {
        page.off('response', onRes);
      }
      return 'redirected to /login, zero flash';
    });

    // 2. Non-ADMIN rejections & clean login form
    await runner.check('UI_WEB_ADMIN', '/login has no quick-login/prefills and rejects SEAFARER & EMPLOYER', async () => {
      const inputs = page.locator('input');
      await inputs.nth(0).waitFor({ state: 'visible', timeout: 10000 });
      assert((await inputs.nth(0).inputValue()) === '' && (await inputs.nth(1).inputValue()) === '', 'Web Admin login inputs must start empty');
      const bodyText = await page.locator('body').innerText();
      assert(
        !/đăng nhập nhanh|quick\s*login|demo\s*login|chuyển vai trò/i.test(bodyText),
        'Found quick-login or role-switcher on Web Admin /login',
      );

      for (const nonAdmin of [SEEDED_ACCOUNTS.SEAFARER, SEEDED_ACCOUNTS.EMPLOYER]) {
        await inputs.nth(0).fill(nonAdmin.email);
        await inputs.nth(1).fill(nonAdmin.password);
        await page.locator('button[type="submit"]').first().click();
        await waitForNetworkQuiescence(page, 300, 5000);
        assert(page.url().includes('/login'), `Non-ADMIN ${nonAdmin.email} left /login -> ${page.url()}`);
        const alertEl = page.locator('[data-testid="admin-login-error"]').first();
        await alertEl.waitFor({ state: 'visible', timeout: 5000 });
        const errText = await alertEl.innerText();
        assert(
          /ADMIN|Quản trị viên|không có quyền/i.test(errText),
          `Expected clear ADMIN role error for ${nonAdmin.email}, got: ${errText.slice(0, 200)}`,
        );
      }
      return 'SEAFARER & EMPLOYER rejected on /login';
    });

    // 3. ADMIN login -> /
    await runner.check('UI_WEB_ADMIN', 'ADMIN logs in -> / and reload persists', async () => {
      const inputs = page.locator('input');
      await inputs.nth(0).fill(SEEDED_ACCOUNTS.ADMIN.email);
      await inputs.nth(1).fill(SEEDED_ACCOUNTS.ADMIN.password);
      await page.locator('button[type="submit"]').first().click();
      await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 15000 });
      await waitForNetworkQuiescence(page, 500, 8000);

      const dashText = await page.locator('body').innerText();
      assert(/Tin Đang Tuyển|Active Jobs/i.test(dashText), 'Dashboard KPIs did not render after ADMIN login');

      await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
      await waitForNetworkQuiescence(page, 400, 6000);
      assert(!page.url().includes('/login'), `Reload bounced to /login: ${page.url()}`);
      return 'ADMIN dashboard rendered & persisted across reload';
    });

    // 4. KYC verify toggle without /admin/overview refetch
    await runner.check('UI_WEB_ADMIN', 'KYC verify toggle updates state with 0 /admin/overview refetches', async () => {
      const kycTab = page.locator('button', { hasText: /KYC|Kiểm duyệt Pháp lý/i }).first();
      await kycTab.click();
      await page.waitForTimeout(200);

      let overviewRefetches = 0;
      let verifyPatches = 0;
      const onReq = (req: Request) => {
        if (req.url().includes('/api/v1/admin/overview')) overviewRefetches += 1;
        if (req.url().includes('/api/v1/admin/companies/') && req.url().includes('/verify')) verifyPatches += 1;
      };
      page.on('request', onReq);
      try {
        const rejectBtn = page.locator('button', { hasText: /Từ chối|Reject/i }).first();
        const verifyBtn = page.locator('button', { hasText: /Cấp Huy hiệu Xác thực|Verify/i }).first();
        const didRejectFirst = (await rejectBtn.count()) > 0;
        if (didRejectFirst) {
          await rejectBtn.click();
        } else {
          await verifyBtn.click();
        }
        await waitForNetworkQuiescence(page, 350, 5000);
        assert(verifyPatches >= 1, 'Expected PATCH /admin/companies/:id/verify');
        assert(overviewRefetches === 0, `Expected 0 /admin/overview refetches, got ${overviewRefetches}`);

        // Restore original company status
        const restoreBtn = didRejectFirst
          ? page.locator('button', { hasText: /Cấp Huy hiệu Xác thực|Verify/i }).first()
          : page.locator('button', { hasText: /Từ chối|Reject/i }).first();
        if ((await restoreBtn.count()) > 0) {
          await restoreBtn.click();
          await waitForNetworkQuiescence(page, 350, 5000);
        }
        assert(overviewRefetches === 0, `Restore caused ${overviewRefetches} /admin/overview refetch`);
      } finally {
        page.off('request', onReq);
      }
      return 'verifyPatches>=1, overviewRefetches=0';
    });

    // 5. Job status toggle without /admin/overview refetch
    await runner.check('UI_WEB_ADMIN', 'Job status toggle updates state with 0 /admin/overview refetches', async () => {
      const opsTab = page.locator('button', { hasText: /Quản trị Tin Tuyển dụng|Operations/i }).first();
      await opsTab.click();
      await page.waitForTimeout(200);

      let overviewRefetches = 0;
      let statusPatches = 0;
      const onReq = (req: Request) => {
        if (req.url().includes('/api/v1/admin/overview')) overviewRefetches += 1;
        if (req.url().includes('/api/v1/admin/jobs/') && req.url().includes('/status')) statusPatches += 1;
      };
      page.on('request', onReq);
      try {
        const pauseBtn = page.locator('button', { hasText: /^Tạm ẩn$|^Pause$/i }).first();
        const activateBtn = page.locator('button', { hasText: /^Kích hoạt$|^Activate$/i }).first();
        const didPauseFirst = (await pauseBtn.count()) > 0;
        if (didPauseFirst) {
          await pauseBtn.click();
        } else {
          await activateBtn.click();
        }
        await waitForNetworkQuiescence(page, 350, 5000);
        assert(statusPatches >= 1, 'Expected PATCH /admin/jobs/:id/status');
        assert(overviewRefetches === 0, `Expected 0 /admin/overview refetches, got ${overviewRefetches}`);

        // Restore
        const restoreBtn = didPauseFirst
          ? page.locator('button', { hasText: /^Kích hoạt$|^Activate$/i }).first()
          : page.locator('button', { hasText: /^Tạm ẩn$|^Pause$/i }).first();
        if ((await restoreBtn.count()) > 0) {
          await restoreBtn.click();
          await waitForNetworkQuiescence(page, 350, 5000);
        }
      } finally {
        page.off('request', onReq);
      }
      return 'statusPatches>=1, overviewRefetches=0';
    });

    // 6. Catalog filter
    await runner.check('UI_WEB_ADMIN', 'Catalog filter narrows rank table cleanly', async () => {
      const catalogTab = page.locator('button', { hasText: /Từ điển Chuẩn|Catalog/i }).first();
      await catalogTab.click();
      const input = page.locator('input[placeholder*="chức danh"], input[placeholder*="Search"], input').first();
      await input.waitFor({ state: 'visible', timeout: 5000 });
      const totalRows = await page.locator('tbody tr').count();
      await input.fill('Chief');
      await page.waitForTimeout(300);
      const filteredRows = await page.locator('tbody tr').count();
      assert(filteredRows > 0 && filteredRows < totalRows, `Expected 0 < ${filteredRows} < ${totalRows}`);
      return `rows ${totalRows} -> ${filteredRows}`;
    });

    // 7. Logout clears session & redirects to /login
    await runner.check('UI_WEB_ADMIN', 'Logout clears session & redirects to /login', async () => {
      const logoutBtn = page.locator('button', { hasText: /Đăng xuất|Thoát|Logout/i }).first();
      await logoutBtn.waitFor({ state: 'visible', timeout: 6000 });
      await logoutBtn.click();
      await page.waitForURL(/\/login/, { timeout: 10000 });

      await page.goto(webUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await page.waitForURL(/\/login/, { timeout: 10000 });
      return 'session cleared & redirected to /login';
    });
  } finally {
    await closeWithTimeout(() => context.close(), 'webAdmin verify context.close');
  }
}

// ============================================================================
// 3. R3 Static & Codebase Audit (§4.1, §5.3)
// ============================================================================
const SKIP_DIRS = new Set(['node_modules', '.next', '.expo', '.turbo', 'dist', 'build', 'web-build', '.git']);
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx']);

function collectCodeFiles(rootDir: string): string[] {
  if (!existsSync(rootDir)) return [];
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      if (SKIP_DIRS.has(entry)) continue;
      const full = join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) {
        walk(full);
      } else if (CODE_EXTS.has(extname(entry))) {
        files.push(full);
      }
    }
  };
  walk(rootDir);
  return files;
}

async function runR3StaticAudit(runner: SuiteRunner, repoRoot: string) {
  console.log('\n=== Suite 3: R3 Static Artifact & Bypass Audit ===');

  const targetRoots = [
    join(repoRoot, 'apps', 'mobile'),
    join(repoRoot, 'apps', 'web-admin'),
    join(repoRoot, 'apps', 'api'),
    join(repoRoot, 'packages', 'maritime-constants'),
  ];

  const allFiles = targetRoots.flatMap((dir) => collectCodeFiles(dir));

  const forbiddenPatterns: Array<{ name: string; regex: RegExp }> = [
    { name: "Hardcoded email 'haidang.seafarer@crewlink.vn'", regex: /haidang\.seafarer@crewlink\.vn/ },
    { name: "Hardcoded demo name 'Nguyễn Hải Đăng'", regex: /Nguyễn Hải Đăng/ },
    { name: "Hardcoded demo seaman book 'VN-HP-2024889'", regex: /VN-HP-2024889/ },
    { name: "Hardcoded demo phone '0912686899'", regex: /0912686899/ },
    { name: 'DEFAULT_DEMO_CERTS auto-seeding', regex: /\bDEFAULT_DEMO_CERTS\b/ },
    { name: 'SAMPLE_RAW_CV_SNIPPETS sample switcher', regex: /\bSAMPLE_RAW_CV_SNIPPETS\b/ },
    { name: 'CV_GALLERY_PRESETS sample switcher', regex: /\bCV_GALLERY_PRESETS\b/ },
    { name: 'applyProfileTemplate one-click injector', regex: /\bapplyProfileTemplate\b/ },
    { name: 'listProfileTemplates / profile-templates endpoint', regex: /\b(listProfileTemplates|profile-templates)\b/ },
    { name: 'DEFAULT_SEA_SERVICES / INITIAL_DEFAULT_CV / DEFAULT_RECENT_SEARCHES', regex: /\b(DEFAULT_SEA_SERVICES|INITIAL_DEFAULT_CV|DEFAULT_RECENT_SEARCHES)\b/ },
    { name: 'handleApplyMatchingTemplate / quickTemplatePrompt', regex: /\b(handleApplyMatchingTemplate|quickTemplatePrompt)\b/ },
    { name: 'Quick-login / demo-login / auth bypass identifiers', regex: /\b(quickLogin|demoLogin|bypassAuth|impersonateUser|x-impersonate)\b/i },
  ];

  for (const pat of forbiddenPatterns) {
    await runner.check('R3_AUDIT', `Zero occurrences of ${pat.name}`, () => {
      const hits: string[] = [];
      for (const file of allFiles) {
        const content = readFileSync(file, 'utf8');
        const lines = content.split(/\r?\n/);
        lines.forEach((line, idx) => {
          if (pat.regex.test(line)) {
            hits.push(`${file.replace(repoRoot + '\\', '').replace(repoRoot + '/', '')}:${idx + 1}`);
          }
        });
      }
      assert(hits.length === 0, `Found ${hits.length} hit(s): ${hits.slice(0, 6).join(', ')}`);
      return `${allFiles.length} files clean`;
    });
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const runner = new SuiteRunner();
  const repoRoot = process.cwd();

  console.log('=== CrewLink VN Black-Box Verification Suite (verify-all) ===');
  console.log(`API: ${opts.apiUrl} | Web Admin: ${opts.webUrl} | Mobile: ${opts.mobileUrl} | Suite: ${opts.suite}`);

  let activeJobId: string | null = null;
  if (opts.suite === 'all' || opts.suite === 'rbac') {
    const rbacRes = await runApiRbacSuite(runner, opts.apiUrl);
    activeJobId = rbacRes.activeJobId;
  }

  if (opts.suite === 'all' || opts.suite === 'ui') {
    const browserExecutable = findBrowserExecutable();
    if (!browserExecutable) {
      await runner.check('UI_MOBILE', 'Headless browser binary available', () => {
        throw new Error('No Microsoft Edge or Google Chrome executable found on host.');
      });
    } else {
      const browser = await chromium.launch({
        executablePath: browserExecutable,
        headless: true,
        args: ['--disable-gpu', '--no-sandbox'],
      });
      try {
        await runMobileUiSuite(runner, browser, opts.mobileUrl, activeJobId);
        await runWebAdminUiSuite(runner, browser, opts.webUrl);
      } finally {
        await closeWithTimeout(() => browser.close(), 'browser.close');
      }
    }
  }

  // Close temp job created during RBAC test if still active
  if (activeJobId && (opts.suite === 'all' || opts.suite === 'rbac')) {
    const admLogin = await apiFetch(`${opts.apiUrl}/auth/login`, {
      method: 'POST',
      body: JSON.stringify({
        identifier: SEEDED_ACCOUNTS.ADMIN.email,
        password: SEEDED_ACCOUNTS.ADMIN.password,
        deviceName: 'Verify Cleanup',
      }),
    });
    const admToken = (admLogin.json as { accessToken?: string } | null)?.accessToken;
    if (admToken) {
      // Only close if title starts with our verification title or leave seeded jobs untouched
      const jobDetail = await apiFetch(`${opts.apiUrl}/jobs/${activeJobId}`);
      const desc = (jobDetail.json as { descriptionVi?: string } | null)?.descriptionVi ?? '';
      if (desc.includes('Automated verification test vacancy')) {
        await apiFetch(`${opts.apiUrl}/admin/jobs/${activeJobId}/status`, {
          method: 'PATCH',
          token: admToken,
          body: JSON.stringify({ status: 'CLOSED' }),
        });
      }
    }
  }

  if (opts.suite === 'all' || opts.suite === 'r3') {
    await runR3StaticAudit(runner, repoRoot);
  }

  const passed = runner.results.filter((r) => r.ok).length;
  const failed = runner.results.length - passed;

  const report: VerifyAllReport = {
    timestamp: new Date().toISOString(),
    apiUrl: opts.apiUrl,
    webUrl: opts.webUrl,
    mobileUrl: opts.mobileUrl,
    summary: {
      total: runner.results.length,
      passed,
      failed,
    },
    results: runner.results,
  };

  const outPath = resolve(repoRoot, opts.out);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8');

  console.log(`\n=== Verification Summary: ${passed}/${runner.results.length} passed, ${failed} failed ===`);
  console.log(`Saved report to: ${outPath}`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('verify-all fatal error:', err);
  process.exit(1);
});
