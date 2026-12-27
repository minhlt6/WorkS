import type { AppLanguage } from './i18n/types';
import { MARITIME_RANKS } from './ranks';

/**
 * Chấm điểm "Công việc liên quan" cho trang chi tiết tin tuyển dụng.
 * Dùng chung cho Backend (xếp hạng) và Mobile (dự phòng khi đọc từ cache sàn việc làm),
 * để hai bên luôn cho ra cùng thứ tự và cùng lý do hiển thị.
 */
export type RelatedJobReasonCode =
  | 'SAME_RANK'
  | 'ADJACENT_RANK'
  | 'SAME_DEPARTMENT'
  | 'SAME_VESSEL_TYPE'
  | 'SAME_VESSEL'
  | 'SAME_COMPANY'
  | 'SIMILAR_SALARY'
  | 'NEARBY_JOINING'
  | 'SAME_PORT';

export interface RelatedJobComparable {
  id: string;
  rankCode: string;
  department?: string | null;
  vesselTypeCode: string;
  companyId: string;
  vesselId?: string | null;
  routeScope?: string | null;
  joiningPortCode?: string | null;
  salaryMin: number;
  salaryMax?: number | null;
  currency: string;
  estimatedSignOnDate?: string | null;
  isUrgent?: boolean;
}

export interface RelatedJobScore {
  score: number;
  reasons: RelatedJobReasonCode[];
}

/** Ngưỡng tối thiểu để được coi là "liên quan" (phải khớp ít nhất chức danh gần hoặc loại tàu). */
export const RELATED_JOB_MIN_SCORE = 25;
export const RELATED_JOB_LIMIT = 4;

const VND_PER_USD = 25_400;

const rankIndexByDept = (() => {
  const map = new Map<string, { dept: string; index: number }>();
  const byDept = new Map<string, typeof MARITIME_RANKS[number][]>();
  for (const r of MARITIME_RANKS) {
    const list = byDept.get(r.department) ?? [];
    list.push(r);
    byDept.set(r.department, list);
  }
  for (const [dept, list] of byDept) {
    [...list]
      .sort((a, b) => a.seniorityOrder - b.seniorityOrder)
      .forEach((r, index) => map.set(r.code, { dept, index }));
  }
  return map;
})();

function toApproxUsd(amount: number, currency: string): number {
  return currency === 'VND' ? amount / VND_PER_USD : amount;
}

function salaryMid(j: RelatedJobComparable): number {
  const max = j.salaryMax && j.salaryMax > 0 ? j.salaryMax : j.salaryMin;
  return toApproxUsd((j.salaryMin + max) / 2, j.currency);
}

export function scoreRelatedJob(
  base: RelatedJobComparable,
  candidate: RelatedJobComparable,
): RelatedJobScore {
  if (base.id === candidate.id) return { score: 0, reasons: [] };

  let score = 0;
  const reasons: RelatedJobReasonCode[] = [];

  // 1. Chức danh: cùng chức danh > chức danh kề cận (lên/xuống 1 bậc cùng bộ phận) > cùng bộ phận
  if (candidate.rankCode === base.rankCode) {
    score += 40;
    reasons.push('SAME_RANK');
  } else {
    const a = rankIndexByDept.get(base.rankCode);
    const b = rankIndexByDept.get(candidate.rankCode);
    if (a && b && a.dept === b.dept && Math.abs(a.index - b.index) === 1) {
      score += 22;
      reasons.push('ADJACENT_RANK');
    } else if (
      (base.department && candidate.department && base.department === candidate.department) ||
      (a && b && a.dept === b.dept)
    ) {
      score += 8;
      reasons.push('SAME_DEPARTMENT');
    }
  }

  // 2. Loại tàu & con tàu
  if (candidate.vesselTypeCode === base.vesselTypeCode) {
    score += 25;
    reasons.push('SAME_VESSEL_TYPE');
  }
  if (base.vesselId && candidate.vesselId && base.vesselId === candidate.vesselId) {
    score += 10;
    reasons.push('SAME_VESSEL');
  }

  // 3. Cùng công ty
  if (candidate.companyId === base.companyId) {
    score += 12;
    reasons.push('SAME_COMPANY');
  }

  // 4. Lương tương đương (±20% quy đổi USD)
  const baseMid = salaryMid(base);
  const candMid = salaryMid(candidate);
  if (baseMid > 0 && candMid > 0 && Math.abs(candMid - baseMid) / baseMid <= 0.2) {
    score += 8;
    reasons.push('SIMILAR_SALARY');
  }

  // 5. Lịch nhập tàu gần nhau (trong 21 ngày)
  if (base.estimatedSignOnDate && candidate.estimatedSignOnDate) {
    const d1 = Date.parse(base.estimatedSignOnDate);
    const d2 = Date.parse(candidate.estimatedSignOnDate);
    if (!Number.isNaN(d1) && !Number.isNaN(d2) && Math.abs(d1 - d2) <= 21 * 86_400_000) {
      score += 6;
      reasons.push('NEARBY_JOINING');
    }
  }

  // 6. Cùng cảng nhập tàu, cùng tuyến
  if (base.joiningPortCode && candidate.joiningPortCode === base.joiningPortCode) {
    score += 5;
    reasons.push('SAME_PORT');
  }
  if (
    base.routeScope &&
    base.routeScope !== 'BOTH' &&
    candidate.routeScope === base.routeScope
  ) {
    score += 3;
  }

  if (candidate.isUrgent) score += 1;

  return { score, reasons };
}

/** Xếp hạng & cắt danh sách công việc liên quan (lọc bỏ những tin chỉ trùng yếu tố phụ). */
export function rankRelatedJobs<T>(
  base: RelatedJobComparable,
  candidates: readonly T[],
  toComparable: (item: T) => RelatedJobComparable,
  limit: number = RELATED_JOB_LIMIT,
): Array<{ item: T; score: number; reasons: RelatedJobReasonCode[] }> {
  return candidates
    .map((item) => ({ item, ...scoreRelatedJob(base, toComparable(item)) }))
    .filter((r) => r.score >= RELATED_JOB_MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

const REASON_LABELS: Record<RelatedJobReasonCode, Record<AppLanguage, string>> = {
  SAME_RANK: { vi: 'Cùng chức danh', en: 'Same rank', zh: '同职务', ja: '同じ職位', ko: '동일 직급' },
  ADJACENT_RANK: {
    vi: 'Chức danh kề cận',
    en: 'Adjacent rank',
    zh: '相邻职务',
    ja: '隣接する職位',
    ko: '인접 직급',
  },
  SAME_DEPARTMENT: {
    vi: 'Cùng bộ phận',
    en: 'Same department',
    zh: '同部门',
    ja: '同じ部門',
    ko: '동일 부서',
  },
  SAME_VESSEL_TYPE: {
    vi: 'Cùng loại tàu',
    en: 'Same vessel type',
    zh: '同船型',
    ja: '同じ船種',
    ko: '동일 선종',
  },
  SAME_VESSEL: { vi: 'Cùng con tàu', en: 'Same vessel', zh: '同一艘船', ja: '同じ船', ko: '동일 선박' },
  SAME_COMPANY: {
    vi: 'Cùng công ty',
    en: 'Same company',
    zh: '同一公司',
    ja: '同じ会社',
    ko: '동일 회사',
  },
  SIMILAR_SALARY: {
    vi: 'Lương tương đương',
    en: 'Similar pay',
    zh: '薪资相近',
    ja: '同水準の給与',
    ko: '유사 급여',
  },
  NEARBY_JOINING: {
    vi: 'Lịch nhập tàu gần',
    en: 'Close joining date',
    zh: '登船日期相近',
    ja: '乗船日が近い',
    ko: '승선일 근접',
  },
  SAME_PORT: {
    vi: 'Cùng cảng nhập tàu',
    en: 'Same joining port',
    zh: '同一登船港',
    ja: '同じ乗船港',
    ko: '동일 승선항',
  },
};

export function getRelatedReasonLabel(code: RelatedJobReasonCode, language: AppLanguage): string {
  return REASON_LABELS[code]?.[language] ?? REASON_LABELS[code]?.vi ?? code;
}
