export type MaritimeDepartment = 'DECK' | 'ENGINE' | 'ELECTRO' | 'GALLEY';
export type RouteScope = 'DOMESTIC_VRSB' | 'INTERNATIONAL' | 'BOTH';

export interface MaritimeRankDefinition {
  code: string;
  department: MaritimeDepartment;
  nameVi: string;
  nameEn: string;
  shortCode: string;
  isOfficer: boolean;
  seniorityOrder: number;
  applicableRoute: RouteScope;
}

export const MARITIME_DEPARTMENTS: Record<
  MaritimeDepartment,
  { code: MaritimeDepartment; nameVi: string; nameEn: string }
> = {
  DECK: { code: 'DECK', nameVi: 'Bộ phận Boong', nameEn: 'Deck Department' },
  ENGINE: { code: 'ENGINE', nameVi: 'Bộ phận Máy', nameEn: 'Engine Department' },
  ELECTRO: { code: 'ELECTRO', nameVi: 'Bộ phận Điện - Điện tử', nameEn: 'Electro-Technical' },
  GALLEY: { code: 'GALLEY', nameVi: 'Bộ phận Phục vụ - Đời sống', nameEn: 'Galley & Catering' },
};

export const MARITIME_RANKS: readonly MaritimeRankDefinition[] = [
  // Boong (Deck)
  {
    code: 'MASTER',
    department: 'DECK',
    nameVi: 'Thuyền trưởng',
    nameEn: 'Master / Captain',
    shortCode: 'CAPT',
    isOfficer: true,
    seniorityOrder: 1,
    applicableRoute: 'BOTH',
  },
  {
    code: 'CHIEF_OFFICER',
    department: 'DECK',
    nameVi: 'Đại phó',
    nameEn: 'Chief Officer',
    shortCode: 'C/O',
    isOfficer: true,
    seniorityOrder: 2,
    applicableRoute: 'BOTH',
  },
  {
    code: 'SECOND_OFFICER',
    department: 'DECK',
    nameVi: 'Phó hai',
    nameEn: 'Second Officer',
    shortCode: '2/O',
    isOfficer: true,
    seniorityOrder: 3,
    applicableRoute: 'BOTH',
  },
  {
    code: 'THIRD_OFFICER',
    department: 'DECK',
    nameVi: 'Phó ba',
    nameEn: 'Third Officer',
    shortCode: '3/O',
    isOfficer: true,
    seniorityOrder: 4,
    applicableRoute: 'BOTH',
  },
  {
    code: 'BOSUN',
    department: 'DECK',
    nameVi: 'Thủy thủ trưởng',
    nameEn: 'Bosun / Boatswain',
    shortCode: 'BSN',
    isOfficer: false,
    seniorityOrder: 5,
    applicableRoute: 'BOTH',
  },
  {
    code: 'ABLE_SEAMAN',
    department: 'DECK',
    nameVi: 'Thủy thủ có bằng (AB)',
    nameEn: 'Able Seafarer Deck',
    shortCode: 'AB',
    isOfficer: false,
    seniorityOrder: 6,
    applicableRoute: 'BOTH',
  },
  {
    code: 'ORDINARY_SEAMAN',
    department: 'DECK',
    nameVi: 'Thủy thủ phổ thông (OS)',
    nameEn: 'Ordinary Seaman',
    shortCode: 'OS',
    isOfficer: false,
    seniorityOrder: 7,
    applicableRoute: 'BOTH',
  },
  {
    code: 'DECK_CADET',
    department: 'DECK',
    nameVi: 'Thực tập sinh Boong',
    nameEn: 'Deck Cadet',
    shortCode: 'D/C',
    isOfficer: false,
    seniorityOrder: 8,
    applicableRoute: 'BOTH',
  },

  // Máy (Engine)
  {
    code: 'CHIEF_ENGINEER',
    department: 'ENGINE',
    nameVi: 'Máy trưởng',
    nameEn: 'Chief Engineer',
    shortCode: 'C/E',
    isOfficer: true,
    seniorityOrder: 11,
    applicableRoute: 'BOTH',
  },
  {
    code: 'SECOND_ENGINEER',
    department: 'ENGINE',
    nameVi: 'Máy hai',
    nameEn: 'Second Engineer',
    shortCode: '2/E',
    isOfficer: true,
    seniorityOrder: 12,
    applicableRoute: 'BOTH',
  },
  {
    code: 'THIRD_ENGINEER',
    department: 'ENGINE',
    nameVi: 'Máy ba',
    nameEn: 'Third Engineer',
    shortCode: '3/E',
    isOfficer: true,
    seniorityOrder: 13,
    applicableRoute: 'BOTH',
  },
  {
    code: 'FOURTH_ENGINEER',
    department: 'ENGINE',
    nameVi: 'Máy tư',
    nameEn: 'Fourth Engineer',
    shortCode: '4/E',
    isOfficer: true,
    seniorityOrder: 14,
    applicableRoute: 'INTERNATIONAL',
  },
  {
    code: 'FITTER',
    department: 'ENGINE',
    nameVi: 'Thợ cả / Thợ tiện hàn',
    nameEn: 'Fitter / Welder',
    shortCode: 'FTR',
    isOfficer: false,
    seniorityOrder: 15,
    applicableRoute: 'BOTH',
  },
  {
    code: 'OILER',
    department: 'ENGINE',
    nameVi: 'Thợ máy trực ca (Oiler)',
    nameEn: 'Able Seafarer Engine / Oiler',
    shortCode: 'OLR',
    isOfficer: false,
    seniorityOrder: 16,
    applicableRoute: 'BOTH',
  },
  {
    code: 'WIPER',
    department: 'ENGINE',
    nameVi: 'Thợ máy tập sự (Wiper)',
    nameEn: 'Wiper',
    shortCode: 'WPR',
    isOfficer: false,
    seniorityOrder: 17,
    applicableRoute: 'BOTH',
  },
  {
    code: 'ENGINE_CADET',
    department: 'ENGINE',
    nameVi: 'Thực tập sinh Máy',
    nameEn: 'Engine Cadet',
    shortCode: 'E/C',
    isOfficer: false,
    seniorityOrder: 18,
    applicableRoute: 'BOTH',
  },

  // Điện (Electro)
  {
    code: 'ETO',
    department: 'ELECTRO',
    nameVi: 'Sĩ quan Điện - Điện tử',
    nameEn: 'Electro-Technical Officer',
    shortCode: 'ETO',
    isOfficer: true,
    seniorityOrder: 21,
    applicableRoute: 'BOTH',
  },
  {
    code: 'ETR',
    department: 'ELECTRO',
    nameVi: 'Thợ điện tàu thủy',
    nameEn: 'Electro-Technical Rating',
    shortCode: 'ETR',
    isOfficer: false,
    seniorityOrder: 22,
    applicableRoute: 'BOTH',
  },

  // Phục vụ (Galley)
  {
    code: 'CHIEF_COOK',
    department: 'GALLEY',
    nameVi: 'Bếp trưởng tàu biển',
    nameEn: 'Chief Cook',
    shortCode: 'C/CK',
    isOfficer: false,
    seniorityOrder: 31,
    applicableRoute: 'BOTH',
  },
  {
    code: 'MESSMAN',
    department: 'GALLEY',
    nameVi: 'Phục vụ viên',
    nameEn: 'Messman / Steward',
    shortCode: 'MSM',
    isOfficer: false,
    seniorityOrder: 32,
    applicableRoute: 'BOTH',
  },
] as const;
