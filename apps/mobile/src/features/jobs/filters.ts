import type { AppLanguage } from '@crewlink/maritime-constants';
import {
  getCountryName,
  getPortName,
  getWorkplaceCountry,
  getWorkRegion,
  getWorkRegionName,
} from '@crewlink/maritime-constants';

export interface JobFilters {
  department: string;
  rankCode: string;
  vesselTypeCode: string;
  routeScope: string;
  dwtBand: string;
  urgentOnly: boolean;
  openGlobalOnly: boolean;
  acceptsNewOnly: boolean;
  acceptsCadetOnly: boolean;
  acceptsFirstInRankOnly: boolean;
}

export const EMPTY_FILTERS: JobFilters = {
  department: 'ALL',
  rankCode: 'ALL',
  vesselTypeCode: 'ALL',
  routeScope: 'ALL',
  dwtBand: 'ALL',
  urgentOnly: false,
  openGlobalOnly: false,
  acceptsNewOnly: false,
  acceptsCadetOnly: false,
  acceptsFirstInRankOnly: false,
};

export const DWT_BANDS = [
  { code: 'UNDER_5K', label: '< 5.000 DWT' },
  { code: '5K_TO_25K', label: '5.000 – 25.000 DWT' },
  { code: 'OVER_25K', label: '> 25.000 DWT' },
] as const;

export function countFilters(f: JobFilters): number {
  return (Object.keys(EMPTY_FILTERS) as (keyof JobFilters)[]).filter((k) => f[k] !== EMPTY_FILTERS[k]).length;
}

export interface Workplace {
  region: string;
  country: string;
  port: string;
}

export function describeWorkplace(w: Workplace, lang: AppLanguage): string | null {
  if (w.port !== 'ALL') return getPortName(w.port, lang, { short: true });
  if (w.country !== 'ALL' && getWorkplaceCountry(w.country)) return getCountryName(w.country, lang);
  if (w.region !== 'ALL' && getWorkRegion(w.region)) return getWorkRegionName(w.region, lang);
  return null;
}
