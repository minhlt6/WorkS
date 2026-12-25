import { useMemo } from 'react';
import {
  getCountryName,
  getPortName,
  getRankName,
  getVesselTypeName,
  localizeRecentSearchItem,
  MARITIME_PORTS,
  MARITIME_RANKS,
  VESSEL_TYPES,
  getWorkplaceCountry,
  type AppLanguage,
} from '@crewlink/maritime-constants';
import type { MaritimeJobListingDto } from '@crewlink/shared-types';
import { useI18n } from '../../store/language.store';
import { useSeafarerStore, type RecentJobSearchItem } from '../../store/seafarer.store';
import { clean } from '../../ui';
import type { useJobMatcher } from './useJobMatcher';

export interface Recommendation {
  job: MaritimeJobListingDto;
  reason: string;
}

function searchBlob(job: MaritimeJobListingDto, lang: AppLanguage): string {
  const rank = MARITIME_RANKS.find((r) => r.code === job.rankCode);
  const vessel = VESSEL_TYPES.find((v) => v.code === job.vesselTypeCode);
  const country = getWorkplaceCountry(job.workCountryCode);
  const port = MARITIME_PORTS.find((p) => p.code === job.joiningPortCode);
  return [
    job.title,
    job.company.name,
    job.routeLabelVi,
    rank?.nameVi,
    rank?.nameEn,
    rank?.shortCode,
    getRankName(job.rankCode, lang),
    vessel?.nameVi,
    vessel?.nameEn,
    getVesselTypeName(job.vesselTypeCode, lang),
    country?.nameVi,
    country?.nameEn,
    getCountryName(job.workCountryCode, lang),
    port?.nameVi,
    getPortName(job.joiningPortCode, lang),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function scoreAgainstSearch(
  job: MaritimeJobListingDto,
  rs: RecentJobSearchItem,
  blob: string,
  lang: AppLanguage,
): { points: number; reasons: string[] } {
  let points = 0;
  const reasons: string[] = [];
  if (rs.rankCode !== 'ALL' && rs.rankCode === job.rankCode) {
    points += 45;
    reasons.push(getRankName(job.rankCode, lang, { withShortCode: true }));
  } else if (rs.department !== 'ALL' && rs.department === job.department) {
    points += 18;
  }
  if (rs.joiningPortCode !== 'ALL' && rs.joiningPortCode === job.joiningPortCode) {
    points += 35;
    reasons.push(getPortName(job.joiningPortCode, lang, { short: true }));
  } else if (rs.workCountry !== 'ALL' && rs.workCountry === job.workCountryCode) {
    points += 40;
    reasons.push(getCountryName(job.workCountryCode, lang));
  } else if (rs.workRegion !== 'ALL' && rs.workRegion === job.workRegionCode) {
    points += 25;
    reasons.push(getCountryName(job.workCountryCode, lang));
  }
  if (rs.vesselTypeCode !== 'ALL' && rs.vesselTypeCode === job.vesselTypeCode) {
    points += 25;
    reasons.push(getVesselTypeName(job.vesselTypeCode, lang, { short: true }));
  }
  const keyword = rs.keyword.trim();
  if (keyword.toLowerCase().split(/\s+/).some((tk) => tk.length >= 2 && blob.includes(tk))) {
    points += 28;
    reasons.push(`"${keyword}"`);
  }
  const place = rs.locationQuery.trim();
  if (place && blob.includes(place.toLowerCase())) {
    points += 30;
    reasons.push(place);
  }
  return { points, reasons };
}

/** Ba tin hợp nhất theo các lần tìm gần đây và điểm khớp STCW. */
export function useRecommendations(
  pool: MaritimeJobListingDto[],
  recentSearches: RecentJobSearchItem[],
  matchJob: ReturnType<typeof useJobMatcher>,
): Recommendation[] {
  const { language, extra, fmt } = useI18n();
  const viewedIds = useSeafarerStore((s) => s.recentViewedJobIds);
  const t = extra.recommendations;

  return useMemo(
    () =>
      recentSearches.length === 0
        ? []
        : pool
            .map((job) => {
              const match = matchJob(job);
              const blob = searchBlob(job, language);
              let score = match ? match.totalScore * 0.15 : job.isUrgent ? 5 : 0;
              let best = 0;
              let reason = '';
              recentSearches.forEach((rs, idx) => {
                const { points, reasons } = scoreAgainstSearch(job, rs, blob, language);
                const weighted = points / (1 + idx * 0.35);
                score += weighted;
                if (weighted > best) {
                  best = weighted;
                  reason = fmt(t.reasonRecentSearch, {
                    detail: reasons.length
                      ? [...new Set(reasons)].slice(0, 2).join(' • ')
                      : localizeRecentSearchItem(rs, language).label,
                  });
                }
              });
              if (viewedIds.includes(job.id)) score += 6;
              return { job, score, best, reason: clean(reason) };
            })
            .filter((r) => r.best > 0)
            .sort((a, b) => b.score - a.score)
            .slice(0, 3),
    [fmt, language, matchJob, pool, recentSearches, t.reasonRecentSearch, viewedIds],
  );
}
