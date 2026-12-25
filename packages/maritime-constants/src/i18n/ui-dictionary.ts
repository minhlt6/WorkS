import type { AppLanguage } from './types';

export interface UiDictionary {
  header: {
    brandSub: string;
    readyToJoin: string;
    onBoard: string;
    login: string;
    logout: string;
    languageModalTitle: string;
    languageModalSub: string;
    close: string;
    navFindJobs: string;
    navTalents: string;
    navMyJobs: string;
    navVault: string;
    navEmployer: string;
    navAdminOta: string;
  };
  jobBoard: {
    statActivePositions: string;
    statUrgentVessels: string;
    statVerifiedCompanies: string;
    statReadySeafarers: string;
    searchPlaceholder: string;
    resetFilters: string;
    allRanks: string;
    allVesselTypes: string;
    quickUrgent: string;
    quickInternational: string;
    quickDomestic: string;
    quickAcceptsNew: string;
    filtering: string;
    matchingVesselsCount: string;
    sortUrgentFirst: string;
    sortSalaryDesc: string;
    sortSignOnSoon: string;
    emptyTitle: string;
    emptySub: string;
    emptyResetBtn: string;
    splitDetailHint: string;
    openFullPageLink: string;
  };
  jobCard: {
    urgentBadge: string;
    matchBadge: string;
    saved: string;
    save: string;
    verifiedTag: string;
    managedVessels: string;
    contractPrefix: string;
    joiningPortPrefix: string;
    acceptsNewBadge: string;
    appliedAndCertsFooter: string;
    ctaDetailsApply: string;
  };
  jobDetail: {
    loadingText: string;
    backToList: string;
    similarHeading: string;
    urgentBadge: string;
    salaryAndVictuallingLabel: string;
    mealAllowancePrefix: string;
    appliedPill: string;
    applyPrimaryBtn: string;
    reapplyPrimaryBtn: string;
    savedBtn: string;
    saveJobBtn: string;
    contactCrewingBtn: string;
    applySuccessTitle: string;
    applySuccessSub: string;
    trackApplicationLink: string;
    contactBoxTitle: string;
    contactHotlineLine: string;
    contactHint: string;
    drawerTitle: string;
    drawerMeta: string;
    coverNoteLabel: string;
    coverNotePlaceholder: string;
    defaultCoverNote: string;
    consentText: string;
    applyErrorFallback: string;
    sendingApplication: string;
    confirmApplyBtn: string;
    closeBtn: string;
    specSectionHeading: string;
    specVesselNameLabel: string;
    specVesselFallback: string;
    specVesselTypeFlagLabel: string;
    specFlagPrefix: string;
    specTonnageBuildLabel: string;
    specBuiltPrefix: string;
    specMinDwtPrefix: string;
    specEngineLabel: string;
    specEngineFallback: string;
    specPortDateLabel: string;
    specRouteEnglishLabel: string;
    matchSectionHeading: string;
    matchBreakdown: string;
    certMissing: string;
    certExpired: string;
    certExpiringDays: string;
    certValid: string;
    certCodePrefix: string;
    vaultPromptText: string;
    vaultLinkBtn: string;
    highlightsHeading: string;
    responsibilitiesHeading: string;
  };
  talents: {
    headerTitle: string;
    headerSub: string;
    publishingBtn: string;
    publishSelfBtn: string;
    publishedAlert: string;
    readyPrefix: string;
    seaExperienceLabel: string;
    monthsUnit: string;
    expectedSalaryLabel: string;
    preferredVesselsLabel: string;
    languageRegionLabel: string;
    inviteSentBtn: string;
    inviteBtn: string;
  };
  myJobs: {
    tabApplications: string;
    tabSaved: string;
    emptyApplicationsTitle: string;
    exploreJobsBtn: string;
    candidatePrefix: string;
    matchScoreLabel: string;
    rejectedBanner: string;
    notePrefix: string;
    viewVesselSpecsLink: string;
    emptySavedTitle: string;
    findAndSaveBtn: string;
    unsaveBtn: string;
    openAndApplyBtn: string;
  };
  vault: {
    profileBadge: string;
    senioritySummary: string;
    availOnBtn: string;
    availOffBtn: string;
    currentRankLabel: string;
    readyDateLabel: string;
    expectedSalaryLabel: string;
    currencyLabel: string;
    offlineTitle: string;
    offlineSub: string;
    syncNowBtn: string;
    addCertTitle: string;
    certNumberPlaceholder: string;
    certExpiryPlaceholder: string;
    saveToVaultBtn: string;
    filterAll: string;
    filterValid: string;
    filterExpiring: string;
    filterExpired: string;
    statusExpired: string;
    statusExpiringDays: string;
    statusPermanent: string;
    statusValidDays: string;
    certSubLine: string;
    permanentValue: string;
    seaServiceBadge: string;
    seaServiceTitle: string;
    vesselNamePlaceholder: string;
    monthsPlaceholder: string;
    addSeaServiceBtn: string;
    seaServiceMeta: string;
    monthsTag: string;
  };
  employer: {
    tabPostJob: string;
    tabAts: string;
    tabFleet: string;
    publishedSuccessTitle: string;
    publishedSuccessSub: string;
    viewPublishedLink: string;
    step1Badge: string;
    companyNameLabel: string;
    selectVesselLabel: string;
    selectRankLabel: string;
    requiredCertsLabel: string;
    step2Badge: string;
    currencyLabel: string;
    usdPerMonth: string;
    vndMillionPerMonth: string;
    salaryMinLabel: string;
    salaryMaxLabel: string;
    currencyUnitVndMillion: string;
    signOnDateLabel: string;
    contractMonthsLabel: string;
    routeLabelField: string;
    joiningPortLabel: string;
    toggleUrgent: string;
    toggleCadet: string;
    step3Badge: string;
    highlight1Label: string;
    highlight2Label: string;
    descriptionLabel: string;
    previewTag: string;
    previewContract: string;
    publishingBtn: string;
    publishCtaBtn: string;
    defaultRouteLabel: string;
    defaultHighlight1: string;
    defaultHighlight2: string;
    defaultDescription: string;
    defaultWelfare: string;
    atsBadge: string;
    atsHeading: string;
    atsCandidateMonths: string;
    atsAppliedFor: string;
    atsUnlockedContact: string;
    atsMatchScore: string;
    atsCurrentStage: string;
    atsWarningPrefix: string;
    fleetBadge: string;
    fleetHeading: string;
    newShipNamePlaceholder: string;
    newShipImoPlaceholder: string;
    addShipBtn: string;
    fleetFlagPrefix: string;
    fleetEngineBuilt: string;
  };
  quickReview: {
    otaBadge: string;
    otaTitle: string;
    otaDesc: string;
    otaCheckingBtn: string;
    otaCheckBtn: string;
    otaStatusCodeLabel: string;
    otaApplyBtn: string;
    otaMsgDevMode: string;
    otaMsgRequiresUpgrade: string;
    otaMsgDownloadedReady: string;
    otaMsgUpToDate: string;
    otaMsgOffline: string;
    kycBadge: string;
    kycTitle: string;
    kycMetaLine: string;
    taxPending: string;
    approveVerifyBtn: string;
    verifiedTag: string;
  };
  auth: {
    loginHeading: string;
    loginSub: string;
    identifierLabel: string;
    identifierPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    loginSubmitting: string;
    loginSubmit: string;
    loginFailedTitle: string;
    tryAgainFallback: string;
    noAccountPrompt: string;
    goToRegisterLink: string;
    registerHeading: string;
    roleSeafarer: string;
    roleEmployer: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    companyNameLabel: string;
    companyNamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    registerPasswordLabel: string;
    registerSubmitting: string;
    registerSubmit: string;
    registerFailedTitle: string;
    checkAgainFallback: string;
    hasAccountPrompt: string;
    goToLoginLink: string;
  };
  webAdmin: {
    headerTitleSuffix: string;
    headerSub: string;
    refreshBtn: string;
    kpiActiveJobs: string;
    kpiUrgentSub: string;
    kpiAtsApps: string;
    kpiAtsSub: string;
    kpiCompanies: string;
    kpiPendingKycSub: string;
    kpiReadySeafarers: string;
    kpiReadySub: string;
    kpiCatalog: string;
    kpiCatalogCounts: string;
    kpiCatalogSub: string;
    tabOperations: string;
    tabKyc: string;
    tabCatalog: string;
    jobsTableTitle: string;
    connectingApi: string;
    colPositionVessel: string;
    colEmployer: string;
    colSalary: string;
    colApplicants: string;
    colStatus: string;
    colActions: string;
    joiningPrefix: string;
    urgentTag: string;
    statusActive: string;
    statusPendingKyc: string;
    statusPaused: string;
    statusClosed: string;
    pauseBtn: string;
    activateBtn: string;
    removeUrgentBtn: string;
    markUrgentBtn: string;
    recentAppsTitle: string;
    seaMonthsUnit: string;
    appliedForPrefix: string;
    matchScoreTag: string;
    kycSectionTitle: string;
    kycCompanyMeta: string;
    taxNotUpdated: string;
    grantVerifyBtn: string;
    rejectBtn: string;
    catalogRanksTitle: string;
    catalogSearchPlaceholder: string;
    colCode: string;
    colShortCode: string;
    colLocalizedName: string;
    colStcwName: string;
    colDepartment: string;
    colRoute: string;
    catalogCertsTitle: string;
    certHasExpiry: string;
    certPermanent: string;
  };
}

export const UI_DICTIONARIES: Record<AppLanguage, UiDictionary> = {
  vi: {
    header: {
      brandSub: 'Sàn Tuyển dụng Hàng hải Chuẩn STCW & VR-SB',
      readyToJoin: 'Ready to Join',
      onBoard: 'Đang đi tàu',
      login: 'Đăng nhập',
      logout: 'Thoát',
      languageModalTitle: 'Chọn ngôn ngữ hiển thị',
      languageModalSub: 'Chuyển đổi toàn bộ giao diện, chức danh STCW & tin tàu tức thì',
      close: 'Đóng',
      navFindJobs: 'Tìm Tàu',
      navTalents: 'Sàn Thuyền viên',
      navMyJobs: 'Việc của tôi',
      navVault: 'Tạo CV & Ví STCW',
      navEmployer: '+ Đăng tin & ATS',
      navAdminOta: 'Admin & OTA',
    },
    jobBoard: {
      statActivePositions: 'vị trí đang tuyển',
      statUrgentVessels: 'tàu thay ca gấp',
      statVerifiedCompanies: 'chủ tàu & crewing xác thực',
      statReadySeafarers: 'thuyền viên Ready-to-Join',
      searchPlaceholder:
        'Tìm chức danh (Đại phó, Máy 2, Oiler, ETO...), loại tàu, máy chính MAN B&W, tên chủ tàu...',
      resetFilters: 'Đặt lại lọc',
      allRanks: 'Mọi chức danh',
      allVesselTypes: 'Mọi loại tàu',
      quickUrgent: '⚡ Thay ca gấp',
      quickInternational: 'Viễn dương (USD)',
      quickDomestic: 'Nội địa / VR-SB (VNĐ)',
      quickAcceptsNew: 'Nhận người mới / Cadet',
      filtering: 'Đang lọc...',
      matchingVesselsCount: '{count} tàu phù hợp',
      sortUrgentFirst: 'Ưu tiên Gấp',
      sortSalaryDesc: 'Lương cao',
      sortSignOnSoon: 'Nhập tàu sớm',
      emptyTitle: 'Chưa có tin tàu nào khớp tổ hợp bộ lọc này',
      emptySub:
        'Hãy thử nới rộng điều kiện trọng tải DWT hoặc bấm Đặt lại bộ lọc để xem toàn bộ đội tàu.',
      emptyResetBtn: 'Xem toàn bộ tin đang tuyển',
      splitDetailHint: 'Xem nhanh thông số tàu & Đối chiếu STCW trực tiếp',
      openFullPageLink: 'Mở trang chi tiết riêng ↗',
    },
    jobCard: {
      urgentBadge: '⚡ THAY CA GẤP',
      matchBadge: '✓ Khớp {score}%',
      saved: '♥ Đã lưu',
      save: '♡ Lưu',
      verifiedTag: '✓ Đã xác thực',
      managedVessels: '{count} tàu quản lý',
      contractPrefix: 'Hợp đồng {duration}',
      joiningPortPrefix: 'Nhập tàu: {port}',
      acceptsNewBadge: 'Nhận người mới',
      appliedAndCertsFooter: 'Đã ứng tuyển: {applied} thuyền viên • {certs} chứng chỉ',
      ctaDetailsApply: 'Chi tiết & Ứng tuyển →',
    },
    jobDetail: {
      loadingText: 'Đang tải hồ sơ kỹ thuật tàu & yêu cầu chứng chỉ...',
      backToList: '← Quay lại danh sách tìm kiếm tàu',
      similarHeading: 'Vị trí Tương tự Cùng Bộ phận / Đội tàu',
      urgentBadge: '⚡ THAY CA GẤP',
      salaryAndVictuallingLabel: 'Mức lương & Phụ cấp tiền ăn',
      mealAllowancePrefix: 'Ăn ca',
      appliedPill: 'Đã nộp: {count}',
      applyPrimaryBtn: '⚡ Ứng tuyển 1 Chạm bằng Hồ sơ',
      reapplyPrimaryBtn: '✓ Đã nộp hồ sơ (Ứng tuyển lại)',
      savedBtn: '♥ Đã lưu',
      saveJobBtn: '♡ Lưu tin',
      contactCrewingBtn: 'Liên hệ Crewing',
      applySuccessTitle: '✓ Đã gửi Hồ sơ Thuyền viên thành công (Điểm khớp: {score}%)',
      applySuccessSub: 'Đơn của bạn đã chuyển vào hệ thống sàng lọc ATS của {company}.',
      trackApplicationLink: 'Xem tiến trình duyệt đơn tại Việc của tôi →',
      contactBoxTitle: 'Thông tin Phòng Thuyền viên ({company})',
      contactHotlineLine: 'Hotline / Zalo tiếp nhận thuyền viên: {contact} • Văn phòng: {location}',
      contactHint:
        'Mẹo: Nên bấm "Ứng tuyển 1 Chạm" trước để Chủ tàu nhận sẵn bảng đối chiếu bằng cấp STCW của bạn.',
      drawerTitle: 'Xác nhận Ứng tuyển 1 Chạm (Chuẩn MLC 2006 — Miễn phí 100%)',
      drawerMeta:
        'Thuyền viên: {name} • Chức danh hồ sơ: {rank} • Tổng đi biển: {months} tháng • Đang có {certs} chứng chỉ trong Ví',
      coverNoteLabel: 'Ghi chú gửi Phòng Thuyền viên / Chủ tàu',
      coverNotePlaceholder: 'Nhập kinh nghiệm nổi bật hoặc thời gian có mặt tại cảng...',
      defaultCoverNote:
        'Tôi có kinh nghiệm tàu tương đương và sẵn sàng làm thủ tục xuống tàu đúng lịch.',
      consentText:
        'Cấp quyền tạm thời (Presigned URL có ghi Audit Log) cho {shortCode} đối chiếu Sổ thuyền viên & Chứng chỉ trong Ví của tôi cho đơn này.',
      applyErrorFallback: 'Không thể gửi đơn, vui lòng thử lại.',
      sendingApplication: 'Đang gửi hồ sơ...',
      confirmApplyBtn: 'Xác nhận Gửi Hồ sơ Ứng tuyển',
      closeBtn: 'Đóng',
      specSectionHeading: 'Thông số Kỹ thuật Tàu & Lịch Nhập tàu',
      specVesselNameLabel: 'Tên tàu & Số IMO/Đăng kiểm',
      specVesselFallback: 'Theo đội tàu công ty',
      specVesselTypeFlagLabel: 'Loại tàu & Quốc tịch (Flag)',
      specFlagPrefix: 'Cờ {flag}',
      specTonnageBuildLabel: 'Trọng tải (DWT / GRT) & Năm đóng',
      specBuiltPrefix: 'Đóng {year}',
      specMinDwtPrefix: 'Yêu cầu >= {dwt} DWT',
      specEngineLabel: 'Máy chính & Công suất (kW)',
      specEngineFallback: 'Tiêu chuẩn hãng',
      specPortDateLabel: 'Cảng & Ngày dự kiến nhập tàu',
      specRouteEnglishLabel: 'Tuyến chạy & Yêu cầu Ngoại ngữ',
      matchSectionHeading: 'Đối chiếu Bằng cấp & Chứng chỉ với Hồ sơ của bạn',
      matchBreakdown:
        'Chức danh: {rank}/30đ • Chứng chỉ: {certs}/40đ • Kinh nghiệm tàu: {exp}/20đ • Sẵn sàng: {avail}/10đ',
      certMissing: '✕ Chưa có trong Ví',
      certExpired: '✕ Đã hết hạn',
      certExpiringDays: '⚠ Còn {days} ngày',
      certValid: '✓ Đạt & Còn hạn',
      certCodePrefix: 'Mã',
      vaultPromptText:
        'Bạn vẫn được nộp đơn ứng tuyển, hoặc có thể cập nhật thêm chứng chỉ vào Ví STCW để nâng điểm khớp lên 100%.',
      vaultLinkBtn: '+ Mở Ví STCW Bổ sung',
      highlightsHeading: '3 Điểm Nổi bật của Tàu & Chế độ Thuyền viên',
      responsibilitiesHeading: 'Mô tả Trách nhiệm ({rank}) & Chế độ Phúc lợi',
    },
    talents: {
      headerTitle: 'Sàn Thuyền viên Sẵn sàng Nhận tàu (Ready-to-Join)',
      headerSub:
        'Dữ liệu mức lương kỳ vọng, ngày xuống tàu và danh sách chứng chỉ STCW được chuẩn hóa — ẩn bảo mật SĐT cá nhân cho tới khi thuyền viên đồng ý kết nối.',
      publishingBtn: 'Đang đăng...',
      publishSelfBtn: '+ Đăng Hồ sơ Ready-to-Join của tôi lên sàn',
      publishedAlert:
        '✓ Hồ sơ Ready-to-Join của {name} đã được cập nhật lên Sàn Thuyền viên!',
      readyPrefix: 'Sẵn sàng: {date}',
      seaExperienceLabel: 'Kinh nghiệm đi biển',
      monthsUnit: '{months} tháng',
      expectedSalaryLabel: 'Lương kỳ vọng',
      preferredVesselsLabel: 'Loại tàu ưu tiên',
      languageRegionLabel: 'Ngoại ngữ & Khu vực',
      inviteSentBtn: '✓ Đã gửi lời mời phỏng vấn qua CrewLink',
      inviteBtn: 'Gửi Lời mời Ứng tuyển / Phỏng vấn',
    },
    myJobs: {
      tabApplications: 'Đơn đã ứng tuyển ({count})',
      tabSaved: 'Tin đã lưu Offline ♥ ({count})',
      emptyApplicationsTitle: 'Bạn chưa nộp hồ sơ ứng tuyển nào',
      exploreJobsBtn: 'Khám phá Tin Tuyển dụng Tàu biển',
      candidatePrefix: 'Ứng viên: {name}',
      matchScoreLabel: 'Khớp {score}%',
      rejectedBanner:
        'Hồ sơ chưa phù hợp cho chuyến này — Hãy xem các tàu tương tự khác.',
      notePrefix: 'Ghi chú',
      viewVesselSpecsLink: 'Xem lại thông số tàu →',
      emptySavedTitle: 'Chưa có tin tuyển dụng nào được lưu',
      findAndSaveBtn: 'Tìm và lưu tin tàu phù hợp',
      unsaveBtn: 'Bỏ lưu ✕',
      openAndApplyBtn: 'Mở chi tiết & Ứng tuyển 1 Chạm',
    },
    vault: {
      profileBadge: 'HỒ SƠ THUYỀN VIÊN & TRẠNG THÁI NHẬN TÀU',
      senioritySummary: '{name} • Tổng thâm niên: {months} tháng đi biển',
      availOnBtn: '● Đang Ready to Join',
      availOffBtn: '○ Tạm tắt tìm tàu',
      currentRankLabel:
        'Chức danh ứng tuyển hiện tại (Đổi chức danh sẽ cập nhật ngay Điểm khớp % trên Sàn Tìm Tàu)',
      readyDateLabel: 'Ngày sẵn sàng xuống tàu',
      expectedSalaryLabel: 'Lương mong muốn tối thiểu',
      currencyLabel: 'Đơn vị tiền',
      offlineTitle: 'Ví Chứng chỉ STCW & Sổ Thuyền viên Offline ({count} giấy tờ)',
      offlineSub:
        'Lưu trữ riêng trên thiết bị để mở xem khi tàu ra khơi mất sóng. Hàng đợi chờ đồng bộ: {pending} mục.',
      syncNowBtn: '↻ Đồng bộ lên Server ngay',
      addCertTitle: 'Thêm Bằng cấp / Chứng chỉ STCW vào Ví',
      certNumberPlaceholder: 'Số hiệu Sổ / Chứng chỉ (VD: STCW-2026-889)',
      certExpiryPlaceholder: 'Ngày hết hạn YYYY-MM-DD (Trống = Vô thời hạn)',
      saveToVaultBtn: '+ Lưu vào Ví Offline',
      filterAll: 'Tất cả ({count})',
      filterValid: 'Còn hạn tốt',
      filterExpiring: 'Sắp hết hạn (< 90 ngày)',
      filterExpired: 'Đã hết hạn',
      statusExpired: 'ĐÃ HẾT HẠN',
      statusExpiringDays: 'SẮP HẾT HẠN ({days} ngày)',
      statusPermanent: 'VÔ THỜI HẠN',
      statusValidDays: 'CÒN HẠN ({days} ngày)',
      certSubLine: 'Số hiệu: {number} • Hạn: {expiry}',
      permanentValue: 'Vô thời hạn',
      seaServiceBadge: 'NHẬT KÝ ĐI BIỂN (SEA SERVICE)',
      seaServiceTitle: 'Nhật ký Đi biển ({trips} chuyến • {months} tháng)',
      vesselNamePlaceholder: 'Tên tàu (VD: MV OCEAN STAR)',
      monthsPlaceholder: 'Số tháng',
      addSeaServiceBtn: '+ Ghi thêm Chuyến tàu vào Nhật ký Đi biển',
      seaServiceMeta: 'Chức danh: {rank} • Trọng tải: {dwt} DWT',
      monthsTag: '{months} tháng',
    },
    employer: {
      tabPostJob: '+ Đăng tin Tuyển thuyền (3 Bước)',
      tabAts: 'Sàng lọc Ứng viên ATS ({count})',
      tabFleet: 'Đội tàu Quản lý ({count})',
      publishedSuccessTitle: '✓ Đã đăng tin thành công: {title}',
      publishedSuccessSub:
        'Tin tuyển dụng đã xuất hiện trực tiếp trên Sàn Tìm Tàu để thuyền viên ứng tuyển.',
      viewPublishedLink: 'Xem trang chi tiết tin vừa đăng →',
      step1Badge: 'BƯỚC 1 / 3 • CHỌN CON TÀU & VỊ TRÍ THUYỀN BỘ',
      companyNameLabel: 'Đơn vị Chủ tàu / Manning Agency đăng tuyển',
      selectVesselLabel: 'Chọn Tàu từ Đội tàu (Tự động điền IMO/VR, DWT, Máy chính kW)',
      selectRankLabel: 'Chọn Chức danh cần tuyển (Tự động gợi ý bộ STCW phù hợp)',
      requiredCertsLabel: 'Danh mục Chứng chỉ Bắt buộc ({count} mục đã chọn)',
      step2Badge: 'BƯỚC 2 / 3 • CHẾ ĐỘ LƯƠNG, HỢP ĐỒNG & LỊCH NHẬP TÀU',
      currencyLabel: 'Đơn vị tiền tệ chuẩn hóa',
      usdPerMonth: 'USD / tháng',
      vndMillionPerMonth: 'Triệu VNĐ / tháng',
      salaryMinLabel: 'Lương tối thiểu ({unit})',
      salaryMaxLabel: 'Lương tối đa ({unit})',
      currencyUnitVndMillion: 'Triệu VNĐ',
      signOnDateLabel: 'Ngày dự kiến nhập tàu',
      contractMonthsLabel: 'Hợp đồng (tháng)',
      routeLabelField: 'Tuyến hành trình',
      joiningPortLabel: 'Cảng dự kiến nhập tàu (Port of Joining)',
      toggleUrgent: '⚡ Gắn nhãn Thay ca gấp (Urgent Crew Change)',
      toggleCadet: '✓ Chấp nhận người mới lên chức danh / Cadet',
      step3Badge: 'BƯỚC 3 / 3 • ĐIỂM NỔI BẬT & XEM TRƯỚC THẺ HIỂN THỊ',
      highlight1Label: 'Điểm nổi bật 1 (Hiển thị ngay ngoài thẻ tìm kiếm)',
      highlight2Label: 'Điểm nổi bật 2',
      descriptionLabel: 'Mô tả trách nhiệm trên tàu',
      previewTag: 'XEM TRƯỚC TRỰC TIẾP TRÊN SÀN TÌM TÀU',
      previewContract: 'Hợp đồng {months} tháng (±1)',
      publishingBtn: 'Đang xuất bản tin lên Sàn...',
      publishCtaBtn: '⚡ Đăng tin Tuyển thuyền Lên Sàn Ngay',
      defaultRouteLabel: 'Việt Nam - Nhật Bản - Hàn Quốc',
      defaultHighlight1:
        'Tàu trang bị Wi-Fi Starlink tốc độ cao, trả lương đúng ngày 05 hàng tháng',
      defaultHighlight2:
        'Thuyền bộ 100% Việt Nam, hỗ trợ trọn gói chi phí khám sức khỏe & di chuyển nhập tàu',
      defaultDescription:
        'Quản lý điều hành toàn bộ buồng máy, hệ thống PMS và đảm bảo an toàn kỹ thuật theo chuẩn ISM/PSC.',
      defaultWelfare: 'Bảo hiểm P&I quốc tế đầy đủ, miễn 100% phí dịch vụ thuyền viên',
      atsBadge: 'APPLICANT TRACKING SYSTEM (ATS HÀNG HẢI)',
      atsHeading: 'Hồ sơ Thuyền viên Ứng tuyển (Sắp xếp tự động theo Điểm khớp STCW)',
      atsCandidateMonths: '{months} tháng đi biển',
      atsAppliedFor: 'Ứng tuyển: {title}',
      atsUnlockedContact: 'Liên hệ đã mở khóa: {phone} • {email}',
      atsMatchScore: 'Khớp {score}%',
      atsCurrentStage: 'Trạng thái: {stage}',
      atsWarningPrefix: 'Lưu ý đối chiếu',
      fleetBadge: 'QUẢN LÝ ĐỘI TÀU (FLEET MANAGEMENT)',
      fleetHeading: 'Danh mục Đội tàu Đang Khai thác ({count} tàu)',
      newShipNamePlaceholder: 'Tên tàu mới (VD: MV DONG HAI 26)',
      newShipImoPlaceholder: 'Số IMO / VR',
      addShipBtn: '+ Thêm vào Đội tàu',
      fleetFlagPrefix: 'Cờ {flag}',
      fleetEngineBuilt: 'Máy {engine} ({kw} kW) • Đóng {year}',
    },
    quickReview: {
      otaBadge: 'CẬP NHẬT KHÔNG CẦN TẢI LẠI (EXPO-UPDATES OTA)',
      otaTitle: 'Trạng thái Phiên bản Native & Gói Cập nhật Ngầm',
      otaDesc:
        'Kiểm tra đồng thời chính sách phiên bản Native tối thiểu từ NestJS API và gói cập nhật giao diện/tính năng OTA mới nhất.',
      otaCheckingBtn: 'Đang kiểm tra máy chủ OTA...',
      otaCheckBtn: 'Kiểm tra Bản cập nhật Ngay',
      otaStatusCodeLabel: 'Mã trạng thái: {status}',
      otaApplyBtn: 'Áp dụng Bản cập nhật Không cần cài lại',
      otaMsgDevMode:
        'Đang chạy chế độ phát triển. Khi đóng gói APK/IPA độc lập, OTA sẽ tự kích hoạt.',
      otaMsgRequiresUpgrade: 'Phiên bản cài đặt hiện tại cần nâng cấp lên bản Native mới hơn.',
      otaMsgDownloadedReady:
        'Đã tải xong bản cập nhật tính năng mới (OTA). Khởi động lại nhanh để áp dụng!',
      otaMsgUpToDate:
        'Kết nối Backend API thành công! Ứng dụng đang ở phiên bản mới nhất và sẵn sàng nhận bản vá OTA ngầm.',
      otaMsgOffline:
        'Đang ở chế độ Offline (mất sóng), ứng dụng tiếp tục dùng dữ liệu lưu trên máy.',
      kycBadge: 'QUICK-ADMIN MOBILE • KIỂM DUYỆT PHÁP LÝ CHỦ TÀU (KYC)',
      kycTitle: 'Danh sách Doanh nghiệp Hàng hải ({count})',
      kycMetaLine: 'MST: {taxCode} • {location} • Trạng thái: {status}',
      taxPending: 'Đang bổ sung',
      approveVerifyBtn: '✓ Duyệt Xác thực',
      verifiedTag: '✓ Đã xác thực',
    },
    auth: {
      loginHeading: 'Đăng nhập Tài khoản Hàng hải',
      loginSub: 'Sử dụng Số điện thoại hoặc Email đã đăng ký',
      identifierLabel: 'Email hoặc Số điện thoại',
      identifierPlaceholder: 'VD: 0901234567 hoặc captain@example.com',
      passwordLabel: 'Mật khẩu',
      passwordPlaceholder: 'Nhập mật khẩu',
      loginSubmitting: 'Đang xác thực...',
      loginSubmit: 'Đăng nhập',
      loginFailedTitle: 'Đăng nhập không thành công',
      tryAgainFallback: 'Vui lòng thử lại',
      noAccountPrompt: 'Chưa có tài khoản CrewLink?',
      goToRegisterLink: 'Đăng ký ngay',
      registerHeading: 'Tạo Tài khoản Mới',
      roleSeafarer: 'Thuyền viên ứng tuyển',
      roleEmployer: 'Chủ tàu / Công ty cung ứng',
      fullNameLabel: 'Họ và tên người liên hệ',
      fullNamePlaceholder: 'Nguyễn Văn Hải',
      companyNameLabel: 'Tên Chủ tàu / Doanh nghiệp Hàng hải',
      companyNamePlaceholder: 'Công ty Vận tải Biển...',
      emailLabel: 'Email (nhận mã OTP & thông báo hạn bằng cấp)',
      emailPlaceholder: 'thuyenvien@example.com',
      phoneLabel: 'Số điện thoại Việt Nam (ẩn bảo mật mặc định)',
      phonePlaceholder: '0912345678',
      registerPasswordLabel: 'Mật khẩu (tối thiểu 8 ký tự)',
      registerSubmitting: 'Đang khởi tạo...',
      registerSubmit: 'Hoàn tất Đăng ký',
      registerFailedTitle: 'Đăng ký chưa thành công',
      checkAgainFallback: 'Vui lòng kiểm tra lại',
      hasAccountPrompt: 'Đã có tài khoản?',
      goToLoginLink: 'Đăng nhập',
    },
    webAdmin: {
      headerTitleSuffix: 'Trung tâm Quản trị Sàn Hàng hải',
      headerSub:
        'Giám sát Tin tuyển dụng Tàu biển, Kiểm duyệt Pháp lý Chủ tàu (KYC), Hồ sơ ATS & Từ điển STCW',
      refreshBtn: '↻ Làm mới dữ liệu thực',
      kpiActiveJobs: 'Tin Đang Tuyển',
      kpiUrgentSub: 'Trong đó {count} tàu thay ca gấp',
      kpiAtsApps: 'Đơn Ứng Tuyển ATS',
      kpiAtsSub: 'Đã chấm điểm khớp STCW tự động',
      kpiCompanies: 'Chủ tàu & Crewing',
      kpiPendingKycSub: 'Chờ duyệt KYC: {count} doanh nghiệp',
      kpiReadySeafarers: 'Thuyền viên Sẵn sàng',
      kpiReadySub: 'Bật trạng thái Ready-to-Join',
      kpiCatalog: 'Chuẩn Từ điển Gốc',
      kpiCatalogCounts: '{ranks} Rank • {certs} STCW',
      kpiCatalogSub: '{vessels} loại tàu • {ports} cảng biển',
      tabOperations: 'Quản trị Tin Tuyển dụng & Hồ sơ ATS',
      tabKyc: 'Kiểm duyệt Pháp lý Chủ tàu ({count})',
      tabCatalog: 'Từ điển Chuẩn Hàng hải (STCW / VR-SB / Cảng)',
      jobsTableTitle: 'Danh sách Tin Tuyển dụng Tàu biển trên Sàn ({count})',
      connectingApi: 'Đang kết nối máy chủ API...',
      colPositionVessel: 'Vị trí & Con tàu',
      colEmployer: 'Chủ tàu / Crewing',
      colSalary: 'Mức lương',
      colApplicants: 'Đơn nộp',
      colStatus: 'Trạng thái',
      colActions: 'Thao tác Admin',
      joiningPrefix: 'Nhập tàu',
      urgentTag: 'GẤP',
      statusActive: 'ĐANG TUYỂN',
      statusPendingKyc: 'CHỜ DUYỆT KYC',
      statusPaused: 'TẠM ẨN',
      statusClosed: 'ĐÃ ĐÓNG',
      pauseBtn: 'Tạm ẩn',
      activateBtn: 'Kích hoạt',
      removeUrgentBtn: 'Bỏ Gấp',
      markUrgentBtn: 'Gắn Gấp',
      recentAppsTitle: 'Đơn Ứng tuyển Thuyền viên Mới nhất trên Toàn sàn',
      seaMonthsUnit: '{months} tháng biển',
      appliedForPrefix: 'Ứng tuyển',
      matchScoreTag: 'Khớp {score}%',
      kycSectionTitle: 'Kiểm duyệt Pháp lý Chủ tàu & Công ty Cung ứng Thuyền viên (KYC)',
      kycCompanyMeta: 'Loại hình: {type} • MST: {taxCode} • {location} • Quản lý {vessels} tàu',
      taxNotUpdated: 'Chưa cập nhật',
      grantVerifyBtn: '✓ Cấp Huy hiệu Xác thực',
      rejectBtn: 'Từ chối',
      catalogRanksTitle: 'Từ điển Chức danh Thuyền bộ Chuẩn hóa (Đa ngôn ngữ STCW)',
      catalogSearchPlaceholder: 'Tìm nhanh mã chức danh, tên các ngôn ngữ...',
      colCode: 'Mã',
      colShortCode: 'Viết tắt',
      colLocalizedName: 'Tên Tiếng Việt',
      colStcwName: 'Tên Quốc tế (STCW)',
      colDepartment: 'Bộ phận',
      colRoute: 'Tuyến',
      catalogCertsTitle: 'Danh mục Chứng chỉ STCW & Giấy tờ Hàng hải ({count})',
      certHasExpiry: 'Có hạn & Nhắc tự động',
      certPermanent: 'Vô thời hạn',
    },
  },

  en: {
    header: {
      brandSub: 'STCW & VR-SB Maritime Crewing Marketplace',
      readyToJoin: 'Ready to Join',
      onBoard: 'On Board',
      login: 'Sign In',
      logout: 'Sign Out',
      languageModalTitle: 'Select Display Language',
      languageModalSub: 'Switch the entire interface, STCW ranks & vessel listings instantly',
      close: 'Close',
      navFindJobs: 'Find Vessels',
      navTalents: 'Seafarer Pool',
      navMyJobs: 'My Jobs',
      navVault: 'Profile & STCW Vault',
      navEmployer: '+ Post Job & ATS',
      navAdminOta: 'Admin & OTA',
    },
    jobBoard: {
      statActivePositions: 'open vacancies',
      statUrgentVessels: 'urgent crew changes',
      statVerifiedCompanies: 'verified shipowners & crewing',
      statReadySeafarers: 'Ready-to-Join seafarers',
      searchPlaceholder:
        'Search rank (Chief Officer, 2/E, Oiler, ETO...), vessel type, MAN B&W engine, shipowner...',
      resetFilters: 'Reset Filters',
      allRanks: 'All Ranks',
      allVesselTypes: 'All Vessel Types',
      quickUrgent: '⚡ Urgent Joining',
      quickInternational: 'Ocean-Going (USD)',
      quickDomestic: 'Domestic / VR-SB (VND)',
      quickAcceptsNew: 'Accepts New / Cadet',
      filtering: 'Filtering...',
      matchingVesselsCount: '{count} matching vessels',
      sortUrgentFirst: 'Urgent First',
      sortSalaryDesc: 'Highest Salary',
      sortSignOnSoon: 'Earliest Sign-on',
      emptyTitle: 'No vessel vacancies match this filter combination',
      emptySub:
        'Try widening the DWT range or click Reset Filters to view the entire active fleet.',
      emptyResetBtn: 'Show All Open Vacancies',
      splitDetailHint: 'Quick Vessel Specs & Live STCW Qualification Match',
      openFullPageLink: 'Open Full Detail Page ↗',
    },
    jobCard: {
      urgentBadge: '⚡ URGENT JOINING',
      matchBadge: '✓ {score}% Match',
      saved: '♥ Saved',
      save: '♡ Save',
      verifiedTag: '✓ Verified',
      managedVessels: '{count} vessels managed',
      contractPrefix: 'Contract {duration}',
      joiningPortPrefix: 'Joining: {port}',
      acceptsNewBadge: 'New / Cadet OK',
      appliedAndCertsFooter: 'Applied: {applied} seafarers • {certs} certificates',
      ctaDetailsApply: 'Details & Apply →',
    },
    jobDetail: {
      loadingText: 'Loading vessel specifications & STCW certificate requirements...',
      backToList: '← Back to Vessel Job Search',
      similarHeading: 'Similar Vacancies in Same Department / Fleet',
      urgentBadge: '⚡ URGENT JOINING',
      salaryAndVictuallingLabel: 'Monthly Wage & Victualling Allowance',
      mealAllowancePrefix: 'Victualling',
      appliedPill: 'Applicants: {count}',
      applyPrimaryBtn: '⚡ 1-Tap Apply with CrewLink Profile',
      reapplyPrimaryBtn: '✓ Application Sent (Apply Again)',
      savedBtn: '♥ Saved',
      saveJobBtn: '♡ Save Job',
      contactCrewingBtn: 'Contact Crewing',
      applySuccessTitle: '✓ Seafarer Application Submitted (Match Score: {score}%)',
      applySuccessSub: 'Your application has been routed into the ATS pipeline of {company}.',
      trackApplicationLink: 'Track application progress in My Jobs →',
      contactBoxTitle: 'Crewing Department Contact ({company})',
      contactHotlineLine: 'Crewing Hotline / Zalo: {contact} • Office: {location}',
      contactHint:
        'Tip: Click "1-Tap Apply" first so the shipowner receives your verified STCW qualification comparison immediately.',
      drawerTitle: 'Confirm 1-Tap Application (MLC 2006 Compliant — 100% Free)',
      drawerMeta:
        'Seafarer: {name} • Profile Rank: {rank} • Sea Service: {months} mo • {certs} certificates in Vault',
      coverNoteLabel: 'Note to Crewing Department / Shipowner',
      coverNotePlaceholder: 'Share relevant vessel experience or port availability...',
      defaultCoverNote:
        'I have experience on similar vessels and am ready to complete joining formalities on schedule.',
      consentText:
        'Grant temporary access (audited Presigned URL) for {shortCode} to verify my Seaman Book & STCW certificates from my Vault for this application.',
      applyErrorFallback: 'Unable to submit application, please try again.',
      sendingApplication: 'Submitting application...',
      confirmApplyBtn: 'Confirm & Submit Application',
      closeBtn: 'Close',
      specSectionHeading: 'Vessel Technical Specifications & Sign-on Schedule',
      specVesselNameLabel: 'Vessel Name & IMO / Registry No.',
      specVesselFallback: 'Per company fleet assignment',
      specVesselTypeFlagLabel: 'Vessel Type & Flag State',
      specFlagPrefix: 'Flag: {flag}',
      specTonnageBuildLabel: 'Tonnage (DWT / GRT) & Year Built',
      specBuiltPrefix: 'Built {year}',
      specMinDwtPrefix: 'Required >= {dwt} DWT',
      specEngineLabel: 'Main Engine & Output (kW)',
      specEngineFallback: 'Company fleet standard',
      specPortDateLabel: 'Joining Port & Estimated Sign-on Date',
      specRouteEnglishLabel: 'Trading Area & English Requirement',
      matchSectionHeading: 'STCW Certificate & Qualification Match Against Your Profile',
      matchBreakdown:
        'Rank: {rank}/30 • Certificates: {certs}/40 • Sea Experience: {exp}/20 • Availability: {avail}/10',
      certMissing: '✕ Missing in Vault',
      certExpired: '✕ Expired',
      certExpiringDays: '⚠ {days}d left',
      certValid: '✓ Valid',
      certCodePrefix: 'Code',
      vaultPromptText:
        'You can still apply now, or add missing certificates to your STCW Vault to raise your match score to 100%.',
      vaultLinkBtn: '+ Open STCW Vault',
      highlightsHeading: 'Top 3 Highlights & Crew Benefits',
      responsibilitiesHeading: 'Role Responsibilities ({rank}) & Welfare Package',
    },
    talents: {
      headerTitle: 'Ready-to-Join Seafarer Directory',
      headerSub:
        'Standardized expected wage, availability date, and verified STCW certificates — personal phone numbers stay hidden until the seafarer accepts your invitation.',
      publishingBtn: 'Publishing...',
      publishSelfBtn: '+ Publish My Ready-to-Join Profile',
      publishedAlert: '✓ Ready-to-Join profile for {name} is now live on the Seafarer Pool!',
      readyPrefix: 'Ready: {date}',
      seaExperienceLabel: 'Sea service experience',
      monthsUnit: '{months} months',
      expectedSalaryLabel: 'Expected salary',
      preferredVesselsLabel: 'Preferred vessel types',
      languageRegionLabel: 'English & Home City',
      inviteSentBtn: '✓ Interview Invitation Sent via CrewLink',
      inviteBtn: 'Send Job / Interview Invitation',
    },
    myJobs: {
      tabApplications: 'My Applications ({count})',
      tabSaved: 'Offline Saved Jobs ♥ ({count})',
      emptyApplicationsTitle: 'You have not submitted any applications yet',
      exploreJobsBtn: 'Explore Maritime Vacancies',
      candidatePrefix: 'Candidate: {name}',
      matchScoreLabel: '{score}% Match',
      rejectedBanner:
        'Profile was not selected for this voyage — explore other similar vessels.',
      notePrefix: 'Note',
      viewVesselSpecsLink: 'Review vessel specifications →',
      emptySavedTitle: 'No saved job listings yet',
      findAndSaveBtn: 'Browse & Save Matching Vessels',
      unsaveBtn: 'Remove ✕',
      openAndApplyBtn: 'Open Details & 1-Tap Apply',
    },
    vault: {
      profileBadge: 'SEAFARER PROFILE & JOINING AVAILABILITY',
      senioritySummary: '{name} • Total Sea Service: {months} months',
      availOnBtn: '● Ready to Join',
      availOffBtn: '○ Availability Paused',
      currentRankLabel:
        'Current Target Rank (Changing rank immediately recalculates Match % across the Job Board)',
      readyDateLabel: 'Ready-to-Join Date',
      expectedSalaryLabel: 'Minimum Expected Wage',
      currencyLabel: 'Currency',
      offlineTitle: 'Offline STCW Certificate & Seaman Book Vault ({count} documents)',
      offlineSub:
        'Stored privately on device for offline access at sea. Pending cloud sync queue: {pending} item(s).',
      syncNowBtn: '↻ Sync to Server Now',
      addCertTitle: 'Add CoC / STCW Certificate to Vault',
      certNumberPlaceholder: 'Certificate / Book No. (e.g. STCW-2026-889)',
      certExpiryPlaceholder: 'Expiry Date YYYY-MM-DD (Empty = Permanent)',
      saveToVaultBtn: '+ Save to Offline Vault',
      filterAll: 'All ({count})',
      filterValid: 'Valid',
      filterExpiring: 'Expiring Soon (< 90d)',
      filterExpired: 'Expired',
      statusExpired: 'EXPIRED',
      statusExpiringDays: 'EXPIRING ({days}d)',
      statusPermanent: 'PERMANENT',
      statusValidDays: 'VALID ({days}d)',
      certSubLine: 'No.: {number} • Expiry: {expiry}',
      permanentValue: 'Permanent',
      seaServiceBadge: 'SEA SERVICE LOGBOOK',
      seaServiceTitle: 'Sea Service History ({trips} contracts • {months} months)',
      vesselNamePlaceholder: 'Vessel Name (e.g. MV OCEAN STAR)',
      monthsPlaceholder: 'Months',
      addSeaServiceBtn: '+ Add Voyage to Sea Service Logbook',
      seaServiceMeta: 'Rank: {rank} • Tonnage: {dwt} DWT',
      monthsTag: '{months} mo',
    },
    employer: {
      tabPostJob: '+ Post Vacancy (3 Steps)',
      tabAts: 'ATS Candidate Screening ({count})',
      tabFleet: 'Managed Fleet ({count})',
      publishedSuccessTitle: '✓ Vacancy Published: {title}',
      publishedSuccessSub:
        'The job listing is now live on the Maritime Job Board for seafarers to apply.',
      viewPublishedLink: 'View published vacancy detail →',
      step1Badge: 'STEP 1 / 3 • SELECT VESSEL & CREW RANK',
      companyNameLabel: 'Hiring Shipowner / Manning Agency',
      selectVesselLabel: 'Choose Vessel from Fleet (Auto-fills IMO/VR, DWT, Main Engine kW)',
      selectRankLabel: 'Target Rank (Auto-suggests required STCW certificates)',
      requiredCertsLabel: 'Mandatory Certificates ({count} selected)',
      step2Badge: 'STEP 2 / 3 • WAGE PACKAGE, CONTRACT & JOINING SCHEDULE',
      currencyLabel: 'Standardized Currency',
      usdPerMonth: 'USD / month',
      vndMillionPerMonth: 'Million VND / month',
      salaryMinLabel: 'Minimum Wage ({unit})',
      salaryMaxLabel: 'Maximum Wage ({unit})',
      currencyUnitVndMillion: 'Million VND',
      signOnDateLabel: 'Estimated Sign-on Date',
      contractMonthsLabel: 'Contract (months)',
      routeLabelField: 'Trading Area / Route',
      joiningPortLabel: 'Port of Joining',
      toggleUrgent: '⚡ Mark as Urgent Crew Change',
      toggleCadet: '✓ Accepts Newly Promoted / Cadet',
      step3Badge: 'STEP 3 / 3 • HIGHLIGHTS & LIVE CARD PREVIEW',
      highlight1Label: 'Highlight 1 (Displayed directly on job cards)',
      highlight2Label: 'Highlight 2',
      descriptionLabel: 'Onboard Responsibilities & Job Description',
      previewTag: 'LIVE JOB BOARD CARD PREVIEW',
      previewContract: 'Contract {months} months (±1)',
      publishingBtn: 'Publishing vacancy...',
      publishCtaBtn: '⚡ Publish Vacancy to Job Board Now',
      defaultRouteLabel: 'Vietnam - Japan - South Korea',
      defaultHighlight1:
        'High-speed Starlink Wi-Fi on board, punctual salary payment on the 5th monthly',
      defaultHighlight2:
        '100% Vietnamese crew, full coverage for medical exam & joining travel',
      defaultDescription:
        'Manage entire engine room operations, PMS maintenance schedule, and ISM/PSC technical compliance.',
      defaultWelfare: 'Full international P&I insurance, 100% free of crew placement fees',
      atsBadge: 'MARITIME APPLICANT TRACKING SYSTEM (ATS)',
      atsHeading: 'Candidate Applications (Auto-ranked by STCW Match Score)',
      atsCandidateMonths: '{months} months sea service',
      atsAppliedFor: 'Applied for: {title}',
      atsUnlockedContact: 'Unlocked contact: {phone} • {email}',
      atsMatchScore: '{score}% Match',
      atsCurrentStage: 'Stage: {stage}',
      atsWarningPrefix: 'Compliance notes',
      fleetBadge: 'FLEET MANAGEMENT',
      fleetHeading: 'Active Managed Fleet ({count} vessels)',
      newShipNamePlaceholder: 'New Vessel Name (e.g. MV DONG HAI 26)',
      newShipImoPlaceholder: 'IMO / VR Number',
      addShipBtn: '+ Add to Fleet',
      fleetFlagPrefix: 'Flag: {flag}',
      fleetEngineBuilt: 'Engine {engine} ({kw} kW) • Built {year}',
    },
    quickReview: {
      otaBadge: 'OVER-THE-AIR UPDATES (EXPO-UPDATES OTA)',
      otaTitle: 'Native Version Policy & Background OTA Status',
      otaDesc:
        'Checks both minimum native version policy from the NestJS API and the latest silent UI/feature OTA update bundle.',
      otaCheckingBtn: 'Checking OTA server...',
      otaCheckBtn: 'Check for Updates Now',
      otaStatusCodeLabel: 'Status Code: {status}',
      otaApplyBtn: 'Apply Update Without Reinstalling',
      otaMsgDevMode:
        'Running in development mode. Standalone APK/IPA builds enable automatic OTA updates.',
      otaMsgRequiresUpgrade: 'Current installed app requires upgrading to a newer native release.',
      otaMsgDownloadedReady:
        'New OTA update downloaded and ready. Quick-reload to apply immediately!',
      otaMsgUpToDate:
        'Connected to Backend API! App is up to date and ready to receive silent OTA patches.',
      otaMsgOffline:
        'Currently offline (weak signal at sea); continuing seamlessly with local cached data.',
      kycBadge: 'QUICK-ADMIN MOBILE • SHIPOWNER LEGAL VERIFICATION (KYC)',
      kycTitle: 'Maritime Companies Directory ({count})',
      kycMetaLine: 'Tax ID: {taxCode} • {location} • Status: {status}',
      taxPending: 'Pending update',
      approveVerifyBtn: '✓ Approve Verification',
      verifiedTag: '✓ Verified',
    },
    auth: {
      loginHeading: 'Sign In to Maritime Account',
      loginSub: 'Use your registered phone number or email address',
      identifierLabel: 'Email or Phone Number',
      identifierPlaceholder: 'e.g. 0901234567 or captain@example.com',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Enter password',
      loginSubmitting: 'Authenticating...',
      loginSubmit: 'Sign In',
      loginFailedTitle: 'Sign-In Failed',
      tryAgainFallback: 'Please try again',
      noAccountPrompt: 'New to CrewLink?',
      goToRegisterLink: 'Create an account',
      registerHeading: 'Create New Account',
      roleSeafarer: 'Seafarer Applicant',
      roleEmployer: 'Shipowner / Manning Agency',
      fullNameLabel: 'Contact Full Name',
      fullNamePlaceholder: 'Nguyen Van Hai',
      companyNameLabel: 'Shipowner / Maritime Company Name',
      companyNamePlaceholder: 'Maritime Shipping Co., Ltd...',
      emailLabel: 'Email (for OTP & certificate expiry alerts)',
      emailPlaceholder: 'seafarer@example.com',
      phoneLabel: 'Phone Number (masked by default for privacy)',
      phonePlaceholder: '0912345678',
      registerPasswordLabel: 'Password (minimum 8 characters)',
      registerSubmitting: 'Creating account...',
      registerSubmit: 'Complete Registration',
      registerFailedTitle: 'Registration Failed',
      checkAgainFallback: 'Please review your details',
      hasAccountPrompt: 'Already have an account?',
      goToLoginLink: 'Sign In',
    },
    webAdmin: {
      headerTitleSuffix: 'Maritime Marketplace Admin Center',
      headerSub:
        'Monitor Vessel Vacancies, Shipowner Legal Verification (KYC), ATS Applications & STCW Master Dictionary',
      refreshBtn: '↻ Refresh Live Data',
      kpiActiveJobs: 'Active Vacancies',
      kpiUrgentSub: 'Including {count} urgent crew changes',
      kpiAtsApps: 'ATS Applications',
      kpiAtsSub: 'Auto-scored against STCW criteria',
      kpiCompanies: 'Shipowners & Crewing',
      kpiPendingKycSub: 'Pending KYC: {count} companies',
      kpiReadySeafarers: 'Ready Seafarers',
      kpiReadySub: 'Ready-to-Join status enabled',
      kpiCatalog: 'Master Standards',
      kpiCatalogCounts: '{ranks} Ranks • {certs} STCW',
      kpiCatalogSub: '{vessels} vessel types • {ports} ports',
      tabOperations: 'Vacancy Operations & ATS Applications',
      tabKyc: 'Shipowner Legal Verification ({count})',
      tabCatalog: 'Maritime Master Dictionary (STCW / VR-SB / Ports)',
      jobsTableTitle: 'Active & Moderated Maritime Vacancies ({count})',
      connectingApi: 'Connecting to API server...',
      colPositionVessel: 'Position & Vessel',
      colEmployer: 'Shipowner / Crewing',
      colSalary: 'Wage Package',
      colApplicants: 'Applicants',
      colStatus: 'Status',
      colActions: 'Admin Actions',
      joiningPrefix: 'Sign-on',
      urgentTag: 'URGENT',
      statusActive: 'ACTIVE',
      statusPendingKyc: 'PENDING KYC',
      statusPaused: 'PAUSED',
      statusClosed: 'CLOSED',
      pauseBtn: 'Pause',
      activateBtn: 'Activate',
      removeUrgentBtn: 'Unmark Urgent',
      markUrgentBtn: 'Mark Urgent',
      recentAppsTitle: 'Latest Seafarer Applications Across Platform',
      seaMonthsUnit: '{months} mo sea service',
      appliedForPrefix: 'Applied for',
      matchScoreTag: '{score}% Match',
      kycSectionTitle: 'Shipowner & Manning Agency Legal Verification (KYC)',
      kycCompanyMeta: 'Type: {type} • Tax ID: {taxCode} • {location} • {vessels} vessels managed',
      taxNotUpdated: 'Not provided',
      grantVerifyBtn: '✓ Grant Verified Badge',
      rejectBtn: 'Reject',
      catalogRanksTitle: 'Standardized Crew Rank Dictionary (Multilingual STCW)',
      catalogSearchPlaceholder: 'Search rank code or name in any language...',
      colCode: 'Code',
      colShortCode: 'Short',
      colLocalizedName: 'Display Name',
      colStcwName: 'International (STCW)',
      colDepartment: 'Department',
      colRoute: 'Route',
      catalogCertsTitle: 'STCW Certificates & Maritime Documents ({count})',
      certHasExpiry: 'Expiring & Auto-Alert',
      certPermanent: 'Permanent',
    },
  },

  zh: {
    header: {
      brandSub: 'STCW 与 VR-SB 标准海事船员招聘平台',
      readyToJoin: '可随时登船',
      onBoard: '在船服务中',
      login: '登录',
      logout: '退出',
      languageModalTitle: '选择显示语言',
      languageModalSub: '即时切换全部界面、STCW 船员职务与船舶招聘信息',
      close: '关闭',
      navFindJobs: '找船招聘',
      navTalents: '待派船员库',
      navMyJobs: '我的应聘',
      navVault: '简历与 STCW 证照库',
      navEmployer: '+ 发布船员招聘 & ATS',
      navAdminOta: '管理与 OTA',
    },
    jobBoard: {
      statActivePositions: '个在招职位',
      statUrgentVessels: '艘急招换班船',
      statVerifiedCompanies: '家认证船东与派员机构',
      statReadySeafarers: '名待派船员',
      searchPlaceholder: '搜索职务（大副、大管轮、机工、ETO...）、船型、MAN B&W 主机、船东名称...',
      resetFilters: '重置筛选',
      allRanks: '全部职务',
      allVesselTypes: '全部船型',
      quickUrgent: '⚡ 急招换班',
      quickInternational: '远洋国际 (USD)',
      quickDomestic: '国内 / VR-SB (VND)',
      quickAcceptsNew: '接受新证 / 实习生',
      filtering: '正在筛选...',
      matchingVesselsCount: '共 {count} 艘匹配船舶',
      sortUrgentFirst: '急招优先',
      sortSalaryDesc: '高薪优先',
      sortSignOnSoon: '最快登船',
      emptyTitle: '暂无符合当前筛选条件的船舶职位',
      emptySub: '请尝试放宽载重吨 (DWT) 条件，或点击重置筛选查看全部在招船队。',
      emptyResetBtn: '查看全部在招职位',
      splitDetailHint: '快速查看船舶参数与 STCW 证书实时匹配',
      openFullPageLink: '打开独立详情页 ↗',
    },
    jobCard: {
      urgentBadge: '⚡ 急招换班',
      matchBadge: '✓ 匹配 {score}%',
      saved: '♥ 已收藏',
      save: '♡ 收藏',
      verifiedTag: '✓ 已认证',
      managedVessels: '管理 {count} 艘船',
      contractPrefix: '合同 {duration}',
      joiningPortPrefix: '登船港: {port}',
      acceptsNewBadge: '接受新证/实习',
      appliedAndCertsFooter: '已投递: {applied} 名船员 • {certs} 项证书',
      ctaDetailsApply: '详情与一键投递 →',
    },
    jobDetail: {
      loadingText: '正在加载船舶技术参数与 STCW 证书要求...',
      backToList: '← 返回船舶职位列表',
      similarHeading: '同部门 / 同船队相似职位',
      urgentBadge: '⚡ 急招换班',
      salaryAndVictuallingLabel: '月薪与伙食津贴',
      mealAllowancePrefix: '伙食费',
      appliedPill: '已投递: {count}',
      applyPrimaryBtn: '⚡ 使用船员简历一键投递',
      reapplyPrimaryBtn: '✓ 已投递简历（再次投递）',
      savedBtn: '♥ 已收藏',
      saveJobBtn: '♡ 收藏职位',
      contactCrewingBtn: '联系船员部',
      applySuccessTitle: '✓ 船员简历投递成功（匹配度: {score}%）',
      applySuccessSub: '您的应聘已进入 {company} 的 ATS 智能初筛系统。',
      trackApplicationLink: '前往「我的应聘」查看审核进度 →',
      contactBoxTitle: '船员部联系信息 ({company})',
      contactHotlineLine: '船员部热线 / Zalo: {contact} • 办公地址: {location}',
      contactHint: '提示：建议先点击「一键投递」，以便船东立即收到您的 STCW 证书匹配对比表。',
      drawerTitle: '确认一键投递（符合 MLC 2006 公约 — 100% 免费）',
      drawerMeta:
        '船员: {name} • 简历职务: {rank} • 海上资历: {months} 个月 • 证照库已存 {certs} 项证书',
      coverNoteLabel: '致船员部 / 船东备注',
      coverNotePlaceholder: '输入相关船型资历或可到港时间...',
      defaultCoverNote: '本人具备同类船舶工作经验，全套证书齐全，可按计划按时办理登船手续。',
      consentText:
        '临时授权 {shortCode} 通过带审计日志的加密链接核验我证照库中的海员证与 STCW 证书（仅限本次应聘）。',
      applyErrorFallback: '投递失败，请稍后重试。',
      sendingApplication: '正在提交简历...',
      confirmApplyBtn: '确认提交应聘简历',
      closeBtn: '关闭',
      specSectionHeading: '船舶技术参数与登船计划',
      specVesselNameLabel: '船名与 IMO / 船检编号',
      specVesselFallback: '按公司船队统一调配',
      specVesselTypeFlagLabel: '船型与船籍国 (Flag)',
      specFlagPrefix: '{flag}籍',
      specTonnageBuildLabel: '载重吨 (DWT / GRT) 与建造年份',
      specBuiltPrefix: '{year}年建',
      specMinDwtPrefix: '要求 >= {dwt} DWT',
      specEngineLabel: '主机型号与功率 (kW)',
      specEngineFallback: '船东标准配置',
      specPortDateLabel: '预计登船港口与日期',
      specRouteEnglishLabel: '营运航线与英语要求',
      matchSectionHeading: 'STCW 证书与简历匹配度核对',
      matchBreakdown:
        '职务: {rank}/30分 • 证书: {certs}/40分 • 船型资历: {exp}/20分 • 到岗状态: {avail}/10分',
      certMissing: '✕ 证照库缺失',
      certExpired: '✕ 已过期',
      certExpiringDays: '⚠ 剩 {days} 天',
      certValid: '✓ 有效达标',
      certCodePrefix: '编号',
      vaultPromptText:
        '您现在仍可正常投递，也可前往 STCW 证照库补充证书以将匹配度提升至 100%。',
      vaultLinkBtn: '+ 打开 STCW 证照库补充',
      highlightsHeading: '船舶三大亮点与船员待遇',
      responsibilitiesHeading: '岗位职责 ({rank}) 与福利保障',
    },
    talents: {
      headerTitle: '待派船员人才库 (Ready-to-Join)',
      headerSub:
        '标准化呈现期望薪资、可登船日期与已验证 STCW 证书 — 在船员同意联系前全程隐藏个人手机号。',
      publishingBtn: '正在发布...',
      publishSelfBtn: '+ 发布我的待派船员简历',
      publishedAlert: '✓ {name} 的待派船员简历已成功发布至船员人才库！',
      readyPrefix: '可登船: {date}',
      seaExperienceLabel: '海上资历',
      monthsUnit: '{months} 个月',
      expectedSalaryLabel: '期望月薪',
      preferredVesselsLabel: '意向船型',
      languageRegionLabel: '外语水平与常驻地',
      inviteSentBtn: '✓ 已通过 CrewLink 发送面试邀请',
      inviteBtn: '发送面试 / 登船邀请',
    },
    myJobs: {
      tabApplications: '已投递职位 ({count})',
      tabSaved: '离线收藏职位 ♥ ({count})',
      emptyApplicationsTitle: '您尚未投递任何船舶职位',
      exploreJobsBtn: '浏览船舶招聘职位',
      candidatePrefix: '候选人: {name}',
      matchScoreLabel: '匹配 {score}%',
      rejectedBanner: '本次航次暂未匹配成功 — 欢迎查看其他相似船舶职位。',
      notePrefix: '备注',
      viewVesselSpecsLink: '查看船舶技术参数 →',
      emptySavedTitle: '暂无收藏的招聘职位',
      findAndSaveBtn: '查找并收藏合适船舶',
      unsaveBtn: '取消收藏 ✕',
      openAndApplyBtn: '查看详情并一键投递',
    },
    vault: {
      profileBadge: '船员个人档案与待派状态',
      senioritySummary: '{name} • 累计海龄: {months} 个月',
      availOnBtn: '● 可随时登船 (Ready)',
      availOffBtn: '○ 暂不求职',
      currentRankLabel: '当前求职职务（切换职务将实时重新计算找船页面的匹配度 %）',
      readyDateLabel: '可登船日期',
      expectedSalaryLabel: '最低期望月薪',
      currencyLabel: '结算币种',
      offlineTitle: '离线 STCW 证书与海员证电子库 ({count} 份证件)',
      offlineSub: '本地加密存储，出海无信号亦可随时查看。待同步队列: {pending} 项。',
      syncNowBtn: '↻ 立即同步至云端',
      addCertTitle: '添加适任证书 / STCW 证书至电子库',
      certNumberPlaceholder: '证书编号（例: STCW-2026-889）',
      certExpiryPlaceholder: '到期日期 YYYY-MM-DD（留空 = 长期有效）',
      saveToVaultBtn: '+ 保存至离线证照库',
      filterAll: '全部 ({count})',
      filterValid: '有效期内',
      filterExpiring: '即将到期 (< 90天)',
      filterExpired: '已过期',
      statusExpired: '已过期',
      statusExpiringDays: '即将到期 ({days}天)',
      statusPermanent: '长期有效',
      statusValidDays: '有效 ({days}天)',
      certSubLine: '编号: {number} • 有效期: {expiry}',
      permanentValue: '长期有效',
      seaServiceBadge: '海上服务资历簿 (SEA SERVICE)',
      seaServiceTitle: '海上资历记录 ({trips} 个航次 • {months} 个月)',
      vesselNamePlaceholder: '船名（例: MV OCEAN STAR）',
      monthsPlaceholder: '月数',
      addSeaServiceBtn: '+ 添加船舶航次记录',
      seaServiceMeta: '职务: {rank} • 载重吨: {dwt} DWT',
      monthsTag: '{months} 个月',
    },
    employer: {
      tabPostJob: '+ 发布招聘 (3步)',
      tabAts: 'ATS 候选人初筛 ({count})',
      tabFleet: '在管船队 ({count})',
      publishedSuccessTitle: '✓ 职位发布成功: {title}',
      publishedSuccessSub: '该职位已实时上线至找船招聘大厅，船员可立即投递。',
      viewPublishedLink: '查看刚发布的职位详情 →',
      step1Badge: '第 1 / 3 步 • 选择船舶与招聘职务',
      companyNameLabel: '招聘船东 / 船员派遣公司名称',
      selectVesselLabel: '从船队选择船舶（自动填充 IMO/VR、DWT、主机功率 kW）',
      selectRankLabel: '选择招聘职务（自动推荐所需 STCW 证书组合）',
      requiredCertsLabel: '必备证书清单（已选 {count} 项）',
      step2Badge: '第 2 / 3 步 • 薪资方案、合同期与登船计划',
      currencyLabel: '标准计薪币种',
      usdPerMonth: '美元 / 月',
      vndMillionPerMonth: '百万越南盾 / 月',
      salaryMinLabel: '最低月薪 ({unit})',
      salaryMaxLabel: '最高月薪 ({unit})',
      currencyUnitVndMillion: '百万越南盾',
      signOnDateLabel: '预计登船日期',
      contractMonthsLabel: '合同期 (月)',
      routeLabelField: '运营航线',
      joiningPortLabel: '预计登船港 (Port of Joining)',
      toggleUrgent: '⚡ 标记为急招换班 (Urgent Crew Change)',
      toggleCadet: '✓ 接受新晋职务 / 实习生',
      step3Badge: '第 3 / 3 步 • 职位亮点与卡片实时预览',
      highlight1Label: '亮点 1（直接展示在搜索结果卡片）',
      highlight2Label: '亮点 2',
      descriptionLabel: '船上岗位职责说明',
      previewTag: '找船大厅卡片实时预览',
      previewContract: '合同 {months} 个月 (±1)',
      publishingBtn: '正在发布至招聘大厅...',
      publishCtaBtn: '⚡ 立即发布船舶招聘',
      defaultRouteLabel: '越南 - 日本 - 韩国',
      defaultHighlight1: '全船配备高速 Starlink Wi-Fi，每月5日准时发放薪资',
      defaultHighlight2: '全套越南籍船员，全额承担体检与登船差旅费用',
      defaultDescription: '全面负责机舱日常运行、PMS 计划维护保养及 ISM/PSC 安全技术达标。',
      defaultWelfare: '全额国际 P&I 保险，免收100%船员服务费',
      atsBadge: '海事候选人追踪系统 (ATS)',
      atsHeading: '船员应聘简历（按 STCW 匹配度自动排序）',
      atsCandidateMonths: '{months} 个月海龄',
      atsAppliedFor: '应聘职位: {title}',
      atsUnlockedContact: '已解锁联系方式: {phone} • {email}',
      atsMatchScore: '匹配 {score}%',
      atsCurrentStage: '当前阶段: {stage}',
      atsWarningPrefix: '资质核对提示',
      fleetBadge: '船队管理 (FLEET MANAGEMENT)',
      fleetHeading: '在营管理船队 ({count} 艘)',
      newShipNamePlaceholder: '新船名（例: MV DONG HAI 26）',
      newShipImoPlaceholder: 'IMO / VR 编号',
      addShipBtn: '+ 添加至船队',
      fleetFlagPrefix: '{flag}籍',
      fleetEngineBuilt: '主机 {engine} ({kw} kW) • {year}年建',
    },
    quickReview: {
      otaBadge: '免重装热更新 (EXPO-UPDATES OTA)',
      otaTitle: '原生版本策略与静默 OTA 更新状态',
      otaDesc: '同步检查 NestJS API 最低原生版本要求以及最新的界面与功能 OTA 热更新包。',
      otaCheckingBtn: '正在检查 OTA 服务器...',
      otaCheckBtn: '立即检查更新',
      otaStatusCodeLabel: '状态码: {status}',
      otaApplyBtn: '立即应用热更新（无需重新安装）',
      otaMsgDevMode: '当前为开发模式。打包独立 APK/IPA 后将自动启用 OTA 静默更新。',
      otaMsgRequiresUpgrade: '当前客户端版本较低，需要升级至新版原生安装包。',
      otaMsgDownloadedReady: '新版本 OTA 热更新包已下载就绪，快速重启即可生效！',
      otaMsgUpToDate: '后端 API 连接正常！应用已为最新版本，可随时接收 OTA 热更新。',
      otaMsgOffline: '当前处于离线模式（海上无信号），系统将继续使用本地缓存数据。',
      kycBadge: '移动端快速审核 • 船东资质认证 (KYC)',
      kycTitle: '海事企业名录 ({count})',
      kycMetaLine: '税号: {taxCode} • {location} • 状态: {status}',
      taxPending: '待补充',
      approveVerifyBtn: '✓ 通过认证',
      verifiedTag: '✓ 已认证',
    },
    auth: {
      loginHeading: '登录海事船员账号',
      loginSub: '使用已注册的手机号或电子邮箱登录',
      identifierLabel: '邮箱或手机号',
      identifierPlaceholder: '例: 0901234567 或 captain@example.com',
      passwordLabel: '密码',
      passwordPlaceholder: '请输入密码',
      loginSubmitting: '正在验证...',
      loginSubmit: '登录',
      loginFailedTitle: '登录失败',
      tryAgainFallback: '请重试',
      noAccountPrompt: '还没有 CrewLink 账号？',
      goToRegisterLink: '立即注册',
      registerHeading: '创建新账号',
      roleSeafarer: '求职船员',
      roleEmployer: '船东 / 船员派遣机构',
      fullNameLabel: '联系人姓名',
      fullNamePlaceholder: '阮文海',
      companyNameLabel: '船东 / 海运企业名称',
      companyNamePlaceholder: '海运有限公司...',
      emailLabel: '邮箱（用于接收 OTP 验证码及证书到期提醒）',
      emailPlaceholder: 'seafarer@example.com',
      phoneLabel: '联系电话（默认隐私隐藏）',
      phonePlaceholder: '0912345678',
      registerPasswordLabel: '密码（至少8位字符）',
      registerSubmitting: '正在创建账号...',
      registerSubmit: '完成注册',
      registerFailedTitle: '注册未成功',
      checkAgainFallback: '请检查填写信息',
      hasAccountPrompt: '已有账号？',
      goToLoginLink: '返回登录',
    },
    webAdmin: {
      headerTitleSuffix: '海事招聘平台管理中心',
      headerSub: '船舶招聘监控、船东法定资质审核 (KYC)、ATS 应聘流转与 STCW 标准词典',
      refreshBtn: '↻ 刷新实时数据',
      kpiActiveJobs: '在招船舶职位',
      kpiUrgentSub: '含 {count} 艘急招换班船',
      kpiAtsApps: 'ATS 应聘简历',
      kpiAtsSub: '已完成 STCW 自动匹配评分',
      kpiCompanies: '认证船东与机构',
      kpiPendingKycSub: '待审核 KYC: {count} 家企业',
      kpiReadySeafarers: '待派船员数',
      kpiReadySub: '已开启 Ready-to-Join 状态',
      kpiCatalog: '海事标准基础库',
      kpiCatalogCounts: '{ranks} 职务 • {certs} 项 STCW',
      kpiCatalogSub: '{vessels} 种船型 • {ports} 个港口',
      tabOperations: '招聘运营与 ATS 简历管理',
      tabKyc: '船东资质审核 KYC ({count})',
      tabCatalog: '海事标准词典 (STCW / VR-SB / 港口)',
      jobsTableTitle: '全平台船舶招聘职位清单 ({count})',
      connectingApi: '正在连接 API 服务器...',
      colPositionVessel: '职位与船舶',
      colEmployer: '船东 / 派遣机构',
      colSalary: '薪资待遇',
      colApplicants: '投递数',
      colStatus: '状态',
      colActions: '管理操作',
      joiningPrefix: '登船',
      urgentTag: '急招',
      statusActive: '招聘中',
      statusPendingKyc: '待KYC审核',
      statusPaused: '已暂停',
      statusClosed: '已关闭',
      pauseBtn: '暂停展示',
      activateBtn: '恢复上线',
      removeUrgentBtn: '取消急招',
      markUrgentBtn: '设为急招',
      recentAppsTitle: '全平台最新船员应聘记录',
      seaMonthsUnit: '{months} 个月海龄',
      appliedForPrefix: '应聘',
      matchScoreTag: '匹配 {score}%',
      kycSectionTitle: '船东与船员派遣机构法定资质审核 (KYC)',
      kycCompanyMeta: '类型: {type} • 税号: {taxCode} • {location} • 管理 {vessels} 艘船',
      taxNotUpdated: '未填写',
      grantVerifyBtn: '✓ 授予认证徽章',
      rejectBtn: '拒绝',
      catalogRanksTitle: '标准化船员职务词典（多语言 STCW）',
      catalogSearchPlaceholder: '搜索职务代码或任意语言名称...',
      colCode: '代码',
      colShortCode: '简称',
      colLocalizedName: '中文职务名',
      colStcwName: '国际标准名 (STCW)',
      colDepartment: '部门',
      colRoute: '航区',
      catalogCertsTitle: 'STCW 证书与海事证件清单 ({count})',
      certHasExpiry: '有期限 & 到期提醒',
      certPermanent: '长期有效',
    },
  },

  ja: {
    header: {
      brandSub: 'STCW・VR-SB 準拠 海事船員求人プラットフォーム',
      readyToJoin: '乗船可能',
      onBoard: '乗船中',
      login: 'ログイン',
      logout: 'ログアウト',
      languageModalTitle: '表示言語を選択',
      languageModalSub: '画面全体・STCW職位・船舶求人を即座に切り替えます',
      close: '閉じる',
      navFindJobs: '船舶求人',
      navTalents: '船員プール',
      navMyJobs: '応募・保存',
      navVault: '経歴・STCW証書',
      navEmployer: '+ 求人掲載・ATS',
      navAdminOta: '管理・OTA',
    },
    jobBoard: {
      statActivePositions: '件の募集中職位',
      statUrgentVessels: '隻の緊急交代船',
      statVerifiedCompanies: '社の認証済み船主・配乗会社',
      statReadySeafarers: '名の乗船可能船員',
      searchPlaceholder: '職位（一等航海士、一等機関士、Oiler、ETO...）、船種、MAN B&W主機、船主名で検索...',
      resetFilters: '条件リセット',
      allRanks: 'すべての職位',
      allVesselTypes: 'すべての船種',
      quickUrgent: '⚡ 緊急交代',
      quickInternational: '外航 (USD)',
      quickDomestic: '内航 / VR-SB (VND)',
      quickAcceptsNew: '未経験・実習生可',
      filtering: '絞り込み中...',
      matchingVesselsCount: '{count} 隻が該当',
      sortUrgentFirst: '緊急優先',
      sortSalaryDesc: '高給与順',
      sortSignOnSoon: '早期乗船順',
      emptyTitle: 'この検索条件に一致する船舶求人はありません',
      emptySub: 'DWT条件を緩めるか「条件リセット」を押して全船隊の求人を表示してください。',
      emptyResetBtn: 'すべての求人を表示',
      splitDetailHint: '船舶スペック確認＆STCW資格リアルタイム照合',
      openFullPageLink: '詳細ページを開く ↗',
    },
    jobCard: {
      urgentBadge: '⚡ 緊急交代',
      matchBadge: '✓ 適合 {score}%',
      saved: '♥ 保存済',
      save: '♡ 保存',
      verifiedTag: '✓ 認証済',
      managedVessels: '管理船 {count} 隻',
      contractPrefix: '契約 {duration}',
      joiningPortPrefix: '乗船港: {port}',
      acceptsNewBadge: '新人・実習生歓迎',
      appliedAndCertsFooter: '応募: {applied} 名 • 必須証書 {certs} 件',
      ctaDetailsApply: '詳細・ワンタップ応募 →',
    },
    jobDetail: {
      loadingText: '船舶技術仕様およびSTCW必須証書を読み込み中...',
      backToList: '← 船舶求人一覧へ戻る',
      similarHeading: '同部門・同船隊の類似求人',
      urgentBadge: '⚡ 緊急交代',
      salaryAndVictuallingLabel: '月給・食料手当',
      mealAllowancePrefix: '食料費',
      appliedPill: '応募数: {count}',
      applyPrimaryBtn: '⚡ プロフィールでワンタップ応募',
      reapplyPrimaryBtn: '✓ 応募済み（再応募）',
      savedBtn: '♥ 保存済',
      saveJobBtn: '♡ 求人を保存',
      contactCrewingBtn: '配乗担当へ連絡',
      applySuccessTitle: '✓ 船員応募を送信しました（適合度: {score}%）',
      applySuccessSub: '応募書類は {company} のATS選考パイプラインへ登録されました。',
      trackApplicationLink: '「応募・保存」で選考進捗を確認する →',
      contactBoxTitle: '船員部連絡先 ({company})',
      contactHotlineLine: '船員部ホットライン / Zalo: {contact} • 所在地: {location}',
      contactHint:
        'ヒント：先に「ワンタップ応募」を行うと、船主へSTCW資格照合結果が自動送信されます。',
      drawerTitle: 'ワンタップ応募の確認（MLC 2006準拠 — 手数料完全無料）',
      drawerMeta:
        '船員: {name} • 登録職位: {rank} • 乗船歴: {months} ヶ月 • ウォレット内証書: {certs} 件',
      coverNoteLabel: '船員部・船主へのメッセージ',
      coverNotePlaceholder: '関連船種での経験や乗船可能時期を入力してください...',
      defaultCoverNote:
        '同等船種での乗船経験があり、予定通りのスケジュールで乗船手続きが可能です。',
      consentText:
        '本応募に限り、監査ログ付き一時URLにより {shortCode} が私の船員手帳およびSTCW証書を照合することを許可します。',
      applyErrorFallback: '応募を送信できませんでした。再度お試しください。',
      sendingApplication: '応募を送信中...',
      confirmApplyBtn: '応募を確定して送信',
      closeBtn: '閉じる',
      specSectionHeading: '船舶技術仕様・乗船スケジュール',
      specVesselNameLabel: '船名・IMO / 船級番号',
      specVesselFallback: '会社管理船隊より配属',
      specVesselTypeFlagLabel: '船種・船籍国 (Flag)',
      specFlagPrefix: '{flag}船籍',
      specTonnageBuildLabel: 'トン数 (DWT / GRT)・建造年',
      specBuiltPrefix: '{year}年建造',
      specMinDwtPrefix: '要件 >= {dwt} DWT',
      specEngineLabel: '主機関・出力 (kW)',
      specEngineFallback: '船社標準仕様',
      specPortDateLabel: '乗船港・乗船予定日',
      specRouteEnglishLabel: '航路・英語力要件',
      matchSectionHeading: '保有資格・STCW証書とのリアルタイム適合照合',
      matchBreakdown:
        '職位: {rank}/30点 • 証書: {certs}/40点 • 乗船歴: {exp}/20点 • 待機状況: {avail}/10点',
      certMissing: '✕ 未登録',
      certExpired: '✕ 期限切れ',
      certExpiringDays: '⚠ 残り {days} 日',
      certValid: '✓ 有効',
      certCodePrefix: 'コード',
      vaultPromptText:
        'このまま応募することも可能です。STCWウォレットへ不足証書を追加すると適合度を100%へ高められます。',
      vaultLinkBtn: '+ STCWウォレットを開く',
      highlightsHeading: '本船の注目ポイント3選と待遇',
      responsibilitiesHeading: '業務内容 ({rank}) および福利厚生',
    },
    talents: {
      headerTitle: '乗船可能船員ディレクトリ (Ready-to-Join)',
      headerSub:
        '希望給与・乗船可能日・認証済みSTCW証書を標準化表示。船員が承認するまで個人電話番号は非公開で保護されます。',
      publishingBtn: '公開中...',
      publishSelfBtn: '+ 自分の乗船可能プロフィールを公開',
      publishedAlert: '✓ {name} さんの乗船可能プロフィールを船員プールへ公開しました！',
      readyPrefix: '乗船可能: {date}',
      seaExperienceLabel: '乗船経験',
      monthsUnit: '{months} ヶ月',
      expectedSalaryLabel: '希望月給',
      preferredVesselsLabel: '希望船種',
      languageRegionLabel: '語学・居住地',
      inviteSentBtn: '✓ CrewLink経由で面接招待を送信済',
      inviteBtn: '応募・面接の招待を送る',
    },
    myJobs: {
      tabApplications: '応募済み ({count})',
      tabSaved: 'オフライン保存 ♥ ({count})',
      emptyApplicationsTitle: 'まだ応募した船舶求人はありません',
      exploreJobsBtn: '船舶求人を探す',
      candidatePrefix: '応募者: {name}',
      matchScoreLabel: '適合 {score}%',
      rejectedBanner: '今回の航海では選考見送りとなりました — 他の類似船をご確認ください。',
      notePrefix: 'メモ',
      viewVesselSpecsLink: '船舶スペックを再確認 →',
      emptySavedTitle: '保存された求人はまだありません',
      findAndSaveBtn: '条件に合う船舶を探して保存',
      unsaveBtn: '保存解除 ✕',
      openAndApplyBtn: '詳細を開いてワンタップ応募',
    },
    vault: {
      profileBadge: '船員プロフィール・乗船待機ステータス',
      senioritySummary: '{name} • 通算乗船歴: {months} ヶ月',
      availOnBtn: '● 乗船可能 (Ready)',
      availOffBtn: '○ 求職一時停止',
      currentRankLabel: '現在の希望職位（変更すると求人一覧の適合度%が即座に更新されます）',
      readyDateLabel: '乗船可能日',
      expectedSalaryLabel: '希望最低月給',
      currencyLabel: '通貨単位',
      offlineTitle: 'オフラインSTCW証書・船員手帳ウォレット ({count} 件)',
      offlineSub: '洋上の圏外環境でも閲覧できるよう端末内に安全保存。同期待ちキュー: {pending} 件。',
      syncNowBtn: '↻ 今すぐサーバー同期',
      addCertTitle: '海技免状 / STCW証書をウォレットに追加',
      certNumberPlaceholder: '証書番号（例: STCW-2026-889）',
      certExpiryPlaceholder: '有効期限 YYYY-MM-DD（空欄 = 無期限）',
      saveToVaultBtn: '+ オフライン保存',
      filterAll: 'すべて ({count})',
      filterValid: '有効',
      filterExpiring: '期限間近 (< 90日)',
      filterExpired: '期限切れ',
      statusExpired: '期限切れ',
      statusExpiringDays: '期限間近 ({days}日)',
      statusPermanent: '無期限',
      statusValidDays: '有効 ({days}日)',
      certSubLine: '番号: {number} • 期限: {expiry}',
      permanentValue: '無期限',
      seaServiceBadge: '乗船履歴簿 (SEA SERVICE)',
      seaServiceTitle: '乗船履歴 ({trips} 航海 • {months} ヶ月)',
      vesselNamePlaceholder: '船名（例: MV OCEAN STAR）',
      monthsPlaceholder: '月数',
      addSeaServiceBtn: '+ 乗船履歴に航海を追加',
      seaServiceMeta: '職位: {rank} • トン数: {dwt} DWT',
      monthsTag: '{months} ヶ月',
    },
    employer: {
      tabPostJob: '+ 求人掲載 (3ステップ)',
      tabAts: 'ATS 応募者選考 ({count})',
      tabFleet: '管理船隊 ({count})',
      publishedSuccessTitle: '✓ 求人を公開しました: {title}',
      publishedSuccessSub: '船舶求人ボードに掲載され、船員からの応募受付を開始しました。',
      viewPublishedLink: '公開した求人の詳細を確認 →',
      step1Badge: 'ステップ 1 / 3 • 対象船と募集職位の選択',
      companyNameLabel: '募集船主・船員配乗会社名',
      selectVesselLabel: '管理船隊から船舶を選択（IMO/VR・DWT・主機出力を自動入力）',
      selectRankLabel: '募集職位を選択（必要なSTCW証書を自動提案）',
      requiredCertsLabel: '必須証書リスト（{count} 件選択中）',
      step2Badge: 'ステップ 2 / 3 • 給与条件・契約期間・乗船予定',
      currencyLabel: '標準通貨',
      usdPerMonth: 'USD / 月',
      vndMillionPerMonth: '百万VND / 月',
      salaryMinLabel: '最低給与 ({unit})',
      salaryMaxLabel: '最高給与 ({unit})',
      currencyUnitVndMillion: '百万VND',
      signOnDateLabel: '乗船予定日',
      contractMonthsLabel: '契約期間 (ヶ月)',
      routeLabelField: '運航航路',
      joiningPortLabel: '乗船予定港 (Port of Joining)',
      toggleUrgent: '⚡ 緊急交代フラグを付ける (Urgent Crew Change)',
      toggleCadet: '✓ 初任職位・実習生 (Cadet) の応募可',
      step3Badge: 'ステップ 3 / 3 • 注目ポイント＆ライブカードプレビュー',
      highlight1Label: '注目ポイント 1（検索カードに表示）',
      highlight2Label: '注目ポイント 2',
      descriptionLabel: '船上業務内容・責任範囲',
      previewTag: '求人一覧カード リアルタイムプレビュー',
      previewContract: '契約 {months} ヶ月 (±1)',
      publishingBtn: '求人を公開中...',
      publishCtaBtn: '⚡ 今すぐ船舶求人を公開',
      defaultRouteLabel: 'ベトナム - 日本 - 韓国',
      defaultHighlight1: '高速Starlink Wi-Fi完備、毎月5日に給与を確実支給',
      defaultHighlight2: 'ベトナム人クルー100%、健康診断および乗船交通費を全額支給',
      defaultDescription:
        '機関室全体の運転管理、PMS計画保守およびISM/PSC基準に準拠した安全運航を担当。',
      defaultWelfare: '国際P&I保険完備、船員紹介手数料100%無料',
      atsBadge: '海事応募者管理システム (ATS)',
      atsHeading: '船員応募一覧（STCW適合度スコア順）',
      atsCandidateMonths: '乗船歴 {months} ヶ月',
      atsAppliedFor: '応募求人: {title}',
      atsUnlockedContact: '開示済み連絡先: {phone} • {email}',
      atsMatchScore: '適合 {score}%',
      atsCurrentStage: 'ステータス: {stage}',
      atsWarningPrefix: '資格確認メモ',
      fleetBadge: '船隊管理 (FLEET MANAGEMENT)',
      fleetHeading: '運航管理船隊 ({count} 隻)',
      newShipNamePlaceholder: '新船名（例: MV DONG HAI 26）',
      newShipImoPlaceholder: 'IMO / VR 番号',
      addShipBtn: '+ 船隊へ追加',
      fleetFlagPrefix: '{flag}船籍',
      fleetEngineBuilt: '主機 {engine} ({kw} kW) • {year}年建',
    },
    quickReview: {
      otaBadge: '再インストール不要更新 (EXPO-UPDATES OTA)',
      otaTitle: 'ネイティブ版ポリシー＆バックグラウンドOTA状態',
      otaDesc:
        'NestJS APIの最小ネイティブ版ポリシーと最新のUI/機能OTAアップデートを同時チェックします。',
      otaCheckingBtn: 'OTAサーバーを確認中...',
      otaCheckBtn: '今すぐアップデートを確認',
      otaStatusCodeLabel: 'ステータスコード: {status}',
      otaApplyBtn: '再インストールせず更新を適用',
      otaMsgDevMode:
        '開発モードで稼働中です。スタンドアロンAPK/IPAビルドではOTA更新が自動有効化されます。',
      otaMsgRequiresUpgrade: '現在のアプリは新しいネイティブ版へのアップグレードが必要です。',
      otaMsgDownloadedReady:
        '新しいOTAアップデートを取得しました。クイック再起動で即座に反映されます！',
      otaMsgUpToDate:
        'バックエンドAPIと正常接続！アプリは最新状態で、サイレントOTAパッチの受信準備完了です。',
      otaMsgOffline:
        'オフライン状態です（洋上圏外）。端末内の保存データで引き続き利用できます。',
      kycBadge: 'クイック管理 • 船主法人審査 (KYC)',
      kycTitle: '海事企業一覧 ({count})',
      kycMetaLine: '法人番号: {taxCode} • {location} • 状態: {status}',
      taxPending: '登録待ち',
      approveVerifyBtn: '✓ 認証を承認',
      verifiedTag: '✓ 認証済',
    },
    auth: {
      loginHeading: '海事アカウントへログイン',
      loginSub: '登録済みの電話番号またはメールアドレスを入力してください',
      identifierLabel: 'メールアドレスまたは電話番号',
      identifierPlaceholder: '例: 0901234567 または captain@example.com',
      passwordLabel: 'パスワード',
      passwordPlaceholder: 'パスワードを入力',
      loginSubmitting: '認証中...',
      loginSubmit: 'ログイン',
      loginFailedTitle: 'ログインに失敗しました',
      tryAgainFallback: 'もう一度お試しください',
      noAccountPrompt: 'アカウントをお持ちでないですか？',
      goToRegisterLink: '新規登録',
      registerHeading: '新規アカウント作成',
      roleSeafarer: '求職船員',
      roleEmployer: '船主・船員配乗会社',
      fullNameLabel: 'ご担当者氏名',
      fullNamePlaceholder: 'グエン・バン・ハイ',
      companyNameLabel: '船主・海運会社名',
      companyNamePlaceholder: '海運株式会社...',
      emailLabel: 'メールアドレス（OTP認証・証書期限通知用）',
      emailPlaceholder: 'seafarer@example.com',
      phoneLabel: '電話番号（既定で非公開保護）',
      phonePlaceholder: '0912345678',
      registerPasswordLabel: 'パスワード（8文字以上）',
      registerSubmitting: 'アカウント作成中...',
      registerSubmit: '登録を完了する',
      registerFailedTitle: '登録できませんでした',
      checkAgainFallback: '入力内容をご確認ください',
      hasAccountPrompt: 'すでにアカウントをお持ちですか？',
      goToLoginLink: 'ログイン',
    },
    webAdmin: {
      headerTitleSuffix: '海事求人プラットフォーム管理センター',
      headerSub: '船舶求人監視・船主法人審査(KYC)・ATS選考管理・STCW標準マスタ辞典',
      refreshBtn: '↻ 最新データを再取得',
      kpiActiveJobs: '公開中の船舶求人',
      kpiUrgentSub: 'うち緊急交代 {count} 隻',
      kpiAtsApps: 'ATS 応募件数',
      kpiAtsSub: 'STCW適合スコア自動算出済み',
      kpiCompanies: '認証船主・配乗会社',
      kpiPendingKycSub: 'KYC審査待ち: {count} 社',
      kpiReadySeafarers: '乗船待機船員',
      kpiReadySub: 'Ready-to-Join 有効化済み',
      kpiCatalog: '海事標準マスタ',
      kpiCatalogCounts: '{ranks} 職位 • {certs} STCW',
      kpiCatalogSub: '{vessels} 船種 • {ports} 港湾',
      tabOperations: '求人運用＆ATS応募管理',
      tabKyc: '船主法人審査 KYC ({count})',
      tabCatalog: '海事標準マスタ辞典 (STCW / VR-SB / 港湾)',
      jobsTableTitle: 'プラットフォーム上の全船舶求人 ({count})',
      connectingApi: 'APIサーバーへ接続中...',
      colPositionVessel: '職位・対象船',
      colEmployer: '船主・配乗会社',
      colSalary: '給与条件',
      colApplicants: '応募数',
      colStatus: '状態',
      colActions: '管理操作',
      joiningPrefix: '乗船',
      urgentTag: '緊急',
      statusActive: '公開中',
      statusPendingKyc: 'KYC審査待ち',
      statusPaused: '一時停止',
      statusClosed: '終了',
      pauseBtn: '非公開にする',
      activateBtn: '公開する',
      removeUrgentBtn: '緊急解除',
      markUrgentBtn: '緊急指定',
      recentAppsTitle: '最新の船員応募一覧',
      seaMonthsUnit: '乗船歴 {months} ヶ月',
      appliedForPrefix: '応募先',
      matchScoreTag: '適合 {score}%',
      kycSectionTitle: '船主・船員配乗会社の法的資格審査 (KYC)',
      kycCompanyMeta: '区分: {type} • 法人番号: {taxCode} • {location} • 管理船 {vessels} 隻',
      taxNotUpdated: '未登録',
      grantVerifyBtn: '✓ 認証バッジを付与',
      rejectBtn: '却下',
      catalogRanksTitle: '標準船員職位マスタ辞典（多言語 STCW）',
      catalogSearchPlaceholder: '職位コード・多言語名で検索...',
      colCode: 'コード',
      colShortCode: '略称',
      colLocalizedName: '日本語職位名',
      colStcwName: '国際標準名 (STCW)',
      colDepartment: '部門',
      colRoute: '航区',
      catalogCertsTitle: 'STCW証書・海事書類マスタ ({count})',
      certHasExpiry: '期限あり・自動通知',
      certPermanent: '無期限',
    },
  },

  ko: {
    header: {
      brandSub: 'STCW & VR-SB 표준 해사 선원 구인 플랫폼',
      readyToJoin: '승선 가능',
      onBoard: '승선 근무 중',
      login: '로그인',
      logout: '로그아웃',
      languageModalTitle: '표시 언어 선택',
      languageModalSub: '전체 화면, STCW 직책 및 선박 채용 공고를 즉시 전환합니다',
      close: '닫기',
      navFindJobs: '선박 채용',
      navTalents: '선원 인재풀',
      navMyJobs: '내 지원 현황',
      navVault: '이력서 & STCW 지갑',
      navEmployer: '+ 채용 등록 & ATS',
      navAdminOta: '관리자 & OTA',
    },
    jobBoard: {
      statActivePositions: '건 모집 중',
      statUrgentVessels: '척 긴급 교대 선박',
      statVerifiedCompanies: '곳 인증 선주·선원관리사',
      statReadySeafarers: '명 승선 대기 선원',
      searchPlaceholder:
        '직책(1등항해사, 1등기관사, Oiler, ETO...), 선종, MAN B&W 주기관, 선주사 검색...',
      resetFilters: '필터 초기화',
      allRanks: '전체 직책',
      allVesselTypes: '전체 선종',
      quickUrgent: '⚡ 긴급 교대',
      quickInternational: '외항 원양 (USD)',
      quickDomestic: '내항 / VR-SB (VND)',
      quickAcceptsNew: '초임 / 실습생 가능',
      filtering: '검색 중...',
      matchingVesselsCount: '일치하는 선박 {count}척',
      sortUrgentFirst: '긴급 우선',
      sortSalaryDesc: '높은 급여순',
      sortSignOnSoon: '빠른 승선순',
      emptyTitle: '선택한 필터 조건에 맞는 선박 공고가 없습니다',
      emptySub: 'DWT 조건을 넓히거나 필터 초기화를 눌러 전체 선박 공고를 확인하세요.',
      emptyResetBtn: '전체 모집 공고 보기',
      splitDetailHint: '선박 제원 빠른 확인 및 실시간 STCW 자격 매칭',
      openFullPageLink: '상세 페이지로 열기 ↗',
    },
    jobCard: {
      urgentBadge: '⚡ 긴급 교대',
      matchBadge: '✓ 적합 {score}%',
      saved: '♥ 저장됨',
      save: '♡ 저장',
      verifiedTag: '✓ 인증됨',
      managedVessels: '관리 선박 {count}척',
      contractPrefix: '계약 {duration}',
      joiningPortPrefix: '승선항: {port}',
      acceptsNewBadge: '신입/실습 가능',
      appliedAndCertsFooter: '지원자: {applied}명 • 필수 증서 {certs}건',
      ctaDetailsApply: '상세 보기 & 지원 →',
    },
    jobDetail: {
      loadingText: '선박 기술 제원 및 STCW 필수 증서 정보를 불러오는 중...',
      backToList: '← 선박 채용 목록으로 돌아가기',
      similarHeading: '동일 부서 / 선대 유사 포지션',
      urgentBadge: '⚡ 긴급 교대',
      salaryAndVictuallingLabel: '월 급여 및 식비 수당',
      mealAllowancePrefix: '식비',
      appliedPill: '지원자: {count}명',
      applyPrimaryBtn: '⚡ 프로필로 원터치 지원하기',
      reapplyPrimaryBtn: '✓ 지원 완료 (다시 지원)',
      savedBtn: '♥ 저장됨',
      saveJobBtn: '♡ 공고 저장',
      contactCrewingBtn: '선원팀 문의',
      applySuccessTitle: '✓ 선원 지원서 제출 완료 (적합도: {score}%)',
      applySuccessSub: '지원서가 {company}의 ATS 채용 심사 시스템으로 전달되었습니다.',
      trackApplicationLink: '내 지원 현황에서 진행 단계 확인 →',
      contactBoxTitle: '선원관리팀 연락처 ({company})',
      contactHotlineLine: '선원팀 핫라인 / Zalo: {contact} • 사무실: {location}',
      contactHint:
        '팁: 먼저 "원터치 지원"을 누르면 선주사에게 STCW 자격 비교표가 즉시 전달됩니다.',
      drawerTitle: '원터치 지원 확인 (MLC 2006 준수 — 수수료 100% 무료)',
      drawerMeta:
        '선원: {name} • 프로필 직책: {rank} • 승선 경력: {months}개월 • 지갑 보유 증서: {certs}건',
      coverNoteLabel: '선원팀 / 선주사 전달 메모',
      coverNotePlaceholder: '동급 선박 경력이나 승선 가능 일정을 입력하세요...',
      defaultCoverNote:
        '동급 선박 승선 경력을 보유하고 있으며 일정에 맞춰 승선 수속이 가능합니다.',
      consentText:
        '본 지원 건에 한해 감사 로그가 기록되는 임시 링크로 {shortCode}가 제 지갑의 선원수첩 및 STCW 증서를 열람하도록 허용합니다.',
      applyErrorFallback: '지원서를 제출할 수 없습니다. 다시 시도해 주세요.',
      sendingApplication: '지원서 제출 중...',
      confirmApplyBtn: '지원서 제출 확인',
      closeBtn: '닫기',
      specSectionHeading: '선박 기술 제원 및 승선 일정',
      specVesselNameLabel: '선명 및 IMO / 등록번호',
      specVesselFallback: '선사 선대 배정 기준',
      specVesselTypeFlagLabel: '선종 및 선적국 (Flag)',
      specFlagPrefix: '{flag} 선적',
      specTonnageBuildLabel: '톤수 (DWT / GRT) 및 건조연도',
      specBuiltPrefix: '{year}년 건조',
      specMinDwtPrefix: '요구 >= {dwt} DWT',
      specEngineLabel: '주기관 및 출력 (kW)',
      specEngineFallback: '선사 표준 기준',
      specPortDateLabel: '승선항 및 예정 승선일',
      specRouteEnglishLabel: '운항 항로 및 영어 요건',
      matchSectionHeading: '내 프로필 대비 STCW 자격·증서 매칭 분석',
      matchBreakdown:
        '직책: {rank}/30점 • 증서: {certs}/40점 • 승선경력: {exp}/20점 • 대기상태: {avail}/10점',
      certMissing: '✕ 지갑 미등록',
      certExpired: '✕ 만료됨',
      certExpiringDays: '⚠ {days}일 남음',
      certValid: '✓ 유효함',
      certCodePrefix: '코드',
      vaultPromptText:
        '지금 바로 지원할 수 있으며, STCW 지갑에 누락 증서를 추가하면 적합도를 100%까지 높일 수 있습니다.',
      vaultLinkBtn: '+ STCW 지갑 열기',
      highlightsHeading: '선박 핵심 장점 3가지 & 선원 처우',
      responsibilitiesHeading: '담당 직무 ({rank}) 및 복리후생',
    },
    talents: {
      headerTitle: '승선 대기 선원 인재풀 (Ready-to-Join)',
      headerSub:
        '희망 급여, 승선 가능일, 인증된 STCW 증서 목록을 표준화하여 제공합니다. 선원이 수락하기 전까지 개인 연락처는 비공개로 보호됩니다.',
      publishingBtn: '등록 중...',
      publishSelfBtn: '+ 내 승선 대기 프로필 등록하기',
      publishedAlert: '✓ {name}님의 승선 대기 프로필이 선원 인재풀에 등록되었습니다!',
      readyPrefix: '승선 가능: {date}',
      seaExperienceLabel: '승선 경력',
      monthsUnit: '{months}개월',
      expectedSalaryLabel: '희망 급여',
      preferredVesselsLabel: '선호 선종',
      languageRegionLabel: '어학 및 거주지',
      inviteSentBtn: '✓ CrewLink를 통해 면접 제안을 보냈습니다',
      inviteBtn: '지원 / 면접 제안 보내기',
    },
    myJobs: {
      tabApplications: '지원한 공고 ({count})',
      tabSaved: '오프라인 저장 공고 ♥ ({count})',
      emptyApplicationsTitle: '아직 지원한 선박 공고가 없습니다',
      exploreJobsBtn: '선박 채용 공고 둘러보기',
      candidatePrefix: '지원자: {name}',
      matchScoreLabel: '적합 {score}%',
      rejectedBanner: '이번 항차에는 선정되지 않았습니다 — 유사한 다른 선박을 확인해 보세요.',
      notePrefix: '메모',
      viewVesselSpecsLink: '선박 제원 다시 보기 →',
      emptySavedTitle: '저장된 채용 공고가 없습니다',
      findAndSaveBtn: '조건에 맞는 선박 찾아 저장하기',
      unsaveBtn: '저장 해제 ✕',
      openAndApplyBtn: '상세 보기 & 원터치 지원',
    },
    vault: {
      profileBadge: '선원 프로필 및 승선 대기 상태',
      senioritySummary: '{name} • 총 승선 경력: {months}개월',
      availOnBtn: '● 승선 가능 (Ready)',
      availOffBtn: '○ 구직 일시 중지',
      currentRankLabel: '현재 희망 직책 (직책을 변경하면 선박 채용 목록의 적합도 %가 즉시 갱신됩니다)',
      readyDateLabel: '승선 가능일',
      expectedSalaryLabel: '최소 희망 급여',
      currencyLabel: '통화 단위',
      offlineTitle: '오프라인 STCW 증서 & 선원수첩 지갑 ({count}건)',
      offlineSub: '해상 통신 두절 시에도 열람할 수 있도록 기기에 안전 보관됩니다. 동기화 대기: {pending}건.',
      syncNowBtn: '↻ 지금 서버에 동기화',
      addCertTitle: '해기사 면허 / STCW 증서 지갑에 추가',
      certNumberPlaceholder: '증서 번호 (예: STCW-2026-889)',
      certExpiryPlaceholder: '만료일 YYYY-MM-DD (비워두면 무기한)',
      saveToVaultBtn: '+ 오프라인 지갑에 저장',
      filterAll: '전체 ({count})',
      filterValid: '유효함',
      filterExpiring: '만료 임박 (< 90일)',
      filterExpired: '만료됨',
      statusExpired: '만료됨',
      statusExpiringDays: '만료 임박 ({days}일)',
      statusPermanent: '무기한',
      statusValidDays: '유효 ({days}일)',
      certSubLine: '번호: {number} • 만료일: {expiry}',
      permanentValue: '무기한',
      seaServiceBadge: '승선 경력 기록부 (SEA SERVICE)',
      seaServiceTitle: '승선 경력 ({trips}항차 • {months}개월)',
      vesselNamePlaceholder: '선명 (예: MV OCEAN STAR)',
      monthsPlaceholder: '개월 수',
      addSeaServiceBtn: '+ 승선 경력에 항차 추가',
      seaServiceMeta: '직책: {rank} • 톤수: {dwt} DWT',
      monthsTag: '{months}개월',
    },
    employer: {
      tabPostJob: '+ 채용 공고 등록 (3단계)',
      tabAts: 'ATS 지원자 심사 ({count})',
      tabFleet: '관리 선대 ({count})',
      publishedSuccessTitle: '✓ 채용 공고 등록 완료: {title}',
      publishedSuccessSub: '선박 채용 게시판에 즉시 공개되어 선원들의 지원을 받을 수 있습니다.',
      viewPublishedLink: '등록된 공고 상세 보기 →',
      step1Badge: '1 / 3 단계 • 선박 및 모집 직책 선택',
      companyNameLabel: '채용 선주사 / 선원관리사명',
      selectVesselLabel: '관리 선대에서 선박 선택 (IMO/VR, DWT, 주기관 kW 자동 입력)',
      selectRankLabel: '모집 직책 선택 (필수 STCW 증서 자동 추천)',
      requiredCertsLabel: '필수 증서 목록 ({count}건 선택됨)',
      step2Badge: '2 / 3 단계 • 급여 조건, 계약 기간 및 승선 일정',
      currencyLabel: '표준 급여 통화',
      usdPerMonth: 'USD / 월',
      vndMillionPerMonth: '백만 VND / 월',
      salaryMinLabel: '최소 급여 ({unit})',
      salaryMaxLabel: '최대 급여 ({unit})',
      currencyUnitVndMillion: '백만 VND',
      signOnDateLabel: '예정 승선일',
      contractMonthsLabel: '계약 기간 (개월)',
      routeLabelField: '운항 항로',
      joiningPortLabel: '예정 승선항 (Port of Joining)',
      toggleUrgent: '⚡ 긴급 교대 표시 (Urgent Crew Change)',
      toggleCadet: '✓ 초임 승진자 / 실습생 (Cadet) 지원 가능',
      step3Badge: '3 / 3 단계 • 주요 장점 및 실시간 카드 미리보기',
      highlight1Label: '핵심 장점 1 (검색 카드에 바로 표시)',
      highlight2Label: '핵심 장점 2',
      descriptionLabel: '선상 주요 직무 설명',
      previewTag: '채용 게시판 카드 실시간 미리보기',
      previewContract: '계약 {months}개월 (±1)',
      publishingBtn: '채용 공고 게시 중...',
      publishCtaBtn: '⚡ 지금 선박 채용 공고 등록',
      defaultRouteLabel: '베트남 - 일본 - 한국',
      defaultHighlight1: '고속 Starlink Wi-Fi 완비, 매월 5일 급여 정시 지급',
      defaultHighlight2: '100% 베트남 선원, 건강검진 및 승선 교통비 전액 지원',
      defaultDescription:
        '기관실 전반 운용 관리, PMS 계획 정비 및 ISM/PSC 안전 기술 기준 준수.',
      defaultWelfare: '국제 P&I 보험 완비, 선원 중개수수료 100% 무료',
      atsBadge: '해사 지원자 추적 시스템 (ATS)',
      atsHeading: '선원 지원자 목록 (STCW 적합도 점수 자동 정렬)',
      atsCandidateMonths: '승선 경력 {months}개월',
      atsAppliedFor: '지원 공고: {title}',
      atsUnlockedContact: '공개된 연락처: {phone} • {email}',
      atsMatchScore: '적합 {score}%',
      atsCurrentStage: '현재 단계: {stage}',
      atsWarningPrefix: '자격 확인 메모',
      fleetBadge: '선대 관리 (FLEET MANAGEMENT)',
      fleetHeading: '운항 관리 선대 ({count}척)',
      newShipNamePlaceholder: '신규 선명 (예: MV DONG HAI 26)',
      newShipImoPlaceholder: 'IMO / VR 번호',
      addShipBtn: '+ 선대에 추가',
      fleetFlagPrefix: '{flag} 선적',
      fleetEngineBuilt: '주기관 {engine} ({kw} kW) • {year}년 건조',
    },
    quickReview: {
      otaBadge: '재설치 없는 업데이트 (EXPO-UPDATES OTA)',
      otaTitle: '네이티브 버전 정책 & 백그라운드 OTA 상태',
      otaDesc:
        'NestJS API의 최소 네이티브 버전 정책과 최신 UI/기능 OTA 업데이트 번들을 동시에 확인합니다.',
      otaCheckingBtn: 'OTA 서버 확인 중...',
      otaCheckBtn: '지금 업데이트 확인',
      otaStatusCodeLabel: '상태 코드: {status}',
      otaApplyBtn: '재설치 없이 업데이트 적용',
      otaMsgDevMode:
        '개발 모드에서 실행 중입니다. 독립 APK/IPA 빌드 시 OTA 자동 업데이트가 활성화됩니다.',
      otaMsgRequiresUpgrade: '현재 설치된 앱은 최신 네이티브 버전으로 업그레이드가 필요합니다.',
      otaMsgDownloadedReady:
        '새 OTA 업데이트가 다운로드되었습니다. 빠른 재시작으로 즉시 적용하세요!',
      otaMsgUpToDate:
        '백엔드 API 연결 성공! 앱이 최신 상태이며 백그라운드 OTA 패치 수신이 가능합니다.',
      otaMsgOffline:
        '오프라인 상태(해상 통신 두절)입니다. 기기에 저장된 로컬 데이터로 계속 이용합니다.',
      kycBadge: '모바일 빠른 심사 • 선주사 법인 인증 (KYC)',
      kycTitle: '해사 기업 목록 ({count})',
      kycMetaLine: '사업자번호: {taxCode} • {location} • 상태: {status}',
      taxPending: '등록 대기',
      approveVerifyBtn: '✓ 인증 승인',
      verifiedTag: '✓ 인증 완료',
    },
    auth: {
      loginHeading: '해사 계정 로그인',
      loginSub: '등록된 휴대폰 번호 또는 이메일로 로그인하세요',
      identifierLabel: '이메일 또는 휴대폰 번호',
      identifierPlaceholder: '예: 0901234567 또는 captain@example.com',
      passwordLabel: '비밀번호',
      passwordPlaceholder: '비밀번호 입력',
      loginSubmitting: '인증 중...',
      loginSubmit: '로그인',
      loginFailedTitle: '로그인 실패',
      tryAgainFallback: '다시 시도해 주세요',
      noAccountPrompt: 'CrewLink 계정이 없으신가요?',
      goToRegisterLink: '회원가입',
      registerHeading: '새 계정 만들기',
      roleSeafarer: '구직 선원',
      roleEmployer: '선주사 / 선원관리사',
      fullNameLabel: '담당자 성명',
      fullNamePlaceholder: '응우옌 반 하이',
      companyNameLabel: '선주사 / 해운 기업명',
      companyNamePlaceholder: '해운 주식회사...',
      emailLabel: '이메일 (OTP 인증 및 증서 만료 알림 수신)',
      emailPlaceholder: 'seafarer@example.com',
      phoneLabel: '연락처 (기본 비공개 보호)',
      phonePlaceholder: '0912345678',
      registerPasswordLabel: '비밀번호 (최소 8자 이상)',
      registerSubmitting: '계정 생성 중...',
      registerSubmit: '회원가입 완료',
      registerFailedTitle: '회원가입 실패',
      checkAgainFallback: '입력 내용을 다시 확인해 주세요',
      hasAccountPrompt: '이미 계정이 있으신가요?',
      goToLoginLink: '로그인',
    },
    webAdmin: {
      headerTitleSuffix: '해사 채용 플랫폼 관리자 센터',
      headerSub: '선박 채용 공고 모니터링, 선주사 법인 심사(KYC), ATS 지원 관리 및 STCW 표준 사전',
      refreshBtn: '↻ 실시간 데이터 새로고침',
      kpiActiveJobs: '모집 중 공고',
      kpiUrgentSub: '긴급 교대 선박 {count}척 포함',
      kpiAtsApps: 'ATS 지원서',
      kpiAtsSub: 'STCW 적합도 자동 채점 완료',
      kpiCompanies: '선주·선원관리사',
      kpiPendingKycSub: 'KYC 심사 대기: {count}곳',
      kpiReadySeafarers: '승선 대기 선원',
      kpiReadySub: 'Ready-to-Join 활성화',
      kpiCatalog: '해사 표준 마스터',
      kpiCatalogCounts: '{ranks} 직책 • {certs} STCW',
      kpiCatalogSub: '{vessels} 선종 • {ports} 항구',
      tabOperations: '채용 공고 운영 & ATS 관리',
      tabKyc: '선주사 법인 심사 KYC ({count})',
      tabCatalog: '해사 표준 사전 (STCW / VR-SB / 항구)',
      jobsTableTitle: '전체 플랫폼 선박 채용 공고 목록 ({count})',
      connectingApi: 'API 서버에 연결 중...',
      colPositionVessel: '직책 및 선박',
      colEmployer: '선주 / 선원관리사',
      colSalary: '급여 조건',
      colApplicants: '지원 수',
      colStatus: '상태',
      colActions: '관리 작업',
      joiningPrefix: '승선',
      urgentTag: '긴급',
      statusActive: '모집 중',
      statusPendingKyc: 'KYC 심사 대기',
      statusPaused: '일시 중지',
      statusClosed: '마감',
      pauseBtn: '숨김 처리',
      activateBtn: '활성화',
      removeUrgentBtn: '긴급 해제',
      markUrgentBtn: '긴급 지정',
      recentAppsTitle: '최신 선원 지원 내역',
      seaMonthsUnit: '승선 {months}개월',
      appliedForPrefix: '지원 공고',
      matchScoreTag: '적합 {score}%',
      kycSectionTitle: '선주사 및 선원관리사 법인 자격 심사 (KYC)',
      kycCompanyMeta: '유형: {type} • 사업자번호: {taxCode} • {location} • 관리 선박 {vessels}척',
      taxNotUpdated: '미등록',
      grantVerifyBtn: '✓ 인증 배지 부여',
      rejectBtn: '반려',
      catalogRanksTitle: '표준 선원 직책 사전 (다국어 STCW)',
      catalogSearchPlaceholder: '직책 코드 또는 다국어 이름 검색...',
      colCode: '코드',
      colShortCode: '약어',
      colLocalizedName: '한국어 직책명',
      colStcwName: '국제 표준명 (STCW)',
      colDepartment: '부서',
      colRoute: '항구/항로',
      catalogCertsTitle: 'STCW 증서 및 해사 서류 목록 ({count})',
      certHasExpiry: '유효기간 & 자동 알림',
      certPermanent: '무기한',
    },
  },
};

export function getUiDictionary(lang: AppLanguage): UiDictionary {
  return UI_DICTIONARIES[lang] ?? UI_DICTIONARIES.vi;
}

export function formatText(
  template: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const val = params[key];
    return val !== undefined ? String(val) : match;
  });
}
