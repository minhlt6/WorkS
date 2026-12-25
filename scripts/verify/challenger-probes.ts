import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium, type Browser, type Page, type Request, type Response } from 'playwright-core';

const API_URL = 'http://localhost:4000/api/v1';
const WEB_URL = 'http://localhost:3000';
const MOBILE_URL = 'http://localhost:8081';

interface ProbeResult {
  category: string;
  name: string;
  ok: boolean;
  severity: 'HIGH' | 'MEDIUM' | 'INFO';
  detail: string;
}

const results: ProbeResult[] = [];

function record(
  category: string,
  name: string,
  ok: boolean,
  detail: string,
  severity: 'HIGH' | 'MEDIUM' | 'INFO' = 'HIGH',
) {
  results.push({ category, name, ok, severity, detail });
  const tag = ok ? 'PASS' : `FAIL(${severity})`;
  console.log(`  [${tag}] [${category}] ${name} — ${detail}`);
}

async function apiFetch(
  pathOrUrl: string,
  options: RequestInit & { token?: string } = {},
  timeoutMs = 15000,
) {
  const { token, headers, ...rest } = options;
  const url = pathOrUrl.startsWith('http') ? pathOrUrl : `${API_URL}${pathOrUrl}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const reqHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(headers as Record<string, string> | undefined),
    };
    if (token) reqHeaders.Authorization = `Bearer ${token}`;
    const res = await fetch(url, { ...rest, headers: reqHeaders, signal: controller.signal });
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

function findBrowserExecutable(): string {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  throw new Error('No Edge or Chrome executable found');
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

async function loginApi(email: string, password: string) {
  const res = await apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: email, password }),
  });
  if (!res.ok) throw new Error(`Login failed for ${email}: HTTP ${res.status} ${res.text}`);
  return res.json as {
    accessToken: string;
    refreshToken: string;
    user: { id: string; email: string; fullName: string; role: string };
  };
}

function makeExpiredJwtLike(validJwt: string): string {
  const parts = validJwt.split('.');
  if (parts.length !== 3) return validJwt;
  // Tamper signature / payload exp so server returns 401
  const payloadJson = JSON.parse(Buffer.from(parts[1]!, 'base64url').toString('utf8')) as Record<
    string,
    unknown
  >;
  payloadJson.exp = Math.floor(Date.now() / 1000) - 3600;
  const newPayload = Buffer.from(JSON.stringify(payloadJson)).toString('base64url');
  return `${parts[0]}.${newPayload}.${parts[2]}`;
}

async function runApiBoundaryProbes() {
  console.log('\n=== Probe 1: Malformed & Boundary API Inputs ===');

  const seafarer = await loginApi('seafarer@crewlink.vn', 'Seafarer@123456');
  const employer = await loginApi('crewing@donghaishipping.vn', 'Employer@123456');
  const admin = await loginApi('admin@crewlink.vn', 'Admin@123456');

  // Snapshot seafarer profile for restoration
  const origProfileRes = await apiFetch('/seafarer/profile', { token: seafarer.accessToken });
  const origProfile = origProfileRes.json as Record<string, unknown>;

  // 1a. Malformed refresh tokens
  const badRefreshTokens = [
    'invalid-id.0123456789abcdef012345',
    'not-a-uuid.abcdef',
    'nodot_at_all_1234567890',
    '00000000-0000-0000-0000-000000000000.0123456789abcdef',
    '12345678901234567890.secret',
  ];
  for (const rt of badRefreshTokens) {
    const res = await apiFetch('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: rt }),
    });
    record(
      'BOUNDARY_AUTH',
      `POST /auth/refresh malformed="${rt.slice(0, 28)}"`,
      res.status === 401 || res.status === 400,
      `HTTP ${res.status} (${res.text.slice(0, 140)})`,
    );
  }

  // 1b. Malformed UUIDs on route params
  const badIds = ['not-a-uuid', '123', 'abc%20def'];
  const jobsRes = await apiFetch('/jobs');
  const activeJobs = ((jobsRes.json as { items?: Array<{ id: string }> })?.items ?? []);
  const sampleJobId = activeJobs[0]?.id;

  for (const badId of badIds) {
    const r1 = await apiFetch(`/jobs/${badId}`);
    record(
      'BOUNDARY_UUID',
      `GET /jobs/${badId}`,
      r1.status === 400 || r1.status === 404,
      `HTTP ${r1.status}`,
    );

    const r2 = await apiFetch(`/jobs/${badId}/apply`, {
      method: 'POST',
      token: seafarer.accessToken,
      body: JSON.stringify({
        candidateName: 'Test',
        candidatePhone: '0901234567',
        currentRankCode: 'ABLE_SEAMAN',
        totalSeaMonths: 12,
        certificates: [],
        seaServices: [],
        sharePrivateDocs: false,
      }),
    });
    record(
      'BOUNDARY_UUID',
      `POST /jobs/${badId}/apply`,
      r2.status === 400 || r2.status === 404,
      `HTTP ${r2.status}`,
    );

    const r3 = await apiFetch(`/applications/${badId}`, { token: seafarer.accessToken });
    record(
      'BOUNDARY_UUID',
      `GET /applications/${badId}`,
      r3.status === 400 || r3.status === 404,
      `HTTP ${r3.status}`,
    );

    const r4 = await apiFetch(`/applications/${badId}/stage`, {
      method: 'PATCH',
      token: employer.accessToken,
      body: JSON.stringify({ stage: 'SHORTLISTED' }),
    });
    record(
      'BOUNDARY_UUID',
      `PATCH /applications/${badId}/stage`,
      r4.status === 400 || r4.status === 404,
      `HTTP ${r4.status}`,
    );

    const r5 = await apiFetch(`/seafarer/cvs/${badId}`, {
      method: 'DELETE',
      token: seafarer.accessToken,
    });
    record(
      'BOUNDARY_UUID',
      `DELETE /seafarer/cvs/${badId}`,
      r5.status === 400 || r5.status === 404,
      `HTTP ${r5.status}`,
    );

    const r6 = await apiFetch(`/admin/companies/${badId}/verify`, {
      method: 'PATCH',
      token: admin.accessToken,
      body: JSON.stringify({ verifyStatus: 'VERIFIED' }),
    });
    record(
      'BOUNDARY_UUID',
      `PATCH /admin/companies/${badId}/verify`,
      r6.status === 400 || r6.status === 404,
      `HTTP ${r6.status}`,
    );

    const r7 = await apiFetch(`/admin/jobs/${badId}/status`, {
      method: 'PATCH',
      token: admin.accessToken,
      body: JSON.stringify({ status: 'ACTIVE' }),
    });
    record(
      'BOUNDARY_UUID',
      `PATCH /admin/jobs/${badId}/status`,
      r7.status === 400 || r7.status === 404,
      `HTTP ${r7.status}`,
    );
  }

  // Also test PUT /seafarer/cvs/:id with >100 char id (varchar(100) overflow check!)
  const longCvId = 'cv-' + 'x'.repeat(120);
  const putLongCv = await apiFetch(`/seafarer/cvs/${longCvId}`, {
    method: 'PUT',
    token: seafarer.accessToken,
    body: JSON.stringify({
      id: longCvId,
      cvTitle: 'Overflow Test',
      isDefaultForApply: false,
      layoutStyle: 'topcv-modern-split',
      themeColor: 'TOPCV_GREEN',
      docLanguage: 'BILINGUAL',
      hiddenSections: [],
      sectionOrder: ['SUMMARY'],
      hiddenPersonalFields: [],
      customPersonalFields: [],
      customSections: [],
      avatarInitialsOrUrl: 'T',
      fullName: 'Test',
      targetPositionTitle: 'AB',
      rankCode: 'ABLE_SEAMAN',
      certificateGradeText: 'STCW',
      phone: '0901234567',
      email: seafarer.user.email,
      dateOfBirth: '',
      addressText: '',
      seamanBookNumber: '',
      passportNumber: '',
      availabilityText: '',
      readyToJoinDate: '',
      expectedSalaryText: '',
      expectedSalaryMin: 0,
      expectedCurrency: 'USD',
      summaryText: '',
      experiences: [],
      certificates: [],
      educations: [],
      skills: [],
      references: [],
    }),
  });
  record(
    'BOUNDARY_UUID',
    'PUT /seafarer/cvs/:id with >100 char id',
    putLongCv.status >= 400 && putLongCv.status < 500,
    `HTTP ${putLongCv.status} (${putLongCv.text.slice(0, 120)})`,
    'MEDIUM',
  );
  if (putLongCv.ok) {
    await apiFetch(`/seafarer/cvs/${longCvId}`, { method: 'DELETE', token: seafarer.accessToken });
  }

  // 1c. Boundary GET /jobs query parameters
  const qNeg = await apiFetch('/jobs?page=-1&limit=99999');
  const qNegJson = qNeg.json as { items?: unknown[]; limit?: number; page?: number };
  record(
    'BOUNDARY_QUERY',
    'GET /jobs?page=-1&limit=99999',
    qNeg.status === 200 && Array.isArray(qNegJson?.items) && (qNegJson.limit ?? 0) <= 100,
    `HTTP ${qNeg.status}, items=${qNegJson?.items?.length}, page=${qNegJson?.page}, limit=${qNegJson?.limit}`,
  );

  const qEmptyIds = await apiFetch('/jobs?ids=');
  const qEmptyIdsJson = qEmptyIds.json as { items?: unknown[] };
  record(
    'BOUNDARY_QUERY',
    'GET /jobs?ids= (empty)',
    qEmptyIds.status === 200 && Array.isArray(qEmptyIdsJson?.items),
    `HTTP ${qEmptyIds.status}, items=${qEmptyIdsJson?.items?.length}`,
  );

  const qMixedIds = await apiFetch(
    `/jobs?ids=${sampleJobId ?? 'missing'},not-a-uuid,00000000-0000-0000-0000-000000000000`,
  );
  const qMixedJson = qMixedIds.json as { items?: Array<{ id: string }> };
  record(
    'BOUNDARY_QUERY',
    'GET /jobs?ids=valid,invalid',
    qMixedIds.status === 200 &&
      (!sampleJobId || qMixedJson?.items?.some((j) => j.id === sampleJobId) === true),
    `HTTP ${qMixedIds.status}, matched=${qMixedJson?.items?.length}`,
  );

  const hugeQ = encodeURIComponent('A'.repeat(10000) + ` %$#@![]{}()\\'";DROP TABLE job_posts;--`);
  const qHuge = await apiFetch(`/jobs?q=${hugeQ}`);
  record(
    'BOUNDARY_QUERY',
    'GET /jobs?q=<10KB special chars + SQLi>',
    qHuge.status === 200 || qHuge.status === 400 || qHuge.status === 414,
    `HTTP ${qHuge.status}`,
  );

  // 1d. Register validation & email spoofing
  const regAdmin = await apiFetch('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Hacker Admin',
      email: `hack_admin_${Date.now()}@crewlink.vn`,
      password: 'Password@123',
      role: 'ADMIN',
    }),
  });
  record(
    'AUTH_SECURITY',
    'POST /auth/register role=ADMIN rejected',
    regAdmin.status === 400 || regAdmin.status === 403,
    `HTTP ${regAdmin.status}`,
  );

  const regDup = await apiFetch('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Dup User',
      email: 'seafarer@crewlink.vn',
      password: 'Password@123',
      role: 'SEAFARER',
    }),
  });
  record(
    'AUTH_SECURITY',
    'POST /auth/register duplicate email rejected',
    regDup.status === 409 || regDup.status === 400,
    `HTTP ${regDup.status}`,
  );

  const regEmptyPwd = await apiFetch('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Empty Pwd',
      email: `empty_${Date.now()}@crewlink.vn`,
      password: '',
      role: 'SEAFARER',
    }),
  });
  record(
    'AUTH_SECURITY',
    'POST /auth/register empty password rejected',
    regEmptyPwd.status === 400,
    `HTTP ${regEmptyPwd.status}`,
  );

  const spoofPut = await apiFetch('/seafarer/profile', {
    method: 'PUT',
    token: seafarer.accessToken,
    body: JSON.stringify({
      email: 'admin@crewlink.vn',
      isAvailable: Boolean(origProfile?.isAvailable ?? true),
    }),
  });
  record(
    'AUTH_SECURITY',
    'PUT /seafarer/profile email spoofing rejected',
    spoofPut.status === 403 || spoofPut.status === 400,
    `HTTP ${spoofPut.status}`,
  );

  const spoofGetProfile = await apiFetch('/seafarer/profile?email=admin@crewlink.vn', {
    token: seafarer.accessToken,
  });
  record(
    'AUTH_SECURITY',
    'GET /seafarer/profile?email=admin@crewlink.vn rejected',
    spoofGetProfile.status === 403,
    `HTTP ${spoofGetProfile.status}`,
  );

  const spoofGetCvs = await apiFetch('/seafarer/cvs?email=admin@crewlink.vn', {
    token: seafarer.accessToken,
  });
  record(
    'AUTH_SECURITY',
    'GET /seafarer/cvs?email=admin@crewlink.vn rejected',
    spoofGetCvs.status === 403,
    `HTTP ${spoofGetCvs.status}`,
  );

  // Restore seafarer profile if changed
  if (origProfile && typeof origProfile.isAvailable === 'boolean') {
    await apiFetch('/seafarer/profile', {
      method: 'PUT',
      token: seafarer.accessToken,
      body: JSON.stringify({
        currentRankCode: (origProfile?.currentRankCode as string) || 'ABLE_SEAMAN',
        isAvailable: origProfile.isAvailable,
        homeCityVi: origProfile.homeCityVi,
      }),
    });
  }
}

async function runConcurrencyAndRefreshProbes() {
  console.log('\n=== Probe 2: Concurrency & Refresh-Rotation Stress ===');

  const seafarer = await loginApi('seafarer@crewlink.vn', 'Seafarer@123456');
  const origProfileRes = await apiFetch('/seafarer/profile', { token: seafarer.accessToken });
  const origProfile = origProfileRes.json as Record<string, unknown>;

  // 2a. Burst 20 concurrent mixed read + write + login requests
  const burstTasks = Array.from({ length: 20 }, (_, i) => {
    const mod = i % 4;
    if (mod === 0) return apiFetch(`/jobs?q=Tanker&page=1&limit=10`);
    if (mod === 1) return apiFetch('/master-data/catalog');
    if (mod === 2)
      return apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          identifier: 'seafarer@crewlink.vn',
          password: 'Seafarer@123456',
        }),
      });
    return apiFetch('/seafarer/profile', {
      method: 'PUT',
      token: seafarer.accessToken,
      body: JSON.stringify({
        currentRankCode: (origProfile?.currentRankCode as string) || 'ABLE_SEAMAN',
        isAvailable: Boolean(origProfile?.isAvailable ?? true),
        homeCityVi: (origProfile?.homeCityVi as string) || 'Hải Phòng',
      }),
    });
  });

  const burstStart = performance.now();
  const burstRes = await Promise.all(burstTasks);
  const burstMs = Math.round(performance.now() - burstStart);
  const burstErrors = burstRes.filter((r) => !r.ok);
  record(
    'CONCURRENCY_BURST',
    '20 concurrent mixed reads+logins+writes against :4000 (PGlite)',
    burstErrors.length === 0,
    `ok=${burstRes.length - burstErrors.length}/20 in ${burstMs}ms${
      burstErrors.length > 0
        ? ` errors=${burstErrors.map((e) => `${e.status}:${e.text.slice(0, 80)}`).join('; ')}`
        : ''
    }`,
  );

  // 2b. Concurrent POST /auth/refresh rotation atomicity on throwaway user
  const tempEmail = `probe_refresh_${Date.now()}@crewlink.vn`;
  const regRes = await apiFetch('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Probe Refresh User',
      email: tempEmail,
      password: 'Probe@123456',
      role: 'SEAFARER',
    }),
  });
  if (!regRes.ok) {
    record('CONCURRENCY_REFRESH', 'Create temp user for concurrent refresh test', false, regRes.text);
  } else {
    const regSession = regRes.json as { accessToken: string; refreshToken: string };
    try {
      const concurrentRefreshes = await Promise.all(
        Array.from({ length: 15 }, () =>
          apiFetch('/auth/refresh', {
            method: 'POST',
            body: JSON.stringify({ refreshToken: regSession.refreshToken }),
          }),
        ),
      );
      const okCount = concurrentRefreshes.filter((r) => r.status === 200).length;
      const err401Count = concurrentRefreshes.filter((r) => r.status === 401).length;
      const err500Count = concurrentRefreshes.filter((r) => r.status >= 500).length;
      record(
        'CONCURRENCY_REFRESH',
        '15 concurrent POST /auth/refresh with SAME token (rotation atomicity)',
        okCount === 1 && err401Count === 14 && err500Count === 0,
        `200=${okCount}, 401=${err401Count}, 500=${err500Count}, statuses=[${concurrentRefreshes.map((r) => r.status).join(',')}]`,
      );
    } finally {
      await apiFetch('/auth/account', {
        method: 'DELETE',
        token: regSession.accessToken,
      }).catch(() => {});
    }
  }
}

async function runBrowserProbes(browser: Browser) {
  console.log('\n=== Probe 3: Browser Concurrency, Refresh Lock, State Races & R3 Bundle Audit ===');

  // 3a. Mobile (:8081) direct reload on /vault -> check duplicate loadVault & no premature /login redirect
  {
    const seafarer = await loginApi('seafarer@crewlink.vn', 'Seafarer@123456');
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await ctx.newPage();
    try {
      await page.goto(MOBILE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.evaluate((s) => {
        window.localStorage.setItem('crewlink_access_token', s.accessToken);
        window.localStorage.setItem('crewlink_refresh_token', s.refreshToken);
        window.localStorage.setItem('crewlink_auth_user', JSON.stringify(s.user));
      }, seafarer);

      let profileCalls = 0;
      let cvsCalls = 0;
      let bouncedToLogin = false;
      page.on('request', (req) => {
        const u = req.url();
        if (u.includes('/api/v1/seafarer/profile') && req.method() === 'GET') profileCalls += 1;
        if (u.includes('/api/v1/seafarer/cvs') && req.method() === 'GET') cvsCalls += 1;
      });
      page.on('framenavigated', (frame) => {
        if (frame === page.mainFrame() && frame.url().includes('/login')) {
          bouncedToLogin = true;
        }
      });

      await page.goto(`${MOBILE_URL}/vault`, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await waitForNetworkQuiescence(page, 600, 8000);

      record(
        'MOBILE_RACE',
        'Direct reload on /vault as SEAFARER: single loadVault & no /login bounce',
        !bouncedToLogin && page.url().includes('/vault') && profileCalls === 1 && cvsCalls === 1,
        `url=${page.url()}, bouncedToLogin=${bouncedToLogin}, GET /seafarer/profile=${profileCalls}, GET /seafarer/cvs=${cvsCalls}`,
        profileCalls > 1 || cvsCalls > 1 ? 'MEDIUM' : 'HIGH',
      );
    } finally {
      await ctx.close();
    }
  }

  // 3b. Mobile (:8081) single-flight refresh lock with expired accessToken + valid refreshToken on /vault
  {
    const tempEmail = `probe_mob_sf_${Date.now()}@crewlink.vn`;
    const reg = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Mobile SingleFlight Seafarer',
        email: tempEmail,
        password: 'Probe@123456',
        role: 'SEAFARER',
      }),
    });
    const session = reg.json as {
      accessToken: string;
      refreshToken: string;
      user: { id: string; email: string; fullName: string; role: string };
    };
    const expiredAccess = makeExpiredJwtLike(session.accessToken);
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await ctx.newPage();
    try {
      await page.goto(MOBILE_URL, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.evaluate(
        ({ s, access }) => {
          window.localStorage.setItem('crewlink_access_token', access);
          window.localStorage.setItem('crewlink_refresh_token', s.refreshToken);
          window.localStorage.setItem('crewlink_auth_user', JSON.stringify(s.user));
        },
        { s: session, access: expiredAccess },
      );

      let refreshCalls = 0;
      let refresh200 = 0;
      let profile200 = 0;
      page.on('response', (res) => {
        if (res.url().includes('/api/v1/auth/refresh')) {
          refreshCalls += 1;
          if (res.status() === 200) refresh200 += 1;
        }
        if (res.url().includes('/api/v1/seafarer/profile') && res.status() === 200) {
          profile200 += 1;
        }
      });

      await page.goto(`${MOBILE_URL}/vault`, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await waitForNetworkQuiescence(page, 600, 8000);

      record(
        'SINGLE_FLIGHT_REFRESH',
        'Mobile (:8081) expired accessToken + parallel /vault calls -> single /auth/refresh & stays logged in',
        refreshCalls === 1 && refresh200 === 1 && profile200 >= 1 && page.url().includes('/vault'),
        `refreshCalls=${refreshCalls} (200=${refresh200}), profile200=${profile200}, finalUrl=${page.url()}`,
      );
    } finally {
      await ctx.close();
      await apiFetch('/auth/account', { method: 'DELETE', token: session.accessToken }).catch(
        () => {},
      );
    }
  }

  // 3c. Web Admin (:3000) single-flight refresh lock with expired accessToken + valid refreshToken
  {
    const admin = await loginApi('admin@crewlink.vn', 'Admin@123456');
    const expiredAccess = makeExpiredJwtLike(admin.accessToken);
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${WEB_URL}/login`, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.evaluate(
        ({ s, access }) => {
          window.localStorage.setItem(
            'crewlink_web_admin_session',
            JSON.stringify({ accessToken: access, refreshToken: s.refreshToken, user: s.user }),
          );
        },
        { s: admin, access: expiredAccess },
      );

      let refreshCalls = 0;
      let refresh200 = 0;
      let overview200 = 0;
      page.on('response', (res) => {
        if (res.url().includes('/api/v1/auth/refresh')) {
          refreshCalls += 1;
          if (res.status() === 200) refresh200 += 1;
        }
        if (res.url().includes('/api/v1/admin/overview') && res.status() === 200) {
          overview200 += 1;
        }
      });

      await page.goto(`${WEB_URL}/`, { waitUntil: 'networkidle', timeout: 30000 });
      await page
        .getByText(/Tin Đang Tuyển|Quản trị Tin Tuyển dụng|Thuyền viên Sẵn sàng/i)
        .first()
        .waitFor({ state: 'visible', timeout: 15000 })
        .catch(() => {});
      await waitForNetworkQuiescence(page, 600, 8000);

      record(
        'SINGLE_FLIGHT_REFRESH',
        'Web Admin (:3000) expired accessToken -> single /auth/refresh & renders /',
        refreshCalls === 1 &&
          refresh200 === 1 &&
          overview200 >= 1 &&
          !page.url().includes('/login'),
        `refreshCalls=${refreshCalls} (200=${refresh200}), overview200=${overview200}, finalUrl=${page.url()}`,
      );
    } finally {
      await ctx.close();
    }
  }

  // 3d. Sequential login SEAFARER -> logout -> EMPLOYER -> logout -> ADMIN in SAME browser context
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await ctx.newPage();
    try {
      const loginViaUi = async (email: string, password: string, expectedUrl: RegExp) => {
        await page.goto(`${MOBILE_URL}/login`, { waitUntil: 'domcontentloaded', timeout: 25000 });
        const inputs = page.locator('input');
        await inputs.nth(0).waitFor({ state: 'visible', timeout: 15000 });
        await inputs.nth(0).fill(email);
        await inputs.nth(1).fill(password);
        await page.getByText(/^(Đăng nhập|Login)$/).last().click();
        await page.waitForURL(expectedUrl, { timeout: 15000 });
        await waitForNetworkQuiescence(page, 400, 6000);
      };
      const logoutViaUi = async () => {
        await page.getByText(/•\s*(Thoát|Logout)/i).first().click();
        await waitForNetworkQuiescence(page, 400, 5000);
        await page
          .getByText(/^(Đăng nhập|Login)$/)
          .first()
          .waitFor({ state: 'visible', timeout: 10000 });
      };

      // Login SEAFARER, create a recent search or view vault, then logout
      await loginViaUi('seafarer@crewlink.vn', 'Seafarer@123456', /\/vault/);
      await page.goto(`${MOBILE_URL}/`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await waitForNetworkQuiescence(page, 400, 5000);
      const searchInput = page.locator('input').first();
      await searchInput.fill('Tanker');
      await page.waitForTimeout(400);
      await waitForNetworkQuiescence(page, 400, 5000);

      await logoutViaUi();

      const afterSeafarerLogoutKeys = await page.evaluate(() => {
        const res: string[] = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k && /crewlink_vault|recent_search|recent_viewed|crewlink_access|crewlink_refresh|crewlink_auth/i.test(k)) {
            res.push(`${k}=${(window.localStorage.getItem(k) ?? '').slice(0, 40)}`);
          }
        }
        return res;
      });

      // Login EMPLOYER in same browser context
      await loginViaUi('crewing@donghaishipping.vn', 'Employer@123456', /\/dashboard/);
      const empStorageLeak = await page.evaluate(() => {
        const leaks: string[] = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k && /crewlink_vault|recent_search|recent_viewed/i.test(k)) {
            leaks.push(k);
          }
        }
        return leaks;
      });
      await logoutViaUi();

      // Login ADMIN in same browser context
      await loginViaUi('admin@crewlink.vn', 'Admin@123456', /\/quick-review/);
      const adminStorageLeak = await page.evaluate(() => {
        const leaks: string[] = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k && /crewlink_vault|recent_search|recent_viewed/i.test(k)) {
            leaks.push(k);
          }
        }
        return leaks;
      });
      await logoutViaUi();

      record(
        'STATE_ISOLATION',
        'Sequential SEAFARER -> logout -> EMPLOYER -> logout -> ADMIN in same browser context',
        afterSeafarerLogoutKeys.length === 0 &&
          empStorageLeak.length === 0 &&
          adminStorageLeak.length === 0,
        `afterLogout=${afterSeafarerLogoutKeys.length}, empLeaks=[${empStorageLeak.join(',')}], adminLeaks=[${adminStorageLeak.join(',')}]`,
      );
    } finally {
      await ctx.close();
    }
  }
}

async function runPublicJobsConsistencyProbe() {
  console.log('\n=== Probe 4: Public Jobs Consistency (/jobs vs /master-data/public-jobs) ===');
  const admin = await loginApi('admin@crewlink.vn', 'Admin@123456');

  const jobsBefore = await apiFetch('/jobs');
  const itemsBefore = ((jobsBefore.json as { items?: Array<{ id: string }> })?.items ?? []);
  const targetJobId = itemsBefore[0]?.id;
  if (!targetJobId) {
    record('CONSISTENCY', 'Find active job for consistency probe', false, 'No active jobs found');
    return;
  }

  try {
    const pauseRes = await apiFetch(`/admin/jobs/${targetJobId}/status`, {
      method: 'PATCH',
      token: admin.accessToken,
      body: JSON.stringify({ status: 'PAUSED' }),
    });
    const jobsPaused = await apiFetch('/jobs');
    const pubPaused = await apiFetch('/master-data/public-jobs');
    const detailPaused = await apiFetch(`/jobs/${targetJobId}`);

    const inJobs = ((jobsPaused.json as { items?: Array<{ id: string }> })?.items ?? []).some(
      (j) => j.id === targetJobId,
    );
    const inPub = ((pubPaused.json as Array<{ id: string }>) ?? []).some(
      (j) => j.id === targetJobId,
    );

    record(
      'CONSISTENCY',
      `Paused job ${targetJobId.slice(0, 8)} hidden from /jobs, /master-data/public-jobs, and /jobs/:id`,
      pauseRes.ok && !inJobs && !inPub && detailPaused.status === 404,
      `patch=${pauseRes.status}, inJobs=${inJobs}, inPublicJobs=${inPub}, detail=${detailPaused.status}`,
    );
  } finally {
    await apiFetch(`/admin/jobs/${targetJobId}/status`, {
      method: 'PATCH',
      token: admin.accessToken,
      body: JSON.stringify({ status: 'ACTIVE' }),
    });
  }
}

async function runR3BundleAndSourceDeepAudit(browser: Browser) {
  console.log('\n=== Probe 5: R3 Deep Audit (Source + Compiled Served Bundles :8081 & :3000) ===');

  const patterns = [
    { name: 'haidang.seafarer@crewlink.vn', re: /haidang\.seafarer@crewlink\.vn/i },
    { name: 'Nguyễn Hải Đăng', re: /Nguyễn Hải Đăng/i },
    { name: 'VN-HP-2024889', re: /VN-HP-2024889/i },
    { name: '0912686899', re: /0912686899/ },
    { name: 'P-VN-8821409', re: /P-VN-8821409/i },
    { name: 'CV_GALLERY_PRESETS', re: /CV_GALLERY_PRESETS/ },
    { name: 'quickTemplatePrompt', re: /quickTemplatePrompt/ },
    { name: 'SAMPLE_RAW_CV_SNIPPETS', re: /SAMPLE_RAW_CV_SNIPPETS/ },
    { name: 'profile-templates', re: /profile-templates/ },
  ];

  // 5a. Source scan across apps/** and packages/**
  const rootDir = resolve(__dirname, '../..');
  const sourceHits: Record<string, string[]> = {};
  for (const p of patterns) sourceHits[p.name] = [];

  const scanDir = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir)) {
      if (entry === 'node_modules' || entry === '.next' || entry === 'dist' || entry === '.expo') {
        continue;
      }
      const full = join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) {
        scanDir(full);
      } else if (['.ts', '.tsx', '.js', '.jsx'].includes(extname(full))) {
        const content = readFileSync(full, 'utf8');
        const rel = full.slice(rootDir.length + 1).replace(/\\/g, '/');
        for (const p of patterns) {
          if (p.re.test(content)) {
            sourceHits[p.name]!.push(rel);
          }
        }
      }
    }
  };
  scanDir(join(rootDir, 'apps'));
  scanDir(join(rootDir, 'packages'));

  for (const p of patterns) {
    const files = sourceHits[p.name]!;
    record(
      'R3_SOURCE',
      `Zero "${p.name}" in apps/** & packages/**`,
      files.length === 0,
      files.length === 0 ? '0 hits' : `${files.length} files: ${files.slice(0, 6).join(', ')}`,
    );
  }

  // 5b. Live served JS bundle inspection via Playwright on :8081 and :3000
  const checkServedBundles = async (label: string, url: string) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const jsBodies: Array<{ url: string; body: string }> = [];
    page.on('response', async (res) => {
      try {
        const ct = res.headers()['content-type'] ?? '';
        if (
          res.status() === 200 &&
          (ct.includes('javascript') || res.url().endsWith('.js') || res.url().includes('.bundle'))
        ) {
          const body = await res.text();
          jsBodies.push({ url: res.url(), body });
        }
      } catch {
        // ignore
      }
    });
    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(1000);
      for (const p of patterns) {
        const matchedUrls = jsBodies
          .filter((b) => p.re.test(b.body))
          .map((b) => b.url.replace(url, ''));
        record(
          'R3_BUNDLE',
          `${label} served JS bundles: zero "${p.name}"`,
          matchedUrls.length === 0,
          matchedUrls.length === 0
            ? `clean across ${jsBodies.length} JS responses`
            : `matched in ${matchedUrls.slice(0, 3).join(', ')}`,
        );
      }
    } finally {
      await ctx.close();
    }
  };

  await checkServedBundles('Mobile (:8081)', `${MOBILE_URL}/`);
  await checkServedBundles('Web Admin (:3000)', `${WEB_URL}/login`);
}

async function main() {
  console.log('Starting Gate 2 Empirical Challenger Probes...');
  await runApiBoundaryProbes();
  await runConcurrencyAndRefreshProbes();
  await runPublicJobsConsistencyProbe();

  const browser = await chromium.launch({
    executablePath: findBrowserExecutable(),
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });
  try {
    await runBrowserProbes(browser);
    await runR3BundleAndSourceDeepAudit(browser);
  } finally {
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  const report = {
    timestamp: new Date().toISOString(),
    summary: {
      total: results.length,
      passed: results.length - failed.length,
      failed: failed.length,
    },
    results,
  };
  writeFileSync(
    resolve(__dirname, 'challenger-probes-result.json'),
    JSON.stringify(report, null, 2),
  );

  console.log(
    `\nSummary: ${report.summary.passed}/${report.summary.total} passed, ${report.summary.failed} failed`,
  );
  if (failed.length > 0) {
    console.log('\nFailures:');
    for (const f of failed) {
      console.log(` - [${f.severity}] [${f.category}] ${f.name}: ${f.detail}`);
    }
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Fatal challenger probe error:', err);
  process.exit(1);
});
