import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  CERTIFICATE_TYPES,
  MARITIME_DEPARTMENTS,
  MARITIME_PORTS,
  MARITIME_RANKS,
  VESSEL_TYPES,
} from '@crewlink/maritime-constants';
import { desc, eq } from 'drizzle-orm';
import { DRIZZLE_DB, DrizzleDatabase } from '../database/database.module';
import {
  companies,
  jobPosts,
  masterCertificateTypes,
  masterPorts,
  masterRanks,
  masterVesselTypes,
  vessels,
} from '../database/schema';
import { CacheService } from '../infra/cache.service';

const CATALOG_CACHE_TTL_SECONDS = 300;

export interface MaritimeCatalogResponse {
  departments: (typeof MARITIME_DEPARTMENTS)[keyof typeof MARITIME_DEPARTMENTS][];
  ranks: unknown[];
  vesselTypes: unknown[];
  certificateTypes: unknown[];
  ports: unknown[];
}

@Injectable()
export class MasterDataService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: DrizzleDatabase,
    @Optional() private readonly cache?: CacheService,
  ) {}

  async getMaritimeCatalog(): Promise<MaritimeCatalogResponse> {
    const version = (await this.cache?.get('catalog:v')) ?? '1';
    const cacheKey = `master_data:catalog:v${version}`;

    const cached = await this.cache?.getJson<MaritimeCatalogResponse>(cacheKey);
    if (cached) {
      return cached;
    }

    try {
      const [dbRanks, dbVessels, dbCerts, dbPorts] = await Promise.all([
        this.db.select().from(masterRanks).where(eq(masterRanks.isActive, true)),
        this.db.select().from(masterVesselTypes).where(eq(masterVesselTypes.isActive, true)),
        this.db
          .select()
          .from(masterCertificateTypes)
          .where(eq(masterCertificateTypes.isActive, true)),
        this.db.select().from(masterPorts).where(eq(masterPorts.isActive, true)),
      ]);

      const data: MaritimeCatalogResponse = {
        departments: Object.values(MARITIME_DEPARTMENTS),
        ranks: dbRanks.length > 0 ? dbRanks : [...MARITIME_RANKS],
        vesselTypes: dbVessels.length > 0 ? dbVessels : [...VESSEL_TYPES],
        certificateTypes: dbCerts.length > 0 ? dbCerts : [...CERTIFICATE_TYPES],
        ports: dbPorts.length > 0 ? dbPorts : [...MARITIME_PORTS],
      };

      await this.cache?.setJson(cacheKey, data, CATALOG_CACHE_TTL_SECONDS);
      return data;
    } catch {
      return {
        departments: Object.values(MARITIME_DEPARTMENTS),
        ranks: [...MARITIME_RANKS],
        vesselTypes: [...VESSEL_TYPES],
        certificateTypes: [...CERTIFICATE_TYPES],
        ports: [...MARITIME_PORTS],
      };
    }
  }

  /**
   * Danh sách tin tuyển dụng công khai đọc thống nhất từ bảng job_posts (Guest Browsing).
   */
  async listPublicActiveJobs() {
    const rows = await this.db
      .select({
        id: jobPosts.id,
        title: jobPosts.title,
        rankCode: jobPosts.rankCode,
        vesselTypeCode: jobPosts.vesselTypeCode,
        routeScope: jobPosts.routeScope,
        salaryMin: jobPosts.salaryMin,
        salaryMax: jobPosts.salaryMax,
        currency: jobPosts.currency,
        joiningPortCode: jobPosts.joiningPortCode,
        estimatedSignOnDate: jobPosts.estimatedSignOnDate,
        contractMonths: jobPosts.contractMonths,
        minDwt: jobPosts.minDwt,
        minEngineKw: jobPosts.minEngineKw,
        isUrgent: jobPosts.isUrgent,
        companyName: companies.name,
        companyVerified: companies.verifyStatus,
        vesselName: vessels.name,
        hideVesselName: jobPosts.hideVesselName,
        createdAt: jobPosts.createdAt,
      })
      .from(jobPosts)
      .innerJoin(companies, eq(jobPosts.companyId, companies.id))
      .leftJoin(vessels, eq(jobPosts.vesselId, vessels.id))
      .where(eq(jobPosts.status, 'ACTIVE'))
      .orderBy(desc(jobPosts.isUrgent), desc(jobPosts.createdAt))
      .limit(30);

    return rows.map((r) => ({
      ...r,
      vesselName: r.hideVesselName ? 'Tàu bảo mật tên thương mại' : r.vesselName,
    }));
  }
}
