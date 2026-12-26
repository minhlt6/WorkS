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
  minVesselTypeExperienceMonths?: number | null;
  estimatedSignOnDate?: string | null;
  isUrgent?: boolean;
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

const SPECIFIC_OFFICER_COC_CODES = new Set<string>([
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

const SPECIFIC_RATING_COP_CODES = new Set<string>([
  'COP_ABLE_SEAFARER_DECK_II5',
  'COP_ABLE_SEAFARER_ENGINE_III5',
]);

/**
 * Chỉ bằng chuyên môn có hạng/giới hạn cao hơn thực sự mới thỏa mãn đầy đủ bằng hạng thấp hơn.
 * Mã khái quát `COC_STCW_OFFICER` / `COP_STCW_RATING` khi đối chiếu với bằng cụ thể sẽ chuyển sang
 * trạng thái `"Cần kiểm tra thêm"` (`NEEDS_VERIFICATION`) thay vì kết luận đủ điều kiện màu xanh.
 */
const CERT_HIGHER_TIER_SATISFIES: Record<string, readonly string[]> = {
  COC_DECK_MGMT_500_3000GT: ['COC_DECK_MGMT_3000GT'],
  COC_DECK_OPER_500GT: ['COC_DECK_MGMT_3000GT', 'COC_DECK_MGMT_500_3000GT'],
  COC_ENGINE_MGMT_750_3000KW: ['COC_ENGINE_MGMT_3000KW'],
  COC_ENGINE_OPER_750KW: ['COC_ENGINE_MGMT_3000KW', 'COC_ENGINE_MGMT_750_3000KW'],
  STCW_TANKER_BASIC: ['STCW_TANKER_ADVANCED'],
};

interface CertMatchResolution {
  cert: CandidateCertInput;
  needsGradeVerification: boolean;
}

function findSatisfyingCandidateCert(
  requiredCode: string,
  candidateCerts: CandidateCertInput[],
): CertMatchResolution | undefined {
  const exact = candidateCerts.find((c) => c.certTypeCode === requiredCode);
  if (exact) {
    return { cert: exact, needsGradeVerification: false };
  }

  if (requiredCode === 'COC_STCW_OFFICER') {
    const officerCert = candidateCerts.find((c) => OFFICER_COC_EQUIVALENTS.has(c.certTypeCode));
    return officerCert ? { cert: officerCert, needsGradeVerification: false } : undefined;
  }
  if (requiredCode === 'COP_STCW_RATING') {
    const ratingCert = candidateCerts.find((c) => RATING_COP_EQUIVALENTS.has(c.certTypeCode));
    return ratingCert ? { cert: ratingCert, needsGradeVerification: false } : undefined;
  }

  const satisfyingCodes = CERT_HIGHER_TIER_SATISFIES[requiredCode];
  if (satisfyingCodes) {
    const higher = candidateCerts.find((c) => satisfyingCodes.includes(c.certTypeCode));
    if (higher) {
      return { cert: higher, needsGradeVerification: false };
    }
  }

  if (SPECIFIC_OFFICER_COC_CODES.has(requiredCode)) {
    const genericOfficer = candidateCerts.find((c) => c.certTypeCode === 'COC_STCW_OFFICER');
    if (genericOfficer) {
      return { cert: genericOfficer, needsGradeVerification: true };
    }
  }

  if (SPECIFIC_RATING_COP_CODES.has(requiredCode)) {
    const genericRating = candidateCerts.find((c) => c.certTypeCode === 'COP_STCW_RATING');
    if (genericRating) {
      return { cert: genericRating, needsGradeVerification: true };
    }
  }

  return undefined;
}

function doesSeaServiceRankQualifyForJobRank(serviceRankCode: string, jobRankCode: string): boolean {
  if (serviceRankCode === jobRankCode) return true;
  const sRank = MARITIME_RANKS.find((r) => r.code === serviceRankCode);
  const jRank = MARITIME_RANKS.find((r) => r.code === jobRankCode);
  if (!sRank || !jRank) return false;
  if (sRank.department !== jRank.department) return false;
  if (sRank.isOfficer !== jRank.isOfficer) return false;
  return sRank.seniorityOrder < jRank.seniorityOrder;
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
  needsVerificationCertCodes?: string[];
  missingOrExpiredCertCodes: string[];
  rankExperienceMonths?: number;
  vesselTypeExperienceMonths?: number;
  warningsVi: string[];
}

/**
 * Thuật toán Chấm điểm Độ khớp Bằng cấp & Kinh nghiệm Hàng hải (Thang 100 điểm):
 * - Chức danh / Bộ phận (30đ)
 * - Danh mục Chứng chỉ bắt buộc còn hạn (40đ, phân biệt bằng khái quát "Cần kiểm tra thêm")
 * - Kinh nghiệm đúng chức danh & loại tàu / ngưỡng trọng tải DWT / công suất kW (20đ)
 * - Trạng thái sẵn sàng xuống tàu Ready to Join sát thực tế thay ca (10đ)
 * Luôn đặt canApply = true kèm cảnh báo minh bạch theo đúng thiết kế nghiệp vụ.
 */
export function calculateQualificationMatch(
  job: JobRequirementMatchInput,
  candidate: CandidateMatchInput,
  referenceDate: Date = new Date(),
): QualificationMatchResult {
  const warningsVi: string[] = [];
  const jobRank = MARITIME_RANKS.find((r) => r.code === job.rankCode);
  const candRank = MARITIME_RANKS.find((r) => r.code === candidate.currentRankCode);

  // 1. Điểm Chức danh (Tối đa 30đ)
  let rankScore = 0;
  if (candidate.currentRankCode === job.rankCode) {
    rankScore = 30;
  } else if (jobRank && candRank && jobRank.department === candRank.department) {
    rankScore = 15;
    warningsVi.push(
      `Chức danh hiện tại (${candRank.nameVi}) cùng bộ phận nhưng khác vị trí tuyển (${jobRank.nameVi}).`,
    );
  } else {
    warningsVi.push('Chức danh hiện tại trên hồ sơ chưa trùng với vị trí tuyển dụng.');
  }

  // 2. Điểm Chứng chỉ bắt buộc (Tối đa 40đ)
  const matchedCertCodes: string[] = [];
  const expiringCertCodes: string[] = [];
  const needsVerificationCertCodes: string[] = [];
  const missingOrExpiredCertCodes: string[] = [];

  let certificatesScore = 40;
  if (job.requiredCertCodes.length > 0) {
    let earnedCertPoints = 0;
    const weightPerCert = 40 / job.requiredCertCodes.length;

    for (const reqCode of job.requiredCertCodes) {
      const resolution = findSatisfyingCandidateCert(reqCode, candidate.certificates);
      if (!resolution) {
        missingOrExpiredCertCodes.push(reqCode);
        continue;
      }

      const { state } = evaluateCertificateExpiry(resolution.cert.expiryDate, referenceDate);
      if (state === 'EXPIRED') {
        missingOrExpiredCertCodes.push(reqCode);
      } else if (resolution.needsGradeVerification) {
        needsVerificationCertCodes.push(reqCode);
        earnedCertPoints += weightPerCert * (state === 'EXPIRING_SOON' ? 0.5 : 0.65);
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
    if (needsVerificationCertCodes.length > 0) {
      warningsVi.push(
        `Cần kiểm tra thêm bậc/giới hạn GT-kW cho ${needsVerificationCertCodes.length} bằng chuyên môn (${needsVerificationCertCodes.join(', ')}).`,
      );
    }
    if (expiringCertCodes.length > 0) {
      warningsVi.push(
        `Có ${expiringCertCodes.length} chứng chỉ sắp hết hạn trong vòng 90 ngày (${expiringCertCodes.join(', ')}).`,
      );
    }
  }

  // 3. Điểm Kinh nghiệm Đi biển theo Chức danh & Loại tàu + DWT/kW (Tối đa 20đ)
  const meetsSizeSpec = (s: CandidateSeaServiceInput): boolean => {
    const meetsDwt = !job.minDwt || (s.dwt ?? 0) >= job.minDwt * 0.8;
    const meetsKw = !job.minEngineKw || (s.engineKw ?? 0) >= job.minEngineKw * 0.8;
    return meetsDwt && meetsKw;
  };

  // Thâm niên đúng chức danh (hoặc chức danh cấp trên cùng bộ phận) trên cỡ tàu tương đương
  const rankOnSameVesselMonths = candidate.seaServices
    .filter(
      (s) =>
        s.vesselTypeCode === job.vesselTypeCode &&
        meetsSizeSpec(s) &&
        doesSeaServiceRankQualifyForJobRank(s.rankCode, job.rankCode),
    )
    .reduce((sum, s) => sum + Math.max(0, s.monthsServed), 0);

  const rankAnyVesselMonths = candidate.seaServices
    .filter((s) => meetsSizeSpec(s) && doesSeaServiceRankQualifyForJobRank(s.rankCode, job.rankCode))
    .reduce((sum, s) => sum + Math.max(0, s.monthsServed), 0);

  // Thâm niên trên đúng loại tàu & cỡ trọng tải/công suất (tính riêng cho minVesselTypeExperienceMonths)
  const vesselTypeMonths = candidate.seaServices
    .filter((s) => s.vesselTypeCode === job.vesselTypeCode && meetsSizeSpec(s))
    .reduce((sum, s) => sum + Math.max(0, s.monthsServed), 0);

  const requiredRankMonths = Math.max(0, job.minRankExperienceMonths ?? 6);
  const requiredVesselMonths = Math.max(0, job.minVesselTypeExperienceMonths ?? 0);
  const jobRankLabel = jobRank?.nameVi ?? job.rankCode;

  let experienceScore = 20;
  if (requiredRankMonths === 0 && requiredVesselMonths === 0) {
    experienceScore = 20;
  } else if (requiredRankMonths > 0 && requiredVesselMonths > 0) {
    // Tách bạch 14đ cho kinh nghiệm đúng chức danh + 6đ cho kinh nghiệm đúng loại tàu
    let rankExpPts = 0;
    if (rankOnSameVesselMonths >= requiredRankMonths) {
      rankExpPts = 14;
    } else if (rankAnyVesselMonths >= requiredRankMonths) {
      rankExpPts = 10;
    } else if (rankAnyVesselMonths > 0) {
      rankExpPts = Math.max(3, Math.round((rankAnyVesselMonths / requiredRankMonths) * 14));
    }

    let vesselExpPts = 0;
    if (vesselTypeMonths >= requiredVesselMonths) {
      vesselExpPts = 6;
    } else if (vesselTypeMonths > 0) {
      vesselExpPts = Math.max(2, Math.round((vesselTypeMonths / requiredVesselMonths) * 6));
    }

    experienceScore = rankExpPts + vesselExpPts;
    if (rankAnyVesselMonths === 0 && vesselTypeMonths === 0) {
      warningsVi.push('Chưa ghi nhận nhật ký đi biển trên loại tàu hoặc cỡ trọng tải tương đương.');
    } else {
      if (rankAnyVesselMonths < requiredRankMonths) {
        warningsVi.push(
          `Thâm niên đúng chức danh ${jobRankLabel} đạt ${rankAnyVesselMonths}/${requiredRankMonths} tháng yêu cầu.`,
        );
      }
      if (vesselTypeMonths < requiredVesselMonths) {
        warningsVi.push(
          `Thâm niên trên loại tàu yêu cầu đạt ${vesselTypeMonths}/${requiredVesselMonths} tháng.`,
        );
      }
    }
  } else if (requiredRankMonths > 0) {
    // Yêu cầu thâm niên chức danh trên loại tàu tương đương (không cộng gộp kinh nghiệm chức danh thấp vào)
    if (rankOnSameVesselMonths >= requiredRankMonths) {
      experienceScore = 20;
    } else if (rankOnSameVesselMonths > 0) {
      experienceScore = Math.max(
        5,
        Math.round((rankOnSameVesselMonths / requiredRankMonths) * 20),
      );
      warningsVi.push(
        `Thâm niên chức danh ${jobRankLabel} trên loại tàu tương đương đạt ${rankOnSameVesselMonths}/${requiredRankMonths} tháng yêu cầu.`,
      );
    } else if (rankAnyVesselMonths > 0) {
      const ratio = Math.min(1, rankAnyVesselMonths / requiredRankMonths);
      experienceScore = Math.max(5, Math.round(ratio * 12));
      warningsVi.push(
        `Đã có ${rankAnyVesselMonths} tháng đảm nhiệm ${jobRankLabel} nhưng chưa đúng loại tàu yêu cầu.`,
      );
    } else if (vesselTypeMonths > 0) {
      // Đã đi đúng loại tàu nhưng ở chức danh thấp hơn (ví dụ OS ứng tuyển Đại phó) -> không cộng đủ điểm!
      experienceScore = 4;
      warningsVi.push(
        `Chưa có thâm niên đảm nhiệm chức danh ${jobRankLabel} (0/${requiredRankMonths} tháng; kinh nghiệm chức danh khác trên cùng loại tàu: ${vesselTypeMonths} tháng).`,
      );
    } else {
      experienceScore = 0;
      warningsVi.push('Chưa ghi nhận nhật ký đi biển trên loại tàu hoặc cỡ trọng tải tương đương.');
    }
  } else {
    // Chỉ yêu cầu kinh nghiệm loại tàu (requiredRankMonths === 0 && requiredVesselMonths > 0)
    if (vesselTypeMonths >= requiredVesselMonths) {
      experienceScore = 20;
    } else if (vesselTypeMonths > 0) {
      experienceScore = Math.max(5, Math.round((vesselTypeMonths / requiredVesselMonths) * 20));
      warningsVi.push(
        `Thâm niên trên loại tàu yêu cầu đạt ${vesselTypeMonths}/${requiredVesselMonths} tháng.`,
      );
    } else {
      experienceScore = 0;
      warningsVi.push('Chưa ghi nhận nhật ký đi biển trên loại tàu hoặc cỡ trọng tải tương đương.');
    }
  }

  // 4. Điểm Sẵn sàng Xuống tàu (Tối đa 10đ — chấm chi tiết theo độ trễ thực tế thay ca)
  let availabilityScore = 0;
  if (candidate.isAvailable) {
    availabilityScore = 10;
    if (job.estimatedSignOnDate && candidate.readyToJoinDate) {
      const signOn = new Date(job.estimatedSignOnDate).getTime();
      const ready = new Date(candidate.readyToJoinDate).getTime();
      if (!Number.isNaN(signOn) && !Number.isNaN(ready)) {
        const lateDays = Math.ceil((ready - signOn) / 86400000);
        if (lateDays > 14) {
          availabilityScore = job.isUrgent ? 0 : 2;
          warningsVi.push('Ngày sẵn sàng xuống tàu muộn hơn ngày dự kiến nhập tàu trên 14 ngày.');
        } else if (lateDays >= 8) {
          availabilityScore = job.isUrgent ? 2 : 4;
          warningsVi.push(
            `Ngày sẵn sàng xuống tàu muộn hơn lịch dự kiến nhập tàu ${lateDays} ngày — khó kịp thay ca.`,
          );
        } else if (lateDays >= 4) {
          availabilityScore = job.isUrgent ? 4 : 6;
          warningsVi.push(
            `Ngày sẵn sàng xuống tàu muộn hơn lịch dự kiến nhập tàu ${lateDays} ngày — cần thỏa thuận lùi lịch.`,
          );
        } else if (lateDays >= 1) {
          availabilityScore = job.isUrgent ? 6 : 8;
          warningsVi.push(
            `Ngày sẵn sàng xuống tàu muộn hơn lịch dự kiến ${lateDays} ngày${job.isUrgent ? ' (tin thay ca gấp)' : ''}.`,
          );
        }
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
    needsVerificationCertCodes,
    missingOrExpiredCertCodes,
    rankExperienceMonths: rankAnyVesselMonths,
    vesselTypeExperienceMonths: vesselTypeMonths,
    warningsVi,
  };
}
