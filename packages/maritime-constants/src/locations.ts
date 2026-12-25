import { MARITIME_PORTS, type MaritimePortDefinition } from './vessels';

export type WorkRegionCode =
  | 'ALL'
  | 'VIETNAM'
  | 'SOUTHEAST_ASIA'
  | 'EAST_ASIA'
  | 'MIDDLE_EAST'
  | 'EUROPE'
  | 'AMERICAS_OCEANIA';

export type CrewNationalityMode = 'OPEN_GLOBAL' | 'MIXED_INTERNATIONAL' | 'VIETNAM_CREW';

export interface WorkRegionDefinition {
  code: WorkRegionCode;
  nameVi: string;
  nameEn: string;
  shortLabelVi: string;
  icon: string;
}

export interface WorkplaceCountryDefinition {
  code: string;
  flag: string;
  nameVi: string;
  nameEn: string;
  regionCode: Exclude<WorkRegionCode, 'ALL'>;
  hubSummaryVi: string;
  popularRankHintVi: string;
}

export interface CrewNationalityModeDefinition {
  code: CrewNationalityMode;
  labelVi: string;
  labelEn: string;
  badgeVi: string;
}

export const WORK_REGIONS: readonly WorkRegionDefinition[] = [
  {
    code: 'ALL',
    nameVi: 'Tất cả khu vực',
    nameEn: 'All Regions',
    shortLabelVi: 'Toàn cầu',
    icon: '🌐',
  },
  {
    code: 'VIETNAM',
    nameVi: 'Việt Nam',
    nameEn: 'Vietnam',
    shortLabelVi: 'Việt Nam',
    icon: '🇻🇳',
  },
  {
    code: 'SOUTHEAST_ASIA',
    nameVi: 'Đông Nam Á',
    nameEn: 'Southeast Asia',
    shortLabelVi: 'Đông Nam Á',
    icon: '🌴',
  },
  {
    code: 'EAST_ASIA',
    nameVi: 'Đông Bắc Á',
    nameEn: 'East Asia',
    shortLabelVi: 'Đông Bắc Á',
    icon: '⚓',
  },
  {
    code: 'MIDDLE_EAST',
    nameVi: 'Trung Đông',
    nameEn: 'Middle East',
    shortLabelVi: 'Trung Đông',
    icon: '🛢️',
  },
  {
    code: 'EUROPE',
    nameVi: 'Châu Âu',
    nameEn: 'Europe',
    shortLabelVi: 'Châu Âu',
    icon: '🧭',
  },
  {
    code: 'AMERICAS_OCEANIA',
    nameVi: 'Châu Mỹ & Châu Úc',
    nameEn: 'Americas & Oceania',
    shortLabelVi: 'Úc & Châu Mỹ',
    icon: '🌏',
  },
] as const;

export const WORKPLACE_COUNTRIES: readonly WorkplaceCountryDefinition[] = [
  {
    code: 'VN',
    flag: '🇻🇳',
    nameVi: 'Việt Nam',
    nameEn: 'Vietnam',
    regionCode: 'VIETNAM',
    hubSummaryVi: 'Hải Phòng, Cái Mép - Vũng Tàu, TP.HCM, Đà Nẵng',
    popularRankHintVi: 'C/O, Master, Oiler, AB, Cook',
  },
  {
    code: 'SG',
    flag: '🇸🇬',
    nameVi: 'Singapore',
    nameEn: 'Singapore',
    regionCode: 'SOUTHEAST_ASIA',
    hubSummaryVi: 'Port of Singapore, Jurong, Tuas Mega Port',
    popularRankHintVi: '2/E, C/O, Tanker & Container',
  },
  {
    code: 'JP',
    flag: '🇯🇵',
    nameVi: 'Nhật Bản',
    nameEn: 'Japan',
    regionCode: 'EAST_ASIA',
    hubSummaryVi: 'Tokyo / Yokohama, Kobe, Osaka',
    popularRankHintVi: '2/O, C/E, LPG / LNG & Bulk',
  },
  {
    code: 'KR',
    flag: '🇰🇷',
    nameVi: 'Hàn Quốc',
    nameEn: 'South Korea',
    regionCode: 'EAST_ASIA',
    hubSummaryVi: 'Busan, Ulsan, Incheon',
    popularRankHintVi: 'ETO, 2/E, Container & Tanker',
  },
  {
    code: 'HK',
    flag: '🇭🇰',
    nameVi: 'Hồng Kông',
    nameEn: 'Hong Kong',
    regionCode: 'EAST_ASIA',
    hubSummaryVi: 'Kwai Tsing, Victoria Harbour',
    popularRankHintVi: 'Container, Bulk Carrier',
  },
  {
    code: 'AE',
    flag: '🇦🇪',
    nameVi: 'UAE (Dubai)',
    nameEn: 'United Arab Emirates',
    regionCode: 'MIDDLE_EAST',
    hubSummaryVi: 'Fujairah, Jebel Ali, Abu Dhabi Offshore',
    popularRankHintVi: 'C/E, Master, Oil Tanker & AHTS',
  },
  {
    code: 'QA',
    flag: '🇶🇦',
    nameVi: 'Qatar',
    nameEn: 'Qatar',
    regionCode: 'MIDDLE_EAST',
    hubSummaryVi: 'Ras Laffan LNG, Doha',
    popularRankHintVi: '3/E, 2/E, LNG Gas Carrier',
  },
  {
    code: 'NL',
    flag: '🇳🇱',
    nameVi: 'Hà Lan',
    nameEn: 'Netherlands',
    regionCode: 'EUROPE',
    hubSummaryVi: 'Rotterdam Europort, Amsterdam',
    popularRankHintVi: 'C/O, ETO, Container & Chemical',
  },
  {
    code: 'DE',
    flag: '🇩🇪',
    nameVi: 'Đức',
    nameEn: 'Germany',
    regionCode: 'EUROPE',
    hubSummaryVi: 'Hamburg, Bremerhaven',
    popularRankHintVi: 'Container, General Cargo',
  },
  {
    code: 'NO',
    flag: '🇳🇴',
    nameVi: 'Na Uy',
    nameEn: 'Norway',
    regionCode: 'EUROPE',
    hubSummaryVi: 'Stavanger, Bergen (Biển Bắc Offshore)',
    popularRankHintVi: 'ETO DP2, Master Offshore, PSV',
  },
  {
    code: 'AU',
    flag: '🇦🇺',
    nameVi: 'Úc',
    nameEn: 'Australia',
    regionCode: 'AMERICAS_OCEANIA',
    hubSummaryVi: 'Port Hedland, Dampier, Melbourne',
    popularRankHintVi: 'Bosun, AB, Bulk Capesize',
  },
  {
    code: 'PA',
    flag: '🇵🇦',
    nameVi: 'Panama',
    nameEn: 'Panama',
    regionCode: 'AMERICAS_OCEANIA',
    hubSummaryVi: 'Balboa, Colón (Kênh đào Panama)',
    popularRankHintVi: 'Container, Panamax Bulk',
  },
  {
    code: 'US',
    flag: '🇺🇸',
    nameVi: 'Hoa Kỳ',
    nameEn: 'United States',
    regionCode: 'AMERICAS_OCEANIA',
    hubSummaryVi: 'Houston, Gulf Coast',
    popularRankHintVi: 'Chemical Tanker, Offshore',
  },
] as const;

export const CREW_NATIONALITY_MODES: Record<CrewNationalityMode, CrewNationalityModeDefinition> = {
  OPEN_GLOBAL: {
    code: 'OPEN_GLOBAL',
    labelVi: 'Mở cho nhiều quốc tịch',
    labelEn: 'Open Multi-Nationality',
    badgeVi: '🌏 Mở đa quốc gia',
  },
  MIXED_INTERNATIONAL: {
    code: 'MIXED_INTERNATIONAL',
    labelVi: 'Thuyền bộ Quốc tế hỗn hợp',
    labelEn: 'Mixed International Crew',
    badgeVi: '🌐 Thuyền bộ Quốc tế',
  },
  VIETNAM_CREW: {
    code: 'VIETNAM_CREW',
    labelVi: 'Thuyền bộ Việt Nam',
    labelEn: 'Vietnamese Crew',
    badgeVi: '🇻🇳 Thuyền bộ VN',
  },
};

export const CREW_NATIONALITY_MODE_LIST: readonly CrewNationalityModeDefinition[] = Object.values(
  CREW_NATIONALITY_MODES,
);

export function getWorkplaceCountry(
  countryCode?: string | null,
): WorkplaceCountryDefinition | undefined {
  if (!countryCode) return undefined;
  return WORKPLACE_COUNTRIES.find((c) => c.code === countryCode.toUpperCase());
}

export function getWorkRegion(regionCode?: string | null): WorkRegionDefinition | undefined {
  if (!regionCode) return undefined;
  return WORK_REGIONS.find((r) => r.code === regionCode.toUpperCase());
}

export function resolveLocationForPort(portCode?: string | null): {
  port: MaritimePortDefinition | undefined;
  country: WorkplaceCountryDefinition;
  region: WorkRegionDefinition;
} {
  const port = portCode ? MARITIME_PORTS.find((p) => p.code === portCode) : undefined;
  const country =
    getWorkplaceCountry(port?.countryCode) ??
    WORKPLACE_COUNTRIES[0]!;
  const region =
    getWorkRegion(country.regionCode) ??
    WORK_REGIONS.find((r) => r.code === 'VIETNAM')!;
  return { port, country, region };
}
