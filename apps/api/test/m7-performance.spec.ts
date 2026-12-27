import { PGlite } from '@electric-sql/pglite';
import { ConfigService } from '@nestjs/config';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { describe, expect, it } from 'vitest';
import type { DrizzleDatabase } from '../src/database/database.module';
import { ensureEmbeddedSchema } from '../src/database/embedded-ddl';
import * as schema from '../src/database/schema';
import { seedDatabase } from '../src/database/seed';
import { CacheService } from '../src/infra/cache.service';
import { MarketplaceService } from '../src/marketplace/marketplace.service';
import { NotificationsService } from '../src/notifications/notifications.service';
import { StorageService } from '../src/storage/storage.service';

const EXPECTED_M7_INDEXES = [
  'seafarer_profiles_avail_rank_idx',
  'seafarer_certs_seafarer_verify_idx',
  'seafarer_certs_verify_updated_idx',
  'seafarer_certs_seafarer_type_num_idx',
  'seafarer_cvs_seafarer_default_updated_idx',
  'seafarer_talents_avail_dept_updated_idx',
  'companies_verify_status_created_idx',
  'vessels_company_created_idx',
  'job_posts_company_status_created_idx',
  'job_posts_status_dept_created_idx',
  'job_posts_status_country_idx',
  'job_posts_status_sign_on_idx',
  'job_posts_vessel_status_idx',
  'job_required_certs_job_idx',
  'applications_job_score_created_idx',
  'applications_created_idx',
  'sea_service_seafarer_signon_idx',
  'sea_service_application_idx',
  'job_invitations_company_status_idx',
  'job_invitations_application_idx',
  'doc_grants_application_idx',
  'doc_audit_logs_seafarer_created_idx',
  'doc_audit_logs_created_idx',
  'chat_threads_company_last_msg_idx',
  'chat_threads_seafarer_last_msg_idx',
  'chat_messages_thread_read_idx',
  'job_offers_app_version_idx',
] as const;

describe('M7 Database Query, Index & Cache Performance Upgrades', () => {
  it('creates all 27 M7 foreign-key & composite indexes in embedded DDL and utilizes Index Scans on hot predicates', async () => {
    const pg = new PGlite();
    await pg.waitReady;
    await ensureEmbeddedSchema(pg);

    const db = drizzlePglite(pg, { schema }) as unknown as DrizzleDatabase;
    await seedDatabase(db);

    const idxRes = await pg.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes WHERE schemaname = 'public'`,
    );
    const presentIndexes = new Set(idxRes.rows.map((r) => r.indexname));

    for (const expectedIdx of EXPECTED_M7_INDEXES) {
      expect(presentIndexes.has(expectedIdx), `Missing index: ${expectedIdx}`).toBe(true);
    }

    // Force planner to prefer indexes over tiny-table seq-scan heuristics to prove index eligibility
    await pg.exec(`SET enable_seqscan = off;`);

    const certPlan = await pg.query<{ 'QUERY PLAN': unknown }>(
      `EXPLAIN (FORMAT JSON) SELECT cert_type_code FROM job_required_certs WHERE job_id = '00000000-0000-0000-0000-000000000001'`,
    );
    expect(JSON.stringify(certPlan.rows)).toContain('job_required_certs_job_idx');

    const vesselPlan = await pg.query<{ 'QUERY PLAN': unknown }>(
      `EXPLAIN (FORMAT JSON) SELECT id FROM vessels WHERE company_id = '00000000-0000-0000-0000-000000000001' ORDER BY created_at DESC`,
    );
    expect(JSON.stringify(vesselPlan.rows)).toContain('vessels_company_created_idx');

    const auditPlan = await pg.query<{ 'QUERY PLAN': unknown }>(
      `EXPLAIN (FORMAT JSON) SELECT id FROM document_audit_logs WHERE seafarer_id = '00000000-0000-0000-0000-000000000001' ORDER BY created_at DESC LIMIT 20`,
    );
    expect(JSON.stringify(auditPlan.rows)).toContain('doc_audit_logs_seafarer_created_idx');

    await pg.close();
  });

  it('bounds CacheService in-memory fallback with LRU eviction and accelerates MarketplaceService.searchJobs via query cache + SQL GROUP BY stats', async () => {
    const pg = new PGlite();
    await pg.waitReady;
    await ensureEmbeddedSchema(pg);

    const db = drizzlePglite(pg, { schema }) as unknown as DrizzleDatabase;
    await seedDatabase(db);

    const devConfig = new ConfigService({
      NODE_ENV: 'development',
      REDIS_DISABLED: 'true',
      S3_DISABLED: 'true',
    });

    const cache = new CacheService(devConfig);
    await cache.onModuleInit();
    expect(cache.isQueryCacheEnabled()).toBe(true);

    // Populate > 500 entries and verify LRU touch preserves hot key 'key-0' while bounding memory
    await cache.set('key-0', 'hot-value', 60);
    for (let i = 1; i <= 520; i += 1) {
      if (i % 100 === 0) {
        await cache.get('key-0'); // Touch 'key-0' so it stays recent
      }
      await cache.set(`key-${i}`, `val-${i}`, 60);
    }
    expect(await cache.get('key-0')).toBe('hot-value');
    expect(await cache.get('key-1')).toBeNull(); // Evicted oldest untouched entry

    const storage = new StorageService(devConfig, db);
    const notifications = new NotificationsService(db, devConfig);
    const marketplace = new MarketplaceService(db, storage, notifications, cache);

    const tColdStart = performance.now();
    const firstSearch = await marketplace.searchJobs({ department: 'DECK' });
    const coldMs = performance.now() - tColdStart;

    expect(firstSearch.items.length).toBeGreaterThan(0);
    expect(firstSearch.stats.totalActiveJobs).toBeGreaterThan(0);
    expect(firstSearch.stats.verifiedCompanies).toBeGreaterThan(0);

    const tWarmStart = performance.now();
    const cachedSearch = await marketplace.searchJobs({ department: 'DECK' });
    const warmMs = performance.now() - tWarmStart;

    expect(cachedSearch).toEqual(firstSearch);
    expect(warmMs).toBeLessThan(Math.max(5, coldMs));

    await cache.onModuleDestroy();
    await pg.close();
  });
});
