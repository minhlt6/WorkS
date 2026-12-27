import { CERTIFICATE_TYPES, evaluateCertificateExpiry } from './certificates';
import { formatMaritimeSalary } from './formatters';
import { MARITIME_RANKS } from './ranks';
import { MARITIME_PORTS, VESSEL_TYPES } from './vessels';

// ============================================================================
// 1. Thanh "Tìm Chuyến Hợp Với Tôi" 3 Chạm (Không bắt đăng nhập, nhãn trung thực)
// ============================================================================

export interface ThreeTapQuickFilter {
  /** Mã chức danh cụ thể, `'CADET_NEW'` (Chưa đi tàu / Thực tập), hoặc `'ALL'` */
  rankSelection: string;
  /** Mã loại tàu quen, hoặc `'ALL'` */
  vesselTypeCode: string;
  /** Ngày bắt đầu nhận tàu `YYYY-MM-DD`, hoặc `''` (Chưa chốt) */
  availableFromDate: string;
}

export interface ThreeTapJobEvaluation {
  isActiveFilter: boolean;
  priorityScore: number;
  matchesHardRankFilter: boolean;
  honestBadgesVi: string[];
}

export function evaluateThreeTapQuickMatch(
  filter: ThreeTapQuickFilter,
  job: {
    rankCode: string;
    department?: string;
    vesselTypeCode: string;
    estimatedSignOnDate?: string | null;
    acceptsNewOrCadet?: boolean;
    acceptsCadet?: boolean;
    acceptsFirstInRank?: boolean;
  },
): ThreeTapJobEvaluation {
  const hasRank = Boolean(filter.rankSelection && filter.rankSelection !== 'ALL');
  const hasVessel = Boolean(filter.vesselTypeCode && filter.vesselTypeCode !== 'ALL');
  const hasDate = Boolean(filter.availableFromDate && filter.availableFromDate.trim().length >= 8);
  const isActiveFilter = hasRank || hasVessel || hasDate;

  if (!isActiveFilter) {
    return {
      isActiveFilter: false,
      priorityScore: 0,
      matchesHardRankFilter: true,
      honestBadgesVi: [],
    };
  }

  let priorityScore = 0;
  let matchesHardRankFilter = true;
  const honestBadgesVi: string[] = [];

  if (hasRank) {
    if (filter.rankSelection === 'CADET_NEW') {
      const isCadetRank = job.rankCode.endsWith('_CADET');
      const welcomesCadet = Boolean(job.acceptsCadet || job.acceptsNewOrCadet || isCadetRank);
      if (welcomesCadet) {
        priorityScore += isCadetRank ? 55 : 40;
        honestBadgesVi.push(isCadetRank ? 'Vị trí Thực tập sinh' : 'Nhận người mới / Thực tập');
      } else {
        matchesHardRankFilter = false;
      }
    } else if (job.rankCode === filter.rankSelection) {
      priorityScore += 55;
      honestBadgesVi.push('Đúng chức danh');
    } else {
      const targetRank = MARITIME_RANKS.find((r) => r.code === filter.rankSelection);
      const jobRank = MARITIME_RANKS.find((r) => r.code === job.rankCode);
      if (targetRank && jobRank && targetRank.department === jobRank.department) {
        priorityScore += 15;
        matchesHardRankFilter = false;
      } else {
        matchesHardRankFilter = false;
      }
    }
  }

  if (hasVessel) {
    if (job.vesselTypeCode === filter.vesselTypeCode) {
      priorityScore += 25;
      honestBadgesVi.push('Tàu quen');
    }
  }

  if (hasDate && job.estimatedSignOnDate) {
    const availTs = new Date(filter.availableFromDate).getTime();
    const signOnTs = new Date(job.estimatedSignOnDate).getTime();
    if (!Number.isNaN(availTs) && !Number.isNaN(signOnTs)) {
      const diffDays = Math.ceil((signOnTs - availTs) / 86_400_000);
      if (diffDays >= -2) {
        priorityScore += 20;
        honestBadgesVi.push('Kịp lịch nhận tàu');
      }
    }
  }

  return {
    isActiveFilter,
    priorityScore,
    matchesHardRankFilter,
    honestBadgesVi,
  };
}

// ============================================================================
// 2. "Phiếu Thông Tin Chuyến Đi gửi Người Nhà" (Độc quyền cảm xúc — Mặc định tắt lương)
// ============================================================================

export interface FamilyVoyageCardInput {
  seafarerName: string;
  vesselName: string;
  vesselTypeCode: string;
  routeLabelVi?: string | null;
  joiningDate?: string | null;
  joiningPortCode?: string | null;
  contractMonths?: number | null;
  companyName: string;
  companySupportPhone?: string | null;
  bestCallWindowVi?: string;
  personalMessageVi?: string;
  includeSalaryInfo?: boolean;
  agreedSalary?: number | null;
  currency?: 'USD' | 'VND';
  paydayNoteVi?: string;
  updatedDateLabel?: string;
}

export function formatPlainDateVi(isoOrRaw?: string | null): string {
  if (!isoOrRaw) return 'Đang cập nhật lịch cụ thể';
  const m = String(isoOrRaw).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    return `${m[3]}/${m[2]}/${m[1]}`;
  }
  return String(isoOrRaw);
}

export function buildFamilyVoyageCardText(input: FamilyVoyageCardInput): string {
  const vesselDef = VESSEL_TYPES.find((v) => v.code === input.vesselTypeCode);
  const plainVesselType = vesselDef ? vesselDef.nameVi.split(' (')[0] : 'Tàu vận tải biển';
  const portDef = input.joiningPortCode
    ? MARITIME_PORTS.find((p) => p.code === input.joiningPortCode)
    : undefined;
  const plainPort = portDef
    ? portDef.nameVi.split(' /')[0]
    : input.joiningPortCode || 'Cảng dự kiến theo lịch điều động';

  const today = input.updatedDateLabel || formatPlainDateVi(new Date().toISOString().slice(0, 10));
  const callWindow =
    input.bestCallWindowVi?.trim() || 'Khoảng 19:00–21:00 giờ Việt Nam (khi tàu có sóng vệ tinh / 4G)';
  const supportPhone = input.companySupportPhone?.trim() || 'Phòng Thuyền viên (giờ hành chính)';
  const personalMsg =
    input.personalMessageVi?.trim() ||
    'Tàu có liên lạc ổn định, lên tàu thu xếp xong công việc mình sẽ nhắn về nhà ngay!';

  const lines: string[] = [
    `🚢 THÔNG TIN CHUYẾN ĐI CỦA ${input.seafarerName.trim().toUpperCase() || 'THUYỀN VIÊN'}`,
    `Cập nhật ngày: ${today}`,
    '──────────────────────────────',
    `• Tàu dự kiến nhận : ${input.vesselName.trim() || 'Theo lệnh điều động công ty'} (${plainVesselType})`,
    `• Khu vực hoạt động: ${input.routeLabelVi?.trim() || 'Tuyến vận tải biển thương mại'}`,
    `• Dự kiến lên tàu  : ${formatPlainDateVi(input.joiningDate)} tại ${plainPort}`,
    ...(input.contractMonths
      ? [`• Thời gian chuyến : Khoảng ${input.contractMonths} tháng`]
      : []),
    `• Giờ tiện nhắn về : ${callWindow}`,
    `• Liên hệ công ty  : ${input.companyName} — ${supportPhone}`,
  ];

  if (input.includeSalaryInfo && input.agreedSalary && input.agreedSalary > 0) {
    const sal = formatMaritimeSalary(
      input.agreedSalary,
      null,
      input.currency ?? 'USD',
      'vi',
      'PER_MONTH',
    );
    const payday = input.paydayNoteVi?.trim() || 'Chuyển khoản hàng tháng về tài khoản gia đình đăng ký';
    lines.push(`• Thu nhập & nhận lương: ${sal} (${payday})`);
  }

  lines.push('', `💬 Lời nhắn: "${personalMsg}"`);
  return lines.join('\n');
}

// ============================================================================
// 3. Tra cứu IMO / Equasis / Tokyo MoU / ITF & Gợi ý tham khảo khi tự tra cứu tàu (không phải bước bắt buộc)
// ============================================================================

export interface VesselInspectionCheckItem {
  id: 'psc_detention' | 'pi_club' | 'itf_wages' | 'flag_convenience';
  titleVi: string;
  guidanceVi: string;
}

export const VESSEL_PREJOINING_CHECKLIST: readonly VesselInspectionCheckItem[] = [
  {
    id: 'psc_detention',
    titleVi: 'Lịch sử kiểm tra & lưu giữ PSC (Equasis / Tokyo MoU)',
    guidanceVi:
      'Xem tàu có bị lưu giữ (Detention) lặp lại trong khoảng 24 tháng gần đây vì lỗi an toàn, phòng cháy hay điều kiện sinh hoạt hay không.',
  },
  {
    id: 'pi_club',
    titleVi: 'Hội Bảo hiểm Trách nhiệm Chủ tàu (P&I Club)',
    guidanceVi:
      'Có thể hỏi công ty về hội bảo hiểm P&I của tàu — đây là bảo hiểm chi trả chi phí y tế và hồi hương cho thuyền viên theo MLC 2006.',
  },
  {
    id: 'itf_wages',
    titleVi: 'Lịch sử tranh chấp lương & Thỏa ước ITF',
    guidanceVi:
      'Tra tên tàu hoặc số IMO trên ITF để xem tàu có từng được ghi nhận nợ lương hoặc bỏ rơi thuyền viên hay không.',
  },
  {
    id: 'flag_convenience',
    titleVi: 'Quốc tịch tàu (Flag State) & Giấy công nhận bằng (COR/Endorsement)',
    guidanceVi:
      'Biết cờ tàu (Panama, Liberia, Marshall Is., Việt Nam...) để hỏi công ty về giấy công nhận bằng cần làm và ai chi trả lệ phí trước khi bay.',
  },
] as const;

export interface VesselLookupResources {
  cleanImoDigits: string | null;
  cleanIdentifier: string;
  isStandardSevenDigitImo: boolean;
  equasisUrl: string;
  tokyoMouUrl: string;
  itfLookupUrl: string;
}

export function buildVesselLookupResources(
  imoOrVrNumber?: string | null,
  vesselName?: string | null,
): VesselLookupResources {
  const raw = (imoOrVrNumber ?? '').trim();
  const digitsMatch = raw.match(/\b(\d{7})\b/);
  const cleanImoDigits = digitsMatch ? digitsMatch[1]! : null;
  const cleanIdentifier = cleanImoDigits ?? (raw || (vesselName ?? '').trim());
  const queryParam = encodeURIComponent(cleanIdentifier);

  return {
    cleanImoDigits,
    cleanIdentifier,
    isStandardSevenDigitImo: Boolean(cleanImoDigits),
    equasisUrl: 'https://www.equasis.org/EquasisWeb/public/HomePage',
    tokyoMouUrl: 'https://apcis.tmou.org/public/',
    itfLookupUrl: `https://www.itfseafarers.org/en/look-up-a-ship?search=${queryParam}`,
  };
}

// ============================================================================
// 4. Versioned Offer Diff (So sánh thay đổi giữa các phiên bản Offer bất biến)
// ============================================================================

export interface ComparableOfferSnapshot {
  versionNumber?: number;
  agreedSalary: number;
  currency: 'USD' | 'VND';
  victuallingAllowance?: string | null;
  joiningPortCode?: string | null;
  expectedFlightDate?: string | null;
  contractMonths?: number | null;
  portAgentName?: string | null;
  portAgentContact?: string | null;
  vesselDisclosedName?: string | null;
  vesselDisclosedImoOrVr?: string | null;
  notes?: string | null;
}

export interface OfferFieldDiffItem {
  field: string;
  labelVi: string;
  previousValue: string;
  currentValue: string;
}

export function computeOfferVersionDiff(
  previous: ComparableOfferSnapshot | null | undefined,
  current: ComparableOfferSnapshot,
): OfferFieldDiffItem[] {
  if (!previous) return [];
  const diffs: OfferFieldDiffItem[] = [];

  const prevSal = `${previous.agreedSalary.toLocaleString('en-US')} ${previous.currency}`;
  const currSal = `${current.agreedSalary.toLocaleString('en-US')} ${current.currency}`;
  if (prevSal !== currSal) {
    diffs.push({
      field: 'agreedSalary',
      labelVi: 'Mức lương thỏa thuận',
      previousValue: prevSal,
      currentValue: currSal,
    });
  }

  const prevVict = (previous.victuallingAllowance ?? '').trim() || 'Chưa ghi';
  const currVict = (current.victuallingAllowance ?? '').trim() || 'Chưa ghi';
  if (prevVict !== currVict) {
    diffs.push({
      field: 'victuallingAllowance',
      labelVi: 'Định mức / Phụ cấp tiền ăn',
      previousValue: prevVict,
      currentValue: currVict,
    });
  }

  const portLabel = (code?: string | null) => {
    if (!code) return 'Chưa chốt';
    return MARITIME_PORTS.find((p) => p.code === code)?.nameVi.split(' /')[0] ?? code;
  };
  if ((previous.joiningPortCode ?? '') !== (current.joiningPortCode ?? '')) {
    diffs.push({
      field: 'joiningPortCode',
      labelVi: 'Cảng nhập tàu',
      previousValue: portLabel(previous.joiningPortCode),
      currentValue: portLabel(current.joiningPortCode),
    });
  }

  const prevDate = (previous.expectedFlightDate ?? '').slice(0, 10) || 'Chưa chốt';
  const currDate = (current.expectedFlightDate ?? '').slice(0, 10) || 'Chưa chốt';
  if (prevDate !== currDate) {
    diffs.push({
      field: 'expectedFlightDate',
      labelVi: 'Ngày dự kiến bay / nhập tàu',
      previousValue: prevDate,
      currentValue: currDate,
    });
  }

  if ((previous.contractMonths ?? null) !== (current.contractMonths ?? null)) {
    diffs.push({
      field: 'contractMonths',
      labelVi: 'Thời hạn hợp đồng',
      previousValue: previous.contractMonths ? `${previous.contractMonths} tháng` : 'Chưa ghi',
      currentValue: current.contractMonths ? `${current.contractMonths} tháng` : 'Chưa ghi',
    });
  }

  const prevVessel = [previous.vesselDisclosedName, previous.vesselDisclosedImoOrVr]
    .filter(Boolean)
    .join(' • ');
  const currVessel = [current.vesselDisclosedName, current.vesselDisclosedImoOrVr]
    .filter(Boolean)
    .join(' • ');
  if (prevVessel !== currVessel && (prevVessel || currVessel)) {
    diffs.push({
      field: 'vesselIdentity',
      labelVi: 'Danh tính tàu nhận (Tên & IMO/VR)',
      previousValue: prevVessel || 'Chưa công bố',
      currentValue: currVessel || 'Chưa công bố',
    });
  }

  const prevAgent = [previous.portAgentName, previous.portAgentContact].filter(Boolean).join(' - ');
  const currAgent = [current.portAgentName, current.portAgentContact].filter(Boolean).join(' - ');
  if (prevAgent !== currAgent) {
    diffs.push({
      field: 'portAgent',
      labelVi: 'Đại lý cảng đón',
      previousValue: prevAgent || 'Chưa ghi',
      currentValue: currAgent || 'Chưa ghi',
    });
  }

  return diffs;
}

// ============================================================================
// 5. Nhịp Nghề Biển & Checklist Giấy Tờ Theo Đợt Nghỉ Bờ + Xác Nhận Còn Tuyển
// ============================================================================

export function formatHiringConfirmationFreshnessVi(
  confirmedAtIso?: string | null,
  createdAtIso?: string | null,
  referenceDate: Date = new Date(),
): { badgeVi: string; isFresh: boolean; hoursAgo: number } {
  const raw = confirmedAtIso || createdAtIso;
  if (!raw) {
    return {
      badgeVi: 'Còn tuyển — Đang mở nhận hồ sơ',
      isFresh: true,
      hoursAgo: 1,
    };
  }
  const ts = new Date(raw).getTime();
  if (Number.isNaN(ts)) {
    return {
      badgeVi: 'Còn tuyển — Đang mở nhận hồ sơ',
      isFresh: true,
      hoursAgo: 1,
    };
  }
  const diffMs = Math.max(0, referenceDate.getTime() - ts);
  const hours = Math.floor(diffMs / 3_600_000);
  if (hours < 1) {
    return {
      badgeVi: 'Còn tuyển — Công ty vừa xác nhận dưới 1 giờ trước',
      isFresh: true,
      hoursAgo: 0,
    };
  }
  if (hours < 24) {
    return {
      badgeVi: `Còn tuyển — Công ty xác nhận ${hours} giờ trước`,
      isFresh: true,
      hoursAgo: hours,
    };
  }
  const days = Math.max(1, Math.floor(hours / 24));
  if (days <= 7) {
    return {
      badgeVi: `Còn tuyển — Công ty xác nhận ${days} ngày trước`,
      isFresh: days <= 3,
      hoursAgo: hours,
    };
  }
  return {
    badgeVi: `Đang mở trên sàn (${days} ngày trước)`,
    isFresh: false,
    hoursAgo: hours,
  };
}

export interface SeafarerRhythmSummary {
  seaStatus: 'ONBOARD' | 'SHORE_LEAVE' | 'READY_TO_JOIN';
  statusLabelVi: string;
  timelineTextVi: string;
  restDays: number | null;
}

export function computeSeafarerRhythmSummary(params: {
  seaStatus?: 'ONBOARD' | 'SHORE_LEAVE' | 'READY_TO_JOIN' | null;
  isAvailable: boolean;
  estimatedSignOffDate?: string | null;
  readyToJoinDate?: string | null;
}): SeafarerRhythmSummary {
  const effectiveStatus: 'ONBOARD' | 'SHORE_LEAVE' | 'READY_TO_JOIN' =
    params.seaStatus ?? (params.isAvailable ? 'READY_TO_JOIN' : 'ONBOARD');

  const statusLabels: Record<'ONBOARD' | 'SHORE_LEAVE' | 'READY_TO_JOIN', string> = {
    ONBOARD: 'Đang đi tàu',
    SHORE_LEAVE: 'Đang nghỉ bờ',
    READY_TO_JOIN: 'Sẵn sàng nhận tàu',
  };

  let restDays: number | null = null;
  if (params.estimatedSignOffDate && params.readyToJoinDate) {
    const offTs = new Date(params.estimatedSignOffDate).getTime();
    const readyTs = new Date(params.readyToJoinDate).getTime();
    if (!Number.isNaN(offTs) && !Number.isNaN(readyTs) && readyTs >= offTs) {
      restDays = Math.round((readyTs - offTs) / 86_400_000);
    }
  }

  if (params.estimatedSignOffDate && params.readyToJoinDate && restDays !== null) {
    return {
      seaStatus: effectiveStatus,
      statusLabelVi: statusLabels[effectiveStatus],
      timelineTextVi: `Dự kiến rời tàu ${formatPlainDateVi(params.estimatedSignOffDate)} → Nghỉ bờ ${restDays} ngày → Nhận tàu mới từ ${formatPlainDateVi(params.readyToJoinDate)}`,
      restDays,
    };
  }

  if (effectiveStatus === 'ONBOARD') {
    return {
      seaStatus: effectiveStatus,
      statusLabelVi: statusLabels.ONBOARD,
      timelineTextVi: params.estimatedSignOffDate
        ? `Đang đi tàu • Dự kiến rời tàu (Sign-off): ${formatPlainDateVi(params.estimatedSignOffDate)}`
        : 'Đang trong hợp đồng dưới tàu • Chưa cập nhật ngày dự kiến rời tàu',
      restDays: null,
    };
  }

  if (effectiveStatus === 'SHORE_LEAVE') {
    return {
      seaStatus: effectiveStatus,
      statusLabelVi: statusLabels.SHORE_LEAVE,
      timelineTextVi: params.readyToJoinDate
        ? `Đang nghỉ bờ • Dự kiến sẵn sàng nhận chuyến mới từ ${formatPlainDateVi(params.readyToJoinDate)}`
        : 'Đang nghỉ bờ • Sẽ bật nhận tàu sau khi hoàn tất giấy tờ & nghỉ phép',
      restDays: null,
    };
  }

  return {
    seaStatus: 'READY_TO_JOIN',
    statusLabelVi: statusLabels.READY_TO_JOIN,
    timelineTextVi: params.readyToJoinDate
      ? `Sẵn sàng nhận tàu từ ${formatPlainDateVi(params.readyToJoinDate)}`
      : 'Sẵn sàng nhận tàu ngay khi có lịch điều động phù hợp',
    restDays: null,
  };
}

export interface ShoreLeaveChecklistItem {
  certId: string;
  certTypeCode: string;
  certNameVi: string;
  certNumber: string;
  expiryDate: string | null;
  urgency: 'EXPIRED' | 'EXPIRING_90D' | 'EXPIRES_MID_CONTRACT';
  actionNoteVi: string;
}

export function buildShoreLeaveDocumentChecklist(params: {
  certificates: ReadonlyArray<{
    id: string;
    certTypeCode: string;
    certNumber: string;
    expiryDate?: string | null;
  }>;
  readyToJoinDate?: string | null;
  plannedContractMonths?: number;
  referenceDate?: Date;
}): ShoreLeaveChecklistItem[] {
  const ref = params.referenceDate ?? new Date();
  const joinBase =
    params.readyToJoinDate && !Number.isNaN(new Date(params.readyToJoinDate).getTime())
      ? new Date(params.readyToJoinDate)
      : ref;
  const contractMonths = Math.max(1, params.plannedContractMonths ?? 6);
  const contractEndTs = joinBase.getTime() + (contractMonths * 30 + 30) * 86_400_000;

  const items: ShoreLeaveChecklistItem[] = [];

  for (const cert of params.certificates) {
    if (!cert.expiryDate) continue;
    const def = CERTIFICATE_TYPES.find((c) => c.code === cert.certTypeCode);
    const certNameVi = def?.nameVi ?? cert.certTypeCode;
    const evalRes = evaluateCertificateExpiry(cert.expiryDate, ref);
    const expTs = new Date(cert.expiryDate).getTime();

    if (evalRes.state === 'EXPIRED') {
      items.push({
        certId: cert.id,
        certTypeCode: cert.certTypeCode,
        certNameVi,
        certNumber: cert.certNumber,
        expiryDate: cert.expiryDate,
        urgency: 'EXPIRED',
        actionNoteVi: `Đã hết hạn ngày ${formatPlainDateVi(cert.expiryDate)} — cần đổi mới ngay trong đợt nghỉ bờ`,
      });
    } else if (evalRes.state === 'EXPIRING_SOON') {
      items.push({
        certId: cert.id,
        certTypeCode: cert.certTypeCode,
        certNameVi,
        certNumber: cert.certNumber,
        expiryDate: cert.expiryDate,
        urgency: 'EXPIRING_90D',
        actionNoteVi: `Còn ${evalRes.daysRemaining ?? 0} ngày (${formatPlainDateVi(cert.expiryDate)}) — nên đăng ký học/khám lại trước khi nhận tàu`,
      });
    } else if (!Number.isNaN(expTs) && expTs < contractEndTs) {
      items.push({
        certId: cert.id,
        certTypeCode: cert.certTypeCode,
        certNameVi,
        certNumber: cert.certNumber,
        expiryDate: cert.expiryDate,
        urgency: 'EXPIRES_MID_CONTRACT',
        actionNoteVi: `Hết hạn ngày ${formatPlainDateVi(cert.expiryDate)} (giữa chuyến HĐ ${contractMonths} tháng kế tiếp) — nên gia hạn trước khi bay`,
      });
    }
  }

  const order: Record<ShoreLeaveChecklistItem['urgency'], number> = {
    EXPIRED: 0,
    EXPIRING_90D: 1,
    EXPIRES_MID_CONTRACT: 2,
  };
  items.sort((a, b) => order[a.urgency] - order[b.urgency]);
  return items;
}
