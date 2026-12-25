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

  // GCN Khả năng chuyên môn (CoC)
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
    code: 'COP_STCW_RATING',
    category: 'COMPETENCY_COC',
    nameVi: 'GCN Huấn luyện nghiệp vụ Thủy thủ / Thợ máy trực ca',
    nameEn: 'Watchkeeping / Able Seafarer Certificate (CoP)',
    stcwRef: 'STCW II/4, II/5, III/4, III/5',
    applicableRoute: 'BOTH',
    hasExpiry: true,
  },
  {
    code: 'COC_DOMESTIC_VRSB',
    category: 'COMPETENCY_COC',
    nameVi: 'GCN Khả năng chuyên môn Tàu nội địa / VR-SB',
    nameEn: 'Domestic / VR-SB Certificate of Competency',
    applicableRoute: 'DOMESTIC_VRSB',
    hasExpiry: true,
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

  // STCW Chuyên ngành đặc thù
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
