import { CERTIFICATE_TYPES } from './certificates';
import { formatMaritimeSalary } from './formatters';
import {
  COMMON_SEAFARER_CITIES_VI,
  generateAutoSeafarerBioVi,
  getRecommendedCertificateGradeVi,
} from './profile-helpers';
import { MARITIME_RANKS } from './ranks';
import { VESSEL_TYPES } from './vessels';

export type CvLayoutStyle =
  | 'topcv-modern-split'
  | 'maritime-executive-header'
  | 'ats-classic-clean'
  | 'creative-card-accent';

export type CvThemeColorCode =
  | 'TOPCV_GREEN'
  | 'NAVY_BLUE'
  | 'OCEAN_TEAL'
  | 'CLASSIC_SLATE'
  | 'AMBER_RUST';

export type CvDocumentLanguage = 'VI' | 'EN' | 'BILINGUAL';

export type CvSectionKey =
  | 'SUMMARY'
  | 'EXPERIENCE'
  | 'CERTIFICATES'
  | 'EDUCATION'
  | 'SKILLS'
  | 'REFERENCES';

export type CvPersonalFieldKey =
  | 'certificateGradeText'
  | 'phone'
  | 'email'
  | 'dateOfBirth'
  | 'addressText'
  | 'seamanBookNumber'
  | 'passportNumber'
  | 'expectedSalaryText'
  | 'availabilityText';

export interface CvCustomFieldItem {
  id: string;
  label: string;
  value: string;
}

export interface CvCustomSectionEntry {
  id: string;
  title: string;
  subtitle: string;
  periodText: string;
  descriptionText: string;
}

export interface CvCustomSection {
  id: string;
  title: string;
  items: CvCustomSectionEntry[];
}

export interface CvExperienceItem {
  id: string;
  vesselOrCompany: string;
  roleTitle: string;
  vesselSpecs: string;
  periodText: string;
  monthsServed: number;
  vesselTypeCode: string;
  rankCode: string;
  dwt: number;
  engineKw: number;
  achievementsText: string;
}

export interface CvCertificateItem {
  id: string;
  certTypeCode: string;
  title: string;
  certNumber: string;
  issuer: string;
  expiryText: string;
}

export interface CvEducationItem {
  id: string;
  schoolName: string;
  majorTitle: string;
  periodText: string;
  detailsText: string;
}

export interface CvSkillItem {
  id: string;
  categoryLabel: string;
  contentText: string;
}

export interface CvReferenceItem {
  id: string;
  contactName: string;
  roleAndCompany: string;
  contactInfo: string;
}

export interface SeafarerCvDocument {
  id: string;
  cvTitle: string;
  isDefaultForApply: boolean;
  layoutStyle: CvLayoutStyle;
  themeColor: CvThemeColorCode;
  docLanguage: CvDocumentLanguage;
  sourceTemplateId: string | null;
  hiddenSections: CvSectionKey[];
  sectionOrder: CvSectionKey[];
  hiddenPersonalFields?: CvPersonalFieldKey[];
  customPersonalFields?: CvCustomFieldItem[];
  customSections?: CvCustomSection[];

  avatarInitialsOrUrl: string;
  fullName: string;
  targetPositionTitle: string;
  rankCode: string;
  certificateGradeText: string;
  phone: string;
  email: string;
  dateOfBirth: string;
  addressText: string;
  seamanBookNumber: string;
  passportNumber: string;
  availabilityText: string;
  readyToJoinDate: string;
  expectedSalaryText: string;
  expectedSalaryMin: number;
  expectedCurrency: 'USD' | 'VND';

  summaryText: string;
  experiences: CvExperienceItem[];
  certificates: CvCertificateItem[];
  educations: CvEducationItem[];
  skills: CvSkillItem[];
  references: CvReferenceItem[];

  version?: number;
  updatedAt: string;
}

export const DEFAULT_CV_SECTION_ORDER: readonly CvSectionKey[] = [
  'SUMMARY',
  'EXPERIENCE',
  'CERTIFICATES',
  'EDUCATION',
  'SKILLS',
  'REFERENCES',
] as const;

export interface CvPersonalFieldDefinition {
  key: CvPersonalFieldKey;
  labelVi: string;
  labelEn: string;
  optionalHintVi?: string;
}

export const CV_PERSONAL_FIELD_DEFINITIONS: readonly CvPersonalFieldDefinition[] = [
  {
    key: 'certificateGradeText',
    labelVi: 'Hạng bằng chuyên môn (CoC/CoP)',
    labelEn: 'Certificate Grade',
    optionalHintVi: 'Bỏ chọn nếu bạn chưa có bằng chuyên môn',
  },
  {
    key: 'phone',
    labelVi: 'SĐT / Zalo',
    labelEn: 'Phone / Zalo',
  },
  {
    key: 'email',
    labelVi: 'Email liên hệ',
    labelEn: 'Email',
  },
  {
    key: 'dateOfBirth',
    labelVi: 'Ngày sinh',
    labelEn: 'Date of Birth',
  },
  {
    key: 'addressText',
    labelVi: 'Quê quán / Địa chỉ',
    labelEn: 'Location',
  },
  {
    key: 'seamanBookNumber',
    labelVi: 'Số Sổ thuyền viên',
    labelEn: 'Seaman Book',
    optionalHintVi: 'Bỏ chọn nếu bạn đang chờ cấp Sổ thuyền viên',
  },
  {
    key: 'passportNumber',
    labelVi: 'Số Hộ chiếu (Passport)',
    labelEn: 'Passport',
    optionalHintVi: 'Bỏ chọn nếu đi tàu Nội địa hoặc chưa làm Hộ chiếu',
  },
  {
    key: 'expectedSalaryText',
    labelVi: 'Lương kỳ vọng',
    labelEn: 'Expected Wage',
    optionalHintVi: 'Bỏ chọn nếu muốn thỏa thuận khi phỏng vấn',
  },
  {
    key: 'availabilityText',
    labelVi: 'Thời gian sẵn sàng nhận tàu',
    labelEn: 'Availability',
  },
] as const;

export interface QuickCustomPersonalFieldPreset {
  id: string;
  label: string;
  sampleValue: string;
}

export const QUICK_CUSTOM_PERSONAL_FIELD_PRESETS: readonly QuickCustomPersonalFieldPreset[] = [
  { id: 'cf-cccd', label: 'Số CCCD', sampleValue: '' },
  { id: 'cf-visa', label: 'Visa Mỹ C1/D', sampleValue: '' },
  {
    id: 'cf-height-weight',
    label: 'Chiều cao / Cân nặng',
    sampleValue: '',
  },
  { id: 'cf-airport', label: 'Sân bay gần nhất', sampleValue: '' },
  { id: 'cf-whatsapp', label: 'WhatsApp / WeChat', sampleValue: '' },
  { id: 'cf-marlins', label: 'Điểm Marlins / CES', sampleValue: '' },
] as const;

export interface QuickCustomSectionPreset {
  id: string;
  shortLabelVi: string;
  titleVi: string;
  sampleItems: Array<Omit<CvCustomSectionEntry, 'id'>>;
}

export const QUICK_CUSTOM_SECTION_PRESETS: readonly QuickCustomSectionPreset[] = [
  {
    id: 'preset-sec-training',
    shortLabelVi: 'Khóa huấn luyện & Thực tập',
    titleVi: 'KHÓA HUẤN LUYỆN & THỰC TẬP HÀNG HẢI',
    sampleItems: [
      {
        title: 'Thực hành Mô phỏng Buồng lái / Buồng máy & An toàn STCW',
        subtitle: 'Trung tâm Huấn luyện Hàng hải VIMARU / UTH',
        periodText: '2025 - 2026',
        descriptionText:
          'Hoàn thành thực hành thiết bị cứu sinh, chữa cháy, trực ca mô phỏng và ghi chép sổ nhật ký thực tập chuẩn STCW.',
      },
    ],
  },
  {
    id: 'preset-sec-visa-health',
    shortLabelVi: 'Y tế MLC, Tiêm chủng & Visa',
    titleVi: 'HỒ SƠ Y TẾ MLC, TIÊM CHỦNG & VISA ĐI BIỂN',
    sampleItems: [
      {
        title: 'Tiêm chủng Quốc tế & Visa Thuyền viên',
        subtitle: 'Sổ vàng Yellow Fever • Khám sức khỏe MLC 2006 • Visa C1/D',
        periodText: 'Còn hiệu lực',
        descriptionText:
          'Đủ điều kiện sức khỏe đi biển không hạn chế (Fit for Sea Service), không tiền sử bệnh lý tim mạch/huyết áp, sẵn sàng xuất cảnh.',
      },
    ],
  },
  {
    id: 'preset-sec-achievements',
    shortLabelVi: 'Thành tích An toàn PSC / SIRE',
    titleVi: 'THÀNH TÍCH AN TOÀN & ĐÁNH GIÁ PSC / SIRE',
    sampleItems: [
      {
        title: 'Kiểm tra PSC / SIRE 2.0 đạt 0 khiếm khuyết (Zero Deficiency)',
        subtitle: 'Cảng Tokyo MOU & Paris MOU',
        periodText: '2024 - 2026',
        descriptionText:
          'Trực tiếp chuẩn bị hồ sơ an toàn, diễn tập cứu sinh/chữa cháy và được Thuyền trưởng đánh giá Xuất sắc cuối hợp đồng.',
      },
    ],
  },
  {
    id: 'preset-sec-blank',
    shortLabelVi: 'Mục tự đặt mới',
    titleVi: 'THÔNG TIN BỔ SUNG KHÁC',
    sampleItems: [
      {
        title: 'Tiêu đề nội dung bổ sung (bấm để sửa)',
        subtitle: 'Đơn vị / Ghi chú ngắn',
        periodText: 'Thời gian',
        descriptionText: 'Nhập chi tiết kỹ năng mềm, kinh nghiệm trên bờ, chứng chỉ nghề hàn/điện hoặc ghi chú gửi Nhà tuyển dụng...',
      },
    ],
  },
] as const;

export function createCustomSectionFromPreset(presetId: string): CvCustomSection {
  const preset =
    QUICK_CUSTOM_SECTION_PRESETS.find((p) => p.id === presetId) ??
    QUICK_CUSTOM_SECTION_PRESETS[QUICK_CUSTOM_SECTION_PRESETS.length - 1]!;
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  return {
    id: `csec-${preset.id}-${stamp}`,
    title: preset.titleVi,
    items: preset.sampleItems.map((item, idx) => ({
      id: `citem-${stamp}-${idx}`,
      ...item,
    })),
  };
}

export interface CvLayoutDefinition {
  id: CvLayoutStyle;
  nameVi: string;
  subtitleVi: string;
  badgeVi: string;
}

export const CV_LAYOUT_DEFINITIONS: readonly CvLayoutDefinition[] = [
  {
    id: 'maritime-executive-header',
    nameVi: 'Tiêu chuẩn',
    subtitleVi: 'Ảnh 3x4 gọn gàng, cột thời gian trái & nội dung phải chuẩn đơn giản 2026',
    badgeVi: 'ATS • Đơn giản',
  },
  {
    id: 'creative-card-accent',
    nameVi: 'Tiêu chuẩn (Ít kinh nghiệm)',
    subtitleVi: 'Tiêu đề căn giữa thanh thoát, tối ưu cho Sinh viên / Cadet / Người mới',
    badgeVi: 'Đơn giản • Tinh gọn',
  },
  {
    id: 'topcv-modern-split',
    nameVi: 'Thanh lịch',
    subtitleVi: 'Khối 3 cột thông tin ngang & trục thời gian mảnh hiện đại trên nền giấy trắng',
    badgeVi: 'Thanh lịch • Hiện đại',
  },
  {
    id: 'ats-classic-clean',
    nameVi: 'Harvard / ATS Quốc tế',
    subtitleVi: 'Bố cục 1 cột không ảnh chuẩn Harvard, tối ưu hệ thống lọc ATS Chủ tàu quốc tế',
    badgeVi: 'Harvard • ATS',
  },
] as const;

export interface CvThemePalette {
  code: CvThemeColorCode;
  nameVi: string;
  primary: string;
  secondary: string;
  lightBg: string;
  border: string;
  textOnPrimary: string;
}

export const CV_THEME_PALETTES: Record<CvThemeColorCode, CvThemePalette> = {
  CLASSIC_SLATE: {
    code: 'CLASSIC_SLATE',
    nameVi: 'Đen Mực In (Chuẩn ATS)',
    primary: '#111827',
    secondary: '#374151',
    lightBg: '#F9FAFB',
    border: '#D1D5DB',
    textOnPrimary: '#FFFFFF',
  },
  NAVY_BLUE: {
    code: 'NAVY_BLUE',
    nameVi: 'Xanh Than Hàng Hải',
    primary: '#1E3A5F',
    secondary: '#334155',
    lightBg: '#F8FAFC',
    border: '#CBD5E1',
    textOnPrimary: '#FFFFFF',
  },
  OCEAN_TEAL: {
    code: 'OCEAN_TEAL',
    nameVi: 'Xám Chì Thanh Lịch',
    primary: '#2C3E50',
    secondary: '#475569',
    lightBg: '#F8FAFC',
    border: '#CBD5E1',
    textOnPrimary: '#FFFFFF',
  },
  TOPCV_GREEN: {
    code: 'TOPCV_GREEN',
    nameVi: 'Xanh Rừng Trầm',
    primary: '#14532D',
    secondary: '#374151',
    lightBg: '#F9FAFB',
    border: '#D1D5DB',
    textOnPrimary: '#FFFFFF',
  },
  AMBER_RUST: {
    code: 'AMBER_RUST',
    nameVi: 'Đỏ Đô Thanh Lịch',
    primary: '#6B2737',
    secondary: '#4B5563',
    lightBg: '#FAF9F9',
    border: '#E5E7EB',
    textOnPrimary: '#FFFFFF',
  },
};

export const CV_SECTION_LABELS: Record<
  CvDocumentLanguage,
  Record<CvSectionKey | 'PERSONAL_INFO' | 'SALARY_READY', string>
> = {
  VI: {
    PERSONAL_INFO: 'THÔNG TIN CÁ NHÂN & ĐỊNH DANH',
    SALARY_READY: 'MONG MUỐN NHẬN TÀU',
    SUMMARY: 'MỤC TIÊU NGHỀ NGHIỆP & GIỚI THIỆU',
    EXPERIENCE: 'KINH NGHIỆM ĐI BIỂN (SEA SERVICE)',
    CERTIFICATES: 'BẰNG CẤP & CHỨNG CHỈ STCW',
    EDUCATION: 'HỌC VẤN & ĐÀO TẠO HÀNG HẢI',
    SKILLS: 'KỸ NĂNG CHUYÊN MÔN & NGOẠI NGỮ',
    REFERENCES: 'NGƯỜI THAM CHIẾU / GHI CHÚ',
  },
  EN: {
    PERSONAL_INFO: 'PERSONAL DETAILS & SEAFARER ID',
    SALARY_READY: 'AVAILABILITY & EXPECTED WAGE',
    SUMMARY: 'PROFESSIONAL SUMMARY',
    EXPERIENCE: 'SEA SERVICE RECORD',
    CERTIFICATES: 'CERTIFICATES & STCW ENDORSEMENTS',
    EDUCATION: 'MARITIME EDUCATION & TRAINING',
    SKILLS: 'TECHNICAL SKILLS & LANGUAGES',
    REFERENCES: 'REFERENCES & REMARKS',
  },
  BILINGUAL: {
    PERSONAL_INFO: 'THÔNG TIN CÁ NHÂN • PERSONAL DETAILS',
    SALARY_READY: 'SẴN SÀNG & LƯƠNG • AVAILABILITY',
    SUMMARY: 'GIỚI THIỆU CHUYÊN MÔN • SUMMARY',
    EXPERIENCE: 'KINH NGHIỆM ĐI BIỂN • SEA SERVICE RECORD',
    CERTIFICATES: 'CHỨNG CHỈ STCW • CERTIFICATES',
    EDUCATION: 'HỌC VẤN • MARITIME EDUCATION',
    SKILLS: 'KỸ NĂNG & NGOẠI NGỮ • SKILLS',
    REFERENCES: 'NGƯỜI THAM CHIẾU • REFERENCES',
  },
};

export type CvLayoutCategory =
  | 'ALL'
  | 'STARTER_MINIMAL'
  | 'DOMESTIC_VRSB'
  | 'RATING_CREW'
  | 'INTERNATIONAL_OFFICER';

export const CV_LAYOUT_CATEGORIES: readonly {
  id: CvLayoutCategory;
  labelVi: string;
}[] = [
  { id: 'ALL', labelVi: 'Tất cả (9 bố cục)' },
  { id: 'STARTER_MINIMAL', labelVi: 'Đơn giản / Ít thông tin' },
  { id: 'DOMESTIC_VRSB', labelVi: 'Tàu Nội địa VR-SB' },
  { id: 'RATING_CREW', labelVi: 'Thủy thủ / Thợ máy / Bếp' },
  { id: 'INTERNATIONAL_OFFICER', labelVi: 'Sĩ quan Quốc tế' },
] as const;

export interface CvLayoutOption {
  id: string;
  layoutStyle: CvLayoutStyle;
  themeColor: CvThemeColorCode;
  docLanguage: CvDocumentLanguage;
  category: Exclude<CvLayoutCategory, 'ALL'>;
  badgeVi: string;
  headlineVi: string;
  descriptionVi: string;
  suitableForVi: string;
  includedHighlightsVi: string[];
  trimmedByDefaultVi?: string;
  defaultHiddenSections: CvSectionKey[];
  defaultHiddenPersonalFields: CvPersonalFieldKey[];
  defaultCustomSectionPresetIds?: string[];
  defaultCustomPersonalFieldLabels?: string[];
  clearExperiencesByDefault?: boolean;
}

export const CV_LAYOUT_OPTIONS: readonly CvLayoutOption[] = [
  {
    id: 'preset-minimal-starter',
    layoutStyle: 'creative-card-accent',
    themeColor: 'CLASSIC_SLATE',
    docLanguage: 'VI',
    category: 'STARTER_MINIMAL',
    badgeVi: 'ATS • Đơn giản • Ít kinh nghiệm',
    headlineVi: 'Tiêu chuẩn (Ít kinh nghiệm / Người mới)',
    descriptionVi:
      'Bố cục đơn giản nền trắng tinh gọn cho sinh viên hoặc người lần đầu đi biển: làm nổi bật Học vấn, Khóa huấn luyện và Chứng chỉ cơ bản.',
    suitableForVi: 'Sinh viên mới ra trường, người lần đầu đi biển, OS/Wiper/Cadet chưa có lịch sử tàu',
    includedHighlightsVi: ['ATS', 'Đơn giản', 'Ít kinh nghiệm'],
    trimmedByDefaultVi: 'Lược sẵn: Kinh nghiệm đi biển, Người tham chiếu, Hộ chiếu & Sổ TV',
    defaultHiddenSections: ['EXPERIENCE', 'REFERENCES'],
    defaultHiddenPersonalFields: ['passportNumber', 'seamanBookNumber'],
    defaultCustomSectionPresetIds: ['preset-sec-training'],
    clearExperiencesByDefault: true,
  },
  {
    id: 'preset-card-cadet',
    layoutStyle: 'creative-card-accent',
    themeColor: 'NAVY_BLUE',
    docLanguage: 'BILINGUAL',
    category: 'STARTER_MINIMAL',
    badgeVi: 'Đơn giản • Sinh viên Hàng hải',
    headlineVi: 'Tiêu chuẩn Thực tập sinh (Deck / Engine Cadet)',
    descriptionVi: 'Tập trung học vấn VIMARU/UTH, điểm Marlins, kỳ tàu huấn luyện và bộ chứng chỉ STCW cơ bản dễ đọc.',
    suitableForVi: 'Deck Cadet / Engine Cadet đã có giấy tờ cơ bản & chứng chỉ an toàn BST',
    includedHighlightsVi: ['ATS', 'Đơn giản', 'Cadet'],
    trimmedByDefaultVi: 'Lược sẵn: Người tham chiếu',
    defaultHiddenSections: ['REFERENCES'],
    defaultHiddenPersonalFields: [],
    defaultCustomSectionPresetIds: ['preset-sec-training'],
  },
  {
    id: 'preset-classic-vrsb',
    layoutStyle: 'maritime-executive-header',
    themeColor: 'CLASSIC_SLATE',
    docLanguage: 'VI',
    category: 'DOMESTIC_VRSB',
    badgeVi: 'ATS • Tiêu chuẩn Nội địa',
    headlineVi: 'Tiêu chuẩn — Thuyền viên Tàu Nội địa VR-SB',
    descriptionVi: 'Bố cục tiêu chuẩn tiếng Việt rõ ràng cho đội tàu ven biển, hiển thị Số CCCD, Sổ TV & bằng VR-SB.',
    suitableForVi: 'Thuyền viên chạy tuyến ven biển Bắc - Nam, tàu VR-SB, tàu lai dắt nội địa',
    includedHighlightsVi: ['ATS', 'Đơn giản', 'VR-SB'],
    trimmedByDefaultVi: 'Lược sẵn: Hộ chiếu (Passport) & Người tham chiếu',
    defaultHiddenSections: ['REFERENCES'],
    defaultHiddenPersonalFields: ['passportNumber'],
    defaultCustomPersonalFieldLabels: ['Số CCCD'],
  },
  {
    id: 'preset-modern-rating',
    layoutStyle: 'maritime-executive-header',
    themeColor: 'NAVY_BLUE',
    docLanguage: 'VI',
    category: 'RATING_CREW',
    badgeVi: 'Tiêu chuẩn • Chuyên nghiệp',
    headlineVi: 'Tiêu chuẩn — Thủy thủ AB / Bosun & Thợ máy',
    descriptionVi: 'Cột mốc thời gian bên trái rõ ràng, nhấn mạnh bằng trực ca STCW II/4-II/5, kinh nghiệm tàu & ngày sẵn sàng.',
    suitableForVi: 'Thủy thủ AB, Bosun, Thợ máy Oiler, Thợ tiện hàn Fitter đi tàu viễn dương',
    includedHighlightsVi: ['ATS', 'Tiêu chuẩn', 'Chuyên nghiệp'],
    trimmedByDefaultVi: 'Lược sẵn: Người tham chiếu',
    defaultHiddenSections: ['REFERENCES'],
    defaultHiddenPersonalFields: [],
  },
  {
    id: 'preset-card-galley',
    layoutStyle: 'topcv-modern-split',
    themeColor: 'AMBER_RUST',
    docLanguage: 'VI',
    category: 'RATING_CREW',
    badgeVi: 'Thanh lịch • MLC 2006',
    headlineVi: 'Thanh lịch — Bếp trưởng & Phục vụ Tàu biển',
    descriptionVi: 'Phong cách Thanh lịch nền giấy trắng với khối 3 cột thông tin & trục thời gian mảnh, chuẩn thực tế.',
    suitableForVi: 'Bếp trưởng (Chief Cook), Phục vụ viên (Messman / Steward) tàu biển',
    includedHighlightsVi: ['ATS', 'Thanh lịch', 'Hiện đại'],
    trimmedByDefaultVi: 'Lược sẵn: Người tham chiếu',
    defaultHiddenSections: ['REFERENCES'],
    defaultHiddenPersonalFields: [],
  },
  {
    id: 'preset-topcv-deck',
    layoutStyle: 'topcv-modern-split',
    themeColor: 'CLASSIC_SLATE',
    docLanguage: 'BILINGUAL',
    category: 'INTERNATIONAL_OFFICER',
    badgeVi: 'Thanh lịch • Hiện đại',
    headlineVi: 'Thanh lịch — Sĩ quan Boong Viễn dương',
    descriptionVi: 'Khối 3 cột thông tin gọn gàng phía trên và trục kinh nghiệm đi biển kẻ chỉ mảnh, chuyên nghiệp không màu mè.',
    suitableForVi: 'Thuyền trưởng, Đại phó, Phó 2, Phó 3 chạy tàu Bulk, General Cargo, Container',
    includedHighlightsVi: ['ATS', 'Thanh lịch', 'Song ngữ'],
    defaultHiddenSections: [],
    defaultHiddenPersonalFields: [],
  },
  {
    id: 'preset-navy-engine-tanker',
    layoutStyle: 'maritime-executive-header',
    themeColor: 'NAVY_BLUE',
    docLanguage: 'BILINGUAL',
    category: 'INTERNATIONAL_OFFICER',
    badgeVi: 'Tiêu chuẩn • Chủ tàu Quốc tế',
    headlineVi: 'Tiêu chuẩn — Sĩ quan Máy Tàu Dầu / Hóa chất',
    descriptionVi: 'Phong cách tiêu chuẩn mực xanh than trầm, trình bày mạch lạc bảng chứng chỉ Tanker & kinh nghiệm máy MAN B&W.',
    suitableForVi: 'Máy trưởng, Máy 2, Máy 3, Máy 4 chuyên tàu Dầu, Hóa chất, LPG/LNG',
    includedHighlightsVi: ['ATS', 'Đơn giản', 'Chuyên nghiệp'],
    defaultHiddenSections: [],
    defaultHiddenPersonalFields: [],
  },
  {
    id: 'preset-ats-eto',
    layoutStyle: 'ats-classic-clean',
    themeColor: 'CLASSIC_SLATE',
    docLanguage: 'EN',
    category: 'INTERNATIONAL_OFFICER',
    badgeVi: 'Harvard • ATS Quốc tế',
    headlineVi: 'Harvard / ATS — Electro-Technical Officer (ETO)',
    descriptionVi: 'Chuẩn đơn sắc Harvard 1 cột tối ưu hệ thống lọc ATS của hãng tàu Container & Offshore quốc tế.',
    suitableForVi: 'Sĩ quan Điện (ETO) & Thợ điện tàu thủy (ETR) ứng tuyển chủ tàu nước ngoài',
    includedHighlightsVi: ['Harvard', 'ATS', 'English'],
    defaultHiddenSections: [],
    defaultHiddenPersonalFields: [],
  },
  {
    id: 'preset-exec-deck-intl',
    layoutStyle: 'ats-classic-clean',
    themeColor: 'OCEAN_TEAL',
    docLanguage: 'EN',
    category: 'INTERNATIONAL_OFFICER',
    badgeVi: 'Harvard • Manning Quốc tế',
    headlineVi: 'Harvard / ATS — Master & Chief Officer International',
    descriptionVi: 'Mẫu CV đơn sắc chuẩn quốc tế không màu mè, trình bày cô đọng dành cho Chủ tàu Nhật, Hàn, Singapore & Châu Âu.',
    suitableForVi: 'Sĩ quan quản lý nộp trực tiếp cho Chủ tàu Nhật, Hàn, Singapore, Châu Âu',
    includedHighlightsVi: ['Harvard', 'ATS', 'Manning'],
    defaultHiddenSections: [],
    defaultHiddenPersonalFields: [],
  },
] as const;

function futureIsoFromMonths(months: number | null): string {
  if (months === null) return 'Vô thời hạn';
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

function initialsFromName(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'TV';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

function defaultSkillsForTemplate(
  department: string,
  englishLevelVi: string,
  preferredVesselTypes: string[],
): CvSkillItem[] {
  const vesselNames = preferredVesselTypes
    .map((vc) => VESSEL_TYPES.find((v) => v.code === vc)?.nameVi.split(' (')[0] ?? vc)
    .join(', ');

  if (department === 'ENGINE') {
    return [
      { id: 'sk-1', categoryLabel: 'Ngoại ngữ', contentText: englishLevelVi },
      {
        id: 'sk-2',
        categoryLabel: 'Hệ thống Động lực & Máy chính',
        contentText: 'Vận hành & bảo dưỡng MAN B&W, WinGD, Hanshin, Yanmar, nồi hơi, máy lọc dầu & bơm hàng.',
      },
      {
        id: 'sk-3',
        categoryLabel: 'Quản lý Kỹ thuật & An toàn',
        contentText: `Lập kế hoạch PMS, kiểm tra PSC / SIRE 2.0 / ISM Code • Nhóm tàu: ${vesselNames}.`,
      },
    ];
  }
  if (department === 'ELECTRO') {
    return [
      { id: 'sk-1', categoryLabel: 'Ngoại ngữ', contentText: englishLevelVi },
      {
        id: 'sk-2',
        categoryLabel: 'Điện & Tự động hóa',
        contentText: 'Hệ thống điện cao/hạ áp, tủ phân phối MSB, PLC buồng máy UMS, cảnh báo báo cháy & DP.',
      },
      {
        id: 'sk-3',
        categoryLabel: 'Container lạnh & Hàng hải',
        contentText: `Bảo dưỡng Reefer Container (Carrier/Daikin/ThermoKing), sửa chữa Radar/GMDSS • Tàu: ${vesselNames}.`,
      },
    ];
  }
  if (department === 'GALLEY') {
    return [
      { id: 'sk-1', categoryLabel: 'Ngoại ngữ', contentText: englishLevelVi },
      {
        id: 'sk-2',
        categoryLabel: 'Nghiệp vụ Bếp Tàu biển',
        contentText: 'Thực đơn món Việt & Á-Âu cho 18-25 thuyền viên, quản lý định mức tiền ăn & kho đông lạnh.',
      },
      {
        id: 'sk-3',
        categoryLabel: 'Tiêu chuẩn Vệ sinh',
        contentText: 'Tuân thủ nghiêm quy định vệ sinh thực phẩm MLC 2006, kiểm tra PSC khu vực Galley & Messroom.',
      },
    ];
  }
  return [
    { id: 'sk-1', categoryLabel: 'Ngoại ngữ', contentText: englishLevelVi },
    {
      id: 'sk-2',
      categoryLabel: 'Khai thác Hàng hải & Làm hàng',
      contentText: `Lập Stowage Plan, tính toán ổn định tàu, trực ca buồng lái ECDIS/AIS/ARPA • Tàu: ${vesselNames}.`,
    },
    {
      id: 'sk-3',
      categoryLabel: 'An toàn & Công ước Quốc tế',
      contentText: 'Thực thi hệ thống quản lý an toàn ISM, an ninh tàu biển ISPS, kiểm tra PSC & huấn luyện cứu sinh.',
    },
  ];
}

function formatMonthYear(year: number, monthIndex0: number): string {
  const m = ((monthIndex0 % 12) + 12) % 12;
  const y = year + Math.floor(monthIndex0 / 12);
  return `${String(m + 1).padStart(2, '0')}/${y}`;
}

function buildRealisticPeriodRanges(monthsList: number[]): string[] {
  let cursorYear = 2026;
  let cursorMonth0 = 9; // Oct 2026
  return monthsList.map((months) => {
    const dur = Math.max(3, months || 8);
    const endLabel = formatMonthYear(cursorYear, cursorMonth0);
    const startTotal = cursorYear * 12 + cursorMonth0 - dur;
    const startYear = Math.floor(startTotal / 12);
    const startMonth0 = startTotal % 12;
    const startLabel = formatMonthYear(startYear, startMonth0);
    const nextEndTotal = startTotal - 2; // 2-month shore leave gap
    cursorYear = Math.floor(nextEndTotal / 12);
    cursorMonth0 = nextEndTotal % 12;
    return `${startLabel} - ${endLabel}`;
  });
}

function buildRealisticAchievementsBullets(
  department: string,
  dwt: number,
  vesselTypeName: string,
): string {
  if (department === 'ENGINE') {
    return [
      `• Vận hành ổn định hệ thống máy chính & máy phụ trên tàu ${vesselTypeName} (${dwt.toLocaleString()} DWT), đảm bảo thông số khai thác an toàn.`,
      '• Thực hiện đầy đủ kế hoạch bảo dưỡng định kỳ (PMS), đại tu piston/bơm nhiên liệu và quản lý vật tư phụ tùng buồng máy.',
      '• Phối hợp kiểm tra PSC & SIRE 2.0 tại các cảng quốc tế đạt kết quả 0 khiếm khuyết (Zero Deficiency).',
    ].join('\n');
  }
  if (department === 'ELECTRO') {
    return [
      `• Chịu trách nhiệm vận hành, bảo trì hệ thống điện tàu biển, bảng điện chính (MSB) và tự động hóa buồng máy UMS (${dwt.toLocaleString()} DWT).`,
      '• Theo dõi, sửa chữa sự cố hệ thống điều khiển PLC, báo cháy, thiết bị hàng hải và giám sát nhiệt độ container lạnh (Reefer).',
      '• Ghi chép sổ nhật ký cách điện (Megger test), tối ưu độ ổn định hệ thống điện trong suốt hợp đồng.',
    ].join('\n');
  }
  if (department === 'GALLEY') {
    return [
      '• Xây dựng thực đơn dinh dưỡng đa dạng món Việt & Á-Âu phục vụ 20–24 thuyền viên đúng khung giờ trực ca.',
      '• Lập dự trù thực phẩm (Provision), kiểm soát tồn kho lạnh chặt chẽ trong hạn mức victualling của chủ tàu.',
      '• Duy trì tiêu chuẩn vệ sinh an toàn thực phẩm MLC 2006 khu vực Galley & Messroom, đạt đánh giá tốt qua các đợt thanh tra PSC.',
    ].join('\n');
  }
  return [
    `• Trực ca buồng lái an toàn, phụ trách lập sơ đồ xếp hàng (Stowage Plan) và tính toán ổn định cho tàu ${vesselTypeName} (${dwt.toLocaleString()} DWT).`,
    '• Giám sát công tác xếp dỡ hàng hóa tại cảng, quản lý bảo dưỡng thiết bị boong và hệ thống cứu sinh - chữa cháy theo PMS.',
    '• Trực tiếp chuẩn bị hồ sơ an toàn ISM/ISPS và tiếp đoàn kiểm tra PSC Tokyo/Paris MOU không phát sinh lỗi giữ tàu.',
  ].join('\n');
}

export function createBlankCvDocument(
  overrides?: Partial<{
    id: string;
    cvTitle: string;
    isDefaultForApply: boolean;
    layoutStyle: CvLayoutStyle;
    themeColor: CvThemeColorCode;
    docLanguage: CvDocumentLanguage;
    sourceTemplateId: string | null;
    rankCode: string;
    certificateGradeText: string;
    fullName: string;
    phone: string;
    email: string;
    dateOfBirth: string;
    addressText: string;
    seamanBookNumber: string;
    passportNumber: string;
    readyToJoinDate: string;
    expectedSalaryMin: number;
    expectedCurrency: 'USD' | 'VND';
    summaryText: string;
    hiddenSections: CvSectionKey[];
    hiddenPersonalFields: CvPersonalFieldKey[];
    customPersonalFields: CvCustomFieldItem[];
    customSections: CvCustomSection[];
  }>,
): SeafarerCvDocument {
  const rankCode = overrides?.rankCode?.trim() || 'CHIEF_OFFICER';
  const rankMeta = MARITIME_RANKS.find((r) => r.code === rankCode);
  const fullName = overrides?.fullName?.trim() || '';
  const readyDate = overrides?.readyToJoinDate?.trim() || '';
  const expectedSalaryMin = overrides?.expectedSalaryMin ?? 0;
  const expectedCurrency = overrides?.expectedCurrency ?? 'USD';
  const defaultCvRoleLabel = rankMeta ? `${rankMeta.nameVi} (${rankMeta.shortCode})` : rankCode;

  return {
    id: overrides?.id || `cv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    cvTitle:
      overrides?.cvTitle ||
      (fullName ? `CV ${defaultCvRoleLabel} — ${fullName}` : `CV ${defaultCvRoleLabel}`),
    isDefaultForApply: overrides?.isDefaultForApply ?? false,
    layoutStyle: overrides?.layoutStyle ?? 'maritime-executive-header',
    themeColor: overrides?.themeColor ?? 'CLASSIC_SLATE',
    docLanguage: overrides?.docLanguage ?? 'BILINGUAL',
    sourceTemplateId: overrides?.sourceTemplateId ?? null,
    hiddenSections: overrides?.hiddenSections ? [...overrides.hiddenSections] : [],
    sectionOrder: [...DEFAULT_CV_SECTION_ORDER],
    hiddenPersonalFields: overrides?.hiddenPersonalFields
      ? [...overrides.hiddenPersonalFields]
      : [],
    customPersonalFields: overrides?.customPersonalFields
      ? overrides.customPersonalFields.map((f) => ({ ...f }))
      : [],
    customSections: overrides?.customSections
      ? overrides.customSections.map((sec) => ({
          ...sec,
          items: sec.items.map((it) => ({ ...it })),
        }))
      : [],

    avatarInitialsOrUrl: initialsFromName(fullName),
    fullName,
    targetPositionTitle: rankMeta ? `${rankMeta.nameVi} / ${rankMeta.nameEn}` : rankCode,
    rankCode,
    certificateGradeText: overrides?.certificateGradeText ?? '',
    phone: overrides?.phone?.trim() || '',
    email: overrides?.email?.trim() || '',
    dateOfBirth: overrides?.dateOfBirth?.trim() || '',
    addressText: overrides?.addressText?.trim() || '',
    seamanBookNumber: overrides?.seamanBookNumber?.trim() || '',
    passportNumber: overrides?.passportNumber?.trim() || '',
    availabilityText: readyDate ? `Sẵn sàng nhập tàu từ ${readyDate}` : '',
    readyToJoinDate: readyDate,
    expectedSalaryText:
      expectedSalaryMin > 0
        ? formatMaritimeSalary(expectedSalaryMin, null, expectedCurrency)
        : '',
    expectedSalaryMin,
    expectedCurrency,

    summaryText: overrides?.summaryText ?? '',
    experiences: [],
    certificates: [],
    educations: [],
    skills: [],
    references: [],
    updatedAt: new Date().toISOString(),
  };
}

export function createCvDocumentFromLayoutOption(
  optionId: string,
  overrides?: Parameters<typeof createBlankCvDocument>[0],
): SeafarerCvDocument {
  const option =
    CV_LAYOUT_OPTIONS.find((o) => o.id === optionId) ?? CV_LAYOUT_OPTIONS[0]!;

  const customPersonalFields: CvCustomFieldItem[] =
    overrides?.customPersonalFields ??
    (option.defaultCustomPersonalFieldLabels ?? []).map((label, idx) => ({
      id: `opt-cf-${option.id}-${idx}`,
      label,
      value: '',
    }));

  const customSections: CvCustomSection[] =
    overrides?.customSections ??
    (option.defaultCustomSectionPresetIds ?? []).map((secPresetId) =>
      createCustomSectionFromPreset(secPresetId),
    );

  return createBlankCvDocument({
    ...overrides,
    sourceTemplateId: option.id,
    layoutStyle: overrides?.layoutStyle ?? option.layoutStyle,
    themeColor: overrides?.themeColor ?? option.themeColor,
    docLanguage: overrides?.docLanguage ?? option.docLanguage,
    hiddenSections: overrides?.hiddenSections ?? [...option.defaultHiddenSections],
    hiddenPersonalFields:
      overrides?.hiddenPersonalFields ?? [...option.defaultHiddenPersonalFields],
    customPersonalFields,
    customSections,
  });
}

export interface TalentCvInput {
  id?: string;
  fullName: string;
  rankCode: string;
  department: string;
  certificateGradeVi: string;
  totalSeaMonths: number;
  preferredVesselTypes: string[];
  preferredRoute: string;
  readyToJoinDate: string;
  expectedSalaryMin: number;
  expectedCurrency: 'USD' | 'VND';
  verifiedCertCodes: string[];
  homeCityVi: string;
  englishLevelVi: string;
}

export function buildCvFromTalentDto(
  talent: TalentCvInput,
  options?: {
    layoutStyle?: CvLayoutStyle;
    themeColor?: CvThemeColorCode;
    docLanguage?: CvDocumentLanguage;
  },
): SeafarerCvDocument {
  const rankMeta = MARITIME_RANKS.find((r) => r.code === talent.rankCode);
  const base = createBlankCvDocument({
    id: `talent-cv-${talent.id ?? talent.rankCode}`,
    cvTitle: `CV ${rankMeta ? `${rankMeta.nameVi} (${rankMeta.shortCode})` : talent.rankCode} — ${talent.fullName}`,
    layoutStyle: options?.layoutStyle ?? 'maritime-executive-header',
    themeColor: options?.themeColor ?? 'CLASSIC_SLATE',
    docLanguage: options?.docLanguage ?? 'BILINGUAL',
    rankCode: talent.rankCode,
    certificateGradeText: talent.certificateGradeVi,
    fullName: talent.fullName,
    addressText: talent.homeCityVi,
    readyToJoinDate: talent.readyToJoinDate,
    expectedSalaryMin: talent.expectedSalaryMin,
    expectedCurrency: talent.expectedCurrency,
  });

  const vesselType0 = talent.preferredVesselTypes[0] ?? 'BULK_CARRIER';
  const vesselType1 = talent.preferredVesselTypes[1] ?? vesselType0;
  const vt0 = VESSEL_TYPES.find((v) => v.code === vesselType0);
  const vt1 = VESSEL_TYPES.find((v) => v.code === vesselType1);
  const recentMonths = Math.max(6, Math.round(talent.totalSeaMonths * 0.45));
  const prevMonths = Math.max(6, Math.min(18, talent.totalSeaMonths - recentMonths));
  const periods = buildRealisticPeriodRanges([recentMonths, prevMonths]);
  const roleDisplay = rankMeta ? `${rankMeta.nameVi} (${rankMeta.shortCode})` : talent.rankCode;

  const builtCerts: CvCertificateItem[] = talent.verifiedCertCodes.map((code, idx) => {
    const meta = CERTIFICATE_TYPES.find((c) => c.code === code);
    return {
      id: `tcert-${idx}-${code}`,
      certTypeCode: code,
      title: meta?.nameVi ?? code,
      certNumber: `${code.replace(/_/g, '-').slice(0, 10)}-${2024 + (idx % 3)}0${idx + 1}`,
      issuer: 'Cục Hàng hải VN / Trung tâm HL STCW',
      expiryText: meta?.hasExpiry === false ? 'Vô thời hạn' : futureIsoFromMonths(24 + idx * 4),
    };
  });

  const slug = talent.fullName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');

  return {
    ...base,
    rankCode: talent.rankCode,
    targetPositionTitle: rankMeta
      ? `${rankMeta.nameVi} / ${rankMeta.nameEn}`
      : talent.rankCode,
    certificateGradeText: talent.certificateGradeVi,
    phone: 'Ẩn bảo mật (Hiển thị sau khi Thuyền viên nhận lời mời)',
    email: `${slug || 'seafarer'}@crewlink.vn`,
    expectedSalaryMin: talent.expectedSalaryMin,
    expectedCurrency: talent.expectedCurrency,
    expectedSalaryText: formatMaritimeSalary(
      talent.expectedSalaryMin,
      null,
      talent.expectedCurrency,
    ),
    availabilityText: `Sẵn sàng nhập tàu từ ${talent.readyToJoinDate}`,
    summaryText: generateAutoSeafarerBioVi({
      fullName: talent.fullName,
      currentRankCode: talent.rankCode,
      totalSeaMonths: talent.totalSeaMonths,
      certificateGradeVi: talent.certificateGradeVi,
      preferredVesselTypes: talent.preferredVesselTypes,
      englishLevelVi: talent.englishLevelVi,
      homeCityVi: talent.homeCityVi,
    }),
    experiences: [
      {
        id: 'texp-1',
        vesselOrCompany:
          talent.department === 'ENGINE' ? 'MT PACIFIC HORIZON' : 'MV ASIA VANGUARD',
        roleTitle: roleDisplay,
        vesselSpecs: `${vt0?.nameEn ?? vesselType0} • 36,500 DWT • 6,800 kW`,
        periodText: periods[0] ?? '03/2025 - 08/2026',
        monthsServed: recentMonths,
        vesselTypeCode: vesselType0,
        rankCode: talent.rankCode,
        dwt: 36500,
        engineKw: 6800,
        achievementsText: buildRealisticAchievementsBullets(
          talent.department,
          36500,
          vt0?.nameEn ?? vesselType0,
        ),
      },
      {
        id: 'texp-2',
        vesselOrCompany:
          talent.department === 'ENGINE' ? 'MT ORIENT STAR' : 'MV MARITIME GLORY',
        roleTitle: roleDisplay,
        vesselSpecs: `${vt1?.nameEn ?? vesselType1} • 24,000 DWT • 5,400 kW`,
        periodText: periods[1] ?? '08/2023 - 01/2025',
        monthsServed: prevMonths,
        vesselTypeCode: vesselType1,
        rankCode: talent.rankCode,
        dwt: 24000,
        engineKw: 5400,
        achievementsText: buildRealisticAchievementsBullets(
          talent.department,
          24000,
          vt1?.nameEn ?? vesselType1,
        ),
      },
    ],
    certificates: builtCerts.length > 0 ? builtCerts : base.certificates,
    skills: defaultSkillsForTemplate(
      talent.department,
      talent.englishLevelVi,
      talent.preferredVesselTypes,
    ),
  };
}

function detectRankCodeFromText(text: string): string | null {
  const lower = text.toLowerCase();
  const explicitMatchers: Array<{ code: string; patterns: RegExp[] }> = [
    { code: 'MASTER', patterns: [/\bthuyền trưởng\b/i, /\bmaster\b/i, /\bcaptain\b/i] },
    { code: 'CHIEF_OFFICER', patterns: [/\bđại phó\b/i, /\bchief officer\b/i, /\bchief mate\b/i, /\bc\/o\b/i] },
    { code: 'SECOND_OFFICER', patterns: [/\bphó hai\b/i, /\bphó 2\b/i, /\bsecond officer\b/i, /\b2\/o\b/i] },
    { code: 'THIRD_OFFICER', patterns: [/\bphó ba\b/i, /\bphó 3\b/i, /\bthird officer\b/i, /\b3\/o\b/i] },
    { code: 'DPO', patterns: [/\bdpo\b/i, /\bdynamic positioning officer\b/i, /\bđịnh vị động\b/i] },
    { code: 'CHIEF_ENGINEER', patterns: [/\bmáy trưởng\b/i, /\bchief engineer\b/i, /\bc\/e\b/i] },
    { code: 'SECOND_ENGINEER', patterns: [/\bmáy hai\b/i, /\bmáy 2\b/i, /\bsecond engineer\b/i, /\b2\/e\b/i] },
    { code: 'THIRD_ENGINEER', patterns: [/\bmáy ba\b/i, /\bmáy 3\b/i, /\bthird engineer\b/i, /\b3\/e\b/i] },
    { code: 'FOURTH_ENGINEER', patterns: [/\bmáy tư\b/i, /\bmáy 4\b/i, /\bfourth engineer\b/i, /\b4\/e\b/i] },
    { code: 'CARGO_ENGINEER', patterns: [/\bcargo engineer\b/i, /\bgas engineer\b/i, /\bkỹ sư hàng hóa\b/i, /\bkỹ sư khí\b/i] },
    { code: 'REEFER_ENGINEER', patterns: [/\breefer engineer\b/i, /\breeferman\b/i, /\bthợ máy lạnh\b/i, /\bkỹ sư máy lạnh\b/i] },
    { code: 'ETO', patterns: [/\bsĩ quan điện\b/i, /\beto\b/i, /\belectro-technical officer\b/i] },
    { code: 'ETR', patterns: [/\bthợ điện\b/i, /\betr\b/i] },
    { code: 'BOSUN', patterns: [/\bthủy thủ trưởng\b/i, /\bbosun\b/i, /\bboatswain\b/i] },
    { code: 'PUMPMAN', patterns: [/\bpumpman\b/i, /\bthợ bơm\b/i] },
    { code: 'ABLE_SEAMAN', patterns: [/\bthủy thủ có bằng\b/i, /\bable seaman\b/i, /\bthủy thủ ab\b/i, /\bab\b/i] },
    { code: 'ORDINARY_SEAMAN', patterns: [/\bthủy thủ phổ thông\b/i, /\bordinary seaman\b/i, /\bthủy thủ os\b/i] },
    { code: 'FITTER', patterns: [/\bthợ tiện hàn\b/i, /\bthợ cả\b/i, /\bfitter\b/i, /\bwelder\b/i] },
    { code: 'OILER', patterns: [/\bthợ máy trực ca\b/i, /\boiler\b/i, /\bthợ máy\b/i] },
    { code: 'WIPER', patterns: [/\bwiper\b/i, /\bthợ máy tập sự\b/i] },
    { code: 'CHIEF_COOK', patterns: [/\bbếp trưởng\b/i, /\bchief cook\b/i] },
    { code: 'SECOND_COOK', patterns: [/\bcấp dưỡng\b/i, /\bsecond cook\b/i, /\bbếp viên\b/i] },
    { code: 'MESSMAN', patterns: [/\bphục vụ viên\b/i, /\bmessman\b/i, /\bsteward\b/i] },
    { code: 'ELECTRO_CADET', patterns: [/\bthực tập sinh điện\b/i, /\belectro cadet\b/i, /\beto cadet\b/i] },
    { code: 'DECK_CADET', patterns: [/\bthực tập sinh boong\b/i, /\bdeck cadet\b/i, /\bcadet\b/i] },
    { code: 'ENGINE_CADET', patterns: [/\bthực tập sinh máy\b/i, /\bengine cadet\b/i] },
  ];

  for (const item of explicitMatchers) {
    if (item.patterns.some((rx) => rx.test(lower))) {
      return item.code;
    }
  }
  return null;
}

function detectVesselTypeCodeFromLine(line: string): string {
  const l = line.toLowerCase();
  if (/chemical/i.test(l) || /hóa chất/i.test(l)) return 'CHEMICAL_TANKER';
  if (/lpg|lng|khí hóa lỏng/i.test(l)) return 'LPG_LNG_CARRIER';
  if (/tanker|chở dầu|petro/i.test(l)) return 'OIL_TANKER';
  if (/container|teu/i.test(l)) return 'CONTAINER';
  if (/vr-sb|vrsb|pha sông biển/i.test(l)) return 'VRSB_COASTAL';
  if (/offshore|ahts|psv|dầu khí/i.test(l)) return 'OFFSHORE_VESSEL';
  if (/general cargo|bách hóa|tổng hợp/i.test(l)) return 'GENERAL_CARGO';
  if (/tug|lai dắt|sà lan/i.test(l)) return 'TUG_BARGE';
  if (/passenger|cruise|du lịch/i.test(l)) return 'PASSENGER_CRUISE';
  return 'BULK_CARRIER';
}

export function parseRawInformationToCv(
  rawInput: string,
  baseCv: SeafarerCvDocument,
): { updatedCv: SeafarerCvDocument; extractedFieldsVi: string[]; matchedCount: number } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { updatedCv: baseCv, extractedFieldsVi: [], matchedCount: 0 };
  }

  // 1. Hỗ trợ nhập trực tiếp file sao lưu JSON của CrewLink CV
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<SeafarerCvDocument>;
      if (parsed && typeof parsed.fullName === 'string' && Array.isArray(parsed.experiences)) {
        const merged: SeafarerCvDocument = {
          ...baseCv,
          ...parsed,
          id: baseCv.id,
          isDefaultForApply: baseCv.isDefaultForApply,
          updatedAt: new Date().toISOString(),
        };
        return {
          updatedCv: merged,
          extractedFieldsVi: [
            `Đã khôi phục toàn bộ cấu trúc CV JSON của "${merged.fullName}"`,
            `${merged.experiences.length} mục kinh nghiệm • ${merged.certificates.length} chứng chỉ`,
          ],
          matchedCount: 8,
        };
      }
    } catch {
      // Fall through to free-text parsing
    }
  }

  // Làm sạch thẻ HTML/XML nếu người dùng tải file .html/.docx đã giải nén
  const cleanedText = trimmed
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n{2,}/g, '\n');

  const lines = cleanedText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const extractedFieldsVi: string[] = [];
  const next: SeafarerCvDocument = {
    ...baseCv,
    experiences: [...baseCv.experiences],
    certificates: [...baseCv.certificates],
    educations: [...baseCv.educations],
    skills: [...baseCv.skills],
    references: [...baseCv.references],
    updatedAt: new Date().toISOString(),
  };

  // 2. Họ và tên
  const nameMatch = cleanedText.match(
    /(?:họ\s*(?:và)?\s*tên|full\s*name|candidate\s*name|name)\s*[:\-–]\s*([^\n,|;]{2,60})/i,
  );
  if (nameMatch?.[1]) {
    next.fullName = nameMatch[1].trim();
    next.avatarInitialsOrUrl = initialsFromName(next.fullName);
    extractedFieldsVi.push(`Họ và tên: ${next.fullName}`);
  }

  // 3. Email
  const emailMatch = cleanedText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  if (emailMatch?.[0]) {
    next.email = emailMatch[0].toLowerCase();
    extractedFieldsVi.push(`Email: ${next.email}`);
  }

  // 4. Số điện thoại
  const phoneMatch = cleanedText.match(/(?:\+?84|0)(?:[\s.-]?\d){8,10}/);
  if (phoneMatch?.[0]) {
    next.phone = phoneMatch[0].replace(/[\s.-]/g, '');
    extractedFieldsVi.push(`SĐT / Zalo: ${next.phone}`);
  }

  // 5. Ngày sinh / Năm sinh
  const dobLabeled = cleanedText.match(
    /(?:ngày\s*sinh|năm\s*sinh|dob|date\s*of\s*birth|sn)\s*[:\-–]?\s*(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4}|\b19[6-9]\d\b|\b200[0-8]\b)/i,
  );
  if (dobLabeled?.[1]) {
    next.dateOfBirth = dobLabeled[1].trim();
    extractedFieldsVi.push(`Ngày sinh: ${next.dateOfBirth}`);
  }

  // 6. Quê quán / Địa chỉ
  const addrLabeled = cleanedText.match(
    /(?:quê\s*quán|địa\s*chỉ|thường\s*trú|address|location)\s*[:\-–]\s*([^\n|;]{2,70})/i,
  );
  if (addrLabeled?.[1]) {
    next.addressText = addrLabeled[1].trim();
    extractedFieldsVi.push(`Địa chỉ: ${next.addressText}`);
  } else {
    const matchedCity = COMMON_SEAFARER_CITIES_VI.find((city) =>
      cleanedText.toLowerCase().includes(city.toLowerCase()),
    );
    if (matchedCity) {
      next.addressText = `${matchedCity}, Việt Nam`;
      extractedFieldsVi.push(`Khu vực: ${matchedCity}`);
    }
  }

  // 7. Số Sổ thuyền viên & Hộ chiếu
  const sbMatch = cleanedText.match(
    /(?:sổ\s*thuyền\s*viên|sổ\s*tv|seaman\s*book|sirb|sb)\s*[:\-–#]?\s*([A-Z0-9-]{5,24})/i,
  );
  if (sbMatch?.[1]) {
    next.seamanBookNumber = sbMatch[1].trim().toUpperCase();
    extractedFieldsVi.push(`Số Sổ TV: ${next.seamanBookNumber}`);
  }

  const ppMatch = cleanedText.match(
    /(?:hộ\s*chiếu|passport|pp)\s*[:\-–#]?\s*([A-Z0-9-]{6,20})/i,
  );
  if (ppMatch?.[1]) {
    next.passportNumber = ppMatch[1].trim().toUpperCase();
    extractedFieldsVi.push(`Số Hộ chiếu: ${next.passportNumber}`);
  }

  // 8. Chức danh
  const detectedRank = detectRankCodeFromText(cleanedText);
  if (detectedRank) {
    const rankMeta = MARITIME_RANKS.find((r) => r.code === detectedRank);
    next.rankCode = detectedRank;
    next.targetPositionTitle = rankMeta
      ? `${rankMeta.nameVi} / ${rankMeta.nameEn}`
      : detectedRank;
    const isDomestic = /vr-sb|nội địa|triệu|vnđ|vnd/i.test(cleanedText);
    next.certificateGradeText = getRecommendedCertificateGradeVi(
      detectedRank,
      isDomestic ? 'DOMESTIC_VRSB' : 'INTERNATIONAL',
    );
    next.cvTitle = `CV ${rankMeta ? `${rankMeta.nameVi} (${rankMeta.shortCode})` : detectedRank} — ${next.fullName}`;
    extractedFieldsVi.push(
      `Chức danh: ${rankMeta ? `${rankMeta.nameVi} (${rankMeta.shortCode})` : detectedRank}`,
    );
  }

  // 9. Lương mong muốn & Ngày sẵn sàng
  const usdMatch = cleanedText.match(
    /(?:\$\s*(\d[\d,.]{2,6})|(\d[\d,.]{2,6})\s*(?:usd|đô))/i,
  );
  const vndMillionMatch = cleanedText.match(/(\d{1,3}(?:[.,]\d)?)\s*(?:triệu|tr\b)/i);
  if (usdMatch) {
    const rawNum = (usdMatch[1] ?? usdMatch[2] ?? '').replace(/,/g, '');
    const parsedUsd = Math.round(parseFloat(rawNum));
    if (parsedUsd >= 300 && parsedUsd <= 30000) {
      next.expectedCurrency = 'USD';
      next.expectedSalaryMin = parsedUsd;
      next.expectedSalaryText = formatMaritimeSalary(parsedUsd, null, 'USD');
      extractedFieldsVi.push(`Lương kỳ vọng: ${next.expectedSalaryText}`);
    }
  } else if (vndMillionMatch?.[1]) {
    const millions = parseFloat(vndMillionMatch[1].replace(',', '.'));
    if (millions >= 5 && millions <= 250) {
      const vnd = Math.round(millions * 1_000_000);
      next.expectedCurrency = 'VND';
      next.expectedSalaryMin = vnd;
      next.expectedSalaryText = formatMaritimeSalary(vnd, null, 'VND');
      extractedFieldsVi.push(`Lương kỳ vọng: ${next.expectedSalaryText}`);
    }
  }

  const readyMatch = cleanedText.match(
    /(?:sẵn\s*sàng(?:\s*từ)?|ready\s*(?:to\s*join)?(?:\s*date)?)\s*[:\-–]?\s*(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})/i,
  );
  if (readyMatch?.[1]) {
    next.readyToJoinDate = readyMatch[1].trim();
    next.availabilityText = `Sẵn sàng nhập tàu từ ${next.readyToJoinDate}`;
    extractedFieldsVi.push(`Ngày sẵn sàng: ${next.readyToJoinDate}`);
  }

  // 10. Chứng chỉ STCW nhận diện tự động
  const certRules: Array<{ code: string; rx: RegExp }> = [
    { code: 'SEAMAN_BOOK', rx: /sổ\s*thuyền\s*viên|sổ\s*tv|seaman\s*book|sirb/i },
    { code: 'PASSPORT', rx: /hộ\s*chiếu|passport/i },
    { code: 'COC_STCW_OFFICER', rx: /coc|stcw\s*(?:ii\/[12]|iii\/[126])|gcnkncm/i },
    { code: 'COP_STCW_RATING', rx: /cop|stcw\s*(?:ii\/[45]|iii\/[45])|trực\s*ca/i },
    { code: 'COC_DOMESTIC_VRSB', rx: /vr-sb|vrsb|nội\s*địa/i },
    { code: 'STCW_BST', rx: /\bbst\b|an\s*toàn\s*cơ\s*bản|basic\s*safety/i },
    { code: 'STCW_PSCRB', rx: /\bpscrb\b|xuồng\s*cứu\s*sinh/i },
    { code: 'STCW_AFF', rx: /\baff\b|chữa\s*cháy\s*nâng\s*cao|advanced\s*fire/i },
    { code: 'STCW_MFA_MC', rx: /\bmfa\b|sơ\s*cấp\s*cứu|medical\s*care/i },
    { code: 'STCW_SECURITY_SDSD_SSO', rx: /\bsso\b|\bsdsd\b|an\s*ninh\s*tàu/i },
    { code: 'STCW_ECDIS', rx: /\becdis\b|hải\s*đồ\s*điện\s*tử/i },
    { code: 'STCW_GMDSS', rx: /\bgmdss\b|\bgoc\b|vô\s*tuyến/i },
    { code: 'STCW_TANKER_BASIC', rx: /basic\s*tanker|làm\s*quen\s*tàu\s*dầu/i },
    { code: 'STCW_TANKER_ADVANCED', rx: /advanced\s*tanker|nâng\s*cao\s*tàu\s*dầu/i },
    { code: 'MEDICAL_FITNESS_MLC', rx: /\bmlc\b|khám\s*sức\s*khỏe|medical/i },
    { code: 'MARLINS_ENGLISH', rx: /marlins|ces\s*test/i },
  ];

  const parsedCerts: CvCertificateItem[] = [];
  certRules.forEach((rule, idx) => {
    if (rule.rx.test(cleanedText)) {
      const meta = CERTIFICATE_TYPES.find((c) => c.code === rule.code);
      const num =
        rule.code === 'SEAMAN_BOOK' && next.seamanBookNumber
          ? next.seamanBookNumber
          : rule.code === 'PASSPORT' && next.passportNumber
            ? next.passportNumber
            : `${rule.code.replace(/_/g, '-')}-AUTO-${101 + idx}`;
      parsedCerts.push({
        id: `parsed-cert-${Date.now()}-${idx}`,
        certTypeCode: rule.code,
        title: meta?.nameVi ?? rule.code,
        certNumber: num,
        issuer: 'Cục Hàng hải VN / Trung tâm HL STCW',
        expiryText: meta?.hasExpiry === false ? 'Vô thời hạn' : futureIsoFromMonths(30),
      });
    }
  });
  if (parsedCerts.length > 0) {
    next.certificates = parsedCerts;
    extractedFieldsVi.push(`Nhận diện ${parsedCerts.length} chứng chỉ STCW & giấy tờ`);
  }

  // 11. Kinh nghiệm đi biển (dòng có MV / MT / Tàu)
  const expLines = lines.filter((l) => /^[-•*]?\s*(?:mv|mt|m\/v|m\/t|tàu)\s+/i.test(l));
  if (expLines.length > 0) {
    const parsedExps: CvExperienceItem[] = expLines.slice(0, 8).map((line, idx) => {
      const cleanLine = line.replace(/^[-•*]\s*/, '');
      const segments = cleanLine.split(/[|–—]/).map((s) => s.trim());
      const vesselPart = segments[0] ?? cleanLine;
      const dwtMatch = cleanLine.match(/(\d{1,3}(?:[,.]\d{3})+|\d{4,6})\s*dwt/i);
      const monthsMatch = cleanLine.match(/(\d{1,2})\s*(?:tháng|months?)/i);
      const dwt = dwtMatch?.[1] ? parseInt(dwtMatch[1].replace(/[,.]/g, ''), 10) : 18000;
      const months = monthsMatch?.[1] ? parseInt(monthsMatch[1], 10) : 10;
      const vtCode = detectVesselTypeCodeFromLine(cleanLine);
      const vt = VESSEL_TYPES.find((v) => v.code === vtCode);
      const rankMeta = MARITIME_RANKS.find((r) => r.code === next.rankCode);

      return {
        id: `parsed-exp-${Date.now()}-${idx}`,
        vesselOrCompany: vesselPart.toUpperCase(),
        roleTitle: rankMeta ? `${rankMeta.nameVi} (${rankMeta.shortCode})` : next.rankCode,
        vesselSpecs: `${vt?.nameEn ?? vtCode} • ${dwt.toLocaleString()} DWT`,
        periodText: `${months} tháng`,
        monthsServed: months,
        vesselTypeCode: vtCode,
        rankCode: next.rankCode,
        dwt,
        engineKw: 5200,
        achievementsText:
          segments[3] ||
          (segments.length > 1 ? segments.slice(1).join(' • ') : 'Đảm nhiệm trực ca và khai thác tàu an toàn theo chuẩn ISM/PSC.'),
      };
    });
    next.experiences = parsedExps;
    extractedFieldsVi.push(`Bóc tách ${parsedExps.length} chuyến đi biển`);
  }

  // 12. Học vấn
  const eduLines = lines.filter((l) =>
    /(?:đại\s*học|cao\s*đẳng|vimaru|uth|university|academy|college|học\s*vấn|education)/i.test(l),
  );
  if (eduLines.length > 0) {
    const eduRaw = eduLines[0]!.replace(/^(?:học\s*vấn|education)\s*[:\-–]\s*/i, '');
    const yearSpan = eduRaw.match(/(20\d{2}|19\d{2})\s*[-–]\s*(20\d{2}|19\d{2})/)?.[0] ?? 'Đã tốt nghiệp';
    const [schoolPart, majorPart] = eduRaw.split(/\s*[-–|]\s*/);
    next.educations = [
      {
        id: `parsed-edu-${Date.now()}`,
        schoolName: (schoolPart ?? eduRaw).trim(),
        majorTitle: (majorPart ?? 'Chuyên ngành Hàng hải').replace(/\(\d{4}.*?\)/, '').trim(),
        periodText: yearSpan,
        detailsText: 'Tự động bóc tách từ hồ sơ đầu vào — có thể bấm trực tiếp để chỉnh sửa.',
      },
    ];
    extractedFieldsVi.push(`Học vấn: ${(schoolPart ?? eduRaw).trim()}`);
  }

  // 13. Marlins / Kỹ năng
  const marlinsMatch = cleanedText.match(/marlins\s*[:-]?\s*(\d{2,3}\s*%?)/i);
  if (marlinsMatch?.[1]) {
    const existingLangIdx = next.skills.findIndex((s) => /ngoại ngữ|language/i.test(s.categoryLabel));
    const langText = `Tiếng Anh Hàng hải Marlins ${marlinsMatch[1].includes('%') ? marlinsMatch[1] : `${marlinsMatch[1]}%`} • Giao tiếp tốt`;
    if (existingLangIdx >= 0) {
      next.skills[existingLangIdx] = {
        ...next.skills[existingLangIdx]!,
        contentText: langText,
      };
    } else {
      next.skills.unshift({
        id: `parsed-sk-${Date.now()}`,
        categoryLabel: 'Ngoại ngữ',
        contentText: langText,
      });
    }
    extractedFieldsVi.push(`Ngoại ngữ: Marlins ${marlinsMatch[1]}`);
  }

  // 14. Tóm tắt chuyên môn
  const totalMonths = next.experiences.reduce((sum, e) => sum + e.monthsServed, 0);
  const summaryLabeled = cleanedText.match(
    /(?:mục\s*tiêu|giới\s*thiệu|tóm\s*tắt|summary|objective)\s*[:\-–]\s*([^\n]{20,400})/i,
  );
  if (summaryLabeled?.[1]) {
    next.summaryText = summaryLabeled[1].trim();
  } else if (extractedFieldsVi.length > 0) {
    next.summaryText = generateAutoSeafarerBioVi({
      fullName: next.fullName,
      currentRankCode: next.rankCode,
      totalSeaMonths: totalMonths,
      certificateGradeVi: next.certificateGradeText,
      preferredVesselTypes: Array.from(new Set(next.experiences.map((e) => e.vesselTypeCode))),
      englishLevelVi: next.skills[0]?.contentText ?? 'Giao tiếp Hàng hải tốt',
      homeCityVi: next.addressText,
    });
  }

  return {
    updatedCv: next,
    extractedFieldsVi,
    matchedCount: extractedFieldsVi.length,
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderCvDocumentToPrintableHtml(cv: SeafarerCvDocument): string {
  const palette = CV_THEME_PALETTES[cv.themeColor] ?? CV_THEME_PALETTES.CLASSIC_SLATE;
  const labels = CV_SECTION_LABELS[cv.docLanguage] ?? CV_SECTION_LABELS.BILINGUAL;
  const isHidden = (key: CvSectionKey) => cv.hiddenSections.includes(key);
  const hiddenPersonal = cv.hiddenPersonalFields ?? [];
  const isFieldHidden = (key: CvPersonalFieldKey) => hiddenPersonal.includes(key);
  const customPersonalFields = (cv.customPersonalFields ?? []).filter(
    (f) => f.label.trim() && f.value.trim(),
  );
  const customSections = (cv.customSections ?? []).filter(
    (sec) => sec.title.trim() && sec.items.length > 0,
  );

  const builtInMetaItems: Array<{ key: CvPersonalFieldKey; label: string; value: string }> = [
    { key: 'dateOfBirth', label: 'Ngày sinh', value: cv.dateOfBirth },
    { key: 'phone', label: 'Điện thoại', value: cv.phone },
    { key: 'email', label: 'Email', value: cv.email },
    { key: 'addressText', label: 'Địa chỉ', value: cv.addressText },
    { key: 'seamanBookNumber', label: 'Sổ TV', value: cv.seamanBookNumber },
    { key: 'passportNumber', label: 'Hộ chiếu', value: cv.passportNumber },
    { key: 'expectedSalaryText', label: 'Lương kỳ vọng', value: cv.expectedSalaryText },
    { key: 'availabilityText', label: 'Sẵn sàng', value: cv.availabilityText },
  ];

  const activeMetaItems = [
    ...builtInMetaItems.filter((item) => !isFieldHidden(item.key) && item.value.trim().length > 0),
    ...customPersonalFields.map((item) => ({ label: item.label, value: item.value })),
  ];

  const showCertGrade =
    !isFieldHidden('certificateGradeText') && cv.certificateGradeText.trim().length > 0;

  const isHarvard = cv.layoutStyle === 'ats-classic-clean';
  const isMinimal = cv.layoutStyle === 'creative-card-accent';
  const isElegant = cv.layoutStyle === 'topcv-modern-split';
  const useLeftDate = !isHarvard && !isElegant;

  const renderSection = (key: CvSectionKey): string => {
    if (isHidden(key)) return '';
    switch (key) {
      case 'SUMMARY':
        if (!cv.summaryText.trim()) return '';
        return `<section class="cv-sec"><h3>${escapeHtml(labels.SUMMARY)}</h3><p class="pre">${escapeHtml(cv.summaryText)}</p></section>`;
      case 'EXPERIENCE':
        if (cv.experiences.length === 0) return '';
        return `<section class="cv-sec"><h3>${escapeHtml(labels.EXPERIENCE)}</h3>${cv.experiences
          .map((e) =>
            isElegant
              ? `<div class="tl-item"><div class="tl-left"><div class="period">${escapeHtml(e.periodText)}</div><div class="tl-company">${escapeHtml(e.vesselOrCompany)}</div></div><div class="tl-right"><div class="item-title">${escapeHtml(e.roleTitle)}</div><div class="item-specs">${escapeHtml(e.vesselSpecs)}</div><p class="pre">${escapeHtml(e.achievementsText)}</p></div></div>`
              : useLeftDate
                ? `<div class="ld-item"><div class="ld-date">${escapeHtml(e.periodText)}</div><div class="ld-body"><div class="item-title">${escapeHtml(e.vesselOrCompany)}</div><div class="item-sub">${escapeHtml(e.roleTitle)} • ${escapeHtml(e.vesselSpecs)}</div><p class="pre">${escapeHtml(e.achievementsText)}</p></div></div>`
                : `<div class="item"><div class="item-top"><strong>${escapeHtml(e.vesselOrCompany)}</strong><span class="period">${escapeHtml(e.periodText)}</span></div><div class="item-sub">${escapeHtml(e.roleTitle)} — ${escapeHtml(e.vesselSpecs)}</div><p class="pre">${escapeHtml(e.achievementsText)}</p></div>`,
          )
          .join('')}</section>`;
      case 'CERTIFICATES':
        if (cv.certificates.length === 0) return '';
        return `<section class="cv-sec"><h3>${escapeHtml(labels.CERTIFICATES)}</h3><table><thead><tr><th>Chứng chỉ / Certificate</th><th>Số hiệu / No.</th><th>Cơ quan cấp / Issuer</th><th>Hạn / Expiry</th></tr></thead><tbody>${cv.certificates
          .map(
            (c) =>
              `<tr><td><strong>${escapeHtml(c.title)}</strong></td><td>${escapeHtml(c.certNumber)}</td><td>${escapeHtml(c.issuer)}</td><td>${escapeHtml(c.expiryText)}</td></tr>`,
          )
          .join('')}</tbody></table></section>`;
      case 'EDUCATION':
        if (cv.educations.length === 0) return '';
        return `<section class="cv-sec"><h3>${escapeHtml(labels.EDUCATION)}</h3>${cv.educations
          .map((ed) =>
            useLeftDate
              ? `<div class="ld-item"><div class="ld-date">${escapeHtml(ed.periodText)}</div><div class="ld-body"><div class="item-title">${escapeHtml(ed.schoolName)}</div><div class="item-sub">${escapeHtml(ed.majorTitle)}</div><p class="pre">${escapeHtml(ed.detailsText)}</p></div></div>`
              : `<div class="item"><div class="item-top"><strong>${escapeHtml(ed.schoolName)}</strong><span class="period">${escapeHtml(ed.periodText)}</span></div><div class="item-sub">${escapeHtml(ed.majorTitle)}</div><p class="pre">${escapeHtml(ed.detailsText)}</p></div>`,
          )
          .join('')}</section>`;
      case 'SKILLS':
        if (cv.skills.length === 0) return '';
        return `<section class="cv-sec"><h3>${escapeHtml(labels.SKILLS)}</h3><div class="${isMinimal ? 'skills-two-col' : 'skills-list'}">${cv.skills
          .map((sk) =>
            isHarvard
              ? `<div class="harvard-skill"><div class="hs-cat">${escapeHtml(sk.categoryLabel)}</div><div class="hs-val">${escapeHtml(sk.contentText)}</div></div>`
              : `<div class="skill-row"><strong>${escapeHtml(sk.categoryLabel)}:</strong> ${escapeHtml(sk.contentText)}</div>`,
          )
          .join('')}</div></section>`;
      case 'REFERENCES':
        if (cv.references.length === 0) return '';
        return `<section class="cv-sec"><h3>${escapeHtml(labels.REFERENCES)}</h3>${cv.references
          .map(
            (rf) => `<div class="item">
              <strong>${escapeHtml(rf.contactName)}</strong> — ${escapeHtml(rf.roleAndCompany)}<br/>
              <span class="muted">${escapeHtml(rf.contactInfo)}</span>
            </div>`,
          )
          .join('')}</section>`;
      default:
        return '';
    }
  };

  const customSectionsHtml = customSections
    .map(
      (sec) => `<section class="cv-sec"><h3>${escapeHtml(sec.title)}</h3>${sec.items
        .map((it) =>
          useLeftDate
            ? `<div class="ld-item"><div class="ld-date">${escapeHtml(it.periodText)}</div><div class="ld-body"><div class="item-title">${escapeHtml(it.title)}</div>${it.subtitle.trim() ? `<div class="item-sub">${escapeHtml(it.subtitle)}</div>` : ''}${it.descriptionText.trim() ? `<p class="pre">${escapeHtml(it.descriptionText)}</p>` : ''}</div></div>`
            : `<div class="item"><div class="item-top"><strong>${escapeHtml(it.title)}</strong><span class="period">${escapeHtml(it.periodText)}</span></div>${it.subtitle.trim() ? `<div class="item-sub">${escapeHtml(it.subtitle)}</div>` : ''}${it.descriptionText.trim() ? `<p class="pre">${escapeHtml(it.descriptionText)}</p>` : ''}</div>`,
        )
        .join('')}</section>`,
    )
    .join('');

  const portraitHtml = `<div class="portrait ${isMinimal ? 'portrait-circle' : ''}">${escapeHtml(cv.avatarInitialsOrUrl || initialsFromName(cv.fullName))}</div>`;
  const inlineMetaText = activeMetaItems.map((m) => `${m.label}: ${m.value}`).join('  •  ');
  const stackedMetaHtml = activeMetaItems
    .map((m) => `<div class="meta-line"><strong>${escapeHtml(m.label)}:</strong> ${escapeHtml(m.value)}</div>`)
    .join('');

  let bodyHtml = '';
  if (isHarvard) {
    bodyHtml = `<div class="page harvard">
      <header class="harvard-head">
        <h1>${escapeHtml(cv.fullName)}</h1>
        <div class="role">${escapeHtml(cv.targetPositionTitle)}${showCertGrade ? ` • ${escapeHtml(cv.certificateGradeText)}` : ''}</div>
        ${inlineMetaText ? `<div class="harvard-contact">${escapeHtml(inlineMetaText)}</div>` : ''}
      </header>
      ${cv.sectionOrder.map(renderSection).join('')}${customSectionsHtml}
    </div>`;
  } else if (isMinimal) {
    bodyHtml = `<div class="page minimal">
      <header class="minimal-head">
        ${portraitHtml}
        <div class="minimal-head-right">
          <h1>${escapeHtml(cv.fullName)}</h1>
          <div class="role">${escapeHtml(cv.targetPositionTitle)}</div>
          ${showCertGrade ? `<div class="grade">${escapeHtml(cv.certificateGradeText)}</div>` : ''}
          <div class="minimal-meta">${activeMetaItems.map((m) => `<span><strong>${escapeHtml(m.label)}:</strong> ${escapeHtml(m.value)}</span>`).join('')}</div>
        </div>
      </header>
      ${cv.sectionOrder.map(renderSection).join('')}${customSectionsHtml}
    </div>`;
  } else if (isElegant) {
    const restKeys = cv.sectionOrder.filter(
      (k) => k !== 'SUMMARY' && k !== 'EDUCATION' && k !== 'SKILLS',
    );
    bodyHtml = `<div class="page elegant">
      <header class="elegant-head">
        ${portraitHtml}
        <div class="elegant-head-right">
          <h1>${escapeHtml(cv.fullName)}</h1>
          <div class="role">${escapeHtml(cv.targetPositionTitle)}${showCertGrade ? ` — ${escapeHtml(cv.certificateGradeText)}` : ''}</div>
          ${!isHidden('SUMMARY') && cv.summaryText.trim() ? `<p class="pre elegant-summary">${escapeHtml(cv.summaryText)}</p>` : ''}
        </div>
      </header>
      <div class="elegant-band">
        <div class="eb-col"><h4>${escapeHtml(labels.PERSONAL_INFO)}</h4>${stackedMetaHtml}</div>
        ${!isHidden('EDUCATION') && cv.educations.length > 0 ? `<div class="eb-col"><h4>${escapeHtml(labels.EDUCATION)}</h4>${cv.educations.map((ed) => `<div class="eb-item"><strong>${escapeHtml(ed.schoolName)}</strong><div class="muted">${escapeHtml(ed.majorTitle)} (${escapeHtml(ed.periodText)})</div></div>`).join('')}</div>` : ''}
        ${!isHidden('SKILLS') && cv.skills.length > 0 ? `<div class="eb-col"><h4>${escapeHtml(labels.SKILLS)}</h4>${cv.skills.map((sk) => `<div class="eb-item"><strong>${escapeHtml(sk.categoryLabel)}:</strong> ${escapeHtml(sk.contentText)}</div>`).join('')}</div>` : ''}
      </div>
      ${restKeys.map(renderSection).join('')}${customSectionsHtml}
    </div>`;
  } else {
    bodyHtml = `<div class="page standard">
      <header class="std-head">
        ${portraitHtml}
        <div class="std-head-right">
          <h1>${escapeHtml(cv.fullName)}</h1>
          <div class="role">${escapeHtml(cv.targetPositionTitle)}</div>
          ${showCertGrade ? `<div class="grade">${escapeHtml(cv.certificateGradeText)}</div>` : ''}
          <div class="std-meta-grid">${stackedMetaHtml}</div>
        </div>
      </header>
      ${cv.sectionOrder.map(renderSection).join('')}${customSectionsHtml}
    </div>`;
  }

  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(cv.cvTitle)}</title>
<style>
  @page { size: A4; margin: 12mm 14mm; }
  * { box-sizing: border-box; }
  body { font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #1f2937; margin: 0; background: #ffffff; font-size: 11.5px; line-height: 1.5; }
  .page { max-width: 210mm; margin: 0 auto; background: #ffffff; }
  h1 { margin: 0; font-size: 21px; font-weight: 800; color: ${palette.primary}; letter-spacing: 0.1px; }
  .role { font-size: 13px; font-weight: 700; color: #374151; margin-top: 2px; }
  .grade { font-size: 11px; color: #4b5563; margin-top: 2px; }
  .portrait { width: 74px; height: 94px; border-radius: 4px; background: #f3f4f6; border: 1px solid #d1d5db; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 18px; color: #6b7280; flex-shrink: 0; }
  .portrait-circle { width: 68px; height: 68px; border-radius: 50%; }
  .harvard-head { text-align: center; padding-bottom: 10px; border-bottom: 1.5px solid ${palette.primary}; margin-bottom: 14px; }
  .harvard-contact { font-size: 11px; color: #374151; margin-top: 6px; }
  .std-head { display: flex; gap: 16px; align-items: flex-start; padding-bottom: 12px; border-bottom: 1px solid #e5e7eb; margin-bottom: 14px; }
  .std-head-right { flex: 1; }
  .std-meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 14px; margin-top: 8px; }
  .meta-line { font-size: 11px; color: #374151; }
  .minimal-head { display: flex; gap: 14px; align-items: center; padding-bottom: 12px; border-bottom: 1px solid #d1d5db; margin-bottom: 14px; }
  .minimal-head-right { flex: 1; }
  .minimal-meta { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 11px; color: #374151; margin-top: 6px; }
  .elegant-head { display: flex; gap: 16px; align-items: flex-start; margin-bottom: 12px; }
  .elegant-head-right { flex: 1; }
  .elegant-summary { margin-top: 6px; padding-top: 6px; border-top: 1px solid #e5e7eb; font-size: 11.2px; color: #374151; }
  .elegant-band { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 14px; padding: 10px 0 12px; border-top: 1px solid #e5e7eb; border-bottom: 1px solid #e5e7eb; margin-bottom: 14px; }
  .eb-col h4 { margin: 0 0 6px; font-size: 11px; font-weight: 800; color: ${palette.primary}; text-transform: uppercase; letter-spacing: 0.4px; border-bottom: 1.5px solid ${palette.primary}; padding-bottom: 3px; }
  .eb-item { font-size: 11px; margin-bottom: 4px; color: #374151; }
  .cv-sec { margin-bottom: 14px; }
  .cv-sec h3 { margin: 0 0 8px; font-size: 12px; font-weight: 800; color: ${palette.primary}; text-transform: uppercase; letter-spacing: 0.6px; border-bottom: 1.2px solid ${isMinimal ? '#cbd5e1' : palette.primary}; padding-bottom: 4px; ${isMinimal ? 'text-align: center;' : ''} }
  .item { margin-bottom: 10px; }
  .item-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .item-title { font-size: 12px; font-weight: 700; color: #111827; }
  .item-sub { font-size: 11.2px; color: #4b5563; font-weight: 600; margin: 2px 0 3px; }
  .item-specs { font-size: 11px; color: #6b7280; margin-bottom: 3px; }
  .period { font-size: 11px; color: #4b5563; font-weight: 600; white-space: nowrap; }
  .ld-item { display: grid; grid-template-columns: 118px 1fr; gap: 12px; margin-bottom: 10px; }
  .ld-date { font-size: 11px; font-weight: 600; color: #4b5563; padding-top: 1px; }
  .tl-item { display: grid; grid-template-columns: 148px 1fr; gap: 14px; padding-left: 14px; border-left: 1px solid #cbd5e1; position: relative; margin-bottom: 11px; }
  .tl-item::before { content: ""; position: absolute; left: -3.5px; top: 4px; width: 6px; height: 6px; border-radius: 50%; background: ${palette.primary}; }
  .tl-company { font-size: 11.5px; font-weight: 700; color: #111827; margin-top: 2px; }
  .harvard-skill { display: grid; grid-template-columns: 150px 1fr; gap: 10px; margin-bottom: 4px; }
  .hs-cat { font-weight: 700; color: #111827; }
  .skills-two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; }
  .skill-row { margin-bottom: 4px; }
  .muted { color: #6b7280; font-size: 10.8px; }
  p { margin: 2px 0; }
  .pre { white-space: pre-line; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th, td { border-bottom: 1px solid #e5e7eb; padding: 5px 6px; text-align: left; }
  th { font-weight: 700; color: #111827; border-bottom: 1.2px solid #9ca3af; background: #ffffff; }
</style>
</head>
<body>${bodyHtml}</body>
</html>`;
}
