import { PGlite } from '@electric-sql/pglite';
import { ConfigService } from '@nestjs/config';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { describe, expect, it } from 'vitest';
import {
  rankRelatedJobs,
  RELATED_JOB_MIN_SCORE,
  scoreRelatedJob,
  type RelatedJobComparable,
} from '@crewlink/maritime-constants';
import type { DrizzleDatabase } from '../src/database/database.module';
import { ensureEmbeddedSchema } from '../src/database/embedded-ddl';
import * as schema from '../src/database/schema';
import { seedDatabase } from '../src/database/seed';
import { CacheService } from '../src/infra/cache.service';
import { MarketplaceService } from '../src/marketplace/marketplace.service';
import { NotificationsService } from '../src/notifications/notifications.service';
import { StorageService } from '../src/storage/storage.service';

const base: RelatedJobComparable = {
  id: 'base',
  rankCode: 'CHIEF_OFFICER',
  department: 'DECK',
  vesselTypeCode: 'BULK_CARRIER',
  companyId: 'c1',
  vesselId: 'v1',
  routeScope: 'INTERNATIONAL',
  joiningPortCode: 'VN_HPH',
  salaryMin: 6800,
  salaryMax: 7400,
  currency: 'USD',
  estimatedSignOnDate: '2027-01-05',
};

describe('M8 Related Jobs (Công việc liên quan) ranking', () => {
  it('ranks same rank + vessel type first, explains reasons, and drops weak cross-department matches', () => {
    const sameRankSameType = scoreRelatedJob(base, {
      ...base,
      id: 'a',
      companyId: 'c2',
      vesselId: 'v9',
    });
    expect(sameRankSameType.reasons).toEqual(
      expect.arrayContaining(['SAME_RANK', 'SAME_VESSEL_TYPE']),
    );

    const adjacentRank = scoreRelatedJob(base, {
      ...base,
      id: 'b',
      rankCode: 'SECOND_OFFICER',
      vesselTypeCode: 'CONTAINER_SHIP',
      companyId: 'c3',
      vesselId: null,
      salaryMin: 4000,
      salaryMax: 4500,
      estimatedSignOnDate: '2027-04-01',
      joiningPortCode: 'SG_SIN',
    });
    expect(adjacentRank.reasons).toContain('ADJACENT_RANK');

    const unrelatedGalley = scoreRelatedJob(base, {
      ...base,
      id: 'c',
      rankCode: 'CHIEF_COOK',
      department: 'GALLEY',
      vesselTypeCode: 'OIL_TANKER',
      companyId: 'c4',
      vesselId: null,
      salaryMin: 1500,
      salaryMax: 1800,
      estimatedSignOnDate: '2027-06-01',
      joiningPortCode: 'SG_SIN',
    });
    expect(unrelatedGalley.score).toBeLessThan(RELATED_JOB_MIN_SCORE);

    const ranked = rankRelatedJobs(
      base,
      [
        { ...base, id: 'c', rankCode: 'CHIEF_COOK', department: 'GALLEY', vesselTypeCode: 'OIL_TANKER', companyId: 'c4', vesselId: null, salaryMin: 1500, salaryMax: 1800, estimatedSignOnDate: '2027-06-01', joiningPortCode: 'SG_SIN' },
        { ...base, id: 'a', companyId: 'c2', vesselId: 'v9' },
        { ...base, id: 'base' },
      ],
      (x) => x,
    );
    expect(ranked.map((r) => r.item.id)).toEqual(['a']);
  });

  it('returns at most 4 related jobs with reason codes from MarketplaceService.getJobDetail', async () => {
    const pg = new PGlite();
    await pg.waitReady;
    await ensureEmbeddedSchema(pg);
    const db = drizzlePglite(pg, { schema }) as unknown as DrizzleDatabase;
    await seedDatabase(db);

    const cfg = new ConfigService({ NODE_ENV: 'test', REDIS_DISABLED: 'true', S3_DISABLED: 'true' });
    const cache = new CacheService(cfg);
    await cache.onModuleInit();
    const marketplace = new MarketplaceService(
      db,
      new StorageService(cfg, db),
      new NotificationsService(db, cfg),
      cache,
    );

    const [anyJob] = await db
      .select({ id: schema.jobPosts.id })
      .from(schema.jobPosts)
      .limit(1);
    const detail = await marketplace.getJobDetail(anyJob!.id);

    expect(detail.similarJobs.length).toBeLessThanOrEqual(4);
    for (const sim of detail.similarJobs) {
      expect(sim.id).not.toBe(detail.id);
      expect(Array.isArray(sim.relatedReasons)).toBe(true);
      expect((sim.relatedReasons ?? []).length).toBeGreaterThan(0);
      expect(sim.relatedScore ?? 0).toBeGreaterThanOrEqual(RELATED_JOB_MIN_SCORE);
    }
    const scores = detail.similarJobs.map((s) => s.relatedScore ?? 0);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);

    await cache.onModuleDestroy();
    await pg.close();
  });
});
