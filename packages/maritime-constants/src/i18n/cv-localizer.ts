import { CERTIFICATE_TYPES } from '../certificates';
import {
  CV_LAYOUT_OPTIONS,
  CV_SECTION_LABELS,
  CV_THEME_PALETTES,
  DEFAULT_CV_SECTION_ORDER,
  type CvDocumentLanguage,
  type CvLayoutCategory,
  type CvLayoutDefinition,
  type CvLayoutOption,
  type CvPersonalFieldDefinition,
  type CvPersonalFieldKey,
  type CvSectionKey,
  type CvThemeColorCode,
  type QuickCustomPersonalFieldPreset,
  type QuickCustomSectionPreset,
  type SeafarerCvDocument,
} from '../cv-builder';
import { formatMaritimeSalary } from '../formatters';
import { MARITIME_RANKS } from '../ranks';
import { getCvUiDictionary } from './cv-ui-dictionary';
import { getCertificateName, getRankName } from './domain-terms';
import { type AppLanguage, getLanguageOption } from './types';

type NonViLanguage = Exclude<AppLanguage, 'vi'>;

type CvHeadingRecord = Record<CvSectionKey | 'PERSONAL_INFO' | 'SALARY_READY', string>;

const EXTRA_CV_SECTION_LABELS: Record<
  NonViLanguage,
  { pure: CvHeadingRecord; bilingual: CvHeadingRecord }
> = {
  en: {
    pure: CV_SECTION_LABELS.EN,
    bilingual: CV_SECTION_LABELS.EN,
  },
  zh: {
    pure: {
      PERSONAL_INFO: '个人信息与船员证件',
      SALARY_READY: '登船意向与期望薪酬',
      SUMMARY: '职业目标与个人简介',
      EXPERIENCE: '海上资历 (SEA SERVICE)',
      CERTIFICATES: '适任证书与 STCW 证照',
      EDUCATION: '海事学历与专业培训',
      SKILLS: '专业技能与海事外语',
      REFERENCES: '证明人与备注',
    },
    bilingual: {
      PERSONAL_INFO: '个人信息 • PERSONAL DETAILS',
      SALARY_READY: '登船意向 • AVAILABILITY',
      SUMMARY: '专业简介 • SUMMARY',
      EXPERIENCE: '海上资历 • SEA SERVICE RECORD',
      CERTIFICATES: 'STCW 证照 • CERTIFICATES',
      EDUCATION: '海事学历 • MARITIME EDUCATION',
      SKILLS: '技能与外语 • SKILLS',
      REFERENCES: '证明人 • REFERENCES',
    },
  },
  ja: {
    pure: {
      PERSONAL_INFO: '個人情報・船員ID',
      SALARY_READY: '乗船希望・給与条件',
      SUMMARY: '職務要約・自己PR',
      EXPERIENCE: '乗船履歴 (SEA SERVICE)',
      CERTIFICATES: '海技免状・STCW証書',
      EDUCATION: '海事学歴・訓練履歴',
      SKILLS: '専門スキル・語学力',
      REFERENCES: '照会先・備考',
    },
    bilingual: {
      PERSONAL_INFO: '個人情報 • PERSONAL DETAILS',
      SALARY_READY: '乗船条件 • AVAILABILITY',
      SUMMARY: '職務要約 • SUMMARY',
      EXPERIENCE: '乗船履歴 • SEA SERVICE RECORD',
      CERTIFICATES: 'STCW証書 • CERTIFICATES',
      EDUCATION: '学歴・訓練 • MARITIME EDUCATION',
      SKILLS: 'スキル・語学 • SKILLS',
      REFERENCES: '照会先 • REFERENCES',
    },
  },
  ko: {
    pure: {
      PERSONAL_INFO: '인적사항 및 선원 ID',
      SALARY_READY: '승선 희망 및 급여 조건',
      SUMMARY: '경력 요약 및 자기소개',
      EXPERIENCE: '승선 경력 (SEA SERVICE)',
      CERTIFICATES: '해기사 면허 및 STCW 증서',
      EDUCATION: '해사 학력 및 교육 이력',
      SKILLS: '전문 기술 및 해사 영어',
      REFERENCES: '추천인 및 비고',
    },
    bilingual: {
      PERSONAL_INFO: '인적사항 • PERSONAL DETAILS',
      SALARY_READY: '승선 조건 • AVAILABILITY',
      SUMMARY: '경력 요약 • SUMMARY',
      EXPERIENCE: '승선 경력 • SEA SERVICE RECORD',
      CERTIFICATES: 'STCW 증서 • CERTIFICATES',
      EDUCATION: '해사 학력 • MARITIME EDUCATION',
      SKILLS: '기술 및 어학 • SKILLS',
      REFERENCES: '추천인 • REFERENCES',
    },
  },
};

export function getLocalizedCvSectionLabels(
  docLanguage: CvDocumentLanguage,
  appLang: AppLanguage,
): CvHeadingRecord {
  if (appLang === 'vi') {
    return CV_SECTION_LABELS[docLanguage] ?? CV_SECTION_LABELS.BILINGUAL;
  }
  if (docLanguage === 'EN') {
    return CV_SECTION_LABELS.EN;
  }
  if (appLang === 'en') {
    return CV_SECTION_LABELS.EN;
  }
  const extraSet = EXTRA_CV_SECTION_LABELS[appLang];
  return docLanguage === 'VI' ? extraSet.pure : extraSet.bilingual;
}

const CV_LAYOUT_CATEGORY_LABELS: Record<CvLayoutCategory, Record<AppLanguage, string>> = {
  ALL: {
    vi: 'Tất cả (9 bố cục)',
    en: 'All (9 layouts)',
    zh: '全部（9 种版式）',
    ja: 'すべて（9レイアウト）',
    ko: '전체 (9종)',
  },
  STARTER_MINIMAL: {
    vi: 'Đơn giản / Ít kinh nghiệm',
    en: 'Simple / Minimal',
    zh: '简约 / 新人精简',
    ja: 'シンプル・未経験',
    ko: '심플 / 신입 간결',
  },
  DOMESTIC_VRSB: {
    vi: 'Tàu Nội địa VR-SB',
    en: 'Coastal VR-SB Fleet',
    zh: '沿海内河 VR-SB',
    ja: '内航・沿岸 VR-SB',
    ko: '내항 연안 VR-SB',
  },
  RATING_CREW: {
    vi: 'Thủy thủ / Thợ máy / Bếp',
    en: 'Ratings & Galley',
    zh: '水手 / 机工 / 厨师',
    ja: '甲板員・機関部員・司厨',
    ko: '갑판수 / 조기수 / 조리',
  },
  INTERNATIONAL_OFFICER: {
    vi: 'Sĩ quan Quốc tế',
    en: 'International Officers',
    zh: '国际远洋高级船员',
    ja: '国際外航士官',
    ko: '국제 외항 사관',
  },
};

export function localizeCvLayoutCategory(catId: CvLayoutCategory, lang: AppLanguage): string {
  return CV_LAYOUT_CATEGORY_LABELS[catId]?.[lang] ?? catId;
}

const PERSONAL_FIELD_DEF_TRANSLATIONS: Record<CvPersonalFieldKey, Record<NonViLanguage, string>> = {
  certificateGradeText: {
    en: 'Certificate Grade (CoC/CoP)',
    zh: '适任证书等级',
    ja: '海技免状区分',
    ko: '해기사 면허 등급',
  },
  phone: { en: 'Phone / WhatsApp', zh: '联系电话', ja: '電話番号', ko: '연락처' },
  email: { en: 'Email', zh: '电子邮箱', ja: 'メール', ko: '이메일' },
  dateOfBirth: { en: 'Date of Birth', zh: '出生日期', ja: '生年月日', ko: '생년월일' },
  addressText: { en: 'Location', zh: '常驻地址', ja: '居住地', ko: '거주지' },
  seamanBookNumber: { en: 'Seaman Book', zh: '海员证号', ja: '船員手帳番号', ko: '선원수첩 번호' },
  passportNumber: { en: 'Passport', zh: '护照号码', ja: 'パスポート番号', ko: '여권 번호' },
  expectedSalaryText: { en: 'Expected Wage', zh: '期望月薪', ja: '希望月給', ko: '희망 급여' },
  availabilityText: { en: 'Availability', zh: '可登船时间', ja: '乗船可能時期', ko: '승선 가능일' },
};

export function localizePersonalFieldDef(
  def: CvPersonalFieldDefinition,
  lang: AppLanguage,
): string {
  if (lang === 'vi') return def.labelVi.split(' (')[0] ?? def.labelVi;
  return PERSONAL_FIELD_DEF_TRANSLATIONS[def.key]?.[lang] ?? def.labelEn;
}

const QUICK_PERSONAL_PRESET_TRANSLATIONS: Record<
  string,
  Record<NonViLanguage, { label: string; sampleValue: string }>
> = {
  'cf-cccd': {
    en: { label: 'National ID', sampleValue: '' },
    zh: { label: '身份证号', sampleValue: '' },
    ja: { label: '身分証番号', sampleValue: '' },
    ko: { label: '신분증 번호', sampleValue: '' },
  },
  'cf-visa': {
    en: { label: 'US C1/D Visa', sampleValue: 'US C1/D valid until 2029' },
    zh: { label: '美国 C1/D 签证', sampleValue: '美国 C1/D 有效期至 2029' },
    ja: { label: '米国 C1/D ビザ', sampleValue: '米国 C1/D（2029年まで有効）' },
    ko: { label: '미국 C1/D 비자', sampleValue: 'US C1/D (2029년까지 유효)' },
  },
  'cf-height-weight': {
    en: { label: 'Height / Weight', sampleValue: '172 cm • 68 kg (Medically Fit)' },
    zh: { label: '身高 / 体重', sampleValue: '172 cm • 68 kg（一类健康）' },
    ja: { label: '身長・体重', sampleValue: '172 cm • 68 kg（健康判定A）' },
    ko: { label: '신장 / 체중', sampleValue: '172 cm • 68 kg (건강 1급)' },
  },
  'cf-airport': {
    en: { label: 'Nearest Airport', sampleValue: 'Cat Bi (HPH) / Noi Bai (HAN)' },
    zh: { label: '最近机场', sampleValue: '海防吉碑 (HPH) / 河内内排 (HAN)' },
    ja: { label: '最寄り空港', sampleValue: 'カットビ (HPH) / ノイバイ (HAN)' },
    ko: { label: '가장 가까운 공항', sampleValue: '깟비 (HPH) / 노이바이 (HAN)' },
  },
  'cf-whatsapp': {
    en: { label: 'WhatsApp / WeChat', sampleValue: '' },
    zh: { label: 'WhatsApp / 微信', sampleValue: '' },
    ja: { label: 'WhatsApp / WeChat', sampleValue: '' },
    ko: { label: 'WhatsApp / 위챗', sampleValue: '' },
  },
  'cf-marlins': {
    en: { label: 'Marlins / CES Score', sampleValue: 'Marlins 82% • CES 78%' },
    zh: { label: 'Marlins / CES 成绩', sampleValue: 'Marlins 82% • CES 78%' },
    ja: { label: 'Marlins / CES スコア', sampleValue: 'Marlins 82% • CES 78%' },
    ko: { label: 'Marlins / CES 점수', sampleValue: 'Marlins 82% • CES 78%' },
  },
};

export function localizeQuickPersonalPreset(
  preset: QuickCustomPersonalFieldPreset,
  lang: AppLanguage,
): { label: string; sampleValue: string } {
  if (lang === 'vi') return { label: preset.label, sampleValue: preset.sampleValue };
  return (
    QUICK_PERSONAL_PRESET_TRANSLATIONS[preset.id]?.[lang] ?? {
      label: preset.label,
      sampleValue: preset.sampleValue,
    }
  );
}

const QUICK_SECTION_PRESET_TRANSLATIONS: Record<
  string,
  Record<NonViLanguage, { shortLabel: string; title: string }>
> = {
  'preset-sec-training': {
    en: { shortLabel: 'Maritime Training & Cadets', title: 'MARITIME TRAINING & SIMULATION' },
    zh: { shortLabel: '海事培训与实操', title: '海事专项培训与实习经历' },
    ja: { shortLabel: '海事訓練・実習', title: '海事専門訓練・実習履歴' },
    ko: { shortLabel: '해사 훈련 및 실습', title: '해사 전문 훈련 및 실습 이력' },
  },
  'preset-sec-visa-health': {
    en: { shortLabel: 'MLC Medical, Vaccines & Visa', title: 'MLC MEDICAL, VACCINATION & SEAFARER VISA' },
    zh: { shortLabel: 'MLC 体检、疫苗与签证', title: 'MLC 健康证明、疫苗与海员签证' },
    ja: { shortLabel: 'MLC健康診断・予防接種・ビザ', title: 'MLC健康記録・予防接種・船員ビザ' },
    ko: { shortLabel: 'MLC 건강·백신 및 비자', title: 'MLC 건강진단, 예방접종 및 선원 비자' },
  },
  'preset-sec-achievements': {
    en: { shortLabel: 'PSC / SIRE Safety Record', title: 'SAFETY ACHIEVEMENTS & PSC / SIRE AUDITS' },
    zh: { shortLabel: 'PSC / SIRE 安全业绩', title: '安全业绩与 PSC / SIRE 迎检记录' },
    ja: { shortLabel: 'PSC / SIRE 安全実績', title: '安全実績・PSC / SIRE 検査評価' },
    ko: { shortLabel: 'PSC / SIRE 안전 성과', title: '안전 성과 및 PSC / SIRE 수검 이력' },
  },
  'preset-sec-blank': {
    en: { shortLabel: 'Custom Section', title: 'ADDITIONAL INFORMATION' },
    zh: { shortLabel: '新建自定义模块', title: '其他补充信息' },
    ja: { shortLabel: 'カスタムセクション', title: 'その他の補足情報' },
    ko: { shortLabel: '새 맞춤 섹션', title: '기타 추가 정보' },
  },
};

export function localizeQuickSectionPreset(
  preset: QuickCustomSectionPreset,
  lang: AppLanguage,
): { shortLabel: string; title: string } {
  if (lang === 'vi') return { shortLabel: preset.shortLabelVi, title: preset.titleVi };
  return (
    QUICK_SECTION_PRESET_TRANSLATIONS[preset.id]?.[lang] ?? {
      shortLabel: preset.shortLabelVi,
      title: preset.titleVi,
    }
  );
}

const CV_LAYOUT_TRANSLATIONS: Record<
  string,
  Record<NonViLanguage, { name: string; shortName: string; subtitle: string; badge: string }>
> = {
  'maritime-executive-header': {
    en: {
      name: 'Standard Clean',
      shortName: 'Standard',
      subtitle: 'Clean 3x4 portrait header with left timeline dates & crisp white A4 structure',
      badge: 'ATS • Simple',
    },
    zh: {
      name: '标准简洁版',
      shortName: '标准简洁',
      subtitle: '标准证件照表头搭配左侧时间轴与白底高清 A4 排版',
      badge: 'ATS • 简洁',
    },
    ja: {
      name: 'スタンダード標準',
      shortName: 'スタンダード',
      subtitle: '証明写真ヘッダーと左日付カラムを備えた読みやすい白紙A4構成',
      badge: 'ATS • シンプル',
    },
    ko: {
      name: '표준 스탠다드',
      shortName: '표준형',
      subtitle: '단정한 증명사진 헤더와 좌측 기간 컬럼의 깔끔한 백지 A4 구성',
      badge: 'ATS • 심플',
    },
  },
  'creative-card-accent': {
    en: {
      name: 'Minimal (Entry / Cadet)',
      shortName: 'Minimal',
      subtitle: 'Centered airy section headings tailored for Cadets, Juniors & Minimal profiles',
      badge: 'Simple • Entry',
    },
    zh: {
      name: '精简标准（新人/实习生）',
      shortName: '精简新人',
      subtitle: '居中极简标题线，专为应届生、实习生与少船历船员优化',
      badge: '简洁 • 精简',
    },
    ja: {
      name: 'ミニマル（未経験・実習生）',
      shortName: 'ミニマル',
      subtitle: '中央見出しラインの軽やかな構成、実習生・若手船員向け',
      badge: 'シンプル • 新卒',
    },
    ko: {
      name: '미니멀 (신입/실습생)',
      shortName: '미니멀',
      subtitle: '가운데 정렬 제목선의 여백감 있는 구성, 신입·실습생 최적화',
      badge: '심플 • 신입',
    },
  },
  'topcv-modern-split': {
    en: {
      name: 'Elegant Editorial',
      shortName: 'Elegant',
      subtitle: 'Pure white editorial layout with 3-column summary band & fine vertical timeline',
      badge: 'Elegant • Modern',
    },
    zh: {
      name: '雅致现代版',
      shortName: '雅致现代',
      subtitle: '纯白纸面三栏摘要带与极细垂直时间轴，现代稳重不花哨',
      badge: '雅致 • 现代',
    },
    ja: {
      name: 'エレガント・モダン',
      shortName: 'エレガント',
      subtitle: '白紙ベースの3列サマリー帯と繊細な縦タイムライン構成',
      badge: '上品 • モダン',
    },
    ko: {
      name: '엘레강스 에디토리얼',
      shortName: '엘레강스',
      subtitle: '순백 지면 3단 요약 밴드와 세련된 세로 타임라인 레이아웃',
      badge: '세련 • 모던',
    },
  },
  'ats-classic-clean': {
    en: {
      name: 'Harvard / ATS International',
      shortName: 'Harvard ATS',
      subtitle: 'Pure monochrome photo-free 1-column standard for global ATS & European owners',
      badge: 'Harvard • ATS',
    },
    zh: {
      name: '哈佛 / 国际标准 ATS',
      shortName: 'Harvard ATS',
      subtitle: '纯黑白无照片单栏排版，专为欧美及国际船东 ATS 系统优化',
      badge: 'Harvard • ATS',
    },
    ja: {
      name: 'ハーバード / 国際 ATS',
      shortName: 'Harvard ATS',
      subtitle: 'モノクロ写真なし1カラム、欧米・国際船主向けATS標準様式',
      badge: 'Harvard • ATS',
    },
    ko: {
      name: '하버드 / 국제 표준 ATS',
      shortName: 'Harvard ATS',
      subtitle: '모노크롬 무사진 1단 구성, 글로벌 선주사 ATS 심사 최적화',
      badge: 'Harvard • ATS',
    },
  },
};

export function localizeCvLayout(
  layout: CvLayoutDefinition,
  lang: AppLanguage,
): { name: string; shortName: string; subtitle: string; badge: string } {
  if (lang === 'vi') {
    return {
      name: layout.nameVi,
      shortName: layout.nameVi.split(' (')[0] ?? layout.nameVi,
      subtitle: layout.subtitleVi,
      badge: layout.badgeVi,
    };
  }
  const t = CV_LAYOUT_TRANSLATIONS[layout.id]?.[lang];
  if (t) return t;
  return {
    name: layout.nameVi,
    shortName: layout.nameVi.split(' (')[0] ?? layout.nameVi,
    subtitle: layout.subtitleVi,
    badge: layout.badgeVi,
  };
}

const CV_THEME_NAME_TRANSLATIONS: Record<CvThemeColorCode, Record<NonViLanguage, string>> = {
  CLASSIC_SLATE: { en: 'Charcoal Black Ink', zh: '经典炭黑墨', ja: 'チャコールブラック', ko: '차콜 블랙 잉크' },
  NAVY_BLUE: { en: 'Deep Maritime Navy', zh: '深海海军蓝', ja: 'ディープネイビー', ko: '딥 마린 네이비' },
  OCEAN_TEAL: { en: 'Graphite Slate', zh: '石墨雅灰', ja: 'グラファイト', ko: '그라파이트 슬레이트' },
  TOPCV_GREEN: { en: 'Deep Forest Ink', zh: '沉稳墨绿', ja: 'ディープフォレスト', ko: '딥 포레스트 잉크' },
  AMBER_RUST: { en: 'Muted Burgundy', zh: '典雅勃艮第', ja: 'バーガンディ', ko: '버건디 잉크' },
};

export function localizeCvThemeName(code: CvThemeColorCode, lang: AppLanguage): string {
  if (lang === 'vi') return CV_THEME_PALETTES[code]?.nameVi ?? code;
  return CV_THEME_NAME_TRANSLATIONS[code]?.[lang] ?? CV_THEME_PALETTES[code]?.nameVi ?? code;
}

export interface LocalizedCvLayoutOptionContent {
  badge: string;
  headline: string;
  shortHeadline: string;
  description: string;
  suitableFor: string;
  includedHighlights: string[];
  trimmedByDefault?: string;
}

const CV_LAYOUT_OPTION_TRANSLATIONS: Record<
  string,
  Record<NonViLanguage, LocalizedCvLayoutOptionContent>
> = {
  'preset-minimal-starter': {
    en: {
      badge: 'Clean & Compact • First-Time Seafarer',
      headline: 'Minimal Starter CV — New / No Sea Service Yet',
      shortHeadline: 'Minimal Starter CV',
      description:
        'Designed for fresh maritime graduates or first-time crew: focuses on Education, Skills, Training & Basic STCW without awkward empty blanks.',
      suitableFor: 'Fresh maritime graduates, first-time seafarers, OS / Wiper / Cadets without ship history',
      includedHighlights: ['Summary', 'Education', 'Basic STCW Certs', 'Training Courses', 'Skills'],
      trimmedByDefault: 'Pre-trimmed: Sea Service, References, Passport & Seaman Book',
    },
    zh: {
      badge: '精简美观 • 零船历新人适用',
      headline: '精简起步简历 — 海事新人 / 暂无船历',
      shortHeadline: '精简起步简历',
      description:
        '专为尚未登船或刚办证件的新人打造：聚焦学历、专业技能、海事培训与基础 STCW 证书，避免版面留白。',
      suitableFor: '海事应届毕业生、首次登船船员、暂无船历的 OS / Wiper / 实习生',
      includedHighlights: ['个人简介', '海事学历', '基础 STCW 证书', '实操培训', '专业技能'],
      trimmedByDefault: '已默认精简：海上资历、证明人、护照与海员证号',
    },
    ja: {
      badge: 'シンプル構成 • 未経験・初乗船向け',
      headline: 'ミニマルスターター履歴書 — 未経験・船歴なし',
      shortHeadline: 'ミニマルスターターCV',
      description:
        '初めて乗船する方や資格準備中の新人向け：学歴・スキル・海事訓練・基礎STCWに焦点を当て、空欄が目立たない洗練された構成。',
      suitableFor: '海事新卒生、初乗船希望者、乗船歴のないOS / Wiper / 実習生',
      includedHighlights: ['自己PR', '海事学歴', '基礎STCW証書', '専門訓練', 'スキル'],
      trimmedByDefault: '初期省略済み：乗船履歴、照会先、パスポート、船員手帳',
    },
    ko: {
      badge: '간결 구성 • 무경력 초보 선원용',
      headline: '미니멀 스타터 이력서 — 신입 / 승선 경력 없음',
      shortHeadline: '미니멀 스타터 CV',
      description:
        '첫 승선 준비자나 신입 선원 전용: 빈 칸 없이 학력, 기술, 해사 훈련 및 기초 STCW 증서를 깔끔하게 부각합니다.',
      suitableFor: '해양대 신입 졸업생, 첫 승선 지원자, 경력 없는 OS / Wiper / 실습생',
      includedHighlights: ['자기소개', '학력', '기초 STCW 증서', '해사 훈련', '전문 기술'],
      trimmedByDefault: '기본 생략됨: 승선 경력, 추천인, 여권 및 선원수첩',
    },
  },
  'preset-card-cadet': {
    en: {
      badge: 'Dynamic • Maritime Cadet',
      headline: 'Maritime Cadet CV (Deck / Engine Cadet)',
      shortHeadline: 'Maritime Cadet CV',
      description:
        'Highlights maritime university education, Marlins score, training vessel stint & 6 basic STCW certs.',
      suitableFor: 'Deck Cadets & Engine Cadets with basic papers & STCW BST',
      includedHighlights: ['Summary', 'Maritime Univ.', 'Training Vessel', '6 Basic Certs', 'Skills'],
      trimmedByDefault: 'Pre-trimmed: References',
    },
    zh: {
      badge: '活力卡片 • 海事实习生',
      headline: '海事实习生简历 (Deck / Engine Cadet)',
      shortHeadline: '海事实习生简历',
      description: '突出海事院校学历、Marlins 成绩、教学实习船经历及 6 项基础 STCW 证书。',
      suitableFor: '已取得基本证件与 STCW BST 安全证书的甲板 / 轮机实习生',
      includedHighlights: ['个人简介', '海事院校', '实习船经历', '6 项基础证书', '技能'],
      trimmedByDefault: '已默认精简：证明人',
    },
    ja: {
      badge: 'カード型 • 海事実習生',
      headline: '海事実習生 CV (Deck / Engine Cadet)',
      shortHeadline: '海事実習生 CV',
      description: '海事大学での学歴、Marlinsスコア、練習船実習および6種の基礎STCW証書を強調。',
      suitableFor: '基礎書類とSTCW BSTを取得済みの航海・機関実習生',
      includedHighlights: ['自己PR', '海事大学学歴', '練習船実績', '基礎証書6件', 'スキル'],
      trimmedByDefault: '初期省略済み：照会先',
    },
    ko: {
      badge: '카드형 • 해사 실습생',
      headline: '해사 실습생 이력서 (Deck / Engine Cadet)',
      shortHeadline: '해사 실습생 CV',
      description: '해양대 학력, Marlins 점수, 실습선 경력 및 6종 기초 STCW 증서를 강조합니다.',
      suitableFor: '기본 서류와 STCW BST를 보유한 항해·기관 실습생',
      includedHighlights: ['자기소개', '해양대 학력', '실습선 경력', '기초 증서 6건', '기술'],
      trimmedByDefault: '기본 생략됨: 추천인',
    },
  },
  'preset-classic-vrsb': {
    en: {
      badge: 'Clean 1-Col • Coastal Fleet',
      headline: 'Domestic & Coastal VR-SB Crew CV',
      shortHeadline: 'Coastal VR-SB Crew CV',
      description:
        'Clear single-column layout for coastal fleets showing National ID, Seaman Book & VR-SB cert (no Passport needed).',
      suitableFor: 'Seafarers on coastal routes, VR-SB vessels, and domestic tugs/barges',
      includedHighlights: ['National ID & SB', 'VR-SB Sea Service', '5 Coastal Docs', 'Education', 'Skills'],
      trimmedByDefault: 'Pre-trimmed: Passport & References',
    },
    zh: {
      badge: '简洁单栏 • 沿海航线',
      headline: '内河沿海与 VR-SB 船员简历',
      shortHeadline: '沿海 VR-SB 船员简历',
      description: '专为沿海船队设计，展示身份证、海员证与 VR-SB 证书（无需护照）。',
      suitableFor: '沿海航线船员、VR-SB 河海直达船与港口拖轮船员',
      includedHighlights: ['身份证与海员证', 'VR-SB 船历', '5 项沿海证件', '学历', '技能'],
      trimmedByDefault: '已默认精简：护照与证明人',
    },
    ja: {
      badge: 'シンプル1列 • 内航・沿岸',
      headline: '内航・沿岸 VR-SB 船員 CV',
      shortHeadline: '内航 VR-SB 船員 CV',
      description: '内航船向けに身分証・船員手帳・VR-SB免状を明快に構成（パスポート不要）。',
      suitableFor: '沿岸航路、VR-SB船、内航タグボート勤務の船員',
      includedHighlights: ['身分証・船員手帳', 'VR-SB乗船歴', '内航書類5件', '学歴', 'スキル'],
      trimmedByDefault: '初期省略済み：パスポート、照会先',
    },
    ko: {
      badge: '간결 1단 • 연안 항로',
      headline: '내항 및 연안 VR-SB 선원 이력서',
      shortHeadline: '연안 VR-SB 선원 CV',
      description: '여권 없이 신분증, 선원수첩, VR-SB 면허 중심으로 깔끔하게 구성한 연안선 양식.',
      suitableFor: '연안 항로 선원, VR-SB 선박 및 예인선 승무 선원',
      includedHighlights: ['신분증·선원수첩', 'VR-SB 경력', '연안 서류 5건', '학력', '기술'],
      trimmedByDefault: '기본 생략됨: 여권 및 추천인',
    },
  },
  'preset-modern-rating': {
    en: {
      badge: 'Clean 2-Column • USD Contracts',
      headline: 'International AB / Bosun & Oiler CV',
      shortHeadline: 'AB / Bosun & Oiler CV',
      description:
        'Highlights STCW II/4-II/5 watchkeeping certs, hands-on deck/engine experience & readiness.',
      suitableFor: 'Able Seamen (AB), Bosuns, Oilers & Fitters on ocean-going vessels',
      includedHighlights: ['Summary', 'Sea Service', '6 STCW Certs', 'Education', 'Skills'],
      trimmedByDefault: 'Pre-trimmed: References',
    },
    zh: {
      badge: '清晰双栏 • 美元远洋薪资',
      headline: '国际水手 AB / 水手长与机工简历',
      shortHeadline: '水手 AB / 机工简历',
      description: '聚焦 STCW 值班证书、实操能力与随时登船状态，适合远洋高薪职位。',
      suitableFor: '远洋船舶高级水手 AB、水手长 Bosun、机工 Oiler 与铜匠 Fitter',
      includedHighlights: ['简介', '海上资历', '6 项 STCW 证书', '学历', '技能'],
      trimmedByDefault: '已默认精简：证明人',
    },
    ja: {
      badge: '見やすい2列 • 米ドル契約',
      headline: '外航甲板員 AB / ボースン・操機手 CV',
      shortHeadline: 'AB / ボースン・操機手 CV',
      description: 'STCW当直資格、現場実務スキル、即乗船可能日をわかりやすく整理。',
      suitableFor: '外航船の甲板員AB、甲板長ボースン、操機手オイラー、フィッター',
      includedHighlights: ['要約', '乗船履歴', 'STCW証書6件', '学歴', 'スキル'],
      trimmedByDefault: '初期省略済み：照会先',
    },
    ko: {
      badge: '깔끔한 2단 • USD 계약',
      headline: '외항 갑판수 AB / 보슨 & 조기수 이력서',
      shortHeadline: 'AB / 보슨·조기수 CV',
      description: 'STCW 당직 증서, 실무 숙련도 및 즉시 승선 가능 일정을 강조한 양식.',
      suitableFor: '외항선 갑판수(AB), 갑판장(Bosun), 조기수(Oiler), 조타/용접공(Fitter)',
      includedHighlights: ['요약', '승선 경력', 'STCW 증서 6건', '학력', '기술'],
      trimmedByDefault: '기본 생략됨: 추천인',
    },
  },
  'preset-card-galley': {
    en: {
      badge: 'Card Accent • MLC 2006',
      headline: 'Chief Cook & Ship Steward (Galley) CV',
      shortHeadline: 'Chief Cook & Galley CV',
      description:
        'Modern card layout spotlighting crew menu planning, provisioning budgets & MLC 2006 hygiene.',
      suitableFor: 'Ship Chief Cooks, Messmen & Stewards on international fleets',
      includedHighlights: ['Summary', 'Galley Record', '5 MLC/BST Certs', 'Education', 'Skills'],
      trimmedByDefault: 'Pre-trimmed: References',
    },
    zh: {
      badge: '卡片风格 • MLC 2006 标准',
      headline: '远洋大厨与服务员 (Galley) 简历',
      shortHeadline: '远洋大厨与服务员简历',
      description: '圆角卡片排版，突出船员膳食搭配、伙食配给管理及 MLC 卫生标准。',
      suitableFor: '远洋船舶大厨 (Chief Cook)、服务员 (Messman / Steward)',
      includedHighlights: ['简介', '厨房资历', '5 项 MLC/BST 证书', '学历', '技能'],
      trimmedByDefault: '已默认精简：证明人',
    },
    ja: {
      badge: 'カード強調 • MLC 2006準拠',
      headline: '司厨長・スチュワード (Galley) CV',
      shortHeadline: '司厨長・Galley CV',
      description: '船員向け献立作成、食料在庫管理、MLC 2006衛生基準を際立たせるデザイン。',
      suitableFor: '船舶司厨長 (Chief Cook)、司厨員 (Messman / Steward)',
      includedHighlights: ['要約', '司厨履歴', 'MLC/BST証書5件', '学歴', 'スキル'],
      trimmedByDefault: '初期省略済み：照会先',
    },
    ko: {
      badge: '카드형 • MLC 2006 준수',
      headline: '조리장 및 조리원 (Galley) 이력서',
      shortHeadline: '조리장·사주부 CV',
      description: '선원 식단 관리, 식자재(Provision) 운영 및 MLC 2006 위생 준수를 강조.',
      suitableFor: '선박 조리장(Chief Cook), 조리원(Messman / Steward)',
      includedHighlights: ['요약', '주방 경력', 'MLC/BST 증서 5건', '학력', '기술'],
      trimmedByDefault: '기본 생략됨: 추천인',
    },
  },
  'preset-topcv-deck': {
    en: {
      badge: '2-Column Pro • Emerald',
      headline: 'International Deck Officer CV (Modern Pro)',
      shortHeadline: 'International Deck Officer CV',
      description:
        'Modern 2-column sheet highlighting CoC II/2, ECDIS, GMDSS & Bulk/Container sea record.',
      suitableFor: 'Masters, Chief Officers, 2/O & 3/O on Bulk, General Cargo & Container vessels',
      includedHighlights: ['Full 6 Sections', '10 STCW II/2 Certs', 'DWT Sea Record', 'Intl Format'],
    },
    zh: {
      badge: '专业双栏 • 翡翠绿',
      headline: '远洋甲板部高级船员简历 (Modern Pro)',
      shortHeadline: '远洋甲板高级船员简历',
      description: '现代双栏布局，突出 CoC II/2、ECDIS、GMDSS 与散货/集装箱船海上资历。',
      suitableFor: '散货、杂货及集装箱船船长、大副、二副、三副',
      includedHighlights: ['完整 6 大模块', '10 项 STCW II/2 证书', 'DWT 船历记录', '双语标准'],
    },
    ja: {
      badge: '2カラムプロ • グリーン',
      headline: '外航甲板部士官 CV (Modern Pro)',
      shortHeadline: '外航甲板士官 CV',
      description: 'CoC II/2・ECDIS・GMDSSおよびバルク/コンテナ船乗船実績を際立たせる2列構成。',
      suitableFor: 'バルク・一般貨物・コンテナ船の船長、一等・二等・三等航海士',
      includedHighlights: ['全6セクション完備', 'STCW II/2 証書10件', 'DWT乗船歴', '国際併記'],
    },
    ko: {
      badge: '2단 프로 • 그린',
      headline: '외항 항해사 이력서 (Modern Pro)',
      shortHeadline: '외항 항해사 CV',
      description: 'CoC II/2, ECDIS, GMDSS 및 벌크·컨테이너 승선 경력을 강조하는 모던 2단 양식.',
      suitableFor: '벌크·일반화물·컨테이너선 선장, 1/O, 2/O, 3/O',
      includedHighlights: ['전체 6개 섹션', 'STCW II/2 증서 10건', 'DWT 승선 경력', '국제 표준'],
    },
  },
  'preset-navy-engine-tanker': {
    en: {
      badge: 'Navy Crewing • International Owners',
      headline: 'Oil / Chemical Tanker Engineer CV (Executive)',
      shortHeadline: 'Tanker Engineer Executive CV',
      description:
        'Commanding Navy header showcasing Tanker endorsements & MAN B&W main engine expertise.',
      suitableFor: 'Chief Engineers, 2/E, 3/E & 4/E on Oil, Chemical & LPG/LNG Tankers',
      includedHighlights: ['Full 6 Sections', 'Adv. Tanker Certs', 'MAN B&W / Framo', 'Executive Header'],
    },
    zh: {
      badge: '海军蓝高管版 • 国际船东',
      headline: '油船 / 化学品船轮机员简历 (Executive)',
      shortHeadline: '油化船轮机员简历',
      description: '深蓝专业页眉，重点呈现油化船高级证书与 MAN B&W 主机维护资历。',
      suitableFor: '油船、化学品船及液化气船轮机长、大管轮、二管轮、三管轮',
      includedHighlights: ['完整 6 大模块', '油化船高级证书', 'MAN B&W / Framo', '双语专业'],
    },
    ja: {
      badge: 'ネイビークルーイング • 国際船主向け',
      headline: 'オイル・ケミカルタンカー機関士 CV (Executive)',
      shortHeadline: 'タンカー機関士 CV',
      description: '濃紺ヘッダーでタンカー特別資格とMAN B&W主機経験を力強くアピール。',
      suitableFor: 'オイル・ケミカル・LPG/LNGタンカーの機関長・一等〜三等機関士',
      includedHighlights: ['全6セクション完備', '上級タンカー資格', 'MAN B&W / Framo', '日英併記'],
    },
    ko: {
      badge: '네이비 크루잉 • 해외 선주사',
      headline: '오일/케미컬 탱커 기관사 이력서 (Executive)',
      shortHeadline: '탱커 기관사 CV',
      description: '신뢰감 있는 네이비 헤더에 탱커 증서와 MAN B&W 주기관 경력을 정리한 양식.',
      suitableFor: '오일·케미컬·LPG/LNG 탱커 기관장, 1/E, 2/E, 3/E',
      includedHighlights: ['전체 6개 섹션', '고급 탱커 증서', 'MAN B&W / Framo', '한영 병기'],
    },
  },
  'preset-ats-eto': {
    en: {
      badge: '1-Column ATS • Global',
      headline: 'Electro-Technical Officer (ETO) International ATS CV',
      shortHeadline: 'ETO International ATS CV',
      description: 'Single-column ATS-optimized CV for global Container & Offshore shipowners.',
      suitableFor: 'ETOs & Electrical Ratings (ETR) applying to international shipowners',
      includedHighlights: ['1-Col ATS', 'STCW III/6 & Reefer/PLC', 'Full English Labels', 'A4 Print Ready'],
    },
    zh: {
      badge: '国际 ATS 单栏 • 全球通用',
      headline: '电子电气员 ETO 国际 ATS 标准简历',
      shortHeadline: '电子电气员 ETO ATS 简历',
      description: '专为国际集装箱与海工船东 ATS 招聘系统优化的单栏简历。',
      suitableFor: '应聘国际船东的电子电气员 (ETO) 与船舶电工 (ETR)',
      includedHighlights: ['单栏 ATS 标准', 'STCW III/6 & 冷箱/PLC', '全英文标题', '易打印 A4'],
    },
    ja: {
      badge: 'ATS 1カラム • 国際標準',
      headline: '電気技師 (ETO) 国際ATS標準CV',
      shortHeadline: '電気技師 ETO ATS CV',
      description: '国際コンテナ船・オフショア船主のATS選考に最適化された1カラム構成。',
      suitableFor: '海外船主へ応募する電気技師 (ETO) および電気部員 (ETR)',
      includedHighlights: ['ATS 1カラム', 'STCW III/6・PLC/リーファー', '英語見出し', 'A4印刷対応'],
    },
    ko: {
      badge: 'ATS 1단 • 글로벌',
      headline: '전기전자사관 (ETO) 국제 ATS 이력서',
      shortHeadline: 'ETO 국제 ATS CV',
      description: '글로벌 컨테이너선 및 오프쇼어 선사의 ATS 심사에 최적화된 1단 양식.',
      suitableFor: '해외 선주사에 지원하는 전기전자사관(ETO) 및 전기부원(ETR)',
      includedHighlights: ['1단 ATS 표준', 'STCW III/6·Reefer/PLC', '영문 헤더', 'A4 인쇄 최적'],
    },
  },
  'preset-exec-deck-intl': {
    en: {
      badge: 'English Manning Form',
      headline: 'Master / Chief Officer International Manning CV',
      shortHeadline: 'Master / C/O Manning CV',
      description:
        'Full English maritime layout tailored for Japanese, Korean, and Singapore shipowners.',
      suitableFor: 'Senior Deck Officers applying directly to Japan, Korea, Singapore & EU owners',
      includedHighlights: ['Executive Header', 'Full 6 Sections', 'English Manning Style', 'PSC/ISM Record'],
    },
    zh: {
      badge: '全英文国际派员标准',
      headline: '船长 / 大副国际船东英文简历',
      shortHeadline: '船长 / 大副国际简历',
      description: '专为日本、韩国及新加坡国际船东打造的全英文专业海事履历版式。',
      suitableFor: '直投日本、韩国、新加坡及欧洲船东的高级甲板船员',
      includedHighlights: ['高管页眉', '完整 6 模块', '国际英文派员格式', 'PSC/ISM 成绩'],
    },
    ja: {
      badge: '国際英語配乗フォーム',
      headline: '船長・一等航海士 国際配乗用英語CV',
      shortHeadline: '船長・一航士 国際英語CV',
      description: '日本・韓国・シンガポール船主向けに最適化されたフル英語海事履歴書。',
      suitableFor: '日本・韓国・シンガポール・欧州船主へ直接応募する上級航海士',
      includedHighlights: ['エグゼクティブヘッダー', '全6項目', '英語配乗標準', 'PSC/ISM実績'],
    },
    ko: {
      badge: '영문 국제 선원관리 양식',
      headline: '선장 / 1등항해사 국제 영문 이력서',
      shortHeadline: '선장·1/O 국제 영문 CV',
      description: '일본·한국·싱가포르 선주사에 맞춘 풀 영문 해사 표준 레이아웃.',
      suitableFor: '일본·한국·싱가포르·유럽 선주사에 직접 지원하는 상급 항해사',
      includedHighlights: ['임원형 헤더', '전체 6개 섹션', '영문 관리사 양식', 'PSC/ISM 성과'],
    },
  },
};

export function localizeCvLayoutOption(
  option: CvLayoutOption,
  lang: AppLanguage,
): LocalizedCvLayoutOptionContent {
  if (lang === 'vi') {
    return {
      badge: option.badgeVi,
      headline: option.headlineVi,
      shortHeadline: option.headlineVi.split(' (')[0] ?? option.headlineVi,
      description: option.descriptionVi,
      suitableFor: option.suitableForVi,
      includedHighlights: [...option.includedHighlightsVi],
      trimmedByDefault: option.trimmedByDefaultVi,
    };
  }
  const t = CV_LAYOUT_OPTION_TRANSLATIONS[option.id]?.[lang];
  if (t) return t;
  return {
    badge: option.badgeVi,
    headline: option.headlineVi,
    shortHeadline: option.headlineVi.split(' (')[0] ?? option.headlineVi,
    description: option.descriptionVi,
    suitableFor: option.suitableForVi,
    includedHighlights: [...option.includedHighlightsVi],
    trimmedByDefault: option.trimmedByDefaultVi,
  };
}


export function localizeExtractedCvFields(fieldsVi: string[], lang: AppLanguage): string[] {
  if (lang === 'vi') return fieldsVi;

  const prefixMap: Record<string, Record<NonViLanguage, string>> = {
    'Họ và tên:': { en: 'Full Name:', zh: '姓名：', ja: '氏名：', ko: '성명:' },
    'SĐT / Zalo:': { en: 'Phone:', zh: '电话：', ja: '電話：', ko: '연락처:' },
    'Ngày sinh:': { en: 'Date of Birth:', zh: '出生日期：', ja: '生年月日：', ko: '생년월일:' },
    'Địa chỉ:': { en: 'Location:', zh: '地址：', ja: '居住地：', ko: '거주지:' },
    'Khu vực:': { en: 'Region:', zh: '地区：', ja: '地域：', ko: '지역:' },
    'Số Sổ TV:': { en: 'Seaman Book:', zh: '海员证号：', ja: '船員手帳番号：', ko: '선원수첩:' },
    'Số Hộ chiếu:': { en: 'Passport:', zh: '护照号：', ja: 'パスポート：', ko: '여권 번호:' },
    'Chức danh:': { en: 'Rank:', zh: '职务：', ja: '職位：', ko: '직책:' },
    'Lương kỳ vọng:': { en: 'Expected Wage:', zh: '期望月薪：', ja: '希望月給：', ko: '희망 급여:' },
    'Ngày sẵn sàng:': { en: 'Ready Date:', zh: '可登船日期：', ja: '乗船可能日：', ko: '승선 가능일:' },
    'Học vấn:': { en: 'Education:', zh: '学历：', ja: '学歴：', ko: '학력:' },
    'Ngoại ngữ:': { en: 'Languages:', zh: '外语：', ja: '語学：', ko: '외국어:' },
  };

  return fieldsVi.map((line) => {
    const certMatch = line.match(/^Nhận diện (\d+) chứng chỉ STCW & giấy tờ$/);
    if (certMatch) {
      const n = certMatch[1];
      const byLang: Record<NonViLanguage, string> = {
        en: `Detected ${n} STCW certificates & documents`,
        zh: `已识别 ${n} 项 STCW 证书与海员证件`,
        ja: `STCW証書・書類 ${n} 件を検出しました`,
        ko: `STCW 증서 및 서류 ${n}건을 인식했습니다`,
      };
      return byLang[lang];
    }

    const expMatch = line.match(/^Bóc tách (\d+) chuyến đi biển$/);
    if (expMatch) {
      const n = expMatch[1];
      const byLang: Record<NonViLanguage, string> = {
        en: `Extracted ${n} sea-service contract(s)`,
        zh: `已提取 ${n} 段海上资历记录`,
        ja: `乗船履歴 ${n} 件を抽出しました`,
        ko: `승선 경력 ${n}건을 추출했습니다`,
      };
      return byLang[lang];
    }

    const jsonRestoreMatch = line.match(/^Đã khôi phục toàn bộ cấu trúc CV JSON của "(.+)"$/);
    if (jsonRestoreMatch) {
      const name = jsonRestoreMatch[1];
      const byLang: Record<NonViLanguage, string> = {
        en: `Restored full JSON CV structure for "${name}"`,
        zh: `已完整恢复“${name}”的 JSON 简历数据`,
        ja: `「${name}」のJSON履歴書データを完全復元しました`,
        ko: `"${name}"의 전체 JSON 이력서 데이터를 복원했습니다`,
      };
      return byLang[lang];
    }

    const jsonCountsMatch = line.match(/^(\d+) mục kinh nghiệm • (\d+) chứng chỉ$/);
    if (jsonCountsMatch) {
      const [, eCount, cCount] = jsonCountsMatch;
      const byLang: Record<NonViLanguage, string> = {
        en: `${eCount} sea contracts • ${cCount} certificates`,
        zh: `${eCount} 段海上资历 • ${cCount} 项证书`,
        ja: `乗船歴 ${eCount} 件 • 証書 ${cCount} 件`,
        ko: `승선 경력 ${eCount}건 • 증서 ${cCount}건`,
      };
      return byLang[lang];
    }

    for (const [viPrefix, translations] of Object.entries(prefixMap)) {
      if (line.startsWith(viPrefix)) {
        const rest = line.slice(viPrefix.length).trim();
        return `${translations[lang]} ${localizeFreeSeafarerText(rest, lang)}`;
      }
    }

    return line;
  });
}

const FREE_TEXT_EXACT_MAP: Record<string, Record<NonViLanguage, string>> = {
  // Masked contact & placeholder tokens
  'Thời gian': { en: 'Period', zh: '时间', ja: '期間', ko: '기간' },
  'Ẩn bảo mật (Hiển thị sau khi Thuyền viên nhận lời mời)': {
    en: 'Protected (Revealed after seafarer accepts invite)',
    zh: '隐私保护（船员接受邀请后显示）',
    ja: '非公開保護（船員が招待を承諾後に表示）',
    ko: '비공개 보호 (선원이 초대를 수락한 후 공개)',
  },
  'Đại học Hàng hải Việt Nam (VIMARU)': {
    en: 'Vietnam Maritime University (VIMARU)',
    zh: '越南海事大学 (VIMARU)',
    ja: 'ベトナム海事大学 (VIMARU)',
    ko: '베트남 해양대학교 (VIMARU)',
  },
  'Đại học Giao thông Vận tải TP.HCM (UTH)': {
    en: 'Ho Chi Minh City University of Transport (UTH)',
    zh: '胡志明市交通运输大学 (UTH)',
    ja: 'ホーチミン市交通運輸大学 (UTH)',
    ko: '호찌민 교통운수대학교 (UTH)',
  },
  'Cao đẳng Hàng hải I': {
    en: 'Maritime College No. 1',
    zh: '第一海事学院',
    ja: '第一海事短期大学',
    ko: '제1해사전문대학',
  },

  // Realistic multi-line education details
  '• Hệ Chính quy — Tốt nghiệp loại Khá (GPA 3.3/4.0).\n• Hoàn thành đầy đủ chương trình huấn luyện Sĩ quan Hàng hải STCW, mô phỏng buồng lái ECDIS / Radar ARPA.': {
    en: '• Full-time Degree — Graduated with Good Honors (GPA 3.3/4.0).\n• Completed full STCW Navigation Officer curriculum and ECDIS / Radar ARPA bridge simulator training.',
    zh: '• 全日制本科 — 良好成绩毕业 (GPA 3.3/4.0)。\n• 完成全部 STCW 航海高级船员培训及 ECDIS / Radar ARPA 驾驶台模拟器课程。',
    ja: '• 正規課程 — 優良成績にて卒業 (GPA 3.3/4.0)。\n• STCW航海士養成課程およびECDIS / Radar ARPA船橋シミュレーター訓練を修了。',
    ko: '• 정규 학사 과정 — 우수 성적 졸업 (GPA 3.3/4.0).\n• STCW 항해사 교육 과정 및 ECDIS / Radar ARPA 선교 시뮬레이터 훈련 수료.',
  },
  '• Hệ Chính quy — Tốt nghiệp loại Khá (GPA 3.2/4.0).\n• Hoàn thành chương trình đào tạo Sĩ quan Máy chuẩn STCW 78/2010 và thực hành vận hành động cơ Diesel tàu biển.': {
    en: '• Full-time Degree — Graduated with Good Honors (GPA 3.2/4.0).\n• Completed STCW 78/2010 Marine Engineer Officer program and marine diesel propulsion hands-on training.',
    zh: '• 全日制本科 — 良好成绩毕业 (GPA 3.2/4.0)。\n• 完成 STCW 78/2010 轮机员培训及船用柴油机实操训练。',
    ja: '• 正規課程 — 優良成績にて卒業 (GPA 3.2/4.0)。\n• STCW 78/2010機関士養成課程および舶用ディーゼル機関実習を修了。',
    ko: '• 정규 학사 과정 — 우수 성적 졸업 (GPA 3.2/4.0).\n• STCW 78/2010 기관사 교육 과정 및 선박용 디젤 기관 운전 실습 수료.',
  },
  '• Hệ Chính quy — Tốt nghiệp loại Giỏi (GPA 3.45/4.0).\n• Chuyên sâu hệ thống điện tàu biển, PLC buồng máy UMS, máy phát đồng bộ và kỹ thuật container lạnh.': {
    en: '• Full-time Degree — Graduated with Distinction (GPA 3.45/4.0).\n• Specialized in marine power systems, UMS engine-room PLC, synchronous generators, and reefer container engineering.',
    zh: '• 全日制本科 — 优秀成绩毕业 (GPA 3.45/4.0)。\n• 专攻船舶电力系统、UMS 机舱 PLC、同步发电机及冷藏箱电气技术。',
    ja: '• 正規課程 — 最優秀成績にて卒業 (GPA 3.45/4.0)。\n• 船舶電気系統・UMS機関室PLC・同期発電機・リーファーコンテナ技術を専攻。',
    ko: '• 정규 학사 과정 — 최우수 성적 졸업 (GPA 3.45/4.0).\n• 선박 전력 시스템, UMS 기관실 PLC, 동기 발전기 및 냉동 컨테이너 기술 전공.',
  },
  '• Xếp loại: Giỏi — Chứng chỉ Bếp trưởng tàu biển chuẩn MLC 2006.\n• Đào tạo quản lý định mức thực phẩm (Provision), kho đông lạnh và tiêu chuẩn vệ sinh Galley/Messroom.': {
    en: '• Distinction — MLC 2006 Ship’s Chief Cook Certificate.\n• Trained in shipboard provision budgeting, cold-storage inventory, and Galley/Messroom food hygiene standards.',
    zh: '• 优秀等级 — MLC 2006 船上大厨适任证书。\n• 系统培训伙食配额 (Provision) 管理、冷库管理及厨房/餐厅卫生标准。',
    ja: '• 優秀修了 — MLC 2006準拠 司厨長資格取得。\n• 食糧管理 (Provision)・冷凍庫管理およびギャレー/メスルーム衛生基準を修了。',
    ko: '• 최우수 수료 — MLC 2006 선박 조리장 자격증 취득.\n• 선식 예산(Provision) 관리, 냉동 창고 관리 및 조리실·식당 위생 기준 교육 수료.',
  },

  // Realistic multi-line galley achievements
  '• Xây dựng thực đơn dinh dưỡng đa dạng món Việt & Á-Âu phục vụ 20–24 thuyền viên đúng khung giờ trực ca.\n• Lập dự trù thực phẩm (Provision), kiểm soát tồn kho lạnh chặt chẽ trong hạn mức victualling của chủ tàu.\n• Duy trì tiêu chuẩn vệ sinh an toàn thực phẩm MLC 2006 khu vực Galley & Messroom, đạt đánh giá tốt qua các đợt thanh tra PSC.': {
    en: '• Planned nutritious Vietnamese, Asian & Western menus for 20–24 crew aligned with watchkeeping shifts.\n• Managed provision requisitions and cold-store stock strictly within shipowner victualling budgets.\n• Maintained MLC 2006 food safety & hygiene across Galley and Messroom with clean PSC inspections.',
    zh: '• 为 20–24 名船员制定营养均衡的越南及亚欧美餐食谱，精准配合值班时段。\n• 编制伙食申请单 (Provision)，在船东伙食预算内严格控制冷库库存。\n• 严格保持厨房与餐厅 MLC 2006 食品卫生标准，顺利通过各次 PSC 检查。',
    ja: '• 20〜24名の乗組員向けに当直シフトに合わせたベトナム・アジア・洋食の栄養メニューを作成。\n• 食糧発注 (Provision) と冷凍庫在庫を船主予算内で厳格に管理。\n• ギャレーおよびメスルームのMLC 2006食品衛生基準を維持し、PSC検査で高評価を獲得。',
    ko: '• 당직 교대 시간에 맞춰 20–24명의 선원을 위한 베트남·아시아·서양식 균형 식단 구성.\n• 선주 식비 예산 내에서 선식 발주(Provision) 및 냉동·냉장 재고를 철저히 관리.\n• 조리실 및 식당의 MLC 2006 식품 위생 기준을 유지하여 PSC 점검 우수 평가 획득.',
  },

  // Cities & status tokens
  'Hải Phòng': { en: 'Hai Phong', zh: '海防', ja: 'ハイフォン', ko: '하이퐁' },
  'Hải Phòng, Việt Nam': {
    en: 'Hai Phong, Vietnam',
    zh: '越南海防',
    ja: 'ハイフォン（ベトナム）',
    ko: '베트남 하이퐁',
  },
  'Quảng Ninh': { en: 'Quang Ninh', zh: '广宁', ja: 'クアンニン', ko: '꽝닌' },
  'Thái Bình': { en: 'Thai Binh', zh: '太平', ja: 'タイビン', ko: '타이빈' },
  'Nam Định': { en: 'Nam Dinh', zh: '南定', ja: 'ナムディン', ko: '남딘' },
  'Thanh Hóa': { en: 'Thanh Hoa', zh: '清化', ja: 'タインホア', ko: '타인호아' },
  'Nghệ An': { en: 'Nghe An', zh: '义安', ja: 'ゲアン', ko: '응에안' },
  'Đà Nẵng': { en: 'Da Nang', zh: '岘港', ja: 'ダナン', ko: '다낭' },
  'TP. Hồ Chí Minh': { en: 'Ho Chi Minh City', zh: '胡志明市', ja: 'ホーチミン市', ko: '호찌민시' },
  'Bà Rịa - Vũng Tàu': {
    en: 'Ba Ria - Vung Tau',
    zh: '巴地头顿',
    ja: 'バリア・ブンタウ',
    ko: '바리아붕따우',
  },
  'Cần Thơ': { en: 'Can Tho', zh: '芹苴', ja: 'カントー', ko: '껀터' },
  'Vô thời hạn': { en: 'Permanent', zh: '长期有效', ja: '無期限', ko: '무기한' },
  'Đã tốt nghiệp': { en: 'Graduated', zh: '已毕业', ja: '卒業済み', ko: '졸업' },
  'Còn hiệu lực': { en: 'Valid', zh: '有效', ja: '有効', ko: '유효' },

  // Custom personal field labels & sample values
  'Số CCCD': { en: 'National ID', zh: '身份证号', ja: '身分証番号', ko: '신분증 번호' },
  'Visa Mỹ C1/D': { en: 'US C1/D Visa', zh: '美国 C1/D 签证', ja: '米国 C1/D ビザ', ko: '미국 C1/D 비자' },
  'US C1/D còn hạn đến 2029': {
    en: 'US C1/D valid until 2029',
    zh: '美国 C1/D 有效期至 2029',
    ja: '米国 C1/D（2029年まで有効）',
    ko: 'US C1/D (2029년까지 유효)',
  },
  'Chiều cao / Cân nặng': { en: 'Height / Weight', zh: '身高 / 体重', ja: '身長・体重', ko: '신장 / 체중' },
  '1m72 • 68 kg (Sức khỏe Loại 1)': {
    en: '172 cm • 68 kg (Medically Fit)',
    zh: '172 cm • 68 kg（一类健康）',
    ja: '172 cm • 68 kg（健康判定A）',
    ko: '172 cm • 68 kg (건강 1급)',
  },
  'Sân bay gần nhất': { en: 'Nearest Airport', zh: '最近机场', ja: '最寄り空港', ko: '가장 가까운 공항' },
  'Cát Bi (HPH) / Nội Bài (HAN)': {
    en: 'Cat Bi (HPH) / Noi Bai (HAN)',
    zh: '海防吉碑 (HPH) / 河内内排 (HAN)',
    ja: 'カットビ (HPH) / ノイバイ (HAN)',
    ko: '깟비 (HPH) / 노이바이 (HAN)',
  },
  'Điểm Marlins / CES': { en: 'Marlins / CES Score', zh: 'Marlins / CES 成绩', ja: 'Marlins / CES スコア', ko: 'Marlins / CES 점수' },

  // Custom section preset titles & items
  'KHÓA HUẤN LUYỆN & THỰC TẬP HÀNG HẢI': {
    en: 'MARITIME TRAINING & SIMULATION',
    zh: '海事专项培训与实习经历',
    ja: '海事専門訓練・実習履歴',
    ko: '해사 전문 훈련 및 실습 이력',
  },
  'Thực hành Mô phỏng Buồng lái / Buồng máy & An toàn STCW': {
    en: 'Bridge / Engine Simulator Practice & STCW Safety Drills',
    zh: '驾驶台 / 机舱模拟器实操与 STCW 安全演练',
    ja: '船橋・機関シミュレータ実習およびSTCW安全訓練',
    ko: '선교·기관 시뮬레이터 실습 및 STCW 안전 훈련',
  },
  'Trung tâm Huấn luyện Hàng hải VIMARU / UTH': {
    en: 'VIMARU / UTH Maritime Training Center',
    zh: 'VIMARU / UTH 海事培训中心',
    ja: 'VIMARU / UTH 海事訓練センター',
    ko: 'VIMARU / UTH 해사교육센터',
  },
  'Hoàn thành thực hành thiết bị cứu sinh, chữa cháy, trực ca mô phỏng và ghi chép sổ nhật ký thực tập chuẩn STCW.':
    {
      en: 'Completed lifesaving, firefighting, simulator watchkeeping, and STCW Cadet Training Record Book exercises.',
      zh: '完成救生设备、消防灭火、模拟值班及符合 STCW 标准的实习记录簿训练。',
      ja: '救命設備・消火訓練・シミュレータ当直およびSTCW実習記録簿の訓練を修了。',
      ko: '구명설비, 소화 훈련, 시뮬레이터 당직 및 STCW 승선실습기록부 훈련 수료.',
    },
  'HỒ SƠ Y TẾ MLC, TIÊM CHỦNG & VISA ĐI BIỂN': {
    en: 'MLC MEDICAL, VACCINATION & SEAFARER VISA',
    zh: 'MLC 健康证明、疫苗与海员签证',
    ja: 'MLC健康記録・予防接種・船員ビザ',
    ko: 'MLC 건강진단, 예방접종 및 선원 비자',
  },
  'Tiêm chủng Quốc tế & Visa Thuyền viên': {
    en: 'International Vaccination & Seafarer Visa',
    zh: '国际疫苗接种与海员签证',
    ja: '国際予防接種・船員ビザ',
    ko: '국제 예방접종 및 선원 비자',
  },
  'Sổ vàng Yellow Fever • Khám sức khỏe MLC 2006 • Visa C1/D': {
    en: 'Yellow Fever Booklet • MLC 2006 Medical • US C1/D Visa',
    zh: '黄热病疫苗本 • MLC 2006 体检 • 美国 C1/D 签证',
    ja: 'イエローカード（黄熱病）• MLC 2006健康診断 • C1/Dビザ',
    ko: '황열병 예방접종 증명서 • MLC 2006 건강진단 • C1/D 비자',
  },
  'Đủ điều kiện sức khỏe đi biển không hạn chế (Fit for Sea Service), không tiền sử bệnh lý tim mạch/huyết áp, sẵn sàng xuất cảnh.':
    {
      en: 'Unrestricted Fit for Sea Service medical clearance, no cardiovascular/blood-pressure history, ready for immediate overseas deployment.',
      zh: '符合无限制适任航海健康标准 (Fit for Sea Service)，无心血管或血压病史，可随时出境登船。',
      ja: '制限なしの乗船適性（Fit for Sea Service）認定済み。心疾患・血圧既往歴なく即時出国可能。',
      ko: '제한 없는 승선 적합(Fit for Sea Service) 판정, 심혈관·혈압 병력 없음, 즉시 출국 가능.',
    },
  'THÀNH TÍCH AN TOÀN & ĐÁNH GIÁ PSC / SIRE': {
    en: 'SAFETY ACHIEVEMENTS & PSC / SIRE AUDITS',
    zh: '安全业绩与 PSC / SIRE 迎检记录',
    ja: '安全実績・PSC / SIRE 検査評価',
    ko: '안전 성과 및 PSC / SIRE 수검 이력',
  },
  'Kiểm tra PSC / SIRE 2.0 đạt 0 khiếm khuyết (Zero Deficiency)': {
    en: 'Zero-Deficiency PSC / SIRE 2.0 Inspections',
    zh: 'PSC / SIRE 2.0 检查零缺陷通过',
    ja: 'PSC / SIRE 2.0 検査 無指摘（Zero Deficiency）達成',
    ko: 'PSC / SIRE 2.0 수검 무결점(Zero Deficiency) 통과',
  },
  'Cảng Tokyo MOU & Paris MOU': {
    en: 'Tokyo MOU & Paris MOU Ports',
    zh: '东京备忘录与巴黎备忘录港口',
    ja: '東京MOU・パリMOU対象港',
    ko: '도쿄 MOU 및 파리 MOU 항만',
  },
  'Trực tiếp chuẩn bị hồ sơ an toàn, diễn tập cứu sinh/chữa cháy và được Thuyền trưởng đánh giá Xuất sắc cuối hợp đồng.':
    {
      en: 'Directly prepared safety documentation, led LSA/FFA drills, and received an Excellent end-of-contract Master appraisal.',
      zh: '直接筹备安全体系文档与救生消防演习，并在合同期满获船长优秀评定。',
      ja: '安全書類の準備と救命・消火訓練を主導し、契約終了時に船長から最優秀評価を獲得。',
      ko: '안전 문서 준비 및 구명·소화 훈련을 주도하고 계약 종료 시 선장 최우수 평가를 획득.',
    },
  'THÔNG TIN BỔ SUNG KHÁC': {
    en: 'ADDITIONAL INFORMATION',
    zh: '其他补充信息',
    ja: 'その他の補足情報',
    ko: '기타 추가 정보',
  },
  'Tiêu đề nội dung bổ sung (bấm để sửa)': {
    en: 'Additional Entry Title (tap to edit)',
    zh: '补充条目标题（点击编辑）',
    ja: '補足項目タイトル（タップして編集）',
    ko: '추가 항목 제목 (클릭하여 수정)',
  },
  'Đơn vị / Ghi chú ngắn': {
    en: 'Organization / Short Note',
    zh: '机构 / 简注',
    ja: '機関・補足メモ',
    ko: '기관 / 간단 메모',
  },
  'Nhập chi tiết kỹ năng mềm, kinh nghiệm trên bờ, chứng chỉ nghề hàn/điện hoặc ghi chú gửi Nhà tuyển dụng...':
    {
      en: 'Enter soft skills, shore experience, welding/electrical trade certificates, or notes for shipowners...',
      zh: '输入软技能、岸基经历、焊工/电工职业证书或给船东的补充说明...',
      ja: 'ソフトスキル、陸上経験、溶接/電気資格、または船主への補足事項を入力...',
      ko: '소프트 스킬, 육상 경력, 용접/전기 자격증 또는 선주사 전달 메모를 입력하세요...',
    },

  // English proficiency presets
  'Marlins >= 85% • Thuyền bộ đa quốc tịch': {
    en: 'Marlins >= 85% • Mixed Multi-Nationality Crew',
    zh: 'Marlins >= 85% • 适配多国籍混派船员',
    ja: 'Marlins 85%以上 • 多国籍混乗対応',
    ko: 'Marlins 85% 이상 • 다국적 혼승 가능',
  },
  'Marlins >= 75% • Giao tiếp Hàng hải & PSC tốt': {
    en: 'Marlins >= 75% • Fluent Maritime English & PSC',
    zh: 'Marlins >= 75% • 海事英语与 PSC 沟通流利',
    ja: 'Marlins 75%以上 • 海事英語・PSC対応良好',
    ko: 'Marlins 75% 이상 • 해사 영어 및 PSC 소통 우수',
  },
  'Giao tiếp tiếng Anh cơ bản & khẩu lệnh tàu': {
    en: 'Basic Maritime English & Standard Helm/Engine Orders',
    zh: '基础海事英语与船上标准口令沟通',
    ja: '基礎海事英語・標準操舵/機関号令対応',
    ko: '기초 해사 영어 및 선박 표준 명령 소통',
  },
  'Tiếng Việt (Chuyên tuyến Nội địa / VR-SB)': {
    en: 'Vietnamese (Domestic / VR-SB Coastal Routes)',
    zh: '越南语（国内沿海 / VR-SB 航线专用）',
    ja: 'ベトナム語（内航・VR-SB沿岸航路向け）',
    ko: '베트남어 (내항 / VR-SB 연안 항로)',
  },

  // Issuing authorities
  'Chi cục Hàng hải Hải Phòng': {
    en: 'Maritime Administration of Hai Phong',
    zh: '海防海事分局',
    ja: 'ハイフォン海事支局',
    ko: '하이퐁 해사청',
  },
  'Chi cục Hàng hải Vũng Tàu': {
    en: 'Maritime Administration of Vung Tau',
    zh: '头顿海事分局',
    ja: 'ブンタウ海事支局',
    ko: '붕따우 해사청',
  },
  'Chi cục Hàng hải TP.HCM': {
    en: 'Maritime Administration of Ho Chi Minh City',
    zh: '胡志明市海事分局',
    ja: 'ホーチミン海事支局',
    ko: '호찌민 해사청',
  },
  'Cục Hàng hải Việt Nam (VINAMARINE)': {
    en: 'Vietnam Maritime Administration (VINAMARINE)',
    zh: '越南海事局 (VINAMARINE)',
    ja: 'ベトナム海事局 (VINAMARINE)',
    ko: '베트남 해사청 (VINAMARINE)',
  },
  'Cục Hàng hải VN / Trung tâm HL STCW': {
    en: 'VINAMARINE / Approved STCW Training Center',
    zh: '越南海事局 / 授权 STCW 培训中心',
    ja: 'ベトナム海事局 / STCW認定訓練センター',
    ko: '베트남 해사청 / STCW 인증 교육원',
  },
  'ĐH Hàng hải Việt Nam (VIMARU)': {
    en: 'Vietnam Maritime University (VIMARU)',
    zh: '越南海事大学 (VIMARU)',
    ja: 'ベトナム海事大学 (VIMARU)',
    ko: '베트남 해양대학교 (VIMARU)',
  },
  'ĐH Giao thông Vận tải TP.HCM (UTH)': {
    en: 'Ho Chi Minh City University of Transport (UTH)',
    zh: '胡志明市交通运输大学 (UTH)',
    ja: 'ホーチミン交通運輸大学 (UTH)',
    ko: '호찌민 교통운수대학교 (UTH)',
  },
  'Trung tâm Huấn luyện Hàng hải': {
    en: 'Approved Maritime Training Center',
    zh: '海事专业培训中心',
    ja: '海事訓練センター',
    ko: '해사 전문 교육센터',
  },
  'Cục Tần số / Cục Hàng hải VN': {
    en: 'Radio Frequency Authority / VINAMARINE',
    zh: '无线电频率管理局 / 越南海事局',
    ja: '電波管理局・ベトナム海事局',
    ko: '전파관리청 / 베트남 해사청',
  },
  'Cục Quản lý Xuất nhập cảnh': {
    en: 'Immigration Department',
    zh: '出入境管理局',
    ja: '出入国管理局',
    ko: '출입국관리국',
  },
  'Viện Y học Biển Việt Nam': {
    en: 'Vietnam National Institute of Maritime Medicine',
    zh: '越南海洋医学研究院',
    ja: 'ベトナム海洋医学研究所',
    ko: '베트남 해양의학연구원',
  },
  'Bệnh viện Giao thông Vận tải': {
    en: 'Transport General Hospital (MLC Approved)',
    zh: '交通运输总医院 (MLC 认证)',
    ja: '交通運輸病院 (MLC認定)',
    ko: '교통운수병원 (MLC 지정)',
  },
  'Cục CSQLHC về TTXH': {
    en: 'National Population & ID Authority',
    zh: '国家户籍身份证管理机关',
    ja: '国家身分証明管理局',
    ko: '국가 신분증 관리국',
  },
  'Cục Đường thủy Nội địa / Hàng hải VN': {
    en: 'Inland Waterways & Maritime Administration',
    zh: '内河航道与海事管理局',
    ja: '内陸水路・海事管理局',
    ko: '내륙수로 및 해사청',
  },

  // Seeded & template bios
  'Đại phó có kinh nghiệm đi biển trên đội tàu Bulk Carrier & General Cargo tuyến quốc tế, thành thạo lập Stowage Plan, ECDIS và phối hợp kiểm tra PSC/ISM.':
    {
      en: 'Experienced Chief Officer on international Bulk Carrier & General Cargo vessels, proficient in Stowage Planning, stability calculations, ECDIS navigation, and zero-deficiency PSC/ISM inspections.',
      zh: '资深远洋大副，具备散货船与杂货船国际航线实操经验，精通积载图编制、稳性计算、ECDIS 电子海图导航及 PSC/ISM 检查应对。',
      ja: '外航バルクキャリア・一般貨物船で豊富な経験を持つ一等航海士。積付計画（Stowage Plan）、ECDIS運用、PSC/ISM検査対応に精通。',
      ko: '외항 벌크선 및 일반화물선 승선 경력을 보유한 1등항해사로 적재 계획(Stowage Plan), ECDIS 운용 및 PSC/ISM 수검 대응에 능숙합니다.',
    },
  'Sĩ quan Boong có kinh nghiệm vận hành tàu hàng rời & tổng hợp tuyến quốc tế, thành thạo lập Stowage Plan, kiểm tra ổn định, khai thác ECDIS và tiếp đoàn kiểm tra PSC/ISM không lỗi.':
    {
      en: 'Deck Officer experienced in international Bulk Carrier & General Cargo operations, proficient in Stowage Planning, stability checks, ECDIS navigation, and zero-deficiency PSC/ISM audits.',
      zh: '甲板部高级船员，熟悉远洋散货及杂货船营运，精通配载计划、稳性核验、ECDIS 操控以及零缺陷通过 PSC/ISM 审核。',
      ja: '外航バルク・一般貨物船の運航実績を持つ甲板部士官。積付計画・復原性確認・ECDIS運用および無指摘PSC/ISM検査に対応。',
      ko: '외항 벌크선·일반화물선 운항 경력을 갖춘 항해사로 적재 계획, 복원성 검토, ECDIS 운용 및 무결점 PSC/ISM 수검 역량을 보유했습니다.',
    },
  'Sĩ quan Máy có kinh nghiệm quản lý buồng máy tàu Dầu/Hóa chất và Bulk Carrier, am hiểu động cơ 2 kỳ MAN B&W điều khiển điện tử, hệ thống bơm hàng Framo, bảo dưỡng PMS và kiểm tra SIRE 2.0/CDI.':
    {
      en: 'Marine Engineer experienced in Oil/Chemical Tanker & Bulk Carrier engine room management, skilled in electronically controlled MAN B&W 2-stroke engines, Framo cargo pumps, PMS maintenance, and SIRE 2.0/CDI vetting.',
      zh: '资深轮机员，具备油船/化学品船及散货船机舱管理经验，精通 MAN B&W 电控二冲程主机、Framo 货泵、PMS 计划保养及 SIRE 2.0/CDI 审核。',
      ja: 'オイル・ケミカルタンカー及びバルク船の機関室管理に精通した機関士。電子制御2ストロークMAN B&W主機、Framoカーゴポンプ、PMS保全、SIRE 2.0/CDI検査に対応。',
      ko: '오일/케미컬 탱커 및 벌크선 기관실 관리 경력을 갖춘 기관사로 전자제어 MAN B&W 2행정 주기관, Framo 카고 펌프, PMS 정비 및 SIRE 2.0/CDI 수검에 능숙합니다.',
    },
  'Sĩ quan Điện - Điện tử tàu biển (ETO) giàu kinh nghiệm xử lý sự cố điện cao/hạ áp, hệ thống tự động hóa buồng máy UMS, điều khiển PLC, thiết bị hàng hải buồng lái và theo dõi container lạnh (Reefer).':
    {
      en: 'Experienced Electro-Technical Officer (ETO) skilled in HV/LV electrical troubleshooting, UMS engine room automation, PLC control, bridge navigation electronics, and Reefer container monitoring.',
      zh: '资深电子电气员 (ETO)，擅长高低压电力故障排查、UMS 无人值班机舱自动化、PLC 控制、驾驶台导航电子设备及冷藏箱维护。',
      ja: '高圧/低圧電気トラブル対応、UMS機関室自動化、PLC制御、航海計器およびリーファーコンテナ管理に豊富な実績を持つ電気技師 (ETO)。',
      ko: '고압/저압 전기 트러블슈팅, UMS 기관실 자동화, PLC 제어, 선교 항해장비 및 냉동 컨테이너(Reefer) 관리 경험이 풍부한 전기전자사관(ETO)입니다.',
    },
  'Thủy thủ có bằng (AB) sức khỏe tốt, kỷ luật cao, thành thạo trực ca lái tàu, làm dây cập rời cầu, vận hành cẩu tàu/nắp hầm hàng, vệ sinh hầm hàng (Hold Cleaning) và bảo quản sơn boong tuyến quốc tế.':
    {
      en: 'Disciplined, physically fit Able Seaman (AB) skilled in bridge steering watch, mooring/unmooring, ship cranes & hatch covers, hold cleaning, and deck chipping/painting on international voyages.',
      zh: '身体素质优良、纪律严明的高级水手 (AB)，熟练掌握操舵值班、靠离泊系缆、克令吊/舱盖操作、清舱作业及国际航线甲板除锈油漆。',
      ja: '体力と規律に優れた熟練甲板員 (AB)。操舵当直、離着桟係留、デッキクレーン・ハッチカバー操作、ホールドクリーニング、甲板塗装保守に精通。',
      ko: '체력과 규율이 뛰어난 갑판수(AB)로 조타 당직, 이접안 계류, 선박 크레인·해치 커버 조작, 화물창 청소 및 외항선 갑판 유지보수에 능숙합니다.',
    },
  'Thuyền viên quen tuyến vận tải Bắc - Nam (Hải Phòng - Nghi Sơn - Dung Quất - Cái Mép - Cần Thơ), thành thạo trực ca buồng máy Hanshin / Yanmar / Weichai, nhiệt tình, trung thực và ổn định gắn bó.':
    {
      en: 'Experienced coastal crew familiar with North–South Vietnam routes (Hai Phong – Nghi Son – Dung Quat – Cai Mep – Can Tho), proficient in Hanshin, Yanmar & Weichai engine watchkeeping.',
      zh: '熟悉越南南北沿海航线（海防-宜山-榕桔-盖梅-芹苴）的资深船员，熟练操作阪神/洋马/潍柴主机值班，踏实可靠、注重长期合作。',
      ja: '南北沿岸航路（ハイフォン〜ギソン〜ズンクアット〜カイメップ〜カントー）に精通。阪神・ヤンマー・Weichai主機の当直経験が豊富で誠実な船員です。',
      ko: '베트남 남북 연안 항로(하이퐁~응이선~중꿧~까이멥~껀터)에 익숙하며 한신·얀마·웨이차이 주기관 당직 경험이 풍부하고 성실한 선원입니다.',
    },
  'Bếp trưởng tàu biển có kinh nghiệm nấu ăn cho thuyền bộ 18-24 người, xây dựng thực đơn đa dạng món Việt & Á-Âu, cân đối ngân sách tiền ăn hiệu quả và bảo quản kho thực phẩm sạch sẽ đạt chuẩn MLC 2006.':
    {
      en: 'Experienced Ship Chief Cook preparing nutritious Vietnamese & Asian-Western meals for 18–24 crew, managing victualling budgets efficiently, and maintaining spotless MLC 2006 galley standards.',
      zh: '资深远洋大厨，擅长为 18–24 人船员制定营养丰富的越式及亚欧菜单，精准管控伙食预算，严格保持符合 MLC 2006 标准的厨房卫生。',
      ja: '18〜24名の船員向けにベトナム料理・アジア/洋食の栄養バランス良い献立を調理する司厨長。食料予算管理とMLC 2006衛生基準の維持に精通。',
      ko: '18~24명 선원을 위한 베트남·아시아·서양식 식단 조리 경력을 갖춘 조리장으로, 식비 예산 관리 및 MLC 2006 위생 기준 유지에 능숙합니다.',
    },
  'Sinh viên tốt nghiệp chuyên ngành Hàng hải, nắm vững kiến thức chuyên môn cơ bản, tiếng Anh giao tiếp tốt, đã hoàn thành đầy đủ chứng chỉ An toàn cơ bản STCW và sẵn sàng thực tập đi biển dài hạn.':
    {
      en: 'Maritime graduate with solid navigation/engineering fundamentals, strong English communication, full STCW basic safety certificates, and strong commitment for long-term sea training.',
      zh: '海事专业应届毕业生，专业基础扎实、英语沟通良好，已考齐 STCW 基本安全培训证书，立志长期航海发展。',
      ja: '海事専門課程を卒業し、基礎知識と良好な英語コミュニケーション力を備えた実習生。STCW基本安全証書を取得済みで長期乗船実習に意欲的です。',
      ko: '해사 전공 졸업자로 기초 전공 지식과 우수한 영어 소통 능력을 갖추었으며, STCW 기초안전 증서를 완료하여 장기 승선 실습에 즉시 참여할 수 있습니다.',
    },

  // Experience default achievements
  'Vận hành ổn định hệ thống máy chính & máy phụ, thực hiện đầy đủ kế hoạch bảo dưỡng định kỳ PMS và vượt qua kiểm tra PSC không lỗi.':
    {
      en: 'Maintained reliable main & auxiliary engine operations, executed scheduled PMS maintenance, and passed PSC inspections with zero deficiencies.',
      zh: '保障主机与辅机稳定运行，严格执行 PMS 定期保养计划并零缺陷通过 PSC 检查。',
      ja: '主機・補機の安定運転を維持し、PMS計画保全を完遂してPSC検査を無指摘で通過。',
      ko: '주기관 및 보조기관의 안정적 운전을 유지하고 PMS 정기 정비를 완수하며 PSC 무결점 통과.',
    },
  'Phụ trách bảo trì hệ thống điện, tự động hóa buồng máy UMS và kiểm soát container lạnh xuyên suốt hợp đồng.':
    {
      en: 'Managed vessel electrical systems, UMS engine room automation, and Reefer container monitoring throughout the contract.',
      zh: '全航次负责船舶电力系统维护、UMS 机舱自动化及冷藏集装箱温控监测。',
      ja: '契約期間を通じて船内電気系統・UMS機関室自動化・リーファーコンテナ保守を統括。',
      ko: '계약 기간 동안 선박 전기 설비, UMS 기관실 자동화 및 냉동 컨테이너 관리를 전담.',
    },
  'Xây dựng thực đơn dinh dưỡng hàng ngày cho thuyền bộ, kiểm soát tốt chi phí Provision và đạt điểm vệ sinh bếp MLC 2006.':
    {
      en: 'Planned daily nutritious crew menus, controlled provisioning budgets accurately, and achieved full MLC 2006 galley hygiene compliance.',
      zh: '制定船员每日营养食谱，精准控制伙食预算并通过 MLC 2006 厨房卫生审核。',
      ja: '船員向け栄養献立の作成、食料コスト管理を徹底しMLC 2006衛生基準を達成。',
      ko: '선원 영양 식단 구성, 식자재(Provision) 예산 관리 및 MLC 2006 주방 위생 기준 달성.',
    },
  'Đảm bảo trực ca an toàn, giám sát công tác xếp dỡ hàng hóa, bảo dưỡng thiết bị an toàn cứu sinh và tuân thủ quy trình ISM/ISPS.':
    {
      en: 'Ensured safe navigation watchkeeping, supervised cargo loading/discharging, maintained LSA/FFA equipment, and upheld full ISM/ISPS compliance.',
      zh: '保障航行值班安全，监督货物装卸作业，维护救生消防设备并严格执行 ISM/ISPS 规范。',
      ja: '安全な航海当直、荷役作業監督、救命・消火設備の保守およびISM/ISPS基準遵守を徹底。',
      ko: '안전한 항해 당직, 화물 하역 감독, 구명·소화 설비 정비 및 ISM/ISPS 규정 준수 수행.',
    },
  'Hoàn thành tốt hợp đồng đi biển, đảm bảo an toàn hàng hải & tuân thủ ISM/PSC.': {
    en: 'Completed sea contract cleanly with strong navigational safety and full ISM/PSC compliance.',
    zh: '圆满完成海上合同，保障航行安全并全面符合 ISM/PSC 标准。',
    ja: '乗船契約を無事完遂し、航行安全とISM/PSC基準を厳守しました。',
    ko: '승선 계약을 무사히 완수하며 항해 안전 및 ISM/PSC 기준을 철저히 준수했습니다.',
  },

  // Education defaults
  'Trường Đại học Hàng hải Việt Nam (VIMARU) / ĐH GTVT TP.HCM (UTH)': {
    en: 'Vietnam Maritime University (VIMARU) / HCMC Univ. of Transport (UTH)',
    zh: '越南海事大学 (VIMARU) / 胡志明市交大 (UTH)',
    ja: 'ベトナム海事大学 (VIMARU) / ホーチミン交通運輸大学 (UTH)',
    ko: '베트남 해양대학교 (VIMARU) / 호찌민 교통운수대 (UTH)',
  },
  'Trường Đại học Hàng hải Việt Nam (VIMARU)': {
    en: 'Vietnam Maritime University (VIMARU)',
    zh: '越南海事大学 (VIMARU)',
    ja: 'ベトナム海事大学 (VIMARU)',
    ko: '베트남 해양대학교 (VIMARU)',
  },
  'Trường Cao đẳng Du lịch & Trung tâm Huấn luyện Hàng hải': {
    en: 'Hospitality College & Maritime Training Center',
    zh: '旅游学院与海事船员培训中心',
    ja: 'ホスピタリティ専門学校・海事訓練センター',
    ko: '관광전문대학 및 해사교육센터',
  },
  'Kỹ sư Khai thác Máy tàu thủy (Marine Engineering)': {
    en: 'B.Eng. in Marine Engineering',
    zh: '轮机工程学士 (Marine Engineering)',
    ja: '舶用機関工学士 (Marine Engineering)',
    ko: '기관공학 학사 (Marine Engineering)',
  },
  'Kỹ sư Điện - Tự động hóa Tàu thủy (Marine Electro-Technical)': {
    en: 'B.Eng. in Marine Electro-Technical & Automation',
    zh: '船舶电子电气与自动化学士',
    ja: '船舶電気・自動化工学士',
    ko: '선박 전기·자동화공학 학사',
  },
  'Nghiệp vụ Kỹ thuật Chế biến Món ăn & An toàn Thực phẩm Tàu biển (MLC 2006)': {
    en: 'Ship Culinary Arts & Maritime Food Safety (MLC 2006)',
    zh: '船舶烹饪技术与海事食品安全证书 (MLC 2006)',
    ja: '船舶調理技術・海事食品衛生課程 (MLC 2006)',
    ko: '선박 조리 기술 및 해사 식품위생 과정 (MLC 2006)',
  },
  'Kỹ sư Điều khiển Tàu biển (Navigation / Maritime Science)': {
    en: 'B.Sc. in Navigation & Maritime Science',
    zh: '航海技术学士 (Navigation / Maritime Science)',
    ja: '航海学士 (Navigation / Maritime Science)',
    ko: '항해학 학사 (Navigation / Maritime Science)',
  },
  'Hoàn thành chương trình đào tạo sĩ quan máy chuẩn STCW 78/2010 và thực hành vận hành động cơ Diesel tàu biển.':
    {
      en: 'Completed STCW 78/2010 marine engineering officer curriculum and hands-on marine diesel operation training.',
      zh: '完成 STCW 78/2010 标准轮机员课程及船用柴油机实操训练。',
      ja: 'STCW 78/2010準拠の機関士養成課程および舶用ディーゼル機関実習を修了。',
      ko: 'STCW 78/2010 표준 기관사 교육과정 및 선박 디젤엔진 운용 실습 이수.',
    },
  'Chuyên sâu hệ thống điện tàu biển, PLC, tự động hóa buồng máy UMS và kỹ thuật container lạnh.': {
    en: 'Specialized in marine electrical power systems, PLC control, UMS automation, and Reefer refrigeration.',
    zh: '主修船舶电力系统、PLC 控制、UMS 机舱自动化及冷藏集装箱技术。',
    ja: '船内電力系統・PLC・UMS機関室自動化およびリーファー冷凍技術を専攻。',
    ko: '선박 전력계통, PLC, UMS 기관실 자동화 및 냉동 컨테이너 기술 전공.',
  },
  'Đào tạo quản lý định mức thực phẩm Provision và tiêu chuẩn vệ sinh bếp tàu biển.': {
    en: 'Trained in shipboard provisioning inventory management and MLC maritime galley hygiene standards.',
    zh: '接受船舶伙食配给管理与海事厨房卫生规范系统培训。',
    ja: '船上食料（Provision）在庫管理と海事厨房衛生基準の専門訓練を修了。',
    ko: '선박 식자재(Provision) 관리 및 해사 주방 위생 표준 전문 교육 이수.',
  },
  'Hoàn thành đầy đủ chương trình huấn luyện sĩ quan hàng hải STCW, mô phỏng buồng lái ECDIS/Radar ARPA.':
    {
      en: 'Completed full STCW deck officer curriculum with ECDIS & Radar ARPA bridge simulator certification.',
      zh: '完成完整 STCW 航海高级船员课程及 ECDIS / Radar ARPA 驾驶台模拟器训练。',
      ja: 'STCW航海士養成課程およびECDIS・Radar ARPA船橋シミュレータ訓練を修了。',
      ko: 'STCW 항해사 교육과정 및 ECDIS·Radar ARPA 선교 시뮬레이터 훈련 수료.',
    },
  'Tự động bóc tách từ hồ sơ đầu vào — có thể bấm trực tiếp để chỉnh sửa.': {
    en: 'Auto-extracted from imported profile — tap directly to edit.',
    zh: '已从导入资料中自动提取 — 可直接点击编辑。',
    ja: '取込データから自動抽出 — 直接タップして編集できます。',
    ko: '가져온 프로필에서 자동 추출됨 — 직접 클릭하여 수정할 수 있습니다.',
  },

  // Skill categories & descriptions
  'Ngoại ngữ': { en: 'Languages', zh: '外语能力', ja: '語学力', ko: '어학 능력' },
  'Hệ thống Động lực & Máy chính': {
    en: 'Propulsion & Main Engines',
    zh: '动力系统与主机',
    ja: '推進装置・主機関',
    ko: '추진 설비 및 주기관',
  },
  'Quản lý Kỹ thuật & An toàn': {
    en: 'Technical Management & Safety',
    zh: '技术管理与安全',
    ja: '技術管理・安全',
    ko: '기술 관리 및 안전',
  },
  'Điện & Tự động hóa': {
    en: 'Electrical & Automation',
    zh: '电气与自动化',
    ja: '電気・自動化システム',
    ko: '전기 및 자동화',
  },
  'Container lạnh & Hàng hải': {
    en: 'Reefer & Navigation Electronics',
    zh: '冷藏箱与导航设备',
    ja: 'リーファー・航海計器',
    ko: '냉동 컨테이너 및 항해장비',
  },
  'Nghiệp vụ Bếp Tàu biển': {
    en: 'Shipboard Culinary Operations',
    zh: '船舶膳食管理',
    ja: '船内調理・司厨業務',
    ko: '선박 조리 실무',
  },
  'Tiêu chuẩn Vệ sinh': {
    en: 'Food Safety & Hygiene',
    zh: '食品卫生标准',
    ja: '食品衛生管理',
    ko: '위생 및 식품 안전',
  },
  'Khai thác Hàng hải & Làm hàng': {
    en: 'Navigation & Cargo Operations',
    zh: '航海驾驶与货运操作',
    ja: '航海運航・荷役管理',
    ko: '항해 운항 및 하역 관리',
  },
  'An toàn & Công ước Quốc tế': {
    en: 'Maritime Safety & Conventions',
    zh: '海事安全与国际公约',
    ja: '海事安全・国際条約',
    ko: '해사 안전 및 국제 협약',
  },
  'Vận hành & bảo dưỡng MAN B&W, WinGD, Hanshin, Yanmar, nồi hơi, máy lọc dầu & bơm hàng.': {
    en: 'Operation & maintenance of MAN B&W, WinGD, Hanshin, Yanmar engines, boilers, purifiers & cargo pumps.',
    zh: '熟悉 MAN B&W、WinGD、阪神、洋马主机、锅炉、分油机及货泵运维。',
    ja: 'MAN B&W・WinGD・阪神・ヤンマー主機、ボイラー、清浄機、カーゴポンプの運転保守。',
    ko: 'MAN B&W, WinGD, 한신, 얀마 주기관, 보일러, 청정기 및 카고 펌프 운전·정비.',
  },
  'Hệ thống điện cao/hạ áp, tủ phân phối MSB, PLC buồng máy UMS, cảnh báo báo cháy & DP.': {
    en: 'HV/LV power systems, main switchboards (MSB), UMS engine-room PLC, fire-alarm & DP systems.',
    zh: '高低压配电系统、主配电板 MSB、UMS 机舱 PLC、火警系统及 DP 动力定位维护。',
    ja: '高圧/低圧電力系統、主配電盤(MSB)、UMS機関室PLC、火災警報・DP装置保守。',
    ko: '고압/저압 전력계통, 주배전반(MSB), UMS 기관실 PLC, 화재경보 및 DP 시스템.',
  },
  'Thực đơn món Việt & Á-Âu cho 18-25 thuyền viên, quản lý định mức tiền ăn & kho đông lạnh.': {
    en: 'Vietnamese & Asian-Western menus for 18–25 crew, victualling budget & cold-room stock management.',
    zh: '为 18–25 名船员烹制越式及亚欧餐食，精通伙食预算及冷库库存管理。',
    ja: '18〜25名船員向けのベトナム・アジア/洋食メニュー調理、食料予算および冷凍庫在庫管理。',
    ko: '18~25명 선원 대상 베트남·아시아·양식 식단 조리, 식비 예산 및 냉동창고 재고 관리.',
  },
  'Tuân thủ nghiêm quy định vệ sinh thực phẩm MLC 2006, kiểm tra PSC khu vực Galley & Messroom.': {
    en: 'Strict compliance with MLC 2006 food safety standards and PSC inspections of Galley & Messroom.',
    zh: '严格遵循 MLC 2006 食品卫生规范，确保厨房与餐厅高标准通过 PSC 检查。',
    ja: 'MLC 2006食品衛生基準を厳守し、ギャレー・メスルームのPSC検査に完全対応。',
    ko: 'MLC 2006 식품위생 규정 철저 준수 및 주방·식당 구역 PSC 수검 대응.',
  },
  'Thực thi hệ thống quản lý an toàn ISM, an ninh tàu biển ISPS, kiểm tra PSC & huấn luyện cứu sinh.':
    {
      en: 'Enforcing ISM Safety Management System, ISPS ship security, PSC readiness & emergency drills.',
      zh: '贯彻执行 ISM 安全管理体系、ISPS 船舶保安、PSC 迎检及应急救生演习。',
      ja: 'ISM安全管理システム・ISPS保安基準・PSC検査準備および救命訓練を実施。',
      ko: 'ISM 안전관리체제, ISPS 선박보안, PSC 수검 대비 및 비상 구명훈련 수행.',
    },

  // Reference defaults
  'Phòng Thuyền viên / Thuyền trưởng Tàu gần nhất': {
    en: 'Crewing Department / Master of Last Vessel',
    zh: '船员部 / 上一任船长',
    ja: '配乗部 / 前乗船の船長',
    ko: '선원부 / 최근 승선 선박 선장',
  },
  'Xác nhận đánh giá hoàn thành hợp đồng tốt (Appraisal Report)': {
    en: 'Verified Satisfactory Contract Appraisal Report',
    zh: '合同圆满完成评定确认 (Appraisal Report)',
    ja: '良好な乗船勤務評価確認書 (Appraisal Report)',
    ko: '계약 완수 근무평정 확인서 (Appraisal Report)',
  },
  'Cung cấp trực tiếp khi phỏng vấn với Chủ tàu / Manning Agency': {
    en: 'Available directly upon Shipowner / Manning Agency interview',
    zh: '船东 / 船员派遣机构面试时直接提供核验',
    ja: '船主・配乗会社との面接時に直接提示可能',
    ko: '선주사 / 선원관리사 면접 시 직접 제공 가능',
  },
};

export function localizeFreeSeafarerText(
  raw: string | null | undefined,
  lang: AppLanguage,
): string {
  const value = (raw ?? '').trim();
  if (!value || lang === 'vi') return value;

  const exact = FREE_TEXT_EXACT_MAP[value]?.[lang];
  if (exact) return exact;

  const extraGrades: Record<string, Record<NonViLanguage, string>> = {
    'GCNKNCM Sĩ quan Quản lý Boong >= 3,000 GT (STCW II/2)': {
      en: 'Deck Management Officer CoC >= 3,000 GT (STCW II/2)',
      zh: '甲板管理级适任证书 >= 3,000 GT (STCW II/2)',
      ja: '甲板部管理級海技免状 3,000GT以上 (STCW II/2)',
      ko: '갑판 관리급 해기사 면허 3,000GT 이상 (STCW II/2)',
    },
    'GCNKNCM Sĩ quan Quản lý Máy >= 3,000 kW (STCW III/2)': {
      en: 'Engine Management Officer CoC >= 3,000 kW (STCW III/2)',
      zh: '轮机管理级适任证书 >= 3,000 kW (STCW III/2)',
      ja: '機関部管理級海技免状 3,000kW以上 (STCW III/2)',
      ko: '기관 관리급 해기사 면허 3,000kW 이상 (STCW III/2)',
    },
    'GCNKNCM Sĩ quan Điện - Điện tử Tàu biển (STCW III/6)': {
      en: 'Electro-Technical Officer CoC (STCW III/6)',
      zh: '电子电气员适任证书 (STCW III/6)',
      ja: '電子電気士官海技免状 (STCW III/6)',
      ko: '전자전기사관 해기사 면허 (STCW III/6)',
    },
    'Chứng chỉ Nghiệp vụ Bếp & An toàn Vệ sinh Thực phẩm Tàu biển (MLC 2006)': {
      en: 'Ship Cook & Maritime Food Hygiene Certificate (MLC 2006)',
      zh: '船舶厨师与食品安全卫生证书 (MLC 2006)',
      ja: '船舶料理士・衛生管理資格 (MLC 2006)',
      ko: '선박 조리사 및 식품위생 자격증 (MLC 2006)',
    },
    'GCNKNCM Chuẩn STCW': {
      en: 'STCW Certificate of Competency (CoC)',
      zh: 'STCW 标准适任证书 (CoC)',
      ja: 'STCW標準海技免状 (CoC)',
      ko: 'STCW 표준 해기사 면허 (CoC)',
    },
    'Bằng Tốt nghiệp Hàng hải & Hồ sơ Thực tập Sĩ quan (Cadet Record Book)': {
      en: 'Maritime Degree & Officer Cadet Training Record Book',
      zh: '海事毕业证书与高级船员实习记录簿 (TRB)',
      ja: '海事卒業証書＆士官実習記録簿 (TRB)',
      ko: '해사 졸업증서 및 사관 승선실습기록부 (TRB)',
    },
    'Chứng chỉ Nghiệp vụ Bếp & Phục vụ Tàu biển (Chuẩn MLC 2006)': {
      en: 'Ship Cook & Steward Certificate (MLC 2006)',
      zh: '船舶厨师与服务员专业证书 (MLC 2006)',
      ja: '船舶司厨・サービス資格 (MLC 2006)',
      ko: '선박 조리 및 사주부 자격증 (MLC 2006)',
    },
    'GCNKNCM Sĩ quan Tàu Nội địa & Pha sông biển (VR-SB)': {
      en: 'Domestic & Coastal VR-SB Officer Certificate',
      zh: '国内沿海与河海直达 (VR-SB) 高级船员适任证',
      ja: '内航・沿岸 (VR-SB) 士官海技免状',
      ko: '내항·연안 (VR-SB) 사관 면허',
    },
    'GCN Nghiệp vụ Thuyền viên Tàu Nội địa & Pha sông biển (VR-SB)': {
      en: 'Domestic & Coastal VR-SB Rating Certificate',
      zh: '国内沿海与河海直达 (VR-SB) 船员专业证',
      ja: '内航・沿岸 (VR-SB) 船員資格証',
      ko: '내항·연안 (VR-SB) 선원 직무증서',
    },
    'GCN Nghiệp vụ Thợ điện Tàu thủy (STCW III/7)': {
      en: 'Electro-Technical Rating Certificate (STCW III/7)',
      zh: '电子技工适任证书 (STCW III/7)',
      ja: '電気部員資格証 (STCW III/7)',
      ko: '전기부원 자격증서 (STCW III/7)',
    },
    'GCNKNCM Sĩ quan Vận hành Boong >= 500 GT (STCW II/1)': {
      en: 'Officer in Charge of Navigational Watch >= 500 GT (STCW II/1)',
      zh: '500总吨及以上值班驾驶员适任证书 (STCW II/1)',
      ja: '500GT以上 航海当直担当士官免状 (STCW II/1)',
      ko: '500GT 이상 항해당직 사관 면허 (STCW II/1)',
    },
    'GCN Huấn luyện Nghiệp vụ Thủy thủ Trực ca (STCW II/4, II/5)': {
      en: 'Deck Watchkeeping & Able Seafarer Rating (STCW II/4, II/5)',
      zh: '甲板值班及高级值班水手适任证书 (STCW II/4, II/5)',
      ja: '甲板部当直・熟練甲板員資格 (STCW II/4, II/5)',
      ko: '갑판 당직 및 유능선원 증서 (STCW II/4, II/5)',
    },
    'GCNKNCM Sĩ quan Vận hành Máy >= 750 kW (STCW III/1)': {
      en: 'Officer in Charge of Engineering Watch >= 750 kW (STCW III/1)',
      zh: '750千瓦及以上值班轮机员适任证书 (STCW III/1)',
      ja: '750kW以上 機関当直担当士官免状 (STCW III/1)',
      ko: '750kW 이상 기관당직 사관 면허 (STCW III/1)',
    },
    'GCN Huấn luyện Nghiệp vụ Thợ máy Trực ca (STCW III/4, III/5)': {
      en: 'Engine Watchkeeping & Able Seafarer Rating (STCW III/4, III/5)',
      zh: '机舱值班及高级值班机工适任证书 (STCW III/4, III/5)',
      ja: '機関部当直・熟練機関員資格 (STCW III/4, III/5)',
      ko: '기관 당직 및 유능기관부원 증서 (STCW III/4, III/5)',
    },
  };
  if (extraGrades[value]?.[lang]) {
    return extraGrades[value][lang];
  }

  const deckSkillMatch = value.match(
    /^Lập Stowage Plan, tính toán ổn định tàu, trực ca buồng lái ECDIS\/AIS\/ARPA • Tàu:\s*(.+)\.$/,
  );
  if (deckSkillMatch) {
    const byLang: Record<NonViLanguage, string> = {
      en: 'Stowage planning, stability calculations, ECDIS/AIS/ARPA bridge watchkeeping on Bulk, Container & Cargo fleets.',
      zh: '精通积载图编制、船舶稳性计算、ECDIS/AIS/ARPA 驾驶台值班（散货/集装箱/杂货船）。',
      ja: '積付計画・復原性計算・ECDIS/AIS/ARPA船橋当直（バルク・コンテナ・一般貨物船）。',
      ko: '적재 계획, 복원성 계산, ECDIS/AIS/ARPA 선교 당직 (벌크·컨테이너·일반화물선).',
    };
    return byLang[lang];
  }

  const engineSkillMatch = value.match(
    /^Lập kế hoạch PMS, kiểm tra PSC \/ SIRE 2\.0 \/ ISM Code • Nhóm tàu:\s*(.+)\.$/,
  );
  if (engineSkillMatch) {
    const byLang: Record<NonViLanguage, string> = {
      en: 'PMS maintenance planning, PSC / SIRE 2.0 / ISM Code vetting on Tanker & Bulk fleets.',
      zh: '熟悉 PMS 计划保养、PSC / SIRE 2.0 / ISM Code 审核（油化船与散货船）。',
      ja: 'PMS計画保全、PSC / SIRE 2.0 / ISM Code検査対応（タンカー・バルク船）。',
      ko: 'PMS 정비 계획, PSC / SIRE 2.0 / ISM Code 수검 대응 (탱커 및 벌크선).',
    };
    return byLang[lang];
  }

  const etoSkillMatch = value.match(
    /^Bảo dưỡng Reefer Container \(Carrier\/Daikin\/ThermoKing\), sửa chữa Radar\/GMDSS • Tàu:\s*(.+)\.$/,
  );
  if (etoSkillMatch) {
    const byLang: Record<NonViLanguage, string> = {
      en: 'Reefer Container maintenance (Carrier/Daikin/ThermoKing) & Radar/GMDSS troubleshooting on Container & Offshore fleets.',
      zh: '精通冷藏箱维护 (Carrier/Daikin/ThermoKing) 与雷达/GMDSS 维修（集装箱与海工船）。',
      ja: 'リーファーコンテナ保守 (Carrier/Daikin/ThermoKing)・レーダー/GMDSS整備（コンテナ・オフショア船）。',
      ko: '냉동 컨테이너 정비 (Carrier/Daikin/ThermoKing) 및 레이더/GMDSS 수리 (컨테이너·오프쇼어선).',
    };
    return byLang[lang];
  }

  const marlinsMatch = value.match(/^Tiếng Anh Hàng hải Marlins\s+(.+)\s+• Giao tiếp tốt$/);
  if (marlinsMatch) {
    const score = marlinsMatch[1];
    const byLang: Record<NonViLanguage, string> = {
      en: `Maritime English Marlins ${score} • Strong Communication`,
      zh: `海事英语 Marlins ${score} • 沟通流利`,
      ja: `海事英語 Marlins ${score} • コミュニケーション良好`,
      ko: `해사 영어 Marlins ${score} • 소통 우수`,
    };
    return byLang[lang];
  }

  // Parameterized multi-line sea service achievements (Deck / Engine / Electro)
  const deckAchMatch = value.match(
    /^• Trực ca buồng lái an toàn, phụ trách lập sơ đồ xếp hàng \(Stowage Plan\) và tính toán ổn định cho tàu (.+?) \(([\d,]+) DWT\)\./,
  );
  if (deckAchMatch) {
    const [, vesselType, dwt] = deckAchMatch;
    const byLang: Record<NonViLanguage, string> = {
      en: `• Conducted safe navigational bridge watches, Stowage Plan preparation, and vessel stability calculations for ${vesselType} (${dwt} DWT).\n• Supervised port cargo loading/discharging operations, deck equipment maintenance, and LSA/FFA readiness under PMS.\n• Prepared ISM/ISPS safety documentation and led Tokyo/Paris MOU PSC inspections with zero detainable deficiencies.`,
      zh: `• 安全履行驾驶台航行值班，负责 ${vesselType} (${dwt} DWT) 积载图 (Stowage Plan) 编制与船舶稳性计算。\n• 监督港口装卸货作业，按 PMS 计划落实甲板设备维护及救生/消防设备保养。\n• 准备 ISM/ISPS 安全体系资料，配合东京/巴黎备忘录 PSC 检查实现零滞留缺陷。`,
      ja: `• ${vesselType} (${dwt} DWT) にて安全な船橋航海当直、積付計画 (Stowage Plan) 作成および復原性計算を担当。\n• 港湾荷役作業を監督し、PMSに基づく甲板機器および救命・消火設備の保守を実施。\n• ISM/ISPS安全管理書類を整備し、東京・パリMOU PSC検査で拘留指摘ゼロを達成。`,
      ko: `• ${vesselType} (${dwt} DWT) 선박에서 안전한 선교 항해 당직, 적재 계획(Stowage Plan) 수립 및 복원성 계산 수행.\n• 항만 하역 작업을 감독하고 PMS에 따라 갑판 장비 및 구명·소화 설비 정비를 관리.\n• ISM/ISPS 안전 문서를 준비하고 도쿄·파리 MOU PSC 검사에서 출항정지 결함 0건 달성.`,
    };
    return byLang[lang];
  }

  const engineAchMatch = value.match(
    /^• Vận hành ổn định hệ thống máy chính & máy phụ trên tàu (.+?) \(([\d,]+) DWT\), đảm bảo thông số khai thác an toàn\./,
  );
  if (engineAchMatch) {
    const [, vesselType, dwt] = engineAchMatch;
    const byLang: Record<NonViLanguage, string> = {
      en: `• Operated main and auxiliary machinery reliably on ${vesselType} (${dwt} DWT) within safe operating parameters.\n• Executed Planned Maintenance System (PMS) schedules, piston/fuel-pump overhauls, and engine-room spare-parts inventory.\n• Coordinated PSC and SIRE 2.0 inspections at international ports with Zero Deficiencies.`,
      zh: `• 在 ${vesselType} (${dwt} DWT) 上稳定操作主机与辅机系统，确保各项运行参数处于安全范围。\n• 全面执行计划保养体系 (PMS)、活塞/燃油泵拆检及机舱备件库存管理。\n• 配合国际港口 PSC 与 SIRE 2.0 审核，达成零缺陷 (Zero Deficiency) 佳绩。`,
      ja: `• ${vesselType} (${dwt} DWT) の主機関・補機系統を安全運転基準内で安定稼働。\n• 計画保全 (PMS) に従いピストン・燃料ポンプ開放整備および機関室予備品管理を遂行。\n• 国際港でのPSCおよびSIRE 2.0検査に対応し、指摘ゼロ (Zero Deficiency) を達成。`,
      ko: `• ${vesselType} (${dwt} DWT) 선박의 주기관 및 보조기관 시스템을 안전 운전 범위 내에서 안정적으로 운용.\n• 계획정비시스템(PMS) 일정 이행, 피스톤/연료펌프 분해 정비 및 기관실 예비품 재고 관리.\n• 국제 항만 PSC 및 SIRE 2.0 수검에 협력하여 무결함(Zero Deficiency) 달성.`,
    };
    return byLang[lang];
  }

  const electroAchMatch = value.match(
    /^• Chịu trách nhiệm vận hành, bảo trì hệ thống điện tàu biển, bảng điện chính \(MSB\) và tự động hóa buồng máy UMS \(([\d,]+) DWT\)\./,
  );
  if (electroAchMatch) {
    const [, dwt] = electroAchMatch;
    const byLang: Record<NonViLanguage, string> = {
      en: `• Managed operation and maintenance of marine electrical systems, Main Switchboard (MSB), and UMS engine-room automation (${dwt} DWT).\n• Monitored and troubleshot PLC control systems, fire-detection panels, navigation electronics, and Reefer container temperatures.\n• Maintained insulation resistance (Megger test) logs to ensure continuous electrical reliability throughout each contract.`,
      zh: `• 负责船舶电力系统、主配电板 (MSB) 及 UMS 无人值班机舱自动化系统的运行与维护 (${dwt} DWT)。\n• 监控并排故 PLC 控制系统、火警报警、助航设备及冷藏集装箱 (Reefer) 温控系统。\n• 规范记录绝缘电阻 (Megger test) 台账，保障全合同期电力系统高度稳定。`,
      ja: `• 船舶電気系統・主配電盤 (MSB)・UMS機関室自動化設備 (${dwt} DWT) の運用・保守を担当。\n• PLC制御系統・火災報知器・航海電子機器・リーファーコンテナ温度の監視および故障復旧を実施。\n• 絶縁抵抗試験 (Megger test) 記録を徹底し、乗船期間中の電源安定性を最適化。`,
      ko: `• 선박 전기 시스템, 주배전반(MSB) 및 UMS 기관실 자동화 설비(${dwt} DWT) 운용·보수 총괄.\n• PLC 제어 시스템, 화재경보기, 항해 전자장비 및 냉동 컨테이너(Reefer) 온도 모니터링 및 고장 수리.\n• 절연저항(Megger test) 점검 일지를 관리하여 계약 기간 내내 전력 안정성을 최적화.`,
    };
    return byLang[lang];
  }

  // Exact rank strings such as "Đại phó (C/O)" or "Thợ máy trực ca (Oiler) (OLR)"
  const matchedRank = MARITIME_RANKS.find(
    (r) => value === `${r.nameVi} (${r.shortCode})` || value === r.nameVi,
  );
  if (matchedRank) {
    return getRankName(matchedRank.code, lang, { withShortCode: value.includes(`(${matchedRank.shortCode})`) });
  }

  // Extracted wage lines from Smart CV Import
  const usdWageMatch = value.match(/^Từ\s+([\d,.]+)\s+USD\/tháng$/i);
  if (usdWageMatch) {
    const amt = usdWageMatch[1];
    const byLang: Record<NonViLanguage, string> = {
      en: `From ${amt} USD/month`,
      zh: `${amt} USD/月起`,
      ja: `月給 ${amt} USD〜`,
      ko: `월 ${amt} USD~`,
    };
    return byLang[lang];
  }

  const vndWageMatch = value.match(/^Từ\s+([\d,.]+)\s+Triệu\s+VNĐ\/tháng$/i);
  if (vndWageMatch) {
    const amt = vndWageMatch[1];
    const byLang: Record<NonViLanguage, string> = {
      en: `From ${amt}M VND/month`,
      zh: `${amt}百万越南盾/月起`,
      ja: `月給 ${amt}百万VND〜`,
      ko: `월 ${amt}백만 VND~`,
    };
    return byLang[lang];
  }

  return value;
}

function localizeCvTitle(cv: SeafarerCvDocument, lang: AppLanguage): string {
  if (lang === 'vi') return cv.cvTitle;

  const isCopy = cv.cvTitle.endsWith(' (Bản sao)');
  const base = isCopy ? cv.cvTitle.slice(0, -' (Bản sao)'.length) : cv.cvTitle;
  const copySuffix: Record<NonViLanguage, string> = {
    en: ' (Copy)',
    zh: ' (副本)',
    ja: ' (コピー)',
    ko: ' (사본)',
  };

  const rankMeta = MARITIME_RANKS.find((r) => r.code === cv.rankCode);
  if (rankMeta) {
    const expectedPrefix = `CV ${rankMeta.nameVi} (${rankMeta.shortCode}) — `;
    if (base.startsWith(expectedPrefix)) {
      const ownerPart = localizeFreeSeafarerText(base.slice(expectedPrefix.length), lang);
      const locRank = getRankName(rankMeta.code, lang, { withShortCode: true });
      const titlePrefix: Record<NonViLanguage, string> = {
        en: `CV ${locRank} — ${ownerPart}`,
        zh: `${locRank} 简历 — ${ownerPart}`,
        ja: `${locRank} 履歴書 — ${ownerPart}`,
        ko: `${locRank} 이력서 — ${ownerPart}`,
      };
      return `${titlePrefix[lang]}${isCopy ? copySuffix[lang] : ''}`;
    }
  }

  const matchedLayoutOption = CV_LAYOUT_OPTIONS.find((p) => p.headlineVi === base);
  if (matchedLayoutOption) {
    const locOption = localizeCvLayoutOption(matchedLayoutOption, lang);
    return `${locOption.headline}${isCopy ? copySuffix[lang] : ''}`;
  }

  return isCopy ? `${base}${copySuffix[lang]}` : cv.cvTitle;
}

function localizePeriodText(periodText: string, lang: AppLanguage): string {
  if (lang === 'vi') return periodText;
  const contractMatch = periodText.match(/^Hợp đồng (\d+) tháng$/);
  if (contractMatch) {
    const m = contractMatch[1];
    const map: Record<NonViLanguage, string> = {
      en: `${m}-month contract`,
      zh: `${m}个月合同`,
      ja: `契約 ${m}ヶ月`,
      ko: `계약 ${m}개월`,
    };
    return map[lang];
  }
  const plainMatch = periodText.match(/^(\d+) tháng$/);
  if (plainMatch) {
    const m = plainMatch[1];
    const map: Record<NonViLanguage, string> = {
      en: `${m} months`,
      zh: `${m}个月`,
      ja: `${m}ヶ月`,
      ko: `${m}개월`,
    };
    return map[lang];
  }
  return localizeFreeSeafarerText(periodText, lang);
}

function localizeAvailabilityText(availabilityText: string, lang: AppLanguage): string {
  if (lang === 'vi') return availabilityText;
  const readyMatch = availabilityText.match(/^Sẵn sàng nhập tàu từ (.+)$/);
  if (readyMatch) {
    const date = readyMatch[1];
    const map: Record<NonViLanguage, string> = {
      en: `Ready to join from ${date}`,
      zh: `${date} 起随时可登船`,
      ja: `${date} より乗船可能`,
      ko: `${date}부터 승선 가능`,
    };
    return map[lang];
  }
  return availabilityText;
}

function normalizeCvArrays(cv: SeafarerCvDocument): SeafarerCvDocument {
  return {
    ...cv,
    cvTitle: cv.cvTitle ?? '',
    fullName: cv.fullName ?? '',
    phone: cv.phone ?? '',
    email: cv.email ?? '',
    dateOfBirth: cv.dateOfBirth ?? '',
    addressText: cv.addressText ?? '',
    seamanBookNumber: cv.seamanBookNumber ?? '',
    passportNumber: cv.passportNumber ?? '',
    certificateGradeText: cv.certificateGradeText ?? '',
    targetPositionTitle: cv.targetPositionTitle ?? '',
    summaryText: cv.summaryText ?? '',
    availabilityText: cv.availabilityText ?? '',
    expectedSalaryText: cv.expectedSalaryText ?? '',
    readyToJoinDate: cv.readyToJoinDate ?? '',
    sectionOrder:
      Array.isArray(cv.sectionOrder) && cv.sectionOrder.length > 0
        ? cv.sectionOrder
        : [...DEFAULT_CV_SECTION_ORDER],
    hiddenSections: Array.isArray(cv.hiddenSections) ? cv.hiddenSections : [],
    hiddenPersonalFields: Array.isArray(cv.hiddenPersonalFields) ? cv.hiddenPersonalFields : [],
    customPersonalFields: Array.isArray(cv.customPersonalFields) ? cv.customPersonalFields : [],
    customSections: Array.isArray(cv.customSections)
      ? cv.customSections.map((sec) => ({
          ...sec,
          title: sec.title ?? '',
          items: Array.isArray(sec.items) ? sec.items : [],
        }))
      : [],
    experiences: Array.isArray(cv.experiences) ? cv.experiences : [],
    certificates: Array.isArray(cv.certificates) ? cv.certificates : [],
    educations: Array.isArray(cv.educations) ? cv.educations : [],
    skills: Array.isArray(cv.skills) ? cv.skills : [],
    references: Array.isArray(cv.references) ? cv.references : [],
  };
}

export function localizeCvDocumentForDisplay(
  rawCv: SeafarerCvDocument,
  lang: AppLanguage,
): SeafarerCvDocument {
  const cv = normalizeCvArrays(rawCv);
  if (lang === 'vi') return cv;

  const rankMeta = MARITIME_RANKS.find((r) => r.code === cv.rankCode);
  const defaultTargetTitle = rankMeta ? `${rankMeta.nameVi} / ${rankMeta.nameEn}` : null;
  const localizedTargetTitle =
    defaultTargetTitle && cv.targetPositionTitle === defaultTargetTitle
      ? getRankName(cv.rankCode, lang, { withShortCode: true })
      : cv.targetPositionTitle;

  const shouldReformatSalary =
    cv.expectedSalaryMin > 0 &&
    (/\/tháng|triệu|Thỏa thuận/i.test(cv.expectedSalaryText) || !cv.expectedSalaryText.trim());

  const localizedFullName = localizeFreeSeafarerText(cv.fullName, lang);
  const localizedAvatar =
    cv.avatarInitialsOrUrl &&
    !/^(https?:|data:)/i.test(cv.avatarInitialsOrUrl) &&
    cv.avatarInitialsOrUrl.trim().length <= 4
      ? initialsFromName(localizedFullName)
      : cv.avatarInitialsOrUrl;

  return {
    ...cv,
    cvTitle: localizeCvTitle(cv, lang),
    avatarInitialsOrUrl: localizedAvatar,
    fullName: localizedFullName,
    phone: localizeFreeSeafarerText(cv.phone, lang),
    targetPositionTitle: localizedTargetTitle,
    certificateGradeText: localizeFreeSeafarerText(cv.certificateGradeText, lang),
    addressText: localizeFreeSeafarerText(cv.addressText, lang),
    availabilityText: localizeAvailabilityText(cv.availabilityText, lang),
    expectedSalaryText: shouldReformatSalary
      ? formatMaritimeSalary(cv.expectedSalaryMin, null, cv.expectedCurrency, lang)
      : cv.expectedSalaryText,
    summaryText: localizeFreeSeafarerText(cv.summaryText, lang),
    customPersonalFields: (cv.customPersonalFields ?? []).map((cf) => ({
      ...cf,
      label: localizeFreeSeafarerText(cf.label, lang),
      value: localizeFreeSeafarerText(cf.value, lang),
    })),
    customSections: (cv.customSections ?? []).map((sec) => ({
      ...sec,
      title: localizeFreeSeafarerText(sec.title, lang),
      items: (sec.items ?? []).map((it) => ({
        ...it,
        title: localizeFreeSeafarerText(it.title, lang),
        subtitle: localizeFreeSeafarerText(it.subtitle, lang),
        periodText: localizePeriodText(it.periodText, lang),
        descriptionText: localizeFreeSeafarerText(it.descriptionText, lang),
      })),
    })),
    experiences: cv.experiences.map((exp) => {
      const expRank = MARITIME_RANKS.find((r) => r.code === exp.rankCode);
      const expectedRoleVi = expRank ? `${expRank.nameVi} (${expRank.shortCode})` : null;
      return {
        ...exp,
        roleTitle:
          expectedRoleVi && exp.roleTitle === expectedRoleVi
            ? getRankName(exp.rankCode, lang, { withShortCode: true })
            : exp.roleTitle,
        periodText: localizePeriodText(exp.periodText, lang),
        achievementsText: localizeFreeSeafarerText(exp.achievementsText, lang),
      };
    }),
    certificates: cv.certificates.map((cert) => {
      const certMeta = CERTIFICATE_TYPES.find((c) => c.code === cert.certTypeCode);
      const localizedTitle =
        certMeta && cert.title === certMeta.nameVi
          ? getCertificateName(cert.certTypeCode, lang)
          : cert.title;
      return {
        ...cert,
        title: localizedTitle,
        issuer: localizeFreeSeafarerText(cert.issuer, lang),
        expiryText: localizeFreeSeafarerText(cert.expiryText, lang),
      };
    }),
    educations: cv.educations.map((edu) => ({
      ...edu,
      schoolName: localizeFreeSeafarerText(edu.schoolName, lang),
      majorTitle: localizeFreeSeafarerText(edu.majorTitle, lang),
      periodText: localizeFreeSeafarerText(edu.periodText, lang),
      detailsText: localizeFreeSeafarerText(edu.detailsText, lang),
    })),
    skills: cv.skills.map((sk) => ({
      ...sk,
      categoryLabel: localizeFreeSeafarerText(sk.categoryLabel, lang),
      contentText: localizeFreeSeafarerText(sk.contentText, lang),
    })),
    references: cv.references.map((rf) => ({
      ...rf,
      contactName: localizeFreeSeafarerText(rf.contactName, lang),
      roleAndCompany: localizeFreeSeafarerText(rf.roleAndCompany, lang),
      contactInfo: localizeFreeSeafarerText(rf.contactInfo, lang),
    })),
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

function initialsFromName(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'CV';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

export function renderLocalizedCvToPrintableHtml(
  rawCv: SeafarerCvDocument,
  lang: AppLanguage,
): string {
  const cv = localizeCvDocumentForDisplay(rawCv, lang);
  const palette = CV_THEME_PALETTES[cv.themeColor] ?? CV_THEME_PALETTES.CLASSIC_SLATE;
  const labels = getLocalizedCvSectionLabels(cv.docLanguage, lang);
  const cvUi = getCvUiDictionary(lang).canvas;
  const htmlLang = getLanguageOption(lang).htmlLang;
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
    { key: 'dateOfBirth', label: cvUi.dobLabel, value: cv.dateOfBirth },
    { key: 'phone', label: cvUi.phoneLabel, value: cv.phone },
    { key: 'email', label: cvUi.emailLabel, value: cv.email },
    { key: 'addressText', label: cvUi.addressLabel, value: cv.addressText },
    { key: 'seamanBookNumber', label: cvUi.seamanBookLabel, value: cv.seamanBookNumber },
    { key: 'passportNumber', label: cvUi.passportLabel, value: cv.passportNumber },
    { key: 'expectedSalaryText', label: cvUi.expectedSalaryLabel, value: cv.expectedSalaryText },
    { key: 'availabilityText', label: cvUi.availabilityLabel, value: cv.availabilityText },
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
        return `<section class="cv-sec"><h3>${escapeHtml(labels.CERTIFICATES)}</h3><table><thead><tr><th>${escapeHtml(cvUi.printCertColTitle)}</th><th>${escapeHtml(cvUi.printCertColNumber)}</th><th>${escapeHtml(cvUi.printCertColIssuer)}</th><th>${escapeHtml(cvUi.printCertColExpiry)}</th></tr></thead><tbody>${cv.certificates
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
<html lang="${escapeHtml(htmlLang)}">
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
