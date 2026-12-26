import { MARITIME_RANKS, type RouteScope } from './ranks';
import { VESSEL_TYPES } from './vessels';

export const COMMON_SEAFARER_CITIES_VI: readonly string[] = [
  'Hải Phòng',
  'Quảng Ninh',
  'Thái Bình',
  'Nam Định',
  'Thanh Hóa',
  'Nghệ An',
  'Đà Nẵng',
  'TP. Hồ Chí Minh',
  'Bà Rịa - Vũng Tàu',
  'Cần Thơ',
] as const;

export const ENGLISH_LEVEL_PRESETS_VI: readonly string[] = [
  'Marlins >= 85% • Thuyền bộ đa quốc tịch',
  'Marlins >= 75% • Giao tiếp Hàng hải & PSC tốt',
  'Giao tiếp tiếng Anh cơ bản & khẩu lệnh tàu',
  'Tiếng Việt (Chuyên tuyến Nội địa / VR-SB)',
] as const;

export interface CoverNoteQuickTemplate {
  id: string;
  labelVi: string;
  contentVi: string;
}

export const COVER_NOTE_QUICK_TEMPLATES: readonly CoverNoteQuickTemplate[] = [
  {
    id: 'ready-urgent',
    labelVi: 'Sẵn sàng thay ca gấp',
    contentVi:
      'Tôi hiện đã hoàn tất đầy đủ giấy tờ STCW, Sổ thuyền viên và khám sức khỏe MLC còn hạn dài. Có thể có mặt tại cảng làm thủ tục bàn giao thay ca ngay theo lịch của Công ty.',
  },
  {
    id: 'experienced-same-vessel',
    labelVi: 'Đủ bằng cấp & tàu tương đương',
    contentVi:
      'Tôi có kinh nghiệm thực tế đảm nhiệm đúng chức danh trên đội tàu có trọng tải và hệ máy tương đương, quen quy trình kiểm tra PSC/ISM và sẵn sàng phỏng vấn chuyên môn.',
  },
  {
    id: 'long-term-commitment',
    labelVi: 'Mong muốn gắn bó lâu dài',
    contentVi:
      'Tôi mong muốn tìm kiếm đơn vị Chủ tàu / Crewing uy tín để gắn bó tái ký hợp đồng lâu dài, kỷ luật tốt và tuân thủ nghiêm quy trình an toàn trên tàu.',
  },
  {
    id: 'cadet-promotion',
    labelVi: 'Thực tập sinh / Xin nâng chức danh',
    contentVi:
      'Tôi đã trang bị đầy đủ chứng chỉ chuyên môn và an toàn cơ bản theo chuẩn STCW, tinh thần cầu thị, chịu khó học hỏi thực tế dưới tàu và sẵn sàng nhận nhiệm vụ ngay.',
  },
] as const;

export function getRecommendedCertificateGradeVi(rankCode: string, routeScope: RouteScope): string {
  const rank = MARITIME_RANKS.find((r) => r.code === rankCode);
  if (!rank) {
    return 'GCNKNCM Chuẩn STCW';
  }

  if (
    rank.code === 'DECK_CADET' ||
    rank.code === 'ENGINE_CADET' ||
    rank.code === 'ELECTRO_CADET'
  ) {
    return 'Bằng Tốt nghiệp Hàng hải & Hồ sơ Thực tập Sĩ quan (Cadet Record Book)';
  }

  if (rank.department === 'GALLEY') {
    return rank.code === 'CHIEF_COOK'
      ? 'Chứng chỉ Bếp trưởng Tàu biển (Ship’s Cook MLC 2006 Reg 3.2)'
      : 'Chứng chỉ Nghiệp vụ Bếp & Phục vụ Tàu biển (Chuẩn MLC 2006)';
  }

  if (routeScope === 'DOMESTIC_VRSB') {
    return rank.isOfficer
      ? 'GCNKNCM Sĩ quan Tàu Nội địa & Pha sông biển (VR-SB Hạng Nhất / Nhì)'
      : 'GCN Nghiệp vụ Thuyền viên Tàu Nội địa & Pha sông biển (VR-SB)';
  }

  if (rank.department === 'ELECTRO') {
    return rank.isOfficer
      ? 'GCNKNCM Sĩ quan Điện - Điện tử Tàu biển (STCW III/6 • High Voltage)'
      : 'GCN Nghiệp vụ Thợ điện Tàu thủy (STCW III/7)';
  }

  if (rank.department === 'DECK') {
    if (rank.code === 'DPO') {
      return 'GCNKNCM Sĩ quan Boong (STCW II/1, II/2) & Chứng chỉ NI DP Unlimited';
    }
    if (rank.code === 'PUMPMAN') {
      return 'GCN Thủy thủ lành nghề (STCW II/5) & Nghiệp vụ Tàu dầu nâng cao (STCW V/1-1)';
    }
    if (rank.code === 'MASTER' || rank.code === 'CHIEF_OFFICER') {
      return 'GCNKNCM Sĩ quan Quản lý Boong >= 3,000 GT (STCW II/2)';
    }
    if (rank.isOfficer) {
      return 'GCNKNCM Sĩ quan Vận hành Boong >= 500 GT (STCW II/1)';
    }
    return 'GCN Huấn luyện Nghiệp vụ Thủy thủ Trực ca / Lành nghề (STCW II/4, II/5)';
  }

  if (rank.code === 'CARGO_ENGINEER') {
    return 'GCNKNCM Sĩ quan Máy (STCW III/1, III/2) & Nghiệp vụ Tàu Khí / Dầu nâng cao (STCW V/1-2)';
  }
  if (rank.code === 'REEFER_ENGINEER') {
    return 'GCN Thợ máy lành nghề (STCW III/5) & Chuyên môn Hệ thống Lạnh Container (Reefer)';
  }
  if (rank.code === 'CHIEF_ENGINEER' || rank.code === 'SECOND_ENGINEER') {
    return 'GCNKNCM Sĩ quan Quản lý Máy >= 3,000 kW (STCW III/2)';
  }
  if (rank.isOfficer) {
    return 'GCNKNCM Sĩ quan Vận hành Máy >= 750 kW (STCW III/1)';
  }
  return 'GCN Huấn luyện Nghiệp vụ Thợ máy Trực ca / Lành nghề (STCW III/4, III/5)';
}

export function generateAutoSeafarerBioVi(params: {
  fullName: string;
  currentRankCode: string;
  totalSeaMonths: number;
  certificateGradeVi: string;
  preferredVesselTypes: string[];
  englishLevelVi: string;
  homeCityVi: string;
}): string {
  const rank = MARITIME_RANKS.find((r) => r.code === params.currentRankCode);
  const rankLabel = rank ? `${rank.nameVi} (${rank.shortCode})` : params.currentRankCode;
  const vesselLabels = params.preferredVesselTypes
    .slice(0, 3)
    .map((vc) => VESSEL_TYPES.find((v) => v.code === vc)?.nameVi.split(' (')[0] ?? vc);
  const vesselsText = vesselLabels.length > 0 ? vesselLabels.join(', ') : 'đội tàu hàng hải';

  const expText =
    params.totalSeaMonths > 0
      ? `có tổng thâm niên ${params.totalSeaMonths} tháng đi biển`
      : 'đã trang bị đầy đủ nền tảng chuyên môn hàng hải và sẵn sàng xuống tàu nhận nhiệm vụ';

  const namePrefix = params.fullName.trim() ? `${params.fullName.trim()} — ` : '';
  const citySuffix = params.homeCityVi.trim() ? ` (Thường trú: ${params.homeCityVi.trim()})` : '';
  const certText = params.certificateGradeVi.trim()
    ? ` Sở hữu ${params.certificateGradeVi.trim()}.`
    : '';
  const langText = params.englishLevelVi.trim() ? ` Ngoại ngữ: ${params.englishLevelVi.trim()}.` : '';

  return `${namePrefix}Thuyền viên ứng tuyển chức danh ${rankLabel}${citySuffix}, ${expText}, ưu tiên khai thác nhóm ${vesselsText}.${certText}${langText} Tác phong kỷ luật, tuân thủ chuẩn an toàn ISM/MLC và sẵn sàng phối hợp bàn giao nhập tàu đúng tiến độ.`;
}

export interface ProfileCompletenessInput {
  fullName: string;
  phone: string;
  email: string;
  homeCityVi: string;
  seamanBookNumber: string;
  currentRankCode: string;
  certificateGradeVi: string;
  readyToJoinDate: string;
  expectedSalaryMin: number;
  bio: string;
  certificatesCount: number;
  seaServicesCount: number;
}

export interface ProfileCompletenessResult {
  scorePercent: number;
  isReadyToSubmit: boolean;
  completedSteps: number;
  totalSteps: number;
  missingItemsVi: string[];
}

export function calculateProfileCompleteness(
  input: ProfileCompletenessInput,
): ProfileCompletenessResult {
  const missingItemsVi: string[] = [];
  let completedSteps = 0;
  const totalSteps = 8;

  // 1. Họ tên & SĐT liên hệ
  if (input.fullName.trim().length >= 2 && input.phone.trim().length >= 8) {
    completedSteps += 1;
  } else {
    missingItemsVi.push('Nhập đầy đủ Họ tên và Số điện thoại / Zalo liên hệ');
  }

  // 2. Email hợp lệ
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    completedSteps += 1;
  } else {
    missingItemsVi.push('Cập nhật địa chỉ Email nhận lịch phỏng vấn');
  }

  // 3. Quê quán & Số Sổ thuyền viên
  if (input.homeCityVi.trim().length >= 2 && input.seamanBookNumber.trim().length >= 4) {
    completedSteps += 1;
  } else {
    missingItemsVi.push('Điền Quê quán và Số Sổ thuyền viên (Seaman Book)');
  }

  // 4. Chức danh & Hạng bằng chuyên môn
  if (input.currentRankCode.trim().length >= 2 && input.certificateGradeVi.trim().length >= 4) {
    completedSteps += 1;
  } else {
    missingItemsVi.push('Chọn Chức danh ứng tuyển và Hạng bằng chuyên môn (CoC/CoP)');
  }

  // 5. Lương kỳ vọng & Ngày sẵn sàng xuống tàu
  if (input.expectedSalaryMin > 0 && input.readyToJoinDate.trim().length >= 8) {
    completedSteps += 1;
  } else {
    missingItemsVi.push('Cấu hình Mức lương kỳ vọng và Ngày sẵn sàng xuống tàu');
  }

  // 6. Tối thiểu 3 chứng chỉ trong Ví STCW
  if (input.certificatesCount >= 3) {
    completedSteps += 1;
  } else {
    missingItemsVi.push('Bổ sung tối thiểu 3 chứng chỉ cơ bản vào Ví STCW (Sổ TV, BST, MLC...)');
  }

  // 7. Nhật ký đi biển (hoặc chức danh Cadet mới ra trường)
  const isCadet =
    input.currentRankCode === 'DECK_CADET' ||
    input.currentRankCode === 'ENGINE_CADET' ||
    input.currentRankCode === 'ELECTRO_CADET';
  if (input.seaServicesCount >= 1 || isCadet) {
    completedSteps += 1;
  } else {
    missingItemsVi.push('Ghi nhận tối thiểu 1 chuyến tàu trong Nhật ký đi biển');
  }

  // 8. Đoạn tóm tắt năng lực (Bio)
  if (input.bio.trim().length >= 20) {
    completedSteps += 1;
  } else {
    missingItemsVi.push('Viết đoạn Tóm tắt năng lực (Bio) hoặc bấm nút Tạo tự động');
  }

  const scorePercent = Math.round((completedSteps / totalSteps) * 100);
  return {
    scorePercent,
    isReadyToSubmit: scorePercent >= 75,
    completedSteps,
    totalSteps,
    missingItemsVi,
  };
}
