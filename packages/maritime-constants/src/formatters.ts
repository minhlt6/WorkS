import type { AppLanguage } from './i18n/types';
import { MARITIME_RANKS, RouteScope } from './ranks';
import { VESSEL_TYPES } from './vessels';

export type WageUnit = 'PER_MONTH' | 'PER_DAY';

export function formatMaritimeSalary(
  min: number,
  max: number | null | undefined,
  currency: 'VND' | 'USD',
  lang: AppLanguage = 'vi',
  wageUnit: WageUnit = 'PER_MONTH',
): string {
  const isDay = wageUnit === 'PER_DAY';

  if (currency === 'USD') {
    const minStr = Math.round(min).toLocaleString('en-US');
    const hasMax = Boolean(max && max > min);
    const maxStr = hasMax ? Math.round(max!).toLocaleString('en-US') : '';

    switch (lang) {
      case 'en': {
        const unit = isDay ? 'USD/day' : 'USD/mo';
        return hasMax ? `${minStr} - ${maxStr} ${unit}` : `From ${minStr} ${unit}`;
      }
      case 'zh': {
        const unit = isDay ? 'USD/天' : 'USD/月';
        return hasMax ? `${minStr} - ${maxStr} ${unit}` : `${minStr} ${unit}起`;
      }
      case 'ja': {
        const unit = isDay ? 'USD/日' : 'USD/月';
        return hasMax ? `${minStr} - ${maxStr} ${unit}` : `${minStr} ${unit}〜`;
      }
      case 'ko': {
        const unit = isDay ? 'USD/일' : 'USD/월';
        return hasMax ? `${minStr} - ${maxStr} ${unit}` : `${minStr} ${unit}~`;
      }
      case 'vi':
      default: {
        const unit = isDay ? 'USD/ngày' : 'USD/tháng';
        return hasMax ? `${minStr} - ${maxStr} ${unit}` : `Từ ${minStr} ${unit}`;
      }
    }
  }

  // Chuẩn hóa VNĐ sang đơn vị Triệu (hỗ trợ cả trường hợp truyền 18 hoặc 18000000)
  const toMillions = (val: number) =>
    val >= 100000 ? +(val / 1_000_000).toFixed(1) : +val.toFixed(1);
  const minM = toMillions(min);
  const hasMax = Boolean(max && max > min);
  const maxM = hasMax ? toMillions(max!) : 0;

  switch (lang) {
    case 'en': {
      const unit = isDay ? 'VND/day' : 'VND/mo';
      return hasMax ? `${minM}M - ${maxM}M ${unit}` : `From ${minM}M ${unit}`;
    }
    case 'zh': {
      const unit = isDay ? '越南盾/天' : '越南盾/月';
      return hasMax ? `${minM}M - ${maxM}M ${unit}` : `${minM}M ${unit}起`;
    }
    case 'ja': {
      const unit = isDay ? 'VND/日' : 'VND/月';
      return hasMax ? `${minM}M - ${maxM}M ${unit}` : `${minM}M ${unit}〜`;
    }
    case 'ko': {
      const unit = isDay ? 'VND/일' : 'VND/월';
      return hasMax ? `${minM}M - ${maxM}M ${unit}` : `${minM}M ${unit}~`;
    }
    case 'vi':
    default: {
      const unit = isDay ? 'Triệu VNĐ/ngày' : 'Triệu VNĐ/tháng';
      return hasMax ? `${minM} - ${maxM} ${unit}` : `Từ ${minM} ${unit}`;
    }
  }
}

export function formatJoiningCountdown(
  estimatedSignOnDate: string | null | undefined,
  lang: AppLanguage = 'vi',
  referenceDate: Date = new Date(),
): { label: string; labelVi: string; isSoon: boolean } {
  const buildLabel = (targetLang: AppLanguage): { text: string; isSoon: boolean } => {
    if (!estimatedSignOnDate) {
      const flexible: Record<AppLanguage, string> = {
        vi: 'Lịch nhập tàu linh hoạt',
        en: 'Flexible joining date',
        zh: '登船日期灵活',
        ja: '乗船日相談可',
        ko: '승선 일정 협의',
      };
      return { text: flexible[targetLang], isSoon: false };
    }

    const target = new Date(estimatedSignOnDate);
    if (Number.isNaN(target.getTime())) {
      const prefix: Record<AppLanguage, string> = {
        vi: `Nhập tàu: ${estimatedSignOnDate}`,
        en: `Joining: ${estimatedSignOnDate}`,
        zh: `登船: ${estimatedSignOnDate}`,
        ja: `乗船: ${estimatedSignOnDate}`,
        ko: `승선: ${estimatedSignOnDate}`,
      };
      return { text: prefix[targetLang], isSoon: false };
    }

    const diffDays = Math.ceil((target.getTime() - referenceDate.getTime()) / 86400000);
    if (diffDays <= 0) {
      const nowMap: Record<AppLanguage, string> = {
        vi: 'Nhập tàu ngay',
        en: 'Join immediately',
        zh: '立即登船',
        ja: '即日乗船',
        ko: '즉시 승선',
      };
      return { text: nowMap[targetLang], isSoon: true };
    }

    if (diffDays <= 45) {
      const inDaysMap: Record<AppLanguage, string> = {
        vi: `Nhập tàu sau ${diffDays} ngày`,
        en: `Joining in ${diffDays}d`,
        zh: `${diffDays}天后登船`,
        ja: `${diffDays}日後に乗船`,
        ko: `${diffDays}일 후 승선`,
      };
      return { text: inDaysMap[targetLang], isSoon: diffDays <= 15 };
    }

    const dd = String(target.getDate()).padStart(2, '0');
    const mm = String(target.getMonth() + 1).padStart(2, '0');
    const yyyy = target.getFullYear();
    const dateMap: Record<AppLanguage, string> = {
      vi: `Nhập tàu ${dd}/${mm}/${yyyy}`,
      en: `Join ${yyyy}-${mm}-${dd}`,
      zh: `登船 ${yyyy}-${mm}-${dd}`,
      ja: `乗船 ${yyyy}/${mm}/${dd}`,
      ko: `승선 ${yyyy}-${mm}-${dd}`,
    };
    return { text: dateMap[targetLang], isSoon: false };
  };

  const localized = buildLabel(lang);
  const viResult = lang === 'vi' ? localized : buildLabel('vi');
  return {
    label: localized.text,
    labelVi: viResult.text,
    isSoon: localized.isSoon,
  };
}

export function formatJoiningCountdownVi(
  estimatedSignOnDate: string | null | undefined,
  referenceDate: Date = new Date(),
): { labelVi: string; isSoon: boolean } {
  const res = formatJoiningCountdown(estimatedSignOnDate, 'vi', referenceDate);
  return { labelVi: res.labelVi, isSoon: res.isSoon };
}

export function formatContractDuration(
  contractMonths: number,
  rawToleranceText?: string | null,
  lang: AppLanguage = 'vi',
): string {
  if (lang === 'vi') {
    return rawToleranceText?.trim() || `${contractMonths} tháng (±1)`;
  }

  const raw = rawToleranceText?.trim() ?? '';
  if (raw.includes('2 tháng làm / 1 tháng nghỉ')) {
    const rotationMap: Record<Exclude<AppLanguage, 'vi'>, string> = {
      en: '2 mo on / 1 mo paid off',
      zh: '在船2个月 / 带薪休假1个月',
      ja: '2ヶ月乗船 / 1ヶ月有給休暇',
      ko: '2개월 승선 / 1개월 유급휴가',
    };
    return rotationMap[lang];
  }
  if (raw.includes('4 tháng làm / 2 tháng nghỉ')) {
    const rotationMap: Record<Exclude<AppLanguage, 'vi'>, string> = {
      en: '4 mo on / 2 mo off',
      zh: '在船4个月 / 休假2个月',
      ja: '4ヶ月乗船 / 2ヶ月休暇',
      ko: '4개월 승선 / 2개월 휴가',
    };
    return rotationMap[lang];
  }
  if (raw.includes('6 tuần làm / 6 tuần nghỉ')) {
    const rotationMap: Record<Exclude<AppLanguage, 'vi'>, string> = {
      en: '6 wks on / 6 wks off',
      zh: '6周在船 / 6周休假轮班',
      ja: '6週間乗船 / 6週間休暇',
      ko: '6주 승선 / 6주 휴가 교대',
    };
    return rotationMap[lang];
  }

  switch (lang) {
    case 'en':
      return `${contractMonths} months (±1)`;
    case 'zh':
      return `${contractMonths}个月 (±1)`;
    case 'ja':
      return `${contractMonths}ヶ月 (±1)`;
    case 'ko':
      return `${contractMonths}개월 (±1)`;
  }
}

export function formatVictuallingAllowance(
  rawText?: string | null,
  lang: AppLanguage = 'vi',
): string {
  const raw = rawText?.trim() ?? '';
  if (!raw || lang === 'vi') return raw;

  const dayUnit: Record<Exclude<AppLanguage, 'vi'>, string> = {
    en: '/day',
    zh: '/天',
    ja: '/日',
    ko: '/일',
  };
  const orWord: Record<Exclude<AppLanguage, 'vi'>, string> = {
    en: 'or',
    zh: '或',
    ja: 'または',
    ko: '또는',
  };

  return raw
    .replace(/đ\/ngày/gi, ` VND${dayUnit[lang]}`)
    .replace(/\/ngày/gi, dayUnit[lang])
    .replace(/hoặc/gi, orWord[lang]);
}

/**
 * Tự động gợi ý bộ Chứng chỉ STCW / CoC / Nội địa bắt buộc theo Chức danh + Loại tàu + Tuyến
 * (Học hỏi từ quy trình đăng tin thông minh của Martide & OceanCrew).
 */
export function getRecommendedCertsForJob(
  rankCode: string,
  vesselTypeCode: string,
  routeScope: RouteScope,
): string[] {
  const rank = MARITIME_RANKS.find((r) => r.code === rankCode);
  const vessel = VESSEL_TYPES.find((v) => v.code === vesselTypeCode);

  const certs = new Set<string>(['SEAMAN_BOOK', 'STCW_BST', 'MEDICAL_FITNESS_MLC']);

  if (routeScope === 'INTERNATIONAL' || routeScope === 'BOTH') {
    certs.add('PASSPORT');
    certs.add('STCW_SECURITY_SDSD_SSO');
  }

  if (routeScope === 'DOMESTIC_VRSB') {
    if (rank?.isOfficer) {
      certs.add('COC_DOMESTIC_VRSB');
    }
  } else {
    if (rank?.isOfficer) {
      certs.add('COC_STCW_OFFICER');
      certs.add('STCW_AFF');
      certs.add('STCW_PSCRB');
      if (rank.department === 'DECK') {
        certs.add('STCW_ECDIS');
        certs.add('STCW_GMDSS');
      }
    } else if (rank?.department === 'DECK' || rank?.department === 'ENGINE') {
      certs.add('COP_STCW_RATING');
    }
  }

  if (rank?.code === 'CHIEF_COOK') {
    certs.add('MLC_SHIPS_COOK');
  }

  if (rank?.code === 'DPO') {
    certs.add('DP_NI_CERTIFICATE');
    certs.add('OFFSHORE_BOSIET_HUET');
  } else if (vesselTypeCode === 'OFFSHORE_VESSEL') {
    certs.add('OFFSHORE_BOSIET_HUET');
  }

  if (rank?.code === 'ETO' && routeScope !== 'DOMESTIC_VRSB') {
    certs.add('STCW_HIGH_VOLTAGE');
  }

  if (vessel?.requiresTankerEndorsement) {
    certs.add('STCW_TANKER_BASIC');
    if (rank?.isOfficer || rank?.code === 'PUMPMAN') {
      certs.add('STCW_TANKER_ADVANCED');
    }
  }

  return Array.from(certs);
}
