import { evaluateCertificateExpiry } from './certificates';
import { MARITIME_RANKS } from './ranks';

export interface CandidateCertInput {
  certTypeCode: string;
  expiryDate?: string | null;
}

export interface CandidateSeaServiceInput {
  rankCode: string;
  vesselTypeCode: string;
  dwt?: number | null;
  engineKw?: number | null;
  monthsServed: number;
}

export interface CandidateMatchInput {
  currentRankCode: string;
  isAvailable: boolean;
  readyToJoinDate?: string | null;
  certificates: CandidateCertInput[];
  seaServices: CandidateSeaServiceInput[];
}

export interface JobRequirementMatchInput {
  rankCode: string;
  vesselTypeCode: string;
  minDwt?: number | null;
  minEngineKw?: number | null;
  minRankExperienceMonths?: number;
  minVesselTypeExperienceMonths?: number;
  estimatedSignOnDate?: string | null;
  requiredCertCodes: string[];
}

const OFFICER_COC_EQUIVALENTS = new Set<string>([
  'COC_STCW_OFFICER',
  'COC_DECK_MGMT_3000GT',
  'COC_DECK_MGMT_500_3000GT',
  'COC_DECK_OPER_500GT',
  'COC_ENGINE_MGMT_3000KW',
  'COC_ENGINE_MGMT_750_3000KW',
  'COC_ENGINE_OPER_750KW',
  'COC_ETO_III6',
]);

const RATING_COP_EQUIVALENTS = new Set<string>([
  'COP_STCW_RATING',
  'COP_ABLE_SEAFARER_DECK_II5',
  'COP_ABLE_SEAFARER_ENGINE_III5',
]);

const CERT_HIGHER_TIER_SATISFIES: Record<string, readonly string[]> = {
  COC_DECK_MGMT_500_3000GT: ['COC_DECK_MGMT_3000GT', 'COC_STCW_OFFICER'],
  COC_DECK_OPER_500GT: ['COC_DECK_MGMT_3000GT', 'COC_DECK_MGMT_500_3000GT', 'COC_STCW_OFFICER'],
  COC_DECK_MGMT_3000GT: ['COC_STCW_OFFICER'],
  COC_ENGINE_MGMT_750_3000KW: ['COC_ENGINE_MGMT_3000KW', 'COC_STCW_OFFICER'],
  COC_ENGINE_OPER_750KW: ['COC_ENGINE_MGMT_3000KW', 'COC_ENGINE_MGMT_750_3000KW', 'COC_STCW_OFFICER'],
  COC_ENGINE_MGMT_3000KW: ['COC_STCW_OFFICER'],
  COC_ETO_III6: ['COC_STCW_OFFICER'],
  COP_ABLE_SEAFARER_DECK_II5: ['COP_STCW_RATING'],
  COP_ABLE_SEAFARER_ENGINE_III5: ['COP_STCW_RATING'],
};

function findSatisfyingCandidateCert(
  requiredCode: string,
  candidateCerts: CandidateCertInput[],
): CandidateCertInput | undefined {
  const exact = candidateCerts.find((c) => c.certTypeCode === requiredCode);
  if (exact) return exact;

  if (requiredCode === 'COC_STCW_OFFICER') {
    return candidateCerts.find((c) => OFFICER_COC_EQUIVALENTS.has(c.certTypeCode));
  }
  if (requiredCode === 'COP_STCW_RATING') {
    return candidateCerts.find((c) => RATING_COP_EQUIVALENTS.has(c.certTypeCode));
  }

  const satisfyingCodes = CERT_HIGHER_TIER_SATISFIES[requiredCode];
  if (satisfyingCodes) {
    return candidateCerts.find((c) => satisfyingCodes.includes(c.certTypeCode));
  }

  return undefined;
}

export interface QualificationMatchResult {
  totalScore: number;
  canApply: true;
  rankScore: number;
  certificatesScore: number;
  experienceScore: number;
  availabilityScore: number;
  matchedCertCodes: string[];
  expiringCertCodes: string[];
  missingOrExpiredCertCodes: string[];
  warningsVi: string[];
}

/**
 * Thuật toán Chấm điểm Độ khớp Bằng cấp & Kinh nghiệm Hàng hải (Thang 100 điểm):
 * - Chức danh / Bộ phận (30đ)
 * - Danh mục Chứng chỉ bắt buộc còn hạn (40đ)
 * - Kinh nghiệm loại tàu & ngưỡng trọng tải DWT / công suất kW (20đ)
 * - Trạng thái sẵn sàng xuống tàu Ready to Join (10đ)
 * Luôn đặt canApply = true kèm cảnh báo minh bạch theo đúng thiết kế nghiệp vụ.
 */
export function calculateQualificationMatch(
  job: JobRequirementMatchInput,
  candidate: CandidateMatchInput,
  referenceDate: Date = new Date(),
): QualificationMatchResult {
  const warningsVi: string[] = [];

  // 1. Điểm Chức danh (Tối đa 30đ)
  let rankScore = 0;
  if (candidate.currentRankCode === job.rankCode) {
    rankScore = 30;
  } else {
    const jobRank = MARITIME_RANKS.find((r) => r.code === job.rankCode);
    const candRank = MARITIME_RANKS.find((r) => r.code === candidate.currentRankCode);
    if (jobRank && candRank && jobRank.department === candRank.department) {
      rankScore = 15;
      warningsVi.push(
        `Chức danh hiện tại (${candRank.nameVi}) cùng bộ phận nhưng khác vị trí tuyển (${jobRank.nameVi}).`,
      );
    } else {
      warningsVi.push('Chức danh hiện tại trên hồ sơ chưa trùng với vị trí tuyển dụng.');
    }
  }

  // 2. Điểm Chứng chỉ bắt buộc (Tối đa 40đ)
  const matchedCertCodes: string[] = [];
  const expiringCertCodes: string[] = [];
  const missingOrExpiredCertCodes: string[] = [];

  let certificatesScore = 40;
  if (job.requiredCertCodes.length > 0) {
    let earnedCertPoints = 0;
    const weightPerCert = 40 / job.requiredCertCodes.length;

    for (const reqCode of job.requiredCertCodes) {
      const found = findSatisfyingCandidateCert(reqCode, candidate.certificates);
      if (!found) {
        missingOrExpiredCertCodes.push(reqCode);
        continue;
      }

      const { state } = evaluateCertificateExpiry(found.expiryDate, referenceDate);
      if (state === 'EXPIRED') {
        missingOrExpiredCertCodes.push(reqCode);
      } else if (state === 'EXPIRING_SOON') {
        expiringCertCodes.push(reqCode);
        earnedCertPoints += weightPerCert * 0.75;
      } else {
        matchedCertCodes.push(reqCode);
        earnedCertPoints += weightPerCert;
      }
    }
    certificatesScore = Math.round(earnedCertPoints);

    if (missingOrExpiredCertCodes.length > 0) {
      warningsVi.push(
        `Thiếu hoặc đã hết hạn ${missingOrExpiredCertCodes.length} chứng chỉ yêu cầu (${missingOrExpiredCertCodes.join(', ')}).`,
      );
    }
    if (expiringCertCodes.length > 0) {
      warningsVi.push(
        `Có ${expiringCertCodes.length} chứng chỉ sắp hết hạn trong vòng 90 ngày (${expiringCertCodes.join(', ')}).`,
      );
    }
  }

  // 3. Điểm Kinh nghiệm Đi biển theo Loại tàu & DWT/kW (Tối đa 20đ)
  const relevantMonths = candidate.seaServices
    .filter((s) => {
      const sameVessel = s.vesselTypeCode === job.vesselTypeCode;
      const meetsDwt = !job.minDwt || (s.dwt ?? 0) >= job.minDwt * 0.8;
      const meetsKw = !job.minEngineKw || (s.engineKw ?? 0) >= job.minEngineKw * 0.8;
      return sameVessel && meetsDwt && meetsKw;
    })
    .reduce((sum, s) => sum + Math.max(0, s.monthsServed), 0);

  const requiredMonths = Math.max(0, job.minRankExperienceMonths ?? 6);
  let experienceScore = 20;
  if (requiredMonths > 0) {
    if (relevantMonths >= requiredMonths) {
      experienceScore = 20;
    } else if (relevantMonths > 0) {
      experienceScore = Math.max(5, Math.round((relevantMonths / requiredMonths) * 20));
      warningsVi.push(
        `Thâm niên trên loại tàu tương đương đạt ${relevantMonths}/${requiredMonths} tháng yêu cầu.`,
      );
    } else {
      experienceScore = 0;
      warningsVi.push('Chưa ghi nhận nhật ký đi biển trên loại tàu hoặc cỡ trọng tải tương đương.');
    }
  }

  // 4. Điểm Sẵn sàng Xuống tàu (Tối đa 10đ)
  let availabilityScore = 0;
  if (candidate.isAvailable) {
    availabilityScore = 10;
    if (job.estimatedSignOnDate && candidate.readyToJoinDate) {
      const signOn = new Date(job.estimatedSignOnDate).getTime();
      const ready = new Date(candidate.readyToJoinDate).getTime();
      if (!Number.isNaN(signOn) && !Number.isNaN(ready) && ready > signOn + 14 * 86400000) {
        availabilityScore = 5;
        warningsVi.push('Ngày sẵn sàng xuống tàu muộn hơn ngày dự kiến nhập tàu trên 14 ngày.');
      }
    }
  } else {
    warningsVi.push('Hồ sơ đang tắt trạng thái "Sẵn sàng nhận tàu".');
  }

  const totalScore = Math.min(
    100,
    Math.max(0, rankScore + certificatesScore + experienceScore + availabilityScore),
  );

  return {
    totalScore,
    canApply: true,
    rankScore,
    certificatesScore,
    experienceScore,
    availabilityScore,
    matchedCertCodes,
    expiringCertCodes,
    missingOrExpiredCertCodes,
    warningsVi,
  };
}
