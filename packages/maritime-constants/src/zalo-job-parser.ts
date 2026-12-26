import { getRecommendedCertsForJob, formatMaritimeSalary } from './formatters';
import { MARITIME_RANKS, type RouteScope } from './ranks';
import { MARITIME_PORTS, VESSEL_TYPES } from './vessels';

export interface ParsedZaloPositionItem {
  rankCode: string;
  rankNameVi: string;
  vacanciesCount: number;
  salaryMin?: number;
  salaryMax?: number | null;
  currency?: 'USD' | 'VND';
}

export interface ParsedZaloJobDraft {
  rawText: string;
  positions: ParsedZaloPositionItem[];
  primaryRankCode: string;
  vacanciesCount: number;
  vesselTypeCode: string;
  routeScope: RouteScope;
  routeLabelVi: string;
  minDwt: number | null;
  minEngineKw: number | null;
  joiningPortCode: string;
  estimatedSignOnDate: string;
  contractMonths: number;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: 'USD' | 'VND';
  victuallingAllowanceText: string;
  victuallingMode: 'ONBOARD_CATERING' | 'CASH_ALLOWANCE';
  isUrgent: boolean;
  acceptsCadet: boolean;
  acceptsFirstInRank: boolean;
  recommendedCertCodes: string[];
  ambiguitiesVi: string[];
}

function wb(pattern: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${pattern})(?![\\p{L}\\p{N}])`, 'iu');
}

const RANK_SHORTHAND_PATTERNS: ReadonlyArray<{ code: string; regex: RegExp }> = [
  { code: 'MASTER', regex: wb('thuy[eề]n\\s*tr[uư][oở]ng|capt(?:ain)?|master|tt') },
  {
    code: 'CHIEF_OFFICER',
    regex: wb('[đd][aạ]i\\s*ph[oó]|c\\s*\\/\\s*o|c\\.o|chief\\s*(?:officer|mate)|[đd]p|co'),
  },
  { code: 'SECOND_OFFICER', regex: wb('ph[oó]\\s*(?:hai|2)|2\\s*\\/\\s*o|2nd\\s*off(?:icer)?|p2|2o') },
  { code: 'THIRD_OFFICER', regex: wb('ph[oó]\\s*(?:ba|3)|3\\s*\\/\\s*o|3rd\\s*off(?:icer)?|p3|3o') },
  { code: 'DPO', regex: wb('dpo|[đd][iị]nh\\s*v[iị]\\s*[đd][oộ]ng') },
  { code: 'CHIEF_ENGINEER', regex: wb('m[aá]y\\s*tr[uư][oở]ng|c\\s*\\/\\s*e|chief\\s*eng(?:ineer)?|mt|ce') },
  { code: 'SECOND_ENGINEER', regex: wb('m[aá]y\\s*(?:hai|2)|2\\s*\\/\\s*e|2nd\\s*eng(?:ineer)?|m2|2e') },
  { code: 'THIRD_ENGINEER', regex: wb('m[aá]y\\s*(?:ba|3)|3\\s*\\/\\s*e|3rd\\s*eng(?:ineer)?|m3|3e') },
  { code: 'FOURTH_ENGINEER', regex: wb('m[aá]y\\s*(?:t[uư]|4)|4\\s*\\/\\s*e|m4|4e') },
  { code: 'ETO', regex: wb('eto|s[iĩ]\\s*quan\\s*[đd]i[eệ]n|[đd]i[eệ]n\\s*tr[uư][oở]ng') },
  { code: 'ETR', regex: wb('etr|th[oợ]\\s*[đd]i[eệ]n') },
  { code: 'BOSUN', regex: wb('th[uủ]y\\s*th[uủ]\\s*tr[uư][oở]ng|bosun|bsn|ttt') },
  { code: 'PUMPMAN', regex: wb('th[oợ]\\s*b[oơ]m|pumpman') },
  { code: 'ABLE_SEAMAN', regex: wb('th[uủ]y\\s*th[uủ]\\s*ab|able\\s*seaman|ab') },
  { code: 'ORDINARY_SEAMAN', regex: wb('th[uủ]y\\s*th[uủ]\\s*(?:ph[oổ]\\s*th[oô]ng|os)|os') },
  { code: 'FITTER', regex: wb('th[oợ]\\s*(?:c[aả]|h[aà]n|ti[eệ]n)|fitter|welder') },
  { code: 'OILER', regex: wb('th[oợ]\\s*m[aá]y|oiler|olr') },
  { code: 'WIPER', regex: wb('wiper|th[oợ]\\s*m[aá]y\\s*t[aậ]p\\s*s[uự]') },
  { code: 'DECK_CADET', regex: wb('cadet\\s*boong|th[uự]c\\s*t[aậ]p\\s*(?:sinh\\s*)?boong|d\\s*\\/\\s*c') },
  { code: 'ENGINE_CADET', regex: wb('cadet\\s*m[aá]y|th[uự]c\\s*t[aậ]p\\s*(?:sinh\\s*)?m[aá]y|e\\s*\\/\\s*c') },
  { code: 'ELECTRO_CADET', regex: wb('cadet\\s*[đd]i[eệ]n|eto\\s*cadet') },
  { code: 'CHIEF_COOK', regex: wb('b[eế]p\\s*tr[uư][oở]ng|chief\\s*cook|c\\s*\\/\\s*ck|[đd][aầ]u\\s*b[eế]p') },
  { code: 'SECOND_COOK', regex: wb('c[aấ]p\\s*d[uư][oỡ]ng|ph[uụ]\\s*b[eế]p') },
  { code: 'MESSMAN', regex: wb('ph[uụ]c\\s*v[uụ]|messman|steward') },
];

const VESSEL_SHORTHAND_PATTERNS: ReadonlyArray<{ code: string; regex: RegExp }> = [
  { code: 'LPG_LNG_CARRIER', regex: wb('lpg|lng|kh[ií]\\s*h[oó]a\\s*l[oỏ]ng|t[aà]u\\s*gas') },
  { code: 'CHEMICAL_TANKER', regex: wb('h[oó]a\\s*ch[aấ]t|chem(?:ical)?') },
  { code: 'OIL_TANKER', regex: wb('t[aà]u\\s*d[aầ]u|oil\\s*tanker|tanker|ch[oở]\\s*d[aầ]u') },
  { code: 'CONTAINER', regex: wb('container|t[aà]u\\s*cont|cont') },
  { code: 'OFFSHORE_VESSEL', regex: wb('offshore|ahts|psv|d[iị]ch\\s*v[uụ]\\s*d[aầ]u\\s*kh[ií]') },
  { code: 'VRSB_COASTAL', regex: wb('vr[\\s-]*sb|p?ha\\s*s[oô]ng\\s*bi[eể]n|s[oô]ng\\s*pha\\s*bi[eể]n') },
  { code: 'TUG_BARGE', regex: wb('s[aà]\\s*lan|x[aà]\\s*lan|lai\\s*d[aắ]t|tug') },
  { code: 'DREDGER_CONSTRUCTION', regex: wb('n[aạ]o\\s*v[eé]t|dredger|c[oô]ng\\s*tr[iì]nh') },
  { code: 'RO_RO_CAR_CARRIER', regex: wb('ro[\\s-]*ro|pctc|pcc|ch[oở]\\s*[oô]\\s*t[oô]') },
  { code: 'REEFER_VESSEL', regex: wb('[đd][oô]ng\\s*l[aạ]nh|t[aà]u\\s*reefer') },
  { code: 'PASSENGER_CRUISE', regex: wb('t[aà]u\\s*kh[aá]ch|du\\s*l[iị]ch|cruise') },
  { code: 'GENERAL_CARGO', regex: wb('b[aá]ch\\s*h[oó]a|t[oổ]ng\\s*h[oợ]p|general\\s*cargo') },
  { code: 'BULK_CARRIER', regex: wb('h[aà]ng\\s*r[oờ]i|bulk|t[aà]u\\s*h[aà]ng') },
];

const PORT_SHORTHAND_PATTERNS: ReadonlyArray<{ code: string; regex: RegExp }> = [
  { code: 'VN_HPH', regex: wb('h[aả]i\\s*ph[oò]ng|l[aạ]ch\\s*huy[eệ]n|[oở]\\s*hp|t[aạ]i\\s*hp|c[aả]ng\\s*hp|hp') },
  { code: 'VN_QNI', regex: wb('qu[aả]ng\\s*ninh|c[aẩ]m\\s*ph[aả]|c[aá]i\\s*l[aâ]n|h[oò]n\\s*gai|qn') },
  { code: 'VN_NSN', regex: wb('nghi\\s*s[oơ]n|thanh\\s*h[oó]a') },
  { code: 'VN_DAD', regex: wb('[đd][aà]\\s*n[aẵ]ng|ti[eê]n\\s*sa') },
  { code: 'VN_DQT', regex: wb('dung\\s*qu[aấ]t|qu[aả]ng\\s*ng[aã]i') },
  { code: 'VN_QNH', regex: wb('quy\\s*nh[oơ]n') },
  { code: 'VN_CMT', regex: wb('c[aá]i\\s*m[eé]p|th[iị]\\s*v[aả]i|v[uũ]ng\\s*t[aà]u|ph[uú]\\s*m[yỹ]|vt') },
  { code: 'VN_SGN', regex: wb('c[aá]t\\s*l[aá]i|hi[eệ]p\\s*ph[uư][oớ]c|tp\\.?\\s*hcm|s[aà]i\\s*g[oò]n|hcm|sgn') },
  { code: 'VN_VCA', regex: wb('c[aầ]n\\s*th[oơ]') },
  { code: 'SG_SIN', regex: wb('singapore|sing') },
  { code: 'HK_HKG', regex: wb('hong\\s*kong|h[oồ]ng\\s*k[oô]ng') },
  { code: 'KR_PUS', regex: wb('busan|h[aà]n\\s*qu[oố]c') },
  { code: 'JP_TYO', regex: wb('yokohama|tokyo|nh[aậ]t\\s*b[aả]n') },
  { code: 'AE_FJR', regex: wb('fujairah|dubai|uae') },
];

function extractPositions(text: string): ParsedZaloPositionItem[] {
  const found: Array<{ index: number; item: ParsedZaloPositionItem }> = [];
  const usedCodes = new Set<string>();

  for (const pat of RANK_SHORTHAND_PATTERNS) {
    const match = pat.regex.exec(text);
    if (!match || usedCodes.has(pat.code)) continue;
    usedCodes.add(pat.code);

    const beforeSlice = text.slice(Math.max(0, match.index - 10), match.index);
    const countMatch = beforeSlice.match(/(\d{1,2})\s*$/);
    const count = countMatch ? Math.max(1, Math.min(20, parseInt(countMatch[1]!, 10))) : 1;
    const rankDef = MARITIME_RANKS.find((r) => r.code === pat.code);

    found.push({
      index: match.index,
      item: {
        rankCode: pat.code,
        rankNameVi: rankDef?.nameVi ?? pat.code,
        vacanciesCount: count,
      },
    });
  }

  found.sort((a, b) => a.index - b.index);
  return found.map((f) => f.item);
}

function parseDwt(text: string): number | null {
  const explicitDwt = text.match(/(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(k|ngh[iì]n)?\s*(?:dwt|t[aấ]n)\b/i);
  if (explicitDwt) {
    const rawNum = explicitDwt[1]!;
    const hasK = Boolean(explicitDwt[2]);
    if (hasK) {
      return Math.round(parseFloat(rawNum.replace(',', '.')) * 1000);
    }
    const cleaned = rawNum.replace(/[.,]/g, '');
    const val = parseInt(cleaned, 10);
    return val > 0 && val < 500_000 ? val : null;
  }

  // Shorthand like "hàng 28k", "tàu 58k", "bulk 38k"
  const shortK = text.match(/(?:h[aà]ng|r[oờ]i|bulk|cont|d[aầ]u|tanker|t[aà]u|vrsb|vr-sb)\s+(\d{1,3}(?:[.,]\d+)?)\s*k\b/i);
  if (shortK) {
    const val = Math.round(parseFloat(shortK[1]!.replace(',', '.')) * 1000);
    return val >= 500 && val <= 400_000 ? val : null;
  }

  return null;
}

function parseEngineKw(text: string): number | null {
  const kwMatch = text.match(/(\d{1,2}[.,]\d{3}|\d{3,5})\s*kw\b/i);
  if (!kwMatch) return null;
  const val = parseInt(kwMatch[1]!.replace(/[.,]/g, ''), 10);
  return val >= 100 && val <= 120_000 ? val : null;
}

function parseSignOnDate(text: string, referenceDate: Date): { iso: string; wasExplicit: boolean } {
  const fullDate = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
  if (fullDate) {
    const dd = fullDate[1]!.padStart(2, '0');
    const mm = fullDate[2]!.padStart(2, '0');
    const yyyy = fullDate[3]!;
    return { iso: `${yyyy}-${mm}-${dd}`, wasExplicit: true };
  }

  const shortDate = text.match(/(?:ng[aà]y|nh[aậ]p|d[uự]\s*ki[eế]n|bay|t[uừ]|hp|sg|vt|qn|\s)\b(\d{1,2})\/(\d{1,2})\b/i);
  if (shortDate) {
    const day = parseInt(shortDate[1]!, 10);
    const month = parseInt(shortDate[2]!, 10);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      let year = referenceDate.getFullYear();
      const candidate = new Date(year, month - 1, day);
      if (candidate.getTime() < referenceDate.getTime() - 7 * 86_400_000) {
        year += 1;
      }
      const mm = String(month).padStart(2, '0');
      const dd = String(day).padStart(2, '0');
      return { iso: `${year}-${mm}-${dd}`, wasExplicit: true };
    }
  }

  const isImmediate = /\b(?:nh[aậ]p\s*ngay|bay\s*ngay|thay\s*ca\s*g[aấ]p|g[aấ]p\s*24|g[aấ]p\s*48)\b/i.test(text);
  const fallback = new Date(referenceDate.getTime() + (isImmediate ? 3 : 10) * 86_400_000);
  return { iso: fallback.toISOString().slice(0, 10), wasExplicit: isImmediate };
}

function parseSalary(text: string): {
  min: number | null;
  max: number | null;
  currency: 'USD' | 'VND';
} {
  // USD range or single value: "3200-3500$", "3.200 - 3.500 USD", "lương 4500 usd"
  const usdRange = text.match(
    /(\d{1,2}[.,]\d{3}|\d{3,5})\s*(?:-|–|~|[đd][eế]n)\s*(\d{1,2}[.,]\d{3}|\d{3,5})\s*(?:\$|usd)\b/i,
  );
  if (usdRange) {
    const min = parseInt(usdRange[1]!.replace(/[.,]/g, ''), 10);
    const max = parseInt(usdRange[2]!.replace(/[.,]/g, ''), 10);
    return { min, max: max > min ? max : null, currency: 'USD' };
  }

  const usdSingle = text.match(/(?:l[uư][oơ]ng\s*)?(\d{1,2}[.,]\d{3}|\d{3,5})\s*(?:\$|usd)(?!\s*\/\s*ng[aà]y)/i);
  if (usdSingle) {
    const min = parseInt(usdSingle[1]!.replace(/[.,]/g, ''), 10);
    if (min >= 300) {
      return { min, max: null, currency: 'USD' };
    }
  }

  // VND in triệu: "18-22tr", "25 triệu", "18tr5"
  const vndRange = text.match(
    /(\d{1,3}(?:[.,]\d)?)\s*(?:-|–|~|[đd][eế]n)\s*(\d{1,3}(?:[.,]\d)?)\s*(?:tr(?:i[eệ]u)?|c[uủ])\b/i,
  );
  if (vndRange) {
    const min = Math.round(parseFloat(vndRange[1]!.replace(',', '.')) * 1_000_000);
    const max = Math.round(parseFloat(vndRange[2]!.replace(',', '.')) * 1_000_000);
    return { min, max: max > min ? max : null, currency: 'VND' };
  }

  const vndSingle = text.match(/(\d{1,3})(?:tr(\d))?\s*(?:tr(?:i[eệ]u)?|c[uủ])\b/i);
  if (vndSingle) {
    const base = parseInt(vndSingle[1]!, 10);
    const dec = vndSingle[2] ? parseInt(vndSingle[2], 10) * 0.1 : 0;
    return { min: Math.round((base + dec) * 1_000_000), max: null, currency: 'VND' };
  }

  return { min: null, max: null, currency: 'USD' };
}

/**
 * Tách tự động tin tuyển dụng Zalo/Facebook viết tắt của Cán bộ Crewing thành bản nháp có cấu trúc
 * kèm danh sách điểm mơ hồ cần hỏi lại (Đợt 2 — Mục 2.1).
 */
export function parseZaloRecruitmentShorthand(
  rawInput: string,
  referenceDate: Date = new Date(),
): ParsedZaloJobDraft {
  const text = rawInput.trim();
  const ambiguitiesVi: string[] = [];

  const positions = extractPositions(text);
  const primaryRankCode = positions[0]?.rankCode ?? 'CHIEF_OFFICER';
  const vacanciesCount = positions[0]?.vacanciesCount ?? 1;

  if (positions.length === 0) {
    ambiguitiesVi.push('Chưa nhận diện rõ chức danh viết tắt — đã mặc định Đại phó (C/O), vui lòng kiểm tra lại.');
  } else if (positions.length > 1) {
    const others = positions
      .slice(1)
      .map((p) => `${p.vacanciesCount} ${p.rankNameVi}`)
      .join(', ');
    ambiguitiesVi.push(
      `Tin gốc có ${positions.length} chức danh (đang nạp: ${positions[0]!.vacanciesCount} ${positions[0]!.rankNameVi}; còn lại: ${others}) — có thể bấm chuyển chức danh bên dưới để đăng tiếp.`,
    );
  }

  let vesselTypeCode = 'BULK_CARRIER';
  let matchedVessel = false;
  for (const pat of VESSEL_SHORTHAND_PATTERNS) {
    if (pat.regex.test(text)) {
      vesselTypeCode = pat.code;
      matchedVessel = true;
      break;
    }
  }
  if (!matchedVessel) {
    ambiguitiesVi.push('Chưa nêu rõ loại tàu — tạm chọn Tàu hàng rời (Bulk Carrier).');
  }

  const isDomesticHint =
    vesselTypeCode === 'VRSB_COASTAL' ||
    vesselTypeCode === 'TUG_BARGE' ||
    wb('n[oộ]i\\s*[đd][iị]a|vr[\\s-]*sb|b[aắ]c\\s*nam|ven\\s*bi[eể]n').test(text);
  const isIntlHint = wb(
    'qu[oố]c\\s*t[eế]|[đd][oô]ng\\s*nam\\s*[aá]|[đd]n[aá]|ch[aâ]u\\s*[aá]|[đd][oô]ng\\s*b[aắ]c\\s*[aá]|nh[aậ]t|h[aà]n|sing|worldwide|vi[eễ]n\\s*d[uư][oơ]ng',
  ).test(text);

  let routeScope: RouteScope = 'INTERNATIONAL';
  let routeLabelVi = 'Tuyến Đông Nam Á / Đông Bắc Á';
  if (isDomesticHint && !isIntlHint) {
    routeScope = 'DOMESTIC_VRSB';
    routeLabelVi = 'Tuyến Nội địa Bắc - Trung - Nam / VR-SB';
  } else if (!isDomesticHint && !isIntlHint) {
    ambiguitiesVi.push('Chưa rõ tuyến chạy Nội địa VR-SB hay Quốc tế — vui lòng xác nhận phạm vi tuyến.');
  }

  if (wb('[đd][oô]ng\\s*nam\\s*[aá]|[đd]n[aá]').test(text)) {
    routeLabelVi = 'Tuyến Nội Á - Đông Nam Á';
  } else if (wb('nh[aậ]t|h[aà]n|[đd][oô]ng\\s*b[aắ]c\\s*[aá]').test(text)) {
    routeLabelVi = 'Tuyến Đông Bắc Á (Việt Nam - Nhật Bản - Hàn Quốc)';
  }

  let joiningPortCode = 'VN_HPH';
  let matchedPort = false;
  for (const pat of PORT_SHORTHAND_PATTERNS) {
    if (pat.regex.test(text)) {
      joiningPortCode = pat.code;
      matchedPort = true;
      break;
    }
  }
  if (!matchedPort) {
    ambiguitiesVi.push('Chưa ghi rõ cảng nhập tàu — tạm chọn Cảng Hải Phòng.');
  }

  const minDwt = parseDwt(text);
  const minEngineKw = parseEngineKw(text);
  const signOn = parseSignOnDate(text, referenceDate);
  if (!signOn.wasExplicit) {
    ambiguitiesVi.push('Chưa có ngày nhập tàu cụ thể — tạm đặt lịch dự kiến sau 10 ngày.');
  }

  const contractMatch = text.match(/(?:h[đd]|h[oợ]p\s*[đd][oồ]ng)\s*(\d{1,2})\s*(?:th(?:[aá]ng)?|m)?/i) ??
    text.match(/\b(\d{1,2})\s*th[aá]ng\b/i);
  const contractMonths = contractMatch
    ? Math.max(1, Math.min(24, parseInt(contractMatch[1]!, 10)))
    : 6;

  const salary = parseSalary(text);
  const effectiveCurrency: 'USD' | 'VND' =
    salary.min !== null
      ? salary.currency
      : routeScope === 'DOMESTIC_VRSB'
        ? 'VND'
        : 'USD';
  if (salary.min === null) {
    ambiguitiesVi.push('Tin Zalo chưa ghi mức lương — vui lòng nhập khoảng lương trước khi đăng.');
  }

  const victCash = wb(
    'ti[eề]n\\s*[aă]n\\s*ti[eề]n\\s*m[aặ]t|tr[aả]\\s*ti[eề]n\\s*m[aặ]t|tr[aả]\\s*ti[eề]n\\s*[aă]n|c[oộ]ng\\s*ti[eề]n\\s*[aă]n|ph[uụ]\\s*c[aấ]p\\s*[aă]n\\s*ti[eề]n\\s*m[aặ]t',
  ).test(text);
  const victUsdMatch = text.match(/(?:[aă]n|victualling)\s*(\d{1,2}(?:[.,]\d)?)\s*(?:\$|usd)/i);
  const victVndMatch = text.match(/(?:[aă]n)\s*(\d{2,3})\s*k\b/i);
  const victuallingAllowanceText = victUsdMatch
    ? `${victUsdMatch[1]} USD/ngày`
    : victVndMatch
      ? `${victVndMatch[1]}.000đ/ngày`
      : effectiveCurrency === 'VND'
        ? '130.000đ/ngày'
        : '10 USD/ngày';

  const isUrgent = wb('g[aấ]p|thay\\s*ca\\s*g[aấ]p|nh[aậ]p\\s*ngay|bay\\s*ngay|urgent').test(text);
  const acceptsCadet =
    primaryRankCode.endsWith('_CADET') ||
    wb('nh[aậ]n\\s*cadet|th[uự]c\\s*t[aậ]p\\s*sinh|sinh\\s*vi[eê]n\\s*m[oớ]i').test(text);
  const acceptsFirstInRank = wb(
    'm[oớ]i\\s*l[eê]n\\s*b[aằ]ng|m[oớ]i\\s*n[aâ]ng\\s*b[aằ]ng|m[oớ]i\\s*l[eê]n\\s*ch[uứ]c|m[oớ]i\\s*n[aâ]ng\\s*ch[uứ]c|l[aầ]n\\s*[đd][aầ]u\\s*(?:[đd][aả]m\\s*nhi[eệ]m|gi[uữ]\\s*ch[uứ]c)|first[\\s-]*in[\\s-]*rank',
  ).test(text);

  const recommendedCertCodes = getRecommendedCertsForJob(
    primaryRankCode,
    vesselTypeCode,
    routeScope,
  );

  return {
    rawText: text,
    positions:
      positions.length > 0
        ? positions
        : [{ rankCode: primaryRankCode, rankNameVi: 'Đại phó', vacanciesCount: 1 }],
    primaryRankCode,
    vacanciesCount,
    vesselTypeCode,
    routeScope,
    routeLabelVi,
    minDwt,
    minEngineKw,
    joiningPortCode,
    estimatedSignOnDate: signOn.iso,
    contractMonths,
    salaryMin: salary.min,
    salaryMax: salary.max,
    currency: effectiveCurrency,
    victuallingAllowanceText,
    victuallingMode: victCash ? 'CASH_ALLOWANCE' : 'ONBOARD_CATERING',
    isUrgent,
    acceptsCadet,
    acceptsFirstInRank,
    recommendedCertCodes,
    ambiguitiesVi,
  };
}

export interface ZaloShareCardInput {
  id: string;
  rankCode: string;
  vesselTypeCode: string;
  companyName: string;
  isVerifiedCompany?: boolean;
  dwt?: number | null;
  engineKw?: number | null;
  salaryMin: number;
  salaryMax?: number | null;
  currency: 'USD' | 'VND';
  wageUnit?: 'PER_MONTH' | 'PER_DAY';
  victuallingAllowanceText: string;
  victuallingMode?: 'ONBOARD_CATERING' | 'CASH_ALLOWANCE';
  joiningPortCode: string;
  estimatedSignOnDate: string;
  contractMonths: number;
  status?: string;
  isUrgent?: boolean;
  vacanciesCount?: number;
  webBaseUrl?: string;
}

/**
 * Tạo Thẻ Tin Tàu chuẩn gọn đẹp + Link Web nhẹ (không bắt cài App) để Cán bộ Crewing hoặc anh em
 * thuyền viên dán thẳng vào nhóm Zalo / Facebook.
 */
export function formatZaloJobShareCard(input: ZaloShareCardInput): {
  shareText: string;
  lightWebUrl: string;
} {
  const rank = MARITIME_RANKS.find((r) => r.code === input.rankCode);
  const vesselType = VESSEL_TYPES.find((v) => v.code === input.vesselTypeCode);
  const port = MARITIME_PORTS.find((p) => p.code === input.joiningPortCode);

  const isHiring = !input.status || input.status === 'ACTIVE';
  const statusBadge = isHiring
    ? input.isUrgent
      ? '🟠 ĐANG TUYỂN THAY CA GẤP'
      : '🟢 ĐANG CÒN TUYỂN'
    : '🔴 ĐÃ TUYỂN ĐỦ / TẠM ĐÓNG';

  const rankText = rank ? `${rank.nameVi.toUpperCase()} (${rank.shortCode})` : input.rankCode;
  const vesselText = vesselType ? vesselType.nameVi.split(' (')[0] : input.vesselTypeCode;
  const dwtText = input.dwt && input.dwt > 0 ? ` · ${input.dwt.toLocaleString('en-US')} DWT` : '';
  const kwText =
    input.engineKw && input.engineKw > 0 ? ` · Máy ${input.engineKw.toLocaleString('en-US')} kW` : '';
  const salaryText = formatMaritimeSalary(
    input.salaryMin,
    input.salaryMax,
    input.currency,
    'vi',
    input.wageUnit ?? 'PER_MONTH',
  );
  const victLabel =
    input.victuallingMode === 'CASH_ALLOWANCE' ? 'Phụ cấp ăn tiền mặt' : 'Định mức ăn trên tàu';
  const portText = port ? port.nameVi.split(' /')[0] : input.joiningPortCode;
  const qty = input.vacanciesCount && input.vacanciesCount > 1 ? ` (${input.vacanciesCount} vị trí)` : '';

  const base = (input.webBaseUrl ?? 'https://crewlink.vn').replace(/\/+$/, '');
  const lightWebUrl = `${base}/jobs/${input.id}`;

  const lines = [
    `⚓ [CrewLink VN] ${statusBadge}`,
    `• Vị trí: ${rankText}${qty} — ${vesselText}${dwtText}${kwText}`,
    `• Đơn vị: ${input.companyName}${input.isVerifiedCompany ? ' ✔ (Đã xác thực KYC)' : ''}`,
    `• Thu nhập: ${salaryText} · Hợp đồng ${input.contractMonths} tháng (±1)`,
    `• ${victLabel}: ${input.victuallingAllowanceText} · Cam kết 0 thu phí MLC`,
    `• Nhập tàu: ${portText} · Dự kiến ${input.estimatedSignOnDate}`,
    `👉 Xem chi tiết & báo trạng thái còn tuyển trực tiếp (không cần cài App): ${lightWebUrl}`,
  ];

  return {
    shareText: lines.join('\n'),
    lightWebUrl,
  };
}
