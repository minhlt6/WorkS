import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { chromium, type Browser, type Page, type Request, type Response } from 'playwright-core';

interface CallSample {
  iteration: string;
  durationMs: number;
  status: number | null;
  ok: boolean;
  error?: string;
}

interface LatencySummary {
  count: number;
  okCount: number;
  errorCount: number;
  statuses: Record<string, number>;
  minMs: number;
  p50Ms: number;
  p95Ms: number;
  meanMs: number;
  maxMs: number;
}

interface EndpointBenchmarkResult {
  name: string;
  method: string;
  url: string;
  cold: CallSample;
  warmup: CallSample | null;
  warm: LatencySummary;
  samples: CallSample[];
}

interface UiStepResult {
  name: string;
  url: string;
  durationMs: number;
  ok: boolean;
  notes?: string;
  requestCounts?: Record<string, number>;
  httpErrors?: Array<{ url: string; status: number }>;
  consoleErrors?: string[];
  error?: string;
}

interface BenchmarkReport {
  label: string;
  timestamp: string;
  environment: {
    node: string;
    platform: string;
    apiUrl: string;
    webUrl: string;
    mobileUrl: string;
    browserExecutable: string | null;
  };
  apiReadSearch: EndpointBenchmarkResult[];
  apiAuthAndMutations: EndpointBenchmarkResult[];
  uiFlows: {
    mobileWeb: UiStepResult[];
    webAdmin: UiStepResult[];
  };
  observations: string[];
  baselineComparison?: {
    baselineLabel: string;
    baselineTimestamp: string;
    apiComparison: Array<{
      name: string;
      beforeWarmP50Ms: number | null;
      afterWarmP50Ms: number;
      deltaPct: number | null;
      beforeOkRate: string;
      afterOkRate: string;
    }>;
    uiComparison: Array<{
      name: string;
      beforeDurationMs: number | null;
      afterDurationMs: number;
      deltaPct: number | null;
      beforeOk: boolean | null;
      afterOk: boolean;
    }>;
  };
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
  const label = args.label ?? 'baseline';
  const defaultOut =
    label === 'after' ? 'scripts/verify/benchmark-after.json' : 'scripts/verify/baseline-before.json';
  return {
    label,
    out: args.out ?? defaultOut,
    compare: args.compare ?? (label === 'after' ? 'scripts/verify/baseline-before.json' : ''),
    apiUrl: (args['api-url'] ?? 'http://localhost:4000/api/v1').replace(/\/+$/, ''),
    webUrl: (args['web-url'] ?? 'http://localhost:3000').replace(/\/+$/, ''),
    mobileUrl: (args['mobile-url'] ?? 'http://localhost:8081').replace(/\/+$/, ''),
    iterations: Math.max(1, Number(args.iterations ?? 10) || 10),
  };
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(sorted.length - 1, idx))]!;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function summarizeSamples(samples: CallSample[]): LatencySummary {
  const durations = samples.map((s) => s.durationMs).sort((a, b) => a - b);
  const statuses: Record<string, number> = {};
  let okCount = 0;
  let errorCount = 0;
  for (const s of samples) {
    const key = s.status !== null ? String(s.status) : 'ERR';
    statuses[key] = (statuses[key] ?? 0) + 1;
    if (s.ok) okCount += 1;
    else errorCount += 1;
  }
  const sum = durations.reduce((acc, v) => acc + v, 0);
  return {
    count: samples.length,
    okCount,
    errorCount,
    statuses,
    minMs: round2(durations[0] ?? 0),
    p50Ms: round2(percentile(durations, 50)),
    p95Ms: round2(percentile(durations, 95)),
    meanMs: round2(durations.length ? sum / durations.length : 0),
    maxMs: round2(durations[durations.length - 1] ?? 0),
  };
}

async function timedFetch(
  url: string,
  init?: RequestInit,
  timeoutMs = 15000,
): Promise<{ sample: CallSample; json: unknown; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = performance.now();
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    const durationMs = round2(performance.now() - start);
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return {
      sample: {
        iteration: '',
        durationMs,
        status: res.status,
        ok: res.ok,
        ...(res.ok ? {} : { error: text.slice(0, 200) }),
      },
      json,
      text,
    };
  } catch (err) {
    const durationMs = round2(performance.now() - start);
    return {
      sample: {
        iteration: '',
        durationMs,
        status: null,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      },
      json: null,
      text: '',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function benchmarkEndpoint(
  name: string,
  method: string,
  url: string,
  iterations: number,
  initFactory?: (iter: number, phase: 'cold' | 'warmup' | 'warm') => RequestInit,
): Promise<{ result: EndpointBenchmarkResult; lastJson: unknown }> {
  let lastJson: unknown = null;
  console.log(`  [HTTP] ${name} (${method} ${url})...`);

  const coldRes = await timedFetch(url, initFactory ? initFactory(0, 'cold') : { method });
  coldRes.sample.iteration = 'cold';
  lastJson = coldRes.json;

  let warmupSample: CallSample | null = null;
  if (iterations > 0) {
    const warmUpRes = await timedFetch(url, initFactory ? initFactory(0, 'warmup') : { method });
    warmUpRes.sample.iteration = 'warmup';
    warmupSample = warmUpRes.sample;
    lastJson = warmUpRes.json;
  }

  const warmSamples: CallSample[] = [];
  for (let i = 1; i <= iterations; i += 1) {
    const res = await timedFetch(url, initFactory ? initFactory(i, 'warm') : { method });
    res.sample.iteration = `warm-${i}`;
    warmSamples.push(res.sample);
    lastJson = res.json;
  }

  const warm = summarizeSamples(warmSamples);
  console.log(`done (cold=${coldRes.sample.durationMs}ms, warm p50=${warm.p50Ms}ms, statuses=${JSON.stringify(warm.statuses)})`);

  return {
    result: {
      name,
      method,
      url,
      cold: coldRes.sample,
      warmup: warmupSample,
      warm,
      samples: [coldRes.sample, ...(warmupSample ? [warmupSample] : []), ...warmSamples],
    },
    lastJson,
  };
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

async function waitForNetworkQuiescence(page: Page, quietMs = 400, maxWaitMs = 5000) {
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

async function runMobileUiBenchmarks(
  browser: Browser,
  mobileUrl: string,
  seafarerCreds: { email: string; password: string },
  observations: string[],
): Promise<UiStepResult[]> {
  const results: UiStepResult[] = [];
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);

  const consoleErrors: string[] = [];
  const httpErrors: Array<{ url: string; status: number }> = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 200));
  });
  page.on('response', (res: Response) => {
    if (res.status() >= 400) {
      httpErrors.push({ url: res.url(), status: res.status() });
    }
  });

  // 1. Cold first load of /
  {
    const reqCounts: Record<string, number> = { jobs: 0, totalApi: 0 };
    const onReq = (req: Request) => {
      if (req.url().includes('/api/v1/')) reqCounts.totalApi += 1;
      if (req.url().includes('/api/v1/jobs')) reqCounts.jobs += 1;
    };
    page.on('request', onReq);
    console.log('    [Mobile] 1. Cold first load /');
    const start = performance.now();
    try {
      await page.goto(mobileUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.locator('input').first().waitFor({ state: 'visible', timeout: 30000 });
      await waitForNetworkQuiescence(page, 500, 8000);
      const durationMs = round2(performance.now() - start);
      const bodyText = await page.locator('body').innerText();
      results.push({
        name: 'mobile_cold_first_load_home',
        url: mobileUrl,
        durationMs,
        ok: bodyText.length > 50,
        requestCounts: reqCounts,
        httpErrors: [...httpErrors],
        consoleErrors: [...consoleErrors],
        notes: `Rendered text length=${bodyText.length}`,
      });
    } catch (err) {
      results.push({
        name: 'mobile_cold_first_load_home',
        url: mobileUrl,
        durationMs: round2(performance.now() - start),
        ok: false,
        requestCounts: reqCounts,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      page.off('request', onReq);
    }
  }

  // 2. Warm reload of /
  {
    httpErrors.length = 0;
    consoleErrors.length = 0;
    const reqCounts: Record<string, number> = { jobs: 0, totalApi: 0 };
    const onReq = (req: Request) => {
      if (req.url().includes('/api/v1/')) reqCounts.totalApi += 1;
      if (req.url().includes('/api/v1/jobs')) reqCounts.jobs += 1;
    };
    page.on('request', onReq);
    console.log('    [Mobile] 2. Warm reload /');
    const start = performance.now();
    try {
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.locator('input').first().waitFor({ state: 'visible', timeout: 15000 });
      await waitForNetworkQuiescence(page, 400, 6000);
      const durationMs = round2(performance.now() - start);
      results.push({
        name: 'mobile_warm_reload_home',
        url: mobileUrl,
        durationMs,
        ok: true,
        requestCounts: reqCounts,
        httpErrors: [...httpErrors],
        consoleErrors: [...consoleErrors],
      });
    } catch (err) {
      results.push({
        name: 'mobile_warm_reload_home',
        url: mobileUrl,
        durationMs: round2(performance.now() - start),
        ok: false,
        requestCounts: reqCounts,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      page.off('request', onReq);
    }
  }

  // 3. Keyword search typing on / (count /jobs API requests fired + total UI render latency)
  {
    httpErrors.length = 0;
    consoleErrors.length = 0;
    let jobsReqCount = 0;
    let jobsResCount = 0;
    let lastJobsResAt = 0;
    const onReq = (req: Request) => {
      if (req.url().includes('/api/v1/jobs') && !req.url().includes('/apply')) {
        jobsReqCount += 1;
      }
    };
    const onRes = (res: Response) => {
      if (res.url().includes('/api/v1/jobs') && !res.url().includes('/apply')) {
        jobsResCount += 1;
        lastJobsResAt = performance.now();
      }
    };
    page.on('request', onReq);
    page.on('response', onRes);

    console.log('    [Mobile] 3. Keyword search "Tanker"');
    const start = performance.now();
    try {
      const keywordInput = page
        .locator('input[placeholder*="Đại phó"], input[placeholder*="C/O"], input')
        .first();
      await keywordInput.click();
      // Type character-by-character to reveal un-debounced vs debounced request storm
      await keywordInput.pressSequentially('Tanker', { delay: 30 });
      await waitForNetworkQuiescence(page, 600, 5000);
      const endWait = performance.now();
      const renderLatencyMs = round2(
        (lastJobsResAt > start ? lastJobsResAt : endWait) - start,
      );
      const bodyText = await page.locator('body').innerText();
      results.push({
        name: 'mobile_keyword_search_Tanker',
        url: mobileUrl,
        durationMs: renderLatencyMs,
        ok: jobsResCount >= 1,
        requestCounts: { jobsRequestsFired: jobsReqCount, jobsResponsesReceived: jobsResCount },
        httpErrors: [...httpErrors],
        consoleErrors: [...consoleErrors],
        notes: `Typed "Tanker" (6 chars, 30ms/char); /jobs requests=${jobsReqCount}; Tanker in DOM=${bodyText.toLowerCase().includes('tanker')}`,
      });
      if (jobsReqCount > 1) {
        observations.push(
          `Mobile keyword search for "Tanker" fired ${jobsReqCount} /jobs requests (un-debounced keystroke storm).`,
        );
      }
    } catch (err) {
      results.push({
        name: 'mobile_keyword_search_Tanker',
        url: mobileUrl,
        durationMs: round2(performance.now() - start),
        ok: false,
        requestCounts: { jobsRequestsFired: jobsReqCount, jobsResponsesReceived: jobsResCount },
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      page.off('request', onReq);
      page.off('response', onRes);
    }
  }

  // 4. Visit /vault (record current behavior & latency)
  {
    httpErrors.length = 0;
    consoleErrors.length = 0;
    const vaultUrl = `${mobileUrl}/vault`;
    const reqCounts: Record<string, number> = { apiCalls: 0 };
    const onReq = (req: Request) => {
      if (req.url().includes('/api/v1/')) reqCounts.apiCalls += 1;
    };
    page.on('request', onReq);
    console.log('    [Mobile] 4. Visit /vault');
    const start = performance.now();
    try {
      await page.goto(vaultUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await waitForNetworkQuiescence(page, 500, 6000);
      const currentUrl = page.url();
      let notes = `Landed on ${currentUrl}`;

      // If redirected to /login (post-edit RoleGuard), log in as seeded SEAFARER via manual form
      if (currentUrl.includes('/login')) {
        const inputs = page.locator('input');
        if ((await inputs.count()) >= 2) {
          await inputs.nth(0).fill(seafarerCreds.email);
          await inputs.nth(1).fill(seafarerCreds.password);
          const submitBtn = page.getByText(/^(Đăng nhập|Login)$/).last();
          await submitBtn.click();
          await page.waitForURL(/\/vault/, { timeout: 15000 }).catch(() => {});
          await waitForNetworkQuiescence(page, 600, 6000);
          notes += ` -> after login attempt landed on ${page.url()}`;
        }
      }

      const durationMs = round2(performance.now() - start);
      const bodyText = await page.locator('body').innerText();
      results.push({
        name: 'mobile_visit_vault',
        url: vaultUrl,
        durationMs,
        ok: bodyText.length > 30 && page.url().includes('/vault'),
        requestCounts: reqCounts,
        httpErrors: [...httpErrors],
        consoleErrors: [...consoleErrors],
        notes: `${notes}; textLen=${bodyText.length}`,
      });
    } catch (err) {
      results.push({
        name: 'mobile_visit_vault',
        url: vaultUrl,
        durationMs: round2(performance.now() - start),
        ok: false,
        requestCounts: reqCounts,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      page.off('request', onReq);
    }
  }

  // 5. Vault profile update latency (when authenticated on /vault)
  if (page.url().includes('/vault')) {
    httpErrors.length = 0;
    consoleErrors.length = 0;
    let profilePuts = 0;
    const onReq = (req: Request) => {
      if (req.url().includes('/api/v1/seafarer/profile') && req.method() === 'PUT') {
        profilePuts += 1;
      }
    };
    page.on('request', onReq);
    console.log('    [Mobile] 5. Vault profile update');
    const start = performance.now();
    try {
      const toggleSwitch = page.locator('[data-testid="toggle-ready-to-join"]').first();
      await toggleSwitch.waitFor({ state: 'visible', timeout: 8000 });
      const mutationStart = performance.now();
      await toggleSwitch.click();
      await waitForNetworkQuiescence(page, 600, 5000);
      const durationMs = round2(performance.now() - mutationStart);
      // Restore original toggle state
      await toggleSwitch.click();
      await waitForNetworkQuiescence(page, 600, 4000);
      results.push({
        name: 'mobile_vault_profile_update',
        url: page.url(),
        durationMs,
        ok: httpErrors.length === 0 && profilePuts >= 1,
        requestCounts: { profilePuts },
        httpErrors: [...httpErrors],
        consoleErrors: [...consoleErrors],
        notes: `Availability toggle round-trip; profilePuts=${profilePuts}`,
      });
    } catch (err) {
      results.push({
        name: 'mobile_vault_profile_update',
        url: page.url(),
        durationMs: round2(performance.now() - start),
        ok: false,
        requestCounts: { profilePuts },
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      page.off('request', onReq);
    }
  }

  console.log('    [Mobile] done');
  await closeWithTimeout(() => context.close(), 'mobile context.close');
  return results;
}

async function runWebAdminUiBenchmarks(
  browser: Browser,
  webUrl: string,
  adminCreds: { email: string; password: string },
  observations: string[],
): Promise<UiStepResult[]> {
  const results: UiStepResult[] = [];
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);

  const consoleErrors: string[] = [];
  const httpErrors: Array<{ url: string; status: number }> = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 200));
  });
  page.on('response', (res: Response) => {
    if (res.status() >= 400) {
      httpErrors.push({ url: res.url(), status: res.status() });
    }
  });

  // 1. Cold first load of /
  {
    const reqCounts: Record<string, number> = { overview: 0, totalApi: 0 };
    const onReq = (req: Request) => {
      if (req.url().includes('/api/v1/')) reqCounts.totalApi += 1;
      if (req.url().includes('/api/v1/admin/overview')) reqCounts.overview += 1;
    };
    page.on('request', onReq);
    console.log('    [WebAdmin] 1. Cold first load /');
    const start = performance.now();
    try {
      await page.goto(webUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForURL(/\/login/, { timeout: 10000 }).catch(() => {});
      await waitForNetworkQuiescence(page, 500, 12000);
      let notes = `Landed on ${page.url()}`;

      // If redirected to /login (post-edit auth gate), log in as ADMIN
      if (page.url().includes('/login')) {
        const inputs = page.locator('input');
        await inputs.nth(0).waitFor({ state: 'visible', timeout: 10000 });
        if ((await inputs.count()) >= 2) {
          await inputs.nth(0).fill(adminCreds.email);
          await inputs.nth(1).fill(adminCreds.password);
          await page.locator('button[type="submit"]').first().click();
          await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 10000 }).catch(() => {});
          await waitForNetworkQuiescence(page, 600, 8000);
          notes += ` -> after admin login landed on ${page.url()}`;
        }
      }

      const durationMs = round2(performance.now() - start);
      const bodyText = await page.locator('body').innerText();
      results.push({
        name: 'web_admin_cold_first_load',
        url: webUrl,
        durationMs,
        ok: bodyText.length > 50,
        requestCounts: reqCounts,
        httpErrors: [...httpErrors],
        consoleErrors: [...consoleErrors],
        notes: `${notes}; textLen=${bodyText.length}`,
      });
    } catch (err) {
      results.push({
        name: 'web_admin_cold_first_load',
        url: webUrl,
        durationMs: round2(performance.now() - start),
        ok: false,
        requestCounts: reqCounts,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      page.off('request', onReq);
    }
  }

  // 2. Warm reload of /
  {
    httpErrors.length = 0;
    consoleErrors.length = 0;
    const reqCounts: Record<string, number> = { overview: 0, totalApi: 0 };
    const onReq = (req: Request) => {
      if (req.url().includes('/api/v1/')) reqCounts.totalApi += 1;
      if (req.url().includes('/api/v1/admin/overview')) reqCounts.overview += 1;
    };
    page.on('request', onReq);
    console.log('    [WebAdmin] 2. Warm reload /');
    const start = performance.now();
    try {
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
      await waitForNetworkQuiescence(page, 500, 8000);
      const durationMs = round2(performance.now() - start);
      results.push({
        name: 'web_admin_warm_reload',
        url: webUrl,
        durationMs,
        ok: true,
        requestCounts: reqCounts,
        httpErrors: [...httpErrors],
        consoleErrors: [...consoleErrors],
      });
    } catch (err) {
      results.push({
        name: 'web_admin_warm_reload',
        url: webUrl,
        durationMs: round2(performance.now() - start),
        ok: false,
        requestCounts: reqCounts,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      page.off('request', onReq);
    }
  }

  // 3. KYC Verify toggle (count /admin/overview refetches + round-trip latency)
  {
    httpErrors.length = 0;
    consoleErrors.length = 0;
    let overviewRefetches = 0;
    let verifyPatches = 0;
    const onReq = (req: Request) => {
      if (req.url().includes('/api/v1/admin/overview')) overviewRefetches += 1;
      if (req.url().includes('/api/v1/admin/companies/') && req.url().includes('/verify')) {
        verifyPatches += 1;
      }
    };
    page.on('request', onReq);

    console.log('    [WebAdmin] 3. KYC verify toggle');
    const start = performance.now();
    try {
      const kycTab = page.locator('button', { hasText: /KYC|Kiểm duyệt Pháp lý/i }).first();
      await kycTab.click();
      await page.waitForTimeout(150);
      // Reset counters after tab switch so we only count the toggle mutation itself
      overviewRefetches = 0;
      verifyPatches = 0;

      const verifyBtn = page
        .locator('button', { hasText: /Cấp Huy hiệu Xác thực|Verify|Approve/i })
        .first();
      const rejectBtn = page.locator('button', { hasText: /Từ chối|Reject/i }).first();

      let clickedLabel = 'none';
      const mutationStart = performance.now();
      if ((await verifyBtn.count()) > 0) {
        clickedLabel = (await verifyBtn.innerText()).trim();
        await verifyBtn.click();
        await waitForNetworkQuiescence(page, 400, 6000);
      } else if ((await rejectBtn.count()) > 0) {
        clickedLabel = (await rejectBtn.innerText()).trim();
        await rejectBtn.click();
        await waitForNetworkQuiescence(page, 400, 6000);
      }
      const roundTripMs = round2(performance.now() - mutationStart);

      if (overviewRefetches > 0) {
        observations.push(
          `Web Admin KYC toggle fired ${overviewRefetches} full GET /admin/overview refetch(es) after PATCH.`,
        );
      }

      results.push({
        name: 'web_admin_kyc_verify_toggle',
        url: webUrl,
        durationMs: roundTripMs,
        ok: verifyPatches >= 1,
        requestCounts: { verifyPatches, overviewRefetches },
        httpErrors: [...httpErrors],
        consoleErrors: [...consoleErrors],
        notes: `Clicked "${clickedLabel}"; verifyPatches=${verifyPatches}, overviewRefetches=${overviewRefetches}`,
      });
    } catch (err) {
      results.push({
        name: 'web_admin_kyc_verify_toggle',
        url: webUrl,
        durationMs: round2(performance.now() - start),
        ok: false,
        requestCounts: { verifyPatches, overviewRefetches },
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      page.off('request', onReq);
    }
  }

  // 4. Catalog search filter
  {
    httpErrors.length = 0;
    consoleErrors.length = 0;
    console.log('    [WebAdmin] 4. Catalog search filter');
    const start = performance.now();
    try {
      const catalogTab = page.locator('button', { hasText: /Từ điển Chuẩn|Catalog/i }).first();
      await catalogTab.click();
      const catalogInput = page
        .locator('input[placeholder*="chức danh"], input[placeholder*="Search"], input')
        .first();
      await catalogInput.waitFor({ state: 'visible', timeout: 5000 });
      const filterStart = performance.now();
      await catalogInput.fill('Chief');
      await page.waitForTimeout(300);
      const rows = await page.locator('tbody tr').count();
      const durationMs = round2(performance.now() - filterStart);
      results.push({
        name: 'web_admin_catalog_search_filter',
        url: webUrl,
        durationMs,
        ok: rows > 0,
        httpErrors: [...httpErrors],
        consoleErrors: [...consoleErrors],
        notes: `Filtered catalog for "Chief"; visible rows=${rows}`,
      });
    } catch (err) {
      results.push({
        name: 'web_admin_catalog_search_filter',
        url: webUrl,
        durationMs: round2(performance.now() - start),
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  console.log('    [WebAdmin] done');
  await closeWithTimeout(() => context.close(), 'webAdmin context.close');
  return results;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const observations: string[] = [];
  const browserExecutable = findBrowserExecutable();

  const adminCreds = {
    email: process.env.ADMIN_EMAIL ?? 'admin@crewlink.vn',
    password: process.env.ADMIN_PASSWORD ?? 'Admin@123456',
  };
  const employerCreds = {
    email: process.env.EMPLOYER_EMAIL ?? 'crewing@donghaishipping.vn',
    password: process.env.EMPLOYER_PASSWORD ?? 'Employer@123456',
  };
  const seafarerCreds = {
    email: process.env.SEAFARER_EMAIL ?? 'seafarer@crewlink.vn',
    password: process.env.SEAFARER_PASSWORD ?? 'Seafarer@123456',
  };

  console.log(`\n=== CrewLink VN Benchmark (${opts.label}) ===`);
  console.log(`API: ${opts.apiUrl} | Web Admin: ${opts.webUrl} | Mobile: ${opts.mobileUrl}`);
  console.log(`Iterations: cold + 1 warmup + ${opts.iterations} warm`);

  // Step 1: Attempt logins first so we have JWTs when available (baseline Postgres down -> 500 handled cleanly)
  const apiAuthAndMutations: EndpointBenchmarkResult[] = [];

  const adminLoginBench = await benchmarkEndpoint(
    'auth_login_admin',
    'POST',
    `${opts.apiUrl}/auth/login`,
    opts.iterations,
    () => ({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: adminCreds.email,
        password: adminCreds.password,
        deviceName: 'Benchmark Runner',
      }),
    }),
  );
  apiAuthAndMutations.push(adminLoginBench.result);
  const adminToken =
    (adminLoginBench.lastJson as { accessToken?: string } | null)?.accessToken ?? null;
  const adminRefreshToken =
    (adminLoginBench.lastJson as { refreshToken?: string } | null)?.refreshToken ?? null;
  if (!adminToken) {
    observations.push(
      `Admin login failed (${adminLoginBench.result.cold.status ?? 'ERR'}): ${adminLoginBench.result.cold.error ?? 'no token'}`,
    );
  }

  const seafarerLoginBench = await benchmarkEndpoint(
    'auth_login_seafarer',
    'POST',
    `${opts.apiUrl}/auth/login`,
    opts.iterations,
    () => ({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: seafarerCreds.email,
        password: seafarerCreds.password,
        deviceName: 'Benchmark Runner',
      }),
    }),
  );
  apiAuthAndMutations.push(seafarerLoginBench.result);
  const seafarerToken =
    (seafarerLoginBench.lastJson as { accessToken?: string } | null)?.accessToken ?? null;
  const seafarerRefreshToken =
    (seafarerLoginBench.lastJson as { refreshToken?: string } | null)?.refreshToken ?? null;
  if (!seafarerToken) {
    observations.push(
      `Seafarer login failed (${seafarerLoginBench.result.cold.status ?? 'ERR'}): ${seafarerLoginBench.result.cold.error ?? 'no token'}`,
    );
  }

  // Also grab employer token once (single call) for application stage benchmark
  const empLoginSingle = await timedFetch(`${opts.apiUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: employerCreds.email,
      password: employerCreds.password,
      deviceName: 'Benchmark Runner',
    }),
  });
  const employerToken =
    (empLoginSingle.json as { accessToken?: string } | null)?.accessToken ?? null;
  if (!employerToken) {
    observations.push(
      `Employer login failed (${empLoginSingle.sample.status ?? 'ERR'}): ${empLoginSingle.sample.error ?? 'no token'}`,
    );
  }

  // Auth refresh benchmark (using a dedicated fresh login & rotating token sequentially)
  let currentRefreshToken = seafarerRefreshToken ?? adminRefreshToken;
  if (currentRefreshToken) {
    const loginForRefresh = await timedFetch(`${opts.apiUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: adminToken ? adminCreds.email : seafarerCreds.email,
        password: adminToken ? adminCreds.password : seafarerCreds.password,
        deviceName: 'Benchmark Refresh',
      }),
    });
    currentRefreshToken =
      (loginForRefresh.json as { refreshToken?: string } | null)?.refreshToken ?? currentRefreshToken;

    console.log(`  [HTTP] auth_refresh (POST ${opts.apiUrl}/auth/refresh)...`);
    const refreshSamples: CallSample[] = [];
    const runRefreshStep = async (iterLabel: string) => {
      const r = await timedFetch(`${opts.apiUrl}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: currentRefreshToken }),
      });
      r.sample.iteration = iterLabel;
      const nextTok = (r.json as { refreshToken?: string } | null)?.refreshToken;
      if (nextTok) currentRefreshToken = nextTok;
      return r.sample;
    };
    const cold = await runRefreshStep('cold');
    const warmup = await runRefreshStep('warmup');
    for (let i = 1; i <= opts.iterations; i += 1) {
      refreshSamples.push(await runRefreshStep(`warm-${i}`));
    }
    const refreshWarm = summarizeSamples(refreshSamples);
    console.log(`done (cold=${cold.durationMs}ms, warm p50=${refreshWarm.p50Ms}ms, statuses=${JSON.stringify(refreshWarm.statuses)})`);
    apiAuthAndMutations.push({
      name: 'auth_refresh',
      method: 'POST',
      url: `${opts.apiUrl}/auth/refresh`,
      cold,
      warmup,
      warm: refreshWarm,
      samples: [cold, warmup, ...refreshSamples],
    });
  } else {
    const refreshFallback = await benchmarkEndpoint(
      'auth_refresh_unavail_probe',
      'POST',
      `${opts.apiUrl}/auth/refresh`,
      opts.iterations,
      () => ({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: 'unavailable-baseline-token' }),
      }),
    );
    apiAuthAndMutations.push(refreshFallback.result);
    observations.push('auth_refresh ran against fallback probe because baseline login returned 500.');
  }

  // Step 2: API Read & Search benchmarks
  const localhostApiUrl = opts.apiUrl.replace('127.0.0.1', 'localhost');
  const loopbackIpApiUrl = opts.apiUrl.replace('localhost', '127.0.0.1');

  const apiReadSearch: EndpointBenchmarkResult[] = [];
  apiReadSearch.push(
    (
      await benchmarkEndpoint(
        'system_health_localhost',
        'GET',
        `${localhostApiUrl}/system/health`,
        opts.iterations,
      )
    ).result,
  );
  apiReadSearch.push(
    (
      await benchmarkEndpoint(
        'system_health_127_0_0_1',
        'GET',
        `${loopbackIpApiUrl}/system/health`,
        opts.iterations,
      )
    ).result,
  );

  const jobsBench = await benchmarkEndpoint(
    'jobs_list_all',
    'GET',
    `${opts.apiUrl}/jobs`,
    opts.iterations,
  );
  apiReadSearch.push(jobsBench.result);
  const jobsList = (jobsBench.lastJson as { items?: Array<{ id: string; company?: { id: string } }> } | null)?.items ?? [];
  let employerCompanyId: string | null = null;
  if (employerToken) {
    const fleetRes = await timedFetch(`${opts.apiUrl}/employer/fleet`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${employerToken}` },
    });
    const fleetArr = Array.isArray(fleetRes.json) ? (fleetRes.json as Array<{ companyId?: string }>) : [];
    employerCompanyId = fleetArr[0]?.companyId ?? null;
  }
  const employerOwnedJob = employerCompanyId
    ? jobsList.find((j) => j.company?.id === employerCompanyId)
    : undefined;
  const sampleJobId = employerOwnedJob?.id ?? jobsList[0]?.id ?? 'job-co-bulk-38k';

  apiReadSearch.push(
    (
      await benchmarkEndpoint(
        'jobs_search_filtered',
        'GET',
        `${opts.apiUrl}/jobs?q=Tanker&department=ENGINE&sortBy=salary_desc`,
        opts.iterations,
      )
    ).result,
  );
  apiReadSearch.push(
    (
      await benchmarkEndpoint(
        'master_data_catalog',
        'GET',
        `${opts.apiUrl}/master-data/catalog`,
        opts.iterations,
      )
    ).result,
  );

  const adminOverviewBench = await benchmarkEndpoint(
    'admin_overview',
    'GET',
    `${opts.apiUrl}/admin/overview`,
    opts.iterations,
    () => ({
      method: 'GET',
      headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : ({} as Record<string, string>),
    }),
  );
  apiReadSearch.push(adminOverviewBench.result);

  // Extract a real companyId & applicationId if available
  const overviewData = adminOverviewBench.lastJson as {
    companies?: Array<{ id: string; verifyStatus: string }>;
    recentApplications?: Array<{ id: string; stage: string }>;
  } | null;
  const sampleCompany = overviewData?.companies?.[0];
  const sampleCompanyId = sampleCompany?.id ?? 'comp-namviet-coastal';

  // Step 3: Remaining API Update / Mutation flows
  apiAuthAndMutations.push(
    (
      await benchmarkEndpoint(
        'seafarer_profile_update',
        'PUT',
        `${opts.apiUrl}/seafarer/profile`,
        opts.iterations,
        () => ({
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...(seafarerToken ? { Authorization: `Bearer ${seafarerToken}` } : {}),
          },
          body: JSON.stringify({
            homeCityVi: 'Hải Phòng',
            nearestPortCode: 'VN_HPH',
            currentRankCode: 'CHIEF_OFFICER',
            certificateGradeVi: 'GCNKNCM Sĩ quan Quản lý Boong >= 3,000 GT (STCW II/2)',
            englishLevelVi: 'Marlins >= 75%',
            isAvailable: true,
            preferredRoute: 'INTERNATIONAL',
            preferredVesselTypes: ['BULK_CARRIER'],
            expectedSalaryMin: 6800,
            expectedCurrency: 'USD',
          }),
        }),
      )
    ).result,
  );

  const applyBench = await benchmarkEndpoint(
    'job_apply',
    'POST',
    `${opts.apiUrl}/jobs/${sampleJobId}/apply`,
    opts.iterations,
    (iter) => ({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(seafarerToken ? { Authorization: `Bearer ${seafarerToken}` } : {}),
      },
      body: JSON.stringify({
        candidateName: 'CrewLink Seafarer',
        candidateEmail: seafarerToken ? seafarerCreds.email : `bench.seafarer.${iter}@crewlink.vn`,
        candidatePhone: '0903000003',
        currentRankCode: 'CHIEF_OFFICER',
        totalSeaMonths: 34,
        coverNote: 'Benchmark application payload',
        sharePrivateDocs: true,
        certificates: [{ certTypeCode: 'COC_STCW_OFFICER', expiryDate: '2029-12-31' }],
        seaServices: [
          {
            rankCode: 'CHIEF_OFFICER',
            vesselTypeCode: 'BULK_CARRIER',
            dwt: 38000,
            engineKw: 6800,
            monthsServed: 24,
          },
        ],
      }),
    }),
  );
  apiAuthAndMutations.push(applyBench.result);
  const createdAppId = (applyBench.lastJson as { id?: string } | null)?.id;

  // Resolve application ID from employer /applications or overview or newly created app
  let sampleAppId = createdAppId ?? overviewData?.recentApplications?.[0]?.id;
  if (!sampleAppId) {
    const appsList = await timedFetch(`${opts.apiUrl}/applications`, {
      method: 'GET',
      headers: employerToken ? { Authorization: `Bearer ${employerToken}` } : {},
    });
    const arr = Array.isArray(appsList.json) ? (appsList.json as Array<{ id: string }>) : [];
    sampleAppId = arr[0]?.id ?? 'app-sample-1';
  }

  apiAuthAndMutations.push(
    (
      await benchmarkEndpoint(
        'application_stage_patch',
        'PATCH',
        `${opts.apiUrl}/applications/${sampleAppId}/stage`,
        opts.iterations,
        (iter) => ({
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...(employerToken ? { Authorization: `Bearer ${employerToken}` } : {}),
          },
          body: JSON.stringify({
            stage: iter % 2 === 0 ? 'SHORTLISTED' : 'APPLIED',
          }),
        }),
      )
    ).result,
  );

  apiAuthAndMutations.push(
    (
      await benchmarkEndpoint(
        'admin_company_verify_patch',
        'PATCH',
        `${opts.apiUrl}/admin/companies/${sampleCompanyId}/verify`,
        opts.iterations,
        (iter) => ({
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
          },
          body: JSON.stringify({
            verifyStatus: iter % 2 === 0 ? 'VERIFIED' : 'PENDING',
          }),
        }),
      )
    ).result,
  );

  // Restore sampleCompany original verifyStatus if changed
  if (sampleCompany) {
    await timedFetch(`${opts.apiUrl}/admin/companies/${sampleCompany.id}/verify`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
      },
      body: JSON.stringify({ verifyStatus: sampleCompany.verifyStatus }),
    });
  }

  // Step 4: Headless Edge/Chrome UI Benchmarks
  let mobileWebResults: UiStepResult[] = [];
  let webAdminResults: UiStepResult[] = [];

  if (!browserExecutable) {
    observations.push('No Edge/Chrome executable found on host; UI benchmarks skipped.');
  } else {
    console.log('  [UI] Launching headless browser...');
    const browser = await chromium.launch({
      executablePath: browserExecutable,
      headless: true,
      args: ['--disable-gpu', '--no-sandbox'],
    });
    try {
      console.log('  [UI] Running Mobile Web (:8081) checks...');
      mobileWebResults = await runMobileUiBenchmarks(
        browser,
        opts.mobileUrl,
        seafarerCreds,
        observations,
      );
      console.log('  [UI] Running Web Admin (:3000) checks...');
      webAdminResults = await runWebAdminUiBenchmarks(
        browser,
        opts.webUrl,
        adminCreds,
        observations,
      );
    } finally {
      console.log('  [UI] Closing browser...');
      await closeWithTimeout(() => browser.close(), 'browser.close');
    }
  }

  const report: BenchmarkReport = {
    label: opts.label,
    timestamp: new Date().toISOString(),
    environment: {
      node: process.version,
      platform: process.platform,
      apiUrl: opts.apiUrl,
      webUrl: opts.webUrl,
      mobileUrl: opts.mobileUrl,
      browserExecutable,
    },
    apiReadSearch,
    apiAuthAndMutations,
    uiFlows: {
      mobileWeb: mobileWebResults,
      webAdmin: webAdminResults,
    },
    observations,
  };

  if (opts.compare) {
    const comparePath = resolve(process.cwd(), opts.compare);
    if (existsSync(comparePath)) {
      const baseline = JSON.parse(readFileSync(comparePath, 'utf8')) as BenchmarkReport;
      const baseApiMap = new Map<string, EndpointBenchmarkResult>();
      for (const item of [...(baseline.apiReadSearch ?? []), ...(baseline.apiAuthAndMutations ?? [])]) {
        baseApiMap.set(item.name, item);
      }
      const baseUiMap = new Map<string, UiStepResult>();
      for (const item of [...(baseline.uiFlows?.mobileWeb ?? []), ...(baseline.uiFlows?.webAdmin ?? [])]) {
        baseUiMap.set(item.name, item);
      }

      const apiComparison = [...apiReadSearch, ...apiAuthAndMutations].map((curr) => {
        const prev = baseApiMap.get(curr.name);
        const beforeWarmP50Ms = prev ? prev.warm.p50Ms : null;
        const deltaPct =
          beforeWarmP50Ms && beforeWarmP50Ms > 0
            ? round2(((curr.warm.p50Ms - beforeWarmP50Ms) / beforeWarmP50Ms) * 100)
            : null;
        return {
          name: curr.name,
          beforeWarmP50Ms,
          afterWarmP50Ms: curr.warm.p50Ms,
          deltaPct,
          beforeOkRate: prev ? `${prev.warm.okCount}/${prev.warm.count}` : 'N/A',
          afterOkRate: `${curr.warm.okCount}/${curr.warm.count}`,
        };
      });

      const uiComparison = [...mobileWebResults, ...webAdminResults].map((curr) => {
        const prev = baseUiMap.get(curr.name);
        const beforeDurationMs = prev ? prev.durationMs : null;
        const deltaPct =
          beforeDurationMs && beforeDurationMs > 0
            ? round2(((curr.durationMs - beforeDurationMs) / beforeDurationMs) * 100)
            : null;
        return {
          name: curr.name,
          beforeDurationMs,
          afterDurationMs: curr.durationMs,
          deltaPct,
          beforeOk: prev ? prev.ok : null,
          afterOk: curr.ok,
        };
      });

      report.baselineComparison = {
        baselineLabel: baseline.label,
        baselineTimestamp: baseline.timestamp,
        apiComparison,
        uiComparison,
      };
    }
  }

  const outPath = resolve(process.cwd(), opts.out);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8');

  console.log('\n--- API Read / Search (ms) ---');
  for (const r of apiReadSearch) {
    console.log(
      `${r.name.padEnd(28)} | cold=${String(r.cold.durationMs).padStart(7)}ms (${r.cold.status ?? 'ERR'}) | warm p50=${String(r.warm.p50Ms).padStart(6)}ms p95=${String(r.warm.p95Ms).padStart(6)}ms mean=${String(r.warm.meanMs).padStart(6)}ms statuses=${JSON.stringify(r.warm.statuses)}`,
    );
  }

  console.log('\n--- API Auth & Mutations (ms) ---');
  for (const r of apiAuthAndMutations) {
    console.log(
      `${r.name.padEnd(28)} | cold=${String(r.cold.durationMs).padStart(7)}ms (${r.cold.status ?? 'ERR'}) | warm p50=${String(r.warm.p50Ms).padStart(6)}ms p95=${String(r.warm.p95Ms).padStart(6)}ms mean=${String(r.warm.meanMs).padStart(6)}ms statuses=${JSON.stringify(r.warm.statuses)}`,
    );
  }

  console.log('\n--- UI Flows (Headless Edge) ---');
  for (const u of [...mobileWebResults, ...webAdminResults]) {
    console.log(
      `${u.name.padEnd(32)} | ${String(u.durationMs).padStart(7)}ms | ok=${u.ok} | reqs=${JSON.stringify(u.requestCounts ?? {})} | ${u.notes ?? u.error ?? ''}`,
    );
  }

  if (report.baselineComparison) {
    console.log(`\n--- Baseline Comparison vs "${report.baselineComparison.baselineLabel}" ---`);
    for (const c of report.baselineComparison.apiComparison) {
      const prevStr = c.beforeWarmP50Ms !== null ? `${c.beforeWarmP50Ms}ms (${c.beforeOkRate})` : 'N/A';
      const deltaStr = c.deltaPct !== null ? `${c.deltaPct > 0 ? '+' : ''}${c.deltaPct}%` : 'N/A';
      console.log(
        `${c.name.padEnd(28)} | before=${prevStr.padEnd(18)} | after=${String(c.afterWarmP50Ms).padStart(6)}ms (${c.afterOkRate}) | delta=${deltaStr}`,
      );
    }
    for (const u of report.baselineComparison.uiComparison) {
      const prevStr = u.beforeDurationMs !== null ? `${u.beforeDurationMs}ms (ok=${u.beforeOk})` : 'N/A';
      const deltaStr = u.deltaPct !== null ? `${u.deltaPct > 0 ? '+' : ''}${u.deltaPct}%` : 'N/A';
      console.log(
        `${u.name.padEnd(32)} | before=${prevStr.padEnd(20)} | after=${String(u.afterDurationMs).padStart(6)}ms (ok=${u.afterOk}) | delta=${deltaStr}`,
      );
    }
  }

  if (observations.length > 0) {
    console.log('\n--- Observations ---');
    for (const obs of observations) {
      console.log(`- ${obs}`);
    }
  }

  console.log(`\nSaved benchmark report to: ${outPath}`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Benchmark fatal error:', err);
  process.exit(1);
});
