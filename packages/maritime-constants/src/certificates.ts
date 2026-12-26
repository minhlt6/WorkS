import type { RouteScope } from './ranks';

export type CertificateCategory =
  | 'IDENTITY_TRAVEL'
  | 'COMPETENCY_COC'
  | 'STCW_SAFETY'
  | 'STCW_SPECIALIZED'
  | 'MEDICAL_LANGUAGE';

export type CertificateExpiryState = 'PERMANENT' | 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';

export interface CertificateTypeDefinition {
  code: string;
  category: CertificateCategory;
  nameVi: string;
  nameEn: string;
  stcwRef?: string;
  applicableRoute: RouteScope;
  hasExpiry: boolean;
}

export const CERTIFICATE_EXPIRY_ALERT_DAYS = [90, 60, 30, 7] as const;
export const CERTIFICATE_EXPIRING_THRESHOLD_DAYS = 90;

export const CERTIFICATE_TYPES: readonly CertificateTypeDefinition[] = [
  // Định danh & Hành chính
  {
    code: 'SEAMAN_BOOK',
    category: 'IDENTITY_TRAVEL',
    nameVi: 'Sổ thuyền viên (Seaman Book)',
    nameEn: "Seafarer's Identity & Record Book",
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'PASSPORT',
    category: 'IDENTITY_TRAVEL',
    nameVi: 'Hộ chiếu phổ thông (Passport)',
    nameEn: 'National Passport',
    applicableRoute: 'INTERNATIONAL',
    hasExpiry: true,
  },
  {
    code: 'NATIONAL_ID',
    category: 'IDENTITY_TRAVEL',
    nameVi: 'Căn cước công dân (CCCD)',
    nameEn: 'Citizen Identity Card',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'US_VISA_C1D',
    category: 'IDENTITY_TRAVEL',
    nameVi: 'Thị thực thuyền viên Mỹ (US Visa C1/D)',
    nameEn: 'US Transit/Crewman Visa (C1/D)',
    applicableRoute: 'INTERNATIONAL',
    hasExpiry: true,
  },
  {
    code: 'SCHENGEN_MCV_VISA',
    category: 'IDENTITY_TRAVEL',
    nameVi: 'Thị thực Schengen / Visa Thuyền viên Úc (MCV 988)',
    nameEn: 'Schengen Seafarer Visa / Australia Maritime Crew Visa (MCV)',
    applicableRoute: 'INTERNATIONAL',
    hasExpiry: true,
  },
  {
    code: 'FLAG_STATE_ENDORSEMENT',
    category: 'IDENTITY_TRAVEL',
    nameVi: 'Giấy công nhận bằng Quốc gia treo cờ (Flag Endorsement / COR)',
    nameEn: 'Flag State Endorsement (Panama / Liberia / Marshall Is. / MPA)',
    stcwRef: 'STCW I/10',
    applicableRoute: 'INTERNATIONAL',
    hasExpiry: true,
  },

  // GCN Khả năng chuyên môn (CoC) & Huấn luyện nghiệp vụ (CoP) phân hạng theo GT / kW
  {
    code: 'COC_STCW_OFFICER',
    category: 'COMPETENCY_COC',
    nameVi: 'GCN Khả năng chuyên môn Sĩ quan Hàng hải (CoC Quốc tế)',
    nameEn: 'Certificate of Competency (STCW Officer)',
    stcwRef: 'STCW II/1, II/2, III/1, III/2, III/6',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'COC_DECK_MGMT_3000GT',
    category: 'COMPETENCY_COC',
    nameVi: 'GCNKNCM Thuyền trưởng / Đại phó Tàu >= 3.000 GT',
    nameEn: 'CoC Master / Chief Mate (>= 3,000 GT)',
    stcwRef: 'STCW II/2 (>= 3,000 GT)',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'COC_DECK_MGMT_500_3000GT',
    category: 'COMPETENCY_COC',
    nameVi: 'GCNKNCM Thuyền trưởng / Đại phó Tàu 500 - < 3.000 GT',
    nameEn: 'CoC Master / Chief Mate (500 - 3,000 GT)',
    stcwRef: 'STCW II/2 (500-3,000 GT)',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'COC_DECK_OPER_500GT',
    category: 'COMPETENCY_COC',
    nameVi: 'GCNKNCM Sĩ quan trực ca Boong Tàu >= 500 GT',
    nameEn: 'CoC Navigational Watch Officer (>= 500 GT)',
    stcwRef: 'STCW II/1',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'COC_ENGINE_MGMT_3000KW',
    category: 'COMPETENCY_COC',
    nameVi: 'GCNKNCM Máy trưởng / Máy hai Máy chính >= 3.000 kW',
    nameEn: 'CoC Chief / Second Engineer (>= 3,000 kW)',
    stcwRef: 'STCW III/2 (>= 3,000 kW)',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'COC_ENGINE_MGMT_750_3000KW',
    category: 'COMPETENCY_COC',
    nameVi: 'GCNKNCM Máy trưởng / Máy hai Máy chính 750 - < 3.000 kW',
    nameEn: 'CoC Chief / Second Engineer (750 - 3,000 kW)',
    stcwRef: 'STCW III/3 (750-3,000 kW)',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'COC_ENGINE_OPER_750KW',
    category: 'COMPETENCY_COC',
    nameVi: 'GCNKNCM Sĩ quan trực ca Máy >= 750 kW',
    nameEn: 'CoC Engineering Watch Officer (>= 750 kW)',
    stcwRef: 'STCW III/1',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'COC_ETO_III6',
    category: 'COMPETENCY_COC',
    nameVi: 'GCNKNCM Sĩ quan Điện - Điện tử Tàu biển (ETO)',
    nameEn: 'CoC Electro-Technical Officer (ETO)',
    stcwRef: 'STCW III/6',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'COP_STCW_RATING',
    category: 'COMPETENCY_COC',
    nameVi: 'GCN Huấn luyện nghiệp vụ Thủy thủ / Thợ máy trực ca',
    nameEn: 'Watchkeeping / Able Seafarer Certificate (CoP)',
    stcwRef: 'STCW II/4, II/5, III/4, III/5',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'COP_ABLE_SEAFARER_DECK_II5',
    category: 'COMPETENCY_COC',
    nameVi: 'GCN Thủy thủ lành nghề Boong (Able Seafarer Deck - AB)',
    nameEn: 'CoP Able Seafarer Deck (AB)',
    stcwRef: 'STCW II/5',
    applicableRoute: 'BOTH',
    hasExpiry: false,
  },
  {
    code: 'COP_ABLE_SEAFARER_ENGINE_III5',
    category: 'COMPETENCY_COC',
    nameVi: 'GCN Thợ máy lành nghề (Able Seafarer Engine)',
    nameEn: 'CoP Able Seafarer Engine',
    stcwRef: 'STCW III/5',
    applicableRoute: 'BOTH',
    hasExpiry: false,
  },
  {
    code: 'COC_DOMESTIC_VRSB',
    category: 'COMPETENCY_COC',
    nameVi: 'GCN Khả năng chuyên môn Tàu nội địa / VR-SB (Hạng Nhất - Nhì - Ba)',
    nameEn: 'Domestic / VR-SB Certificate of Competency (Class I / II / III)',
    applicableRoute: 'DOMESTIC_VRSB',
    hasExpiry: true,
  },
  {
    code: 'MLC_SHIPS_COOK',
    category: 'COMPETENCY_COC',
    nameVi: 'Chứng chỉ Bếp trưởng Tàu biển (Ship’s Cook MLC 3.2)',
    nameEn: "MLC 2006 Ship's Cook Certificate",
    stcwRef: 'MLC 2006 Reg 3.2',
    applicableRoute: 'BOTH',
    hasExpiry: false,
  },

  // STCW An toàn cơ bản & nâng cao
  {
    code: 'STCW_BST',
    category: 'STCW_SAFETY',
    nameVi: 'Huấn luyện An toàn cơ bản (BST)',
    nameEn: 'Basic Safety Training (BST)',
    stcwRef: 'STCW VI/1',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'STCW_PSCRB',
    category: 'STCW_SAFETY',
    nameVi: 'Sử dụng xuồng cứu sinh & xuồng cấp cứu (PSCRB)',
    nameEn: 'Proficiency in Survival Craft and Rescue Boats',
    stcwRef: 'STCW VI/2',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'STCW_AFF',
    category: 'STCW_SAFETY',
    nameVi: 'Chữa cháy nâng cao (AFF)',
    nameEn: 'Advanced Fire Fighting',
    stcwRef: 'STCW VI/3',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'STCW_MFA_MC',
    category: 'STCW_SAFETY',
    nameVi: 'Sơ cấp cứu & Chăm sóc y tế trên tàu (MFA / MC)',
    nameEn: 'Medical First Aid / Medical Care',
    stcwRef: 'STCW VI/4',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'STCW_SECURITY_SDSD_SSO',
    category: 'STCW_SAFETY',
    nameVi: 'Nhận thức An ninh / Sĩ quan An ninh tàu biển (SDSD / SSO)',
    nameEn: 'Security Duties (SDSD) / Ship Security Officer (SSO)',
    stcwRef: 'STCW VI/5, VI/6',
    applicableRoute: 'BOTH',
    hasExpiry: false,
  },

  // STCW Chuyên ngành đặc thù & Offshore
  {
    code: 'STCW_ECDIS',
    category: 'STCW_SPECIALIZED',
    nameVi: 'Khai thác Hải đồ điện tử (ECDIS)',
    nameEn: 'Electronic Chart Display and Information System',
    applicableRoute: 'INTERNATIONAL',
    hasExpiry: false,
  },
  {
    code: 'STCW_GMDSS',
    category: 'STCW_SPECIALIZED',
    nameVi: 'Vô tuyến điện viên GMDSS (GOC)',
    nameEn: 'GMDSS General Operator Certificate',
    stcwRef: 'STCW IV/2',
    applicableRoute: 'INTERNATIONAL',
    hasExpiry: true,
  },
  {
    code: 'STCW_TANKER_BASIC',
    category: 'STCW_SPECIALIZED',
    nameVi: 'Làm quen tàu dầu / hóa chất / khí hóa lỏng (Basic Tanker)',
    nameEn: 'Basic Training for Oil/Chemical/Liquefied Gas Tanker',
    stcwRef: 'STCW V/1-1, V/1-2',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'STCW_TANKER_ADVANCED',
    category: 'STCW_SPECIALIZED',
    nameVi: 'Nghiệp vụ nâng cao tàu dầu / hóa chất / khí hóa lỏng (Advanced Tanker)',
    nameEn: 'Advanced Training for Tanker Cargo Operations',
    stcwRef: 'STCW V/1-1, V/1-2',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'STCW_IGF_DUAL_FUEL',
    category: 'STCW_SPECIALIZED',
    nameVi: 'Vận hành Tàu chạy nhiên liệu Khí / Điểm chớp cháy thấp (IGF Code)',
    nameEn: 'Basic / Advanced Training for Ships Subject to IGF Code',
    stcwRef: 'STCW V/3',
    applicableRoute: 'INTERNATIONAL',
    hasExpiry: true,
  },
  {
    code: 'STCW_HIGH_VOLTAGE',
    category: 'STCW_SPECIALIZED',
    nameVi: 'Vận hành & An toàn Điện cao áp Tàu biển (High Voltage > 1000V)',
    nameEn: 'Marine High Voltage Safety & Operations (> 1,000V)',
    stcwRef: 'STCW A-III/1, A-III/2, A-III/6',
    applicableRoute: 'INTERNATIONAL',
    hasExpiry: false,
  },
  {
    code: 'DP_NI_CERTIFICATE',
    category: 'STCW_SPECIALIZED',
    nameVi: 'Chứng chỉ Vận hành Định vị động (NI DP Basic / Unlimited)',
    nameEn: 'Nautical Institute Dynamic Positioning (DP) Certificate',
    stcwRef: 'NI / IMO MSC.1/Circ.738',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'OFFSHORE_BOSIET_HUET',
    category: 'STCW_SPECIALIZED',
    nameVi: 'An toàn Giàn khoan & Thoát hiểm Trực thăng (BOSIET / HUET)',
    nameEn: 'OPITO BOSIET / FOET / HUET Offshore Survival',
    stcwRef: 'OPITO BOSIET',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },

  // Y tế & Ngoại ngữ
  {
    code: 'MEDICAL_FITNESS_MLC',
    category: 'MEDICAL_LANGUAGE',
    nameVi: 'Giấy khám sức khỏe thuyền viên (Chuẩn Bộ Y tế / MLC 2006)',
    nameEn: 'Seafarer Medical Fitness Certificate (MLC 2006)',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'PEME_PI_CLUB',
    category: 'MEDICAL_LANGUAGE',
    nameVi: 'Khám sức khỏe Tiền tuyển dụng chỉ định Hội P&I (PEME)',
    nameEn: 'P&I Club Pre-Employment Medical Examination (PEME)',
    applicableRoute: 'INTERNATIONAL',
    hasExpiry: true,
  },
  {
    code: 'YELLOW_FEVER_VACCINE',
    category: 'MEDICAL_LANGUAGE',
    nameVi: 'Giấy chứng nhận tiêm chủng Quốc tế (Sốt vàng da)',
    nameEn: 'International Certificate of Vaccination (Yellow Fever)',
    applicableRoute: 'INTERNATIONAL',
    hasExpiry: false,
  },
  {
    code: 'MARLINS_ENGLISH',
    category: 'MEDICAL_LANGUAGE',
    nameVi: 'Chứng chỉ Tiếng Anh Hàng hải (Marlins / CES)',
    nameEn: 'Marlins English Language Test / CES',
    applicableRoute: 'INTERNATIONAL',
    hasExpiry: false,
  },
] as const;

export function evaluateCertificateExpiry(
  expiryDateIso: string | null | undefined,
  referenceDate: Date = new Date(),
): { state: CertificateExpiryState; daysRemaining: number | null } {
  if (!expiryDateIso) {
    return { state: 'PERMANENT', daysRemaining: null };
  }
  const expiry = new Date(expiryDateIso);
  if (Number.isNaN(expiry.getTime())) {
    return { state: 'PERMANENT', daysRemaining: null };
  }

  const msPerDay = 1000 * 60 * 60 * 24;
  const diffDays = Math.ceil((expiry.getTime() - referenceDate.getTime()) / msPerDay);

  if (diffDays < 0) {
    return { state: 'EXPIRED', daysRemaining: diffDays };
  }
  if (diffDays <= CERTIFICATE_EXPIRING_THRESHOLD_DAYS) {
    return { state: 'EXPIRING_SOON', daysRemaining: diffDays };
  }
  return { state: 'VALID', daysRemaining: diffDays };
}
