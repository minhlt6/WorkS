import type { AppLanguage } from './types';

export interface CvUiDictionary {
  quickStrip: {
    activePrimaryCv: string;
    savedCvsCount: string;
    autoFillTemplatesBtn: string;
    editPreviewCvBtn: string;
    viewSampleProfilesBtn: string;
  };
  jobDetailCv: {
    attachHeader: string;
    hidePreviewBtn: string;
    previewCvBtn: string;
    editCvBtn: string;
    openTopCvTemplatesBtn: string;
    previewMatchingSampleBtn: string;
  };
  talentsCv: {
    createEditCvBtn: string;
  };
  employerExtra: {
    defaultCompanyName: string;
    workCountryLabel: string;
    crewNationalityPolicyLabel: string;
    atsBioPrefix: string;
    atsCoverNotePrefix: string;
    atsAttachedCvPrefix: string;
    viewCandidateCvBtn: string;
    candidateCvFallbackTitle: string;
    closeModalBtn: string;
  };
  studio: {
    tabCvStudio: string;
    tabMyCvs: string;
    tabOfflineVault: string;
    goApplyOnBoardBtn: string;
    openCvTitleLabel: string;
    cvTitlePlaceholder: string;
    smartImportBtn: string;
    chooseTemplateBtn: string;
    viewSamplesAndChooseBtn: string;
    addRemoveSectionsBtn: string;
    backToEditBtn: string;
    previewCvBtn: string;
    savingBtn: string;
    saveCvBtn: string;
    switchCvLabel: string;
    layoutLabel: string;
    colorLabel: string;
    cvHeadingLangLabel: string;
    docLangNative: string;
    docLangEn: string;
    docLangBilingual: string;
    setPrimaryBtn: string;
    isPrimaryBadge: string;
    printExportPdfBtn: string;
    downloadJsonBtn: string;
    structurePanelTitle: string;
    collapseBtn: string;
    structureSub1: string;
    addExtraSectionChip: string;
    structureSub2: string;
    extraInfoDefaultLabel: string;
    addCustomPersonalFieldBtn: string;
    structureSub3: string;
    clearSampleTripsBtn: string;
    clearSampleCertsBtn: string;
    clearSampleRefsBtn: string;
    hiddenSectionsLabel: string;
    hiddenItemsLabel: string;
    restoreSectionChip: string;
    restoreSectionItemChip: string;
    restorePersonalFieldChip: string;
    previewTip: string;
    editorTip: string;
    managerBadge: string;
    managerTitle: string;
    managerSub: string;
    createNewFromTemplateBtn: string;
    createWithAutoFillBtn: string;
    publishingBtn: string;
    publishPrimaryCvBtn: string;
    primaryRibbonTag: string;
    savedCvMetaLine: string;
    updatedPrefix: string;
    editBtn: string;
    previewBtn: string;
    setPrimaryShortBtn: string;
    duplicateBtn: string;
    deleteBtn: string;
    pushVaultToCvBtn: string;
    noticePublishedTalent: string;
    noticeSavedServer: string;
    noticeSavedOffline: string;
    noticePrintWebOnly: string;
    noticePrintOpened: string;
    noticeHtmlDownloaded: string;
    noticeJsonWebOnly: string;
    noticeJsonDownloaded: string;
    noticeSetPrimary: string;
    noticeDuplicated: string;
    noticePushedFromVault: string;
    noticeParsedRaw: string;
    noticePulledFromVault: string;
    noticeAppliedPreset: string;
    noticeCreatedFromPreset: string;
    noticeAddedPersonalField: string;
    noticeAddedCustomSection: string;
    noticeClearedSampleTrips: string;
    noticeClearedSampleCerts: string;
    noticeClearedSampleRefs: string;
  };
  canvas: {
    addBtn: string;
    hideBtn: string;
    clearSampleBtn: string;
    removeSectionBtn: string;
    emptySectionGuideText: string;
    addNewRowBtn: string;
    removeThisSectionBtn: string;
    phoneLabel: string;
    emailLabel: string;
    dobLabel: string;
    addressLabel: string;
    addressPlaceholder: string;
    seamanBookLabel: string;
    seamanBookPlaceholder: string;
    passportLabel: string;
    passportPlaceholder: string;
    expectedSalaryLabel: string;
    expectedSalaryPlaceholder: string;
    availabilityLabel: string;
    availabilityPlaceholder: string;
    customFieldLabelPlaceholder: string;
    customFieldValuePlaceholder: string;
    collapsePersonalAddBtn: string;
    expandPersonalAddBtn: string;
    restoreFieldPill: string;
    personalPresetHeading: string;
    defaultCustomFieldLabel: string;
    addCustomFieldChip: string;
    fullNamePlaceholder: string;
    targetPositionPlaceholder: string;
    certGradePlaceholder: string;
    summaryPlaceholder: string;
    vesselOrCompanyPlaceholder: string;
    periodPlaceholder: string;
    roleTitlePlaceholder: string;
    vesselSpecsPlaceholder: string;
    achievementsPlaceholder: string;
    certTitlePlaceholder: string;
    certIssuerPlaceholder: string;
    certNumberPlaceholder: string;
    schoolNamePlaceholder: string;
    schoolPeriodPlaceholder: string;
    majorTitlePlaceholder: string;
    eduDetailsPlaceholder: string;
    skillCategoryPlaceholder: string;
    skillDetailsPlaceholder: string;
    refNamePlaceholder: string;
    refRoleCompanyPlaceholder: string;
    refContactPlaceholder: string;
    customSectionTitlePlaceholder: string;
    addRowShortBtn: string;
    deleteSectionBtn: string;
    emptyCustomSectionText: string;
    customItemTitlePlaceholder: string;
    customItemSubtitlePlaceholder: string;
    customItemDescPlaceholder: string;
    newCustomItemTitle: string;
    newCustomItemSubtitle: string;
    newCustomItemPeriod: string;
    newCustomItemDesc: string;
    bottomAddSectionHeading: string;
    reenableSectionChip: string;
    newExpVessel: string;
    newExpPeriod: string;
    newExpAchievements: string;
    newCertTitle: string;
    newCertIssuer: string;
    newEduSchool: string;
    newEduMajor: string;
    newEduDetails: string;
    newSkillCategory: string;
    newSkillContent: string;
    newRefName: string;
    newRefRole: string;
    newRefContact: string;
    printCertColTitle: string;
    printCertColNumber: string;
    printCertColIssuer: string;
    printCertColExpiry: string;
  };
  galleryModal: {
    badge: string;
    title: string;
    previewHeaderBadge: string;
    galleryHeaderBadge: string;
    galleryHeaderTitle: string;
    backToGalleryShortBtn: string;
    guideBannerTitle: string;
    guideBannerSub: string;
    suitablePrefix: string;
    previewAndCustomizeBtn: string;
    quickUseBtn: string;
    createNewShortBtn: string;
    designOnlyPrompt: string;
    collapseShort: string;
    expandShort: string;
    section1Heading: string;
    primaryColorLabel: string;
    section2Heading: string;
    useAndAutoFillBtn: string;
    createNewCvBtn: string;
    previewConfigHint: string;
    sampleDataPill: string;
    mergeMyInfoPill: string;
    layoutMiniLabel: string;
    colorMiniLabel: string;
    headingLangMiniLabel: string;
    langNativeShort: string;
    langEnShort: string;
    langBilingualShort: string;
    check1Title: string;
    extraSectionOnPrefix: string;
    extraSectionOffPrefix: string;
    check2Title: string;
    skeletonModeLabel: string;
    keepSampleContentBtn: string;
    emptySkeletonBtn: string;
    previewDeskPrefix: string;
    previewDeskMyInfo: string;
    previewDeskSampleData: string;
    footerViewOtherSamplesBtn: string;
    footerCreateNewCvBtn: string;
    footerCommitApplyBtn: string;
  };
  importModal: {
    badge: string;
    title: string;
    mobilePasteHint: string;
    scannedFileHint: string;
    fileReadSuccessHint: string;
    section1Title: string;
    section1Helper: string;
    changeFileBtn: string;
    chooseFileBtn: string;
    vaultSyncedLine: string;
    pullFromVaultBtn: string;
    section2Title: string;
    section2Helper: string;
    trySampleLabel: string;
    pastePlaceholder: string;
    parsedSuccessTitle: string;
    parsedEmptyTitle: string;
    analyzeAndFillBtn: string;
    viewCvNowBtn: string;
    closeBtn: string;
  };
  network: {
    serverErrorFallback: string;
  };
}

export const CV_UI_DICTIONARIES: Record<AppLanguage, CvUiDictionary> = {
  vi: {
    quickStrip: {
      activePrimaryCv: '📄 CV Chính đang dùng ứng tuyển: {title}',
      savedCvsCount: '{count} bản CV đã lưu',
      autoFillTemplatesBtn: '📥 Tự điền / Mẫu CV',
      editPreviewCvBtn: '✏ Sửa & Xem trước CV',
      viewSampleProfilesBtn: '👁 Xem mẫu hồ sơ',
    },
    jobDetailCv: {
      attachHeader: '📄 Chọn Bản CV Đính kèm ({count} bản đã lưu)',
      hidePreviewBtn: 'Ẩn xem trước',
      previewCvBtn: '👁 Xem trước CV',
      editCvBtn: '✏ Sửa CV',
      openTopCvTemplatesBtn: '🎨 Mở Mẫu CV TopCV',
      previewMatchingSampleBtn: '👁 Xem trước Bản mẫu phù hợp',
    },
    talentsCv: {
      createEditCvBtn: '📄 Tạo & Chỉnh sửa CV',
    },
    employerExtra: {
      defaultCompanyName: 'Công ty Cổ phần Vận tải Biển Đông Hải',
      workCountryLabel: 'Quốc gia làm việc / Nhập tàu (Mở tuyển đa quốc gia)',
      crewNationalityPolicyLabel: 'Chính sách Quốc tịch Thuyền bộ',
      atsBioPrefix: 'Hồ sơ tóm tắt: {bio}',
      atsCoverNotePrefix: 'Lời nhắn ứng tuyển: "{note}"',
      atsAttachedCvPrefix: '📄 Đính kèm CV: {title}',
      viewCandidateCvBtn: '👁 Xem Bản CV Ứng viên',
      candidateCvFallbackTitle: 'Bản CV Ứng viên',
      closeModalBtn: '✕ Đóng',
    },
    studio: {
      tabCvStudio: '✏ Tạo & Chỉnh sửa CV (TopCV)',
      tabMyCvs: '🗂 Quản lý CV đã lưu ({count})',
      tabOfflineVault: '🛡 Ví STCW Offline ({count})',
      goApplyOnBoardBtn: '⚓ Đi nộp CV trên Sàn Tìm Tàu →',
      openCvTitleLabel: 'Tên bản CV đang mở:',
      cvTitlePlaceholder: 'Nhập tên bản CV để quản lý...',
      smartImportBtn: '📥 Đưa thông tin lên Tự điền',
      chooseTemplateBtn: '🎨 Chọn Mẫu CV có sẵn',
      viewSamplesAndChooseBtn: '👁 Xem Mẫu & Chọn Hồ sơ',
      addRemoveSectionsBtn: '🧩 Thêm / Bớt mục ({count})',
      backToEditBtn: '✏ Quay lại Chỉnh sửa',
      previewCvBtn: '👁 Xem trước CV',
      savingBtn: 'Đang lưu...',
      saveCvBtn: '💾 Lưu CV',
      switchCvLabel: 'Đổi bản CV:',
      layoutLabel: 'Bố cục:',
      colorLabel: 'Màu:',
      cvHeadingLangLabel: 'Nhãn CV:',
      docLangNative: 'Tiếng Việt',
      docLangEn: 'English',
      docLangBilingual: 'Song ngữ',
      setPrimaryBtn: '⭐ Đặt làm CV Chính',
      isPrimaryBadge: '⭐ Đang là CV Chính',
      printExportPdfBtn: '🖨 In / Xuất PDF',
      downloadJsonBtn: '⬇ Tải JSON',
      structurePanelTitle:
        '🧩 Thêm hoặc Xóa bớt thông tin trên Hồ sơ (bỏ mục chưa có • thêm mục bạn muốn)',
      collapseBtn: 'Thu gọn ▴',
      structureSub1: '1. Các mục lớn trên CV (bấm để Ẩn mục chưa có hoặc Hiện lại):',
      addExtraSectionChip: '+ Thêm mục: {label}',
      structureSub2:
        '2. Thông tin cá nhân trên đầu CV (bỏ chọn nếu chưa có Passport, Sổ TV, Bằng CoC...):',
      extraInfoDefaultLabel: 'Thông tin bổ sung',
      addCustomPersonalFieldBtn: '+ Trường cá nhân tự đặt',
      structureSub3: '3. Dọn nhanh dữ liệu gợi ý từ mẫu nếu bạn muốn tự điền từ đầu:',
      clearSampleTripsBtn: '🧹 Xóa trống {count} chuyến tàu mẫu',
      clearSampleCertsBtn: '🧹 Xóa trống {count} chứng chỉ mẫu',
      clearSampleRefsBtn: '🧹 Xóa trống người tham chiếu mẫu',
      hiddenSectionsLabel: 'Mục đang ẩn (bấm để hiện lại trên CV):',
      hiddenItemsLabel: 'Đang ẩn bớt (bấm để hiện lại trên CV):',
      restoreSectionChip: '+ Hiện {section}',
      restoreSectionItemChip: '+ Hiện mục {section}',
      restorePersonalFieldChip: '+ Hiện {field}',
      previewTip:
        '👁 Đang ở chế độ Xem trước sạch (đúng như bản Nhà tuyển dụng nhận được — các mục/trường đã ẩn hoặc rỗng tự động gọn gàng). Bấm "🖨 In / Xuất PDF" để in giấy A4 hoặc bấm "✏ Quay lại Chỉnh sửa" để sửa tiếp.',
      editorTip:
        '💡 Mẹo kiểu TopCV: Bấm trực tiếp vào bất kỳ dòng chữ nào trên tờ CV để sửa tại chỗ. Bấm "🧩 Thêm / Bớt mục" (hoặc nút ✕ ngay trên tờ CV) để xóa bớt thông tin chưa có hoặc thêm mục mới; bấm "👁 Xem Mẫu & Chọn Hồ sơ" để xem trước 9 bản mẫu trước khi áp dụng.',
      managerBadge: 'QUẢN LÝ CV CỦA TÔI • CREWLINK TOPCV',
      managerTitle: 'Bạn đang lưu {count} bản CV sẵn sàng nộp cho Nhà tuyển dụng',
      managerSub:
        'Tạo nhiều phiên bản CV riêng cho tàu Quốc tế, tàu Dầu/Hóa chất hay tàu Nội địa VR-SB. Đặt 1 bản làm CV Chính để tự động đính kèm khi bấm Ứng tuyển 1 Chạm.',
      createNewFromTemplateBtn: '+ Tạo CV Mới từ Mẫu',
      createWithAutoFillBtn: '📥 Tạo CV bằng Tự điền',
      publishingBtn: 'Đang đăng...',
      publishPrimaryCvBtn: '⚡ Đăng CV Chính lên Sàn Thuyền viên',
      primaryRibbonTag: '⭐ CV CHÍNH',
      savedCvMetaLine: '{trips} chuyến đi biển • {certs} chứng chỉ STCW • Lương: {salary}',
      updatedPrefix: 'Cập nhật: {date}',
      editBtn: '✏ Chỉnh sửa',
      previewBtn: '👁 Xem trước',
      setPrimaryShortBtn: '⭐ Đặt CV Chính',
      duplicateBtn: '📋 Nhân bản',
      deleteBtn: '🗑 Xóa',
      pushVaultToCvBtn: '📄 Đẩy sang Tờ CV đang mở',
      noticePublishedTalent: '✓ Đã đăng CV Chính "{title}" lên Sàn Thuyền viên Ready-to-Join!',
      noticeSavedServer:
        '✓ Đã lưu bản CV "{title}" lên máy chủ & đồng bộ điểm khớp STCW trên toàn sàn!',
      noticeSavedOffline:
        '✓ Đã lưu bản CV "{title}" an toàn trên thiết bị (Offline) & đồng bộ Sàn Tìm Tàu!',
      noticePrintWebOnly:
        'Bản xem trước CV đã sẵn sàng! Chức năng in PDF khổ A4 trực tiếp được hỗ trợ khi mở trên trình duyệt Web.',
      noticePrintOpened:
        '✓ Đã mở bản in A4 sạch — bạn có thể chọn "Lưu dưới dạng PDF" trong hộp thoại in!',
      noticeHtmlDownloaded: '✓ Đã tải xuống file CV chuẩn A4 (.html) để xem hoặc in PDF!',
      noticeJsonWebOnly: 'Tính năng tải file sao lưu JSON hỗ trợ trên trình duyệt Web.',
      noticeJsonDownloaded:
        '✓ Đã tải file sao lưu CV (.json) — bạn có thể tải lại file này bất cứ lúc nào ở mục Tự điền!',
      noticeSetPrimary: '✓ Đã đặt "{title}" làm CV Chính nộp Nhà tuyển dụng.',
      noticeDuplicated: '✓ Đã nhân bản thành "{title}".',
      noticePushedFromVault:
        '✓ Đã tự điền {certs} chứng chỉ STCW & {trips} chuyến tàu từ Ví sang tờ CV đang mở!',
      noticeParsedRaw:
        '✓ Hệ thống đã tự động bóc tách & điền {count} trường thông tin lên tờ CV! Bạn có thể bấm trực tiếp để chỉnh sửa thêm hoặc bấm Lưu CV.',
      noticePulledFromVault:
        '✓ Đã nạp danh sách chứng chỉ STCW & lịch sử đi biển từ Ví vào tờ CV!',
      noticeAppliedPreset:
        '✓ Đã đưa bản mẫu "{title}" (đúng các mục bạn chọn) vào hồ sơ để chỉnh sửa!',
      noticeCreatedFromPreset:
        '✓ Đã tạo thêm bản CV mới "{title}" theo đúng bản xem trước bạn chọn!',
      noticeAddedPersonalField: '✓ Đã thêm trường "{label}" vào mục Thông tin cá nhân trên CV.',
      noticeAddedCustomSection: '✓ Đã thêm mục "{title}" vào cuối tờ CV.',
      noticeClearedSampleTrips:
        '✓ Đã xóa trống danh sách chuyến tàu mẫu — bạn có thể tự thêm mới hoặc ẩn mục này.',
      noticeClearedSampleCerts: '✓ Đã xóa trống danh sách chứng chỉ mẫu.',
      noticeClearedSampleRefs: '✓ Đã xóa trống mục người tham chiếu mẫu.',
    },
    canvas: {
      addBtn: '+ Thêm',
      hideBtn: 'Ẩn',
      clearSampleBtn: '🧹 Xóa mẫu',
      removeSectionBtn: '✕ Xóa bớt mục',
      emptySectionGuideText:
        'Chưa có dữ liệu ở mục này — bấm "+ Thêm" để nhập mới, hoặc bấm "✕ Xóa bớt mục" nếu bạn chưa có thông tin này.',
      addNewRowBtn: '+ Thêm dòng mới',
      removeThisSectionBtn: '✕ Xóa bớt mục này',
      phoneLabel: 'SĐT / Zalo',
      emailLabel: 'Email',
      dobLabel: 'Ngày sinh',
      addressLabel: 'Địa chỉ',
      addressPlaceholder: 'Hải Phòng, VN',
      seamanBookLabel: 'Seaman Book',
      seamanBookPlaceholder: 'Số Sổ thuyền viên',
      passportLabel: 'Passport',
      passportPlaceholder: 'Số Hộ chiếu (nếu có)',
      expectedSalaryLabel: 'Lương kỳ vọng',
      expectedSalaryPlaceholder: 'VD: 6,800 USD/tháng',
      availabilityLabel: 'Sẵn sàng tàu',
      availabilityPlaceholder: 'VD: Sẵn sàng từ 2027-01-05',
      customFieldLabelPlaceholder: 'Tên thông tin (VD: Số CCCD)',
      customFieldValuePlaceholder: 'Nhập giá trị...',
      collapsePersonalAddBtn: '▴ Thu gọn thêm thông tin',
      expandPersonalAddBtn: '+ Thêm thông tin cá nhân',
      restoreFieldPill: '+ Hiện {field}',
      personalPresetHeading: 'Bấm để thêm trường thông tin vào CV:',
      defaultCustomFieldLabel: 'Thông tin thêm',
      addCustomFieldChip: '+ Trường tự đặt',
      fullNamePlaceholder: 'HỌ VÀ TÊN THUYỀN VIÊN',
      targetPositionPlaceholder: 'Vị trí ứng tuyển',
      certGradePlaceholder: 'Hạng bằng chuyên môn CoC/CoP',
      summaryPlaceholder:
        'Bấm để nhập mục tiêu nghề nghiệp & tóm tắt kinh nghiệm đi biển của bạn...',
      vesselOrCompanyPlaceholder: 'Tên tàu / Hãng tàu',
      periodPlaceholder: 'Thời gian',
      roleTitlePlaceholder: 'Chức danh đảm nhiệm',
      vesselSpecsPlaceholder: 'Loại tàu • DWT • Công suất máy',
      achievementsPlaceholder: 'Mô tả trách nhiệm & thành tích nổi bật...',
      certTitlePlaceholder: 'Tên chứng chỉ',
      certIssuerPlaceholder: 'Nơi cấp',
      certNumberPlaceholder: 'Số hiệu',
      schoolNamePlaceholder: 'Tên trường / Cơ sở đào tạo',
      schoolPeriodPlaceholder: 'Niên khóa',
      majorTitlePlaceholder: 'Chuyên ngành đào tạo',
      eduDetailsPlaceholder: 'Chi tiết bằng cấp...',
      skillCategoryPlaceholder: 'Nhóm kỹ năng',
      skillDetailsPlaceholder: 'Chi tiết kỹ năng...',
      refNamePlaceholder: 'Họ tên người tham chiếu',
      refRoleCompanyPlaceholder: 'Chức vụ & Công ty',
      refContactPlaceholder: 'Email / SĐT xác minh',
      customSectionTitlePlaceholder: 'TIÊU ĐỀ MỤC TÙY CHỈNH',
      addRowShortBtn: '+ Thêm dòng',
      deleteSectionBtn: '🗑 Xóa mục',
      emptyCustomSectionText:
        'Mục này chưa có dòng nội dung nào — bấm "+ Thêm dòng" để nhập hoặc "🗑 Xóa mục".',
      customItemTitlePlaceholder: 'Tiêu đề nội dung',
      customItemSubtitlePlaceholder: 'Đơn vị / Ghi chú phụ',
      customItemDescPlaceholder: 'Mô tả chi tiết...',
      newCustomItemTitle: 'Tiêu đề mục mới (bấm để sửa)',
      newCustomItemSubtitle: 'Đơn vị / Chi tiết ngắn',
      newCustomItemPeriod: 'Thời gian',
      newCustomItemDesc: 'Nhập mô tả chi tiết...',
      bottomAddSectionHeading:
        '➕ Thêm mục thông tin vào Hồ sơ (bấm để bật lại mục đã xóa bớt hoặc thêm mục mới):',
      reenableSectionChip: '+ Bật lại: {section}',
      newExpVessel: 'MV TÊN TÀU / CÔNG TY MỚI',
      newExpPeriod: '01/2026 - Hiện tại (8 tháng)',
      newExpAchievements:
        'Nhập nhiệm vụ chính, tuyến chạy và thành tích kiểm tra PSC / an toàn của bạn...',
      newCertTitle: 'Tên Chứng chỉ STCW / Bằng cấp mới',
      newCertIssuer: 'Cục Hàng hải Việt Nam / VIMARU',
      newEduSchool: 'Tên Trường Đại học / Trung tâm Đào tạo Hàng hải',
      newEduMajor: 'Chuyên ngành Điều khiển / Máy tàu thủy',
      newEduDetails: 'Mô tả bằng cấp tốt nghiệp hoặc khóa huấn luyện nổi bật...',
      newSkillCategory: 'Kỹ năng mới',
      newSkillContent: 'Nhập kỹ năng chuyên môn, hệ máy, phần mềm hoặc ngoại ngữ...',
      newRefName: 'Họ tên Người tham chiếu / Thuyền trưởng',
      newRefRole: 'Chức vụ & Tên Công ty / Chủ tàu',
      newRefContact: 'Email hoặc Số điện thoại liên hệ xác minh',
      printCertColTitle: 'Chứng chỉ / Certificate',
      printCertColNumber: 'Số hiệu / No.',
      printCertColIssuer: 'Nơi cấp / Issuer',
      printCertColExpiry: 'Hạn / Expiry',
    },
    galleryModal: {
      badge: 'KHO 9 BẢN MẪU HỒ SƠ HÀNG HẢI CHUẨN TOPCV',
      title: 'Xem trước bản mẫu & Chọn hồ sơ phù hợp với bản thân trước khi chỉnh sửa',
      previewHeaderBadge: '👁 XEM TRƯỚC BẢN MẪU & CHỌN MỤC PHÙ HỢP TRƯỚC KHI ĐƯA VÀO HỒ SƠ',
      galleryHeaderBadge: 'KHO 9 BẢN MẪU HỒ SƠ HÀNG HẢI CHUẨN TOPCV',
      galleryHeaderTitle:
        'Xem trước bản mẫu & Chọn hồ sơ phù hợp với bản thân trước khi chỉnh sửa',
      backToGalleryShortBtn: '← Kho 9 mẫu',
      guideBannerTitle: '💡 Chọn mẫu hợp nhất với số thông tin bạn hiện có',
      guideBannerSub:
        'Bấm "👁 Xem trước bản mẫu" trên bất kỳ hồ sơ nào để xem trọn vẹn tờ CV A4 mẫu, tắt bớt các mục bạn chưa có (như Kinh nghiệm đi tàu, Hộ chiếu, Người tham chiếu...) rồi mới đưa vào cấu hình hồ sơ của bạn.',
      suitablePrefix: 'Phù hợp: {text}',
      previewAndCustomizeBtn: '👁 Xem trước Bản mẫu & Tùy chỉnh mục',
      quickUseBtn: '⚡ Đưa nhanh vào hồ sơ',
      createNewShortBtn: '+ Tạo bản mới',
      designOnlyPrompt:
        '🎨 Chỉ muốn đổi nhanh Bố cục / Màu của bản CV hiện tại (giữ nguyên chữ đang viết)?',
      collapseShort: '▴ Thu gọn',
      expandShort: '▾ Mở nhanh',
      section1Heading: '1. Đổi nhanh Bố cục & Tông màu (Giữ nguyên toàn bộ nội dung đang viết)',
      primaryColorLabel: 'Màu chủ đạo:',
      section2Heading:
        '2. Kho 9 Mẫu CV Có sẵn theo Chức danh (Tự điền thông tin & sửa trực tiếp trên giấy)',
      useAndAutoFillBtn: '⚡ Dùng mẫu & Tự điền thông tin tôi',
      createNewCvBtn: '+ Tạo thành bản CV mới',
      previewConfigHint:
        'Tích chọn hoặc bỏ tích các mục bạn chưa có bên dưới — bản xem trước A4 cập nhật trực tiếp trước khi đưa vào hồ sơ.',
      sampleDataPill: '📄 Dữ liệu mẫu chuẩn',
      mergeMyInfoPill: '👤 Ghép Tên & SĐT của tôi',
      layoutMiniLabel: 'Bố cục:',
      colorMiniLabel: 'Màu:',
      headingLangMiniLabel: 'Nhãn:',
      langNativeShort: 'Việt',
      langEnShort: 'English',
      langBilingualShort: 'Song ngữ',
      check1Title:
        '1. Các mục lớn trên Hồ sơ (bấm để bỏ mục bạn chưa có hoặc bật thêm mục mới):',
      extraSectionOnPrefix: '✓ Mục thêm: ',
      extraSectionOffPrefix: '+ Thêm mục: ',
      check2Title:
        '2. Thông tin cá nhân tùy chọn (bỏ tích nếu chưa có Sổ TV / Hộ chiếu / Bằng CoC...):',
      skeletonModeLabel: 'Nội dung mẫu bên trong:',
      keepSampleContentBtn: '📋 Giữ nội dung gợi ý của mẫu (để sửa nhanh)',
      emptySkeletonBtn: '📝 Lấy khung trống (không lấy tàu & chứng chỉ mẫu)',
      previewDeskPrefix: '👁 BẢN XEM TRƯỚC MẪU HỒ SƠ A4 — ',
      previewDeskMyInfo: 'Đang ghép thông tin cá nhân của bạn',
      previewDeskSampleData: 'Dữ liệu mẫu chuẩn ({name})',
      footerViewOtherSamplesBtn: '← Xem mẫu khác',
      footerCreateNewCvBtn: '➕ Tạo thành Bản CV mới',
      footerCommitApplyBtn: '✅ Chọn mẫu này & Đưa vào Hồ sơ',
    },
    importModal: {
      badge: 'SMART CV AUTO-FILL • TỰ ĐỘNG ĐIỀN THÔNG TIN',
      title: 'Đưa thông tin / File CV lên để hệ thống tự điền',
      mobilePasteHint:
        'Trên ứng dụng di động, hãy dán nhanh nội dung CV / tin nhắn Zalo vào ô bên dưới để hệ thống tự bóc tách và điền vào CV.',
      scannedFileHint:
        'Đã nhận file "{name}" nhưng file là dạng ảnh scan không có lớp chữ. Vui lòng copy/dán nội dung text vào ô dưới để hệ thống tự điền ngay.',
      fileReadSuccessHint:
        '✓ Đã đọc nội dung từ file "{name}". Bấm "Phân tích & Tự động Điền vào CV" để hệ thống bóc tách lên tờ CV!',
      section1Title: '1. Tải file CV / Hồ sơ có sẵn từ thiết bị',
      section1Helper:
        'Hỗ trợ file CV văn bản (.txt, .json sao lưu CrewLink, .html, .md, .csv, .doc/.pdf có lớp chữ).',
      changeFileBtn: 'Đổi file ({name})',
      chooseFileBtn: 'Chọn File CV từ máy',
      vaultSyncedLine:
        'Đã đồng bộ {certs} chứng chỉ STCW & {trips} chuyến đi biển từ Ví sang tờ CV',
      pullFromVaultBtn: '🛡 Nạp nhanh từ Ví STCW ({certs} chứng chỉ)',
      section2Title: '2. Hoặc Dán văn bản thông tin cá nhân / CV cũ / Tin nhắn Zalo',
      section2Helper:
        'Hệ thống tự nhận diện Họ tên, SĐT, Email, Chức danh, Sổ thuyền viên, Lương mong muốn, Chứng chỉ STCW, Trường học & Lịch sử tàu để điền ngay lên tờ CV.',
      trySampleLabel: 'Thử nhanh với 1 đoạn hồ sơ mẫu:',
      pastePlaceholder:
        'Dán thông tin của bạn vào đây (VD: Họ tên, SĐT, Email, Chức danh, Sổ TV, chứng chỉ STCW, tên tàu từng đi...)',
      parsedSuccessTitle: '✓ Đã tự động điền {count} nhóm thông tin vào bản CV!',
      parsedEmptyTitle:
        'Chưa tìm thấy thông tin rõ ràng — hãy bổ sung thêm Họ tên, SĐT, Chức danh hoặc thử 1 mẫu gợi ý.',
      analyzeAndFillBtn: '✨ Phân tích & Tự động Điền vào CV',
      viewCvNowBtn: 'Xem tờ CV ngay →',
      closeBtn: 'Đóng',
    },
    network: {
      serverErrorFallback: 'Lỗi kết nối máy chủ',
    },
  },

  en: {
    quickStrip: {
      activePrimaryCv: '📄 Active Primary CV for 1-Tap Apply: {title}',
      savedCvsCount: '{count} saved CV(s)',
      autoFillTemplatesBtn: '📥 Auto-Fill / CV Templates',
      editPreviewCvBtn: '✏ Edit & Preview CV',
      viewSampleProfilesBtn: '👁 Sample Profiles',
    },
    jobDetailCv: {
      attachHeader: '📄 Select Attached CV ({count} saved)',
      hidePreviewBtn: 'Hide Preview',
      previewCvBtn: '👁 Preview CV',
      editCvBtn: '✏ Edit CV',
      openTopCvTemplatesBtn: '🎨 Open CV Templates',
      previewMatchingSampleBtn: '👁 Preview Matching Sample',
    },
    talentsCv: {
      createEditCvBtn: '📄 Create & Edit CV',
    },
    employerExtra: {
      defaultCompanyName: 'Dong Hai Shipping JSC',
      workCountryLabel: 'Workplace Country / Country of Joining',
      crewNationalityPolicyLabel: 'Crew Nationality Eligibility',
      atsBioPrefix: 'Profile Summary: {bio}',
      atsCoverNotePrefix: 'Application Note: "{note}"',
      atsAttachedCvPrefix: '📄 Attached CV: {title}',
      viewCandidateCvBtn: '👁 View Candidate CV',
      candidateCvFallbackTitle: 'Candidate CV',
      closeModalBtn: '✕ Close',
    },
    studio: {
      tabCvStudio: '✏ Maritime CV Builder',
      tabMyCvs: '🗂 Saved CVs ({count})',
      tabOfflineVault: '🛡 Offline STCW Vault ({count})',
      goApplyOnBoardBtn: '⚓ Apply on Job Board →',
      openCvTitleLabel: 'Active CV Document Name:',
      cvTitlePlaceholder: 'Enter CV title to manage...',
      smartImportBtn: '📥 Smart Auto-Fill / Import',
      chooseTemplateBtn: '🎨 Browse CV Templates',
      viewSamplesAndChooseBtn: '👁 Browse Samples & Templates',
      addRemoveSectionsBtn: '🧩 Add / Remove Sections ({count})',
      backToEditBtn: '✏ Back to Editor',
      previewCvBtn: '👁 Preview CV',
      savingBtn: 'Saving...',
      saveCvBtn: '💾 Save CV',
      switchCvLabel: 'Switch CV:',
      layoutLabel: 'Layout:',
      colorLabel: 'Theme:',
      cvHeadingLangLabel: 'CV Headings:',
      docLangNative: 'Vietnamese',
      docLangEn: 'English',
      docLangBilingual: 'International',
      setPrimaryBtn: '⭐ Set as Primary CV',
      isPrimaryBadge: '⭐ Primary CV Active',
      printExportPdfBtn: '🖨 Print / Export PDF',
      downloadJsonBtn: '⬇ Backup JSON',
      structurePanelTitle:
        '🧩 Add or Remove CV Sections & Personal Fields (hide unused items • add custom blocks)',
      collapseBtn: 'Collapse ▴',
      structureSub1: '1. Main CV Sections (tap to hide unused sections or restore):',
      addExtraSectionChip: '+ Add Section: {label}',
      structureSub2:
        '2. Header Personal Details (uncheck if you do not have Passport, Seaman Book, or CoC yet):',
      extraInfoDefaultLabel: 'Additional Info',
      addCustomPersonalFieldBtn: '+ Custom Personal Field',
      structureSub3: '3. Quick-clear sample template entries to start writing from scratch:',
      clearSampleTripsBtn: '🧹 Clear {count} sample contract(s)',
      clearSampleCertsBtn: '🧹 Clear {count} sample cert(s)',
      clearSampleRefsBtn: '🧹 Clear sample references',
      hiddenSectionsLabel: 'Hidden sections (tap to restore on CV):',
      hiddenItemsLabel: 'Currently hidden (tap to restore on CV):',
      restoreSectionChip: '+ Show {section}',
      restoreSectionItemChip: '+ Show Section: {section}',
      restorePersonalFieldChip: '+ Show {field}',
      previewTip:
        '👁 Clean Preview mode (exactly what Shipowners & Manning Agencies see — hidden or empty items stay neatly omitted). Click "🖨 Print / Export PDF" for A4 printing or "✏ Back to Editor" to continue.',
      editorTip:
        '💡 Inline Editor Tip: Tap any text directly on the A4 CV sheet to edit in place. Click "🧩 Add / Remove Sections" (or ✕ on the sheet) to customize fields, or "👁 Browse Samples & Templates" to preview all 9 sample CVs first.',
      managerBadge: 'MY MARITIME CVS • CREWLINK STUDIO',
      managerTitle: 'You have {count} saved CV version(s) ready for Shipowners',
      managerSub:
        'Create tailored CV versions for International vessels, Tankers, or Coastal fleets. Mark one as Primary CV for automatic attachment on 1-Tap Apply.',
      createNewFromTemplateBtn: '+ New CV from Template',
      createWithAutoFillBtn: '📥 Create via Auto-Fill',
      publishingBtn: 'Publishing...',
      publishPrimaryCvBtn: '⚡ Publish Primary CV to Crew Pool',
      primaryRibbonTag: '⭐ PRIMARY CV',
      savedCvMetaLine: '{trips} sea contract(s) • {certs} STCW cert(s) • Wage: {salary}',
      updatedPrefix: 'Updated: {date}',
      editBtn: '✏ Edit',
      previewBtn: '👁 Preview',
      setPrimaryShortBtn: '⭐ Set Primary',
      duplicateBtn: '📋 Duplicate',
      deleteBtn: '🗑 Delete',
      pushVaultToCvBtn: '📄 Sync Vault to Active CV',
      noticePublishedTalent: '✓ Published Primary CV "{title}" to the Ready-to-Join Crew Pool!',
      noticeSavedServer:
        '✓ Saved CV "{title}" to server & synced live STCW match scores across the Job Board!',
      noticeSavedOffline:
        '✓ Saved CV "{title}" safely offline & synced with Job Board STCW matching!',
      noticePrintWebOnly:
        'CV preview is ready! Direct A4 PDF printing is supported when opened in a Web browser.',
      noticePrintOpened:
        '✓ Opened clean A4 print view — select "Save as PDF" in the print dialog!',
      noticeHtmlDownloaded: '✓ Downloaded A4 CV file (.html) ready to view or print as PDF!',
      noticeJsonWebOnly: 'JSON backup download is supported in a Web browser.',
      noticeJsonDownloaded:
        '✓ Downloaded CV backup (.json) — you can re-import this file anytime under Smart Auto-Fill!',
      noticeSetPrimary: '✓ Set "{title}" as your Primary CV for employer applications.',
      noticeDuplicated: '✓ Duplicated CV as "{title}".',
      noticePushedFromVault:
        '✓ Synced {certs} STCW certificate(s) & {trips} sea contract(s) from Vault into your active CV!',
      noticeParsedRaw:
        '✓ Extracted & auto-filled {count} field group(s) onto your CV! Tap any text to fine-tune or click Save CV.',
      noticePulledFromVault:
        '✓ Loaded your STCW certificates & sea service history from Vault into the active CV!',
      noticeAppliedPreset:
        '✓ Applied sample template "{title}" with your chosen sections into the editor!',
      noticeCreatedFromPreset:
        '✓ Created new CV "{title}" matching your customized sample preview!',
      noticeAddedPersonalField: '✓ Added "{label}" to Personal Details on your CV.',
      noticeAddedCustomSection: '✓ Added section "{title}" at the bottom of your CV.',
      noticeClearedSampleTrips:
        '✓ Cleared sample sea contracts — add your own entries or hide this section.',
      noticeClearedSampleCerts: '✓ Cleared sample certificates list.',
      noticeClearedSampleRefs: '✓ Cleared sample references section.',
    },
    canvas: {
      addBtn: '+ Add',
      hideBtn: 'Hide',
      clearSampleBtn: '🧹 Clear Sample',
      removeSectionBtn: '✕ Remove Section',
      emptySectionGuideText:
        'No entries in this section yet — tap "+ Add" to enter details, or "✕ Remove Section" if not applicable.',
      addNewRowBtn: '+ Add New Entry',
      removeThisSectionBtn: '✕ Remove This Section',
      phoneLabel: 'Phone / WhatsApp',
      emailLabel: 'Email',
      dobLabel: 'Date of Birth',
      addressLabel: 'Location',
      addressPlaceholder: 'Hai Phong, Vietnam',
      seamanBookLabel: 'Seaman Book',
      seamanBookPlaceholder: 'Seaman Book No.',
      passportLabel: 'Passport',
      passportPlaceholder: 'Passport No. (optional)',
      expectedSalaryLabel: 'Expected Wage',
      expectedSalaryPlaceholder: 'e.g. $6,800/mo',
      availabilityLabel: 'Availability',
      availabilityPlaceholder: 'e.g. Ready from 2027-01-05',
      customFieldLabelPlaceholder: 'Field Label (e.g. National ID)',
      customFieldValuePlaceholder: 'Enter value...',
      collapsePersonalAddBtn: '▴ Hide Field Picker',
      expandPersonalAddBtn: '+ Add Personal Detail',
      restoreFieldPill: '+ Show {field}',
      personalPresetHeading: 'Tap to add a personal field to your CV:',
      defaultCustomFieldLabel: 'Extra Info',
      addCustomFieldChip: '+ Custom Field',
      fullNamePlaceholder: 'SEAFARER FULL NAME',
      targetPositionPlaceholder: 'Target Maritime Rank',
      certGradePlaceholder: 'Certificate of Competency (CoC/CoP)',
      summaryPlaceholder:
        'Tap to enter your career objective & maritime sea-service summary...',
      vesselOrCompanyPlaceholder: 'Vessel Name / Shipowner',
      periodPlaceholder: 'Duration / Period',
      roleTitlePlaceholder: 'Rank Served',
      vesselSpecsPlaceholder: 'Vessel Type • DWT • Main Engine kW',
      achievementsPlaceholder: 'Key responsibilities, trading route & PSC/ISM highlights...',
      certTitlePlaceholder: 'STCW Certificate Name',
      certIssuerPlaceholder: 'Issuing Authority',
      certNumberPlaceholder: 'Certificate No.',
      schoolNamePlaceholder: 'Maritime University / Training Center',
      schoolPeriodPlaceholder: 'Years Attended',
      majorTitlePlaceholder: 'Maritime Major / Program',
      eduDetailsPlaceholder: 'Degree details or maritime training highlights...',
      skillCategoryPlaceholder: 'Skill Group',
      skillDetailsPlaceholder: 'Technical skills, engines, software, or languages...',
      refNamePlaceholder: 'Reference / Master Name',
      refRoleCompanyPlaceholder: 'Position & Shipowner / Agency',
      refContactPlaceholder: 'Verification Email / Phone',
      customSectionTitlePlaceholder: 'CUSTOM SECTION HEADING',
      addRowShortBtn: '+ Add Row',
      deleteSectionBtn: '🗑 Delete Section',
      emptyCustomSectionText:
        'This section has no items yet — tap "+ Add Row" to add content or "🗑 Delete Section".',
      customItemTitlePlaceholder: 'Item Heading',
      customItemSubtitlePlaceholder: 'Organization / Subtitle',
      customItemDescPlaceholder: 'Enter details...',
      newCustomItemTitle: 'New Entry Title (tap to edit)',
      newCustomItemSubtitle: 'Organization / Short Note',
      newCustomItemPeriod: 'Period',
      newCustomItemDesc: 'Enter detailed description...',
      bottomAddSectionHeading:
        '➕ Add Sections to Your CV (restore removed sections or append custom blocks):',
      reenableSectionChip: '+ Restore: {section}',
      newExpVessel: 'MV NEW VESSEL / SHIPOWNER',
      newExpPeriod: '01/2026 - Present (8 months)',
      newExpAchievements:
        'Enter primary duties, trading routes, and PSC / safety inspection achievements...',
      newCertTitle: 'New STCW Certificate / Endorsement',
      newCertIssuer: 'Maritime Administration / Training Center',
      newEduSchool: 'Maritime University / Training Academy',
      newEduMajor: 'Navigation / Marine Engineering',
      newEduDetails: 'Describe maritime degree or specialized STCW training...',
      newSkillCategory: 'New Skill Group',
      newSkillContent: 'Enter vessel systems, main engines, software, or language skills...',
      newRefName: 'Master / Crewing Manager Name',
      newRefRole: 'Title & Shipowner / Manning Agency',
      newRefContact: 'Email or phone number for verification',
      printCertColTitle: 'Certificate',
      printCertColNumber: 'Certificate No.',
      printCertColIssuer: 'Issuing Authority',
      printCertColExpiry: 'Expiry Date',
    },
    galleryModal: {
      badge: '9 READY-MADE MARITIME CV TEMPLATES',
      title: 'Preview Sample CVs & Pick the Best Fit Before Editing',
      previewHeaderBadge: '👁 LIVE A4 SAMPLE PREVIEW • CUSTOMIZE SECTIONS BEFORE APPLYING',
      galleryHeaderBadge: '9 MARITIME CV SAMPLE TEMPLATES',
      galleryHeaderTitle: 'Preview Full Sample CVs & Choose the Right Profile Before Editing',
      backToGalleryShortBtn: '← All 9 Samples',
      guideBannerTitle: '💡 Pick the template that best fits the info you currently have',
      guideBannerSub:
        'Click "👁 Preview Sample & Customize" on any profile to inspect the full A4 sheet, toggle off sections you do not have yet (such as Sea Service, Passport, References), and apply it straight to your CV.',
      suitablePrefix: 'Best for: {text}',
      previewAndCustomizeBtn: '👁 Preview Sample & Customize Sections',
      quickUseBtn: '⚡ Apply Quickly',
      createNewShortBtn: '+ Create New',
      designOnlyPrompt:
        '🎨 Only want to switch Layout / Color of your current CV (keeping all written text)?',
      collapseShort: '▴ Collapse',
      expandShort: '▾ Expand',
      section1Heading: '1. Instant Layout & Color Switch (Keeps all your written content)',
      primaryColorLabel: 'Accent Color:',
      section2Heading:
        '2. 9 Role-Based Maritime CV Templates (Auto-fill & inline edit on A4 sheet)',
      useAndAutoFillBtn: '⚡ Use Template & Auto-Fill My Info',
      createNewCvBtn: '+ Create as New CV Version',
      previewConfigHint:
        'Check or uncheck sections you do not have below — the live A4 preview updates immediately before applying.',
      sampleDataPill: '📄 Standard Sample Data',
      mergeMyInfoPill: '👤 Preview with My Info',
      layoutMiniLabel: 'Layout:',
      colorMiniLabel: 'Color:',
      headingLangMiniLabel: 'Headings:',
      langNativeShort: 'VN',
      langEnShort: 'English',
      langBilingualShort: 'Intl',
      check1Title: '1. Major CV Sections (tap to remove unused sections or enable extra blocks):',
      extraSectionOnPrefix: '✓ Added: ',
      extraSectionOffPrefix: '+ Add: ',
      check2Title:
        '2. Optional Personal Details (uncheck if you do not have Seaman Book / Passport / CoC yet):',
      skeletonModeLabel: 'Template Starter Content:',
      keepSampleContentBtn: '📋 Keep sample content (quick to edit)',
      emptySkeletonBtn: '📝 Empty skeleton (no sample ships or certs)',
      previewDeskPrefix: '👁 LIVE A4 SAMPLE PREVIEW — ',
      previewDeskMyInfo: 'Previewing with your personal details',
      previewDeskSampleData: 'Sample Profile ({name})',
      footerViewOtherSamplesBtn: '← Other Samples',
      footerCreateNewCvBtn: '➕ Save as New CV',
      footerCommitApplyBtn: '✅ Apply This Sample to My CV',
    },
    importModal: {
      badge: 'SMART CV AUTO-FILL • AUTOMATIC EXTRACTION',
      title: 'Upload a CV File or Paste Profile Text to Auto-Fill',
      mobilePasteHint:
        'On mobile devices, paste your CV text or chat summary into the box below to extract and auto-fill your CV.',
      scannedFileHint:
        'Received "{name}", but it appears to be a scanned image without selectable text. Please copy/paste the text below for instant auto-fill.',
      fileReadSuccessHint:
        '✓ Loaded text from "{name}". Click "Analyze & Auto-Fill CV" to populate your CV sheet!',
      section1Title: '1. Upload an Existing CV / Backup File from Device',
      section1Helper:
        'Supports text-based CV files (.txt, CrewLink .json backups, .html, .md, .csv, text .doc/.pdf).',
      changeFileBtn: 'Change File ({name})',
      chooseFileBtn: 'Choose CV File',
      vaultSyncedLine:
        'Synced {certs} STCW certificate(s) & {trips} sea contract(s) from Offline Vault to CV',
      pullFromVaultBtn: '🛡 Quick-Load from STCW Vault ({certs} certs)',
      section2Title: '2. Or Paste Personal Details / Old CV / Chat Resume',
      section2Helper:
        'Automatically detects Full Name, Phone, Email, Rank, Seaman Book, Expected Wage, STCW Certificates, Education & Sea Service.',
      trySampleLabel: 'Try quickly with a sample maritime profile:',
      pastePlaceholder:
        'Paste your maritime profile here (Name, Phone, Email, Rank, Seaman Book, STCW certs, vessels served...)',
      parsedSuccessTitle: '✓ Auto-filled {count} information group(s) into your CV!',
      parsedEmptyTitle:
        'No structured fields detected — add Full Name, Phone, Rank, or try one of the sample profiles above.',
      analyzeAndFillBtn: '✨ Analyze & Auto-Fill CV',
      viewCvNowBtn: 'View CV Sheet →',
      closeBtn: 'Close',
    },
    network: {
      serverErrorFallback: 'Server connection error',
    },
  },

  zh: {
    quickStrip: {
      activePrimaryCv: '📄 当前默认应聘简历：{title}',
      savedCvsCount: '已保存 {count} 份简历',
      autoFillTemplatesBtn: '📥 智能填充 / 简历模板',
      editPreviewCvBtn: '✏ 编辑与预览简历',
      viewSampleProfilesBtn: '👁 查看简历范本',
    },
    jobDetailCv: {
      attachHeader: '📄 选择附带简历（已保存 {count} 份）',
      hidePreviewBtn: '收起预览',
      previewCvBtn: '👁 预览简历',
      editCvBtn: '✏ 编辑简历',
      openTopCvTemplatesBtn: '🎨 打开海事简历模板',
      previewMatchingSampleBtn: '👁 预览匹配简历范本',
    },
    talentsCv: {
      createEditCvBtn: '📄 创建与编辑简历',
    },
    employerExtra: {
      defaultCompanyName: '东海海运股份公司',
      workCountryLabel: '工作国家 / 登船港国家（面向多国籍开放）',
      crewNationalityPolicyLabel: '船员国籍招聘政策',
      atsBioPrefix: '个人简介：{bio}',
      atsCoverNotePrefix: '应聘留言：“{note}”',
      atsAttachedCvPrefix: '📄 附带简历：{title}',
      viewCandidateCvBtn: '👁 查看候选人简历',
      candidateCvFallbackTitle: '候选人简历',
      closeModalBtn: '✕ 关闭',
    },
    studio: {
      tabCvStudio: '✏ 在线海事简历制作',
      tabMyCvs: '🗂 已保存简历 ({count})',
      tabOfflineVault: '🛡 离线 STCW 证照库 ({count})',
      goApplyOnBoardBtn: '⚓ 前往招聘大厅投递 →',
      openCvTitleLabel: '当前简历名称：',
      cvTitlePlaceholder: '输入简历名称以便管理...',
      smartImportBtn: '📥 上传 / 粘贴智能填充',
      chooseTemplateBtn: '🎨 选择海事简历模板',
      viewSamplesAndChooseBtn: '👁 预览范本与选择模板',
      addRemoveSectionsBtn: '🧩 增减模块 ({count})',
      backToEditBtn: '✏ 返回编辑模式',
      previewCvBtn: '👁 预览简历',
      savingBtn: '保存中...',
      saveCvBtn: '💾 保存简历',
      switchCvLabel: '切换简历：',
      layoutLabel: '版式：',
      colorLabel: '配色：',
      cvHeadingLangLabel: '简历标题语言：',
      docLangNative: '中文',
      docLangEn: 'English',
      docLangBilingual: '中英双语',
      setPrimaryBtn: '⭐ 设为默认主简历',
      isPrimaryBadge: '⭐ 当前默认主简历',
      printExportPdfBtn: '🖨 打印 / 导出 PDF',
      downloadJsonBtn: '⬇ 导出 JSON 备份',
      structurePanelTitle: '🧩 增减简历模块与个人信息（隐藏暂无项目 • 添加自定义模块）',
      collapseBtn: '收起 ▴',
      structureSub1: '1. 简历核心模块（点击隐藏暂无项或恢复显示）：',
      addExtraSectionChip: '+ 添加模块：{label}',
      structureSub2: '2. 顶部个人信息（如暂无护照、海员证、适任证可取消勾选）：',
      extraInfoDefaultLabel: '补充信息',
      addCustomPersonalFieldBtn: '+ 自定义个人字段',
      structureSub3: '3. 一键清空模板示例数据，从零开始填写：',
      clearSampleTripsBtn: '🧹 清空 {count} 条示例船历',
      clearSampleCertsBtn: '🧹 清空 {count} 项示例证书',
      clearSampleRefsBtn: '🧹 清空示例证明人',
      hiddenSectionsLabel: '已隐藏模块（点击恢复显示）：',
      hiddenItemsLabel: '已隐藏项（点击恢复到简历）：',
      restoreSectionChip: '+ 显示 {section}',
      restoreSectionItemChip: '+ 显示模块：{section}',
      restorePersonalFieldChip: '+ 显示 {field}',
      previewTip:
        '👁 当前为纯净预览模式（与船东/派遣公司所见一致，已隐藏或空白项目自动收整）。点击“🖨 打印 / 导出 PDF”打印 A4，或点击“✏ 返回编辑模式”继续修改。',
      editorTip:
        '💡 在线编辑提示：直接点击下方 A4 简历上的任意文字即可原地修改。点击“🧩 增减模块”（或纸面 ✕ 按钮）自定义内容，或点击“👁 预览范本与选择模板”查看全部 9 套范本。',
      managerBadge: '我的海事简历库 • CREWLINK STUDIO',
      managerTitle: '您已保存 {count} 份可立即投递给船东的海事简历',
      managerSub:
        '可分别制作远洋散货/集装箱、油化船及近海航线专用简历。将 1 份设为默认主简历后，一键投递时将自动附带。',
      createNewFromTemplateBtn: '+ 从模板新建简历',
      createWithAutoFillBtn: '📥 智能解析新建简历',
      publishingBtn: '发布中...',
      publishPrimaryCvBtn: '⚡ 将主简历发布至待命船员库',
      primaryRibbonTag: '⭐ 默认主简历',
      savedCvMetaLine: '{trips} 段海上资历 • {certs} 项 STCW 证书 • 期望月薪：{salary}',
      updatedPrefix: '更新于：{date}',
      editBtn: '✏ 编辑',
      previewBtn: '👁 预览',
      setPrimaryShortBtn: '⭐ 设为主简历',
      duplicateBtn: '📋 复制',
      deleteBtn: '🗑 删除',
      pushVaultToCvBtn: '📄 同步至当前简历',
      noticePublishedTalent: '✓ 已将主简历“{title}”发布至待命船员库！',
      noticeSavedServer: '✓ 已将简历“{title}”保存至云端并实时更新全站 STCW 匹配度！',
      noticeSavedOffline: '✓ 已安全离线保存简历“{title}”并同步全站职位匹配度！',
      noticePrintWebOnly: '简历预览已就绪！请在浏览器网页版中使用 A4 PDF 直接打印功能。',
      noticePrintOpened: '✓ 已打开 A4 纯净打印视图 — 在打印对话框中选择“另存为 PDF”即可！',
      noticeHtmlDownloaded: '✓ 已下载标准 A4 简历文件 (.html)，可直接查看或打印为 PDF！',
      noticeJsonWebOnly: 'JSON 备份下载功能支持在网页浏览器中使用。',
      noticeJsonDownloaded: '✓ 已下载简历备份 (.json)，随时可在“智能填充”中导入恢复！',
      noticeSetPrimary: '✓ 已将“{title}”设为默认主简历。',
      noticeDuplicated: '✓ 已复制为新简历“{title}”。',
      noticePushedFromVault: '✓ 已将证照库中的 {certs} 项 STCW 证书与 {trips} 段船历同步至当前简历！',
      noticeParsedRaw: '✓ 已自动解析并填充 {count} 组信息到简历！您可直接微调或点击保存。',
      noticePulledFromVault: '✓ 已将离线证照库中的 STCW 证书与海上资历导入当前简历！',
      noticeAppliedPreset: '✓ 已将您定制的范本“{title}”导入当前简历！',
      noticeCreatedFromPreset: '✓ 已按所选预览范本创建新简历“{title}”！',
      noticeAddedPersonalField: '✓ 已将字段“{label}”添加至简历个人信息区。',
      noticeAddedCustomSection: '✓ 已将自定义模块“{title}”添加至简历底部。',
      noticeClearedSampleTrips: '✓ 已清空示例船历 — 您可自行新增或隐藏此模块。',
      noticeClearedSampleCerts: '✓ 已清空示例证书列表。',
      noticeClearedSampleRefs: '✓ 已清空示例证明人模块。',
    },
    canvas: {
      addBtn: '+ 添加',
      hideBtn: '隐藏',
      clearSampleBtn: '🧹 清空示例',
      removeSectionBtn: '✕ 移除此模块',
      emptySectionGuideText: '此模块暂无内容 — 点击“+ 添加”录入，或点击“✕ 移除此模块”隐藏。',
      addNewRowBtn: '+ 添加新条目',
      removeThisSectionBtn: '✕ 移除此模块',
      phoneLabel: '联系电话',
      emailLabel: '电子邮箱',
      dobLabel: '出生日期',
      addressLabel: '常驻地址',
      addressPlaceholder: '越南海防',
      seamanBookLabel: '海员证号',
      seamanBookPlaceholder: '输入海员证号',
      passportLabel: '护照号码',
      passportPlaceholder: '输入护照号（选填）',
      expectedSalaryLabel: '期望月薪',
      expectedSalaryPlaceholder: '如：$6,800/月',
      availabilityLabel: '可登船时间',
      availabilityPlaceholder: '如：2027-01-05 起可登船',
      customFieldLabelPlaceholder: '字段名称（如：身份证号）',
      customFieldValuePlaceholder: '输入内容...',
      collapsePersonalAddBtn: '▴ 收起新增字段',
      expandPersonalAddBtn: '+ 添加个人信息字段',
      restoreFieldPill: '+ 显示 {field}',
      personalPresetHeading: '点击向简历添加个人信息字段：',
      defaultCustomFieldLabel: '补充信息',
      addCustomFieldChip: '+ 自定义字段',
      fullNamePlaceholder: '船员姓名',
      targetPositionPlaceholder: '应聘职务',
      certGradePlaceholder: '适任证书等级 (CoC/CoP)',
      summaryPlaceholder: '点击输入您的职业目标与海上工作经验概述...',
      vesselOrCompanyPlaceholder: '船名 / 船东公司',
      periodPlaceholder: '在船时间',
      roleTitlePlaceholder: '担任职务',
      vesselSpecsPlaceholder: '船型 • 载重吨 DWT • 主机功率',
      achievementsPlaceholder: '输入主要职责、航线及 PSC / 安全检查业绩...',
      certTitlePlaceholder: '证书名称',
      certIssuerPlaceholder: '发证机关',
      certNumberPlaceholder: '证书编号',
      schoolNamePlaceholder: '海事院校 / 培训中心名称',
      schoolPeriodPlaceholder: '就读时间',
      majorTitlePlaceholder: '所学专业',
      eduDetailsPlaceholder: '学历或专业培训说明...',
      skillCategoryPlaceholder: '技能分类',
      skillDetailsPlaceholder: '输入专业技能、主机型号、软件或外语能力...',
      refNamePlaceholder: '证明人 / 船长姓名',
      refRoleCompanyPlaceholder: '职务与所属船东公司',
      refContactPlaceholder: '核验邮箱或联系电话',
      customSectionTitlePlaceholder: '自定义模块标题',
      addRowShortBtn: '+ 添加条目',
      deleteSectionBtn: '🗑 删除模块',
      emptyCustomSectionText: '该模块暂无条目 — 点击“+ 添加条目”录入，或点击“🗑 删除模块”。',
      customItemTitlePlaceholder: '条目标题',
      customItemSubtitlePlaceholder: '机构 / 副标题',
      customItemDescPlaceholder: '输入详细说明...',
      newCustomItemTitle: '新条目标题（点击编辑）',
      newCustomItemSubtitle: '所属单位 / 简注',
      newCustomItemPeriod: '时间',
      newCustomItemDesc: '输入详细描述...',
      bottomAddSectionHeading: '➕ 向简历添加模块（恢复已隐藏模块或新增自定义模块）：',
      reenableSectionChip: '+ 恢复：{section}',
      newExpVessel: 'MV 新船舶 / 船东公司',
      newExpPeriod: '2026/01 - 至今（8个月）',
      newExpAchievements: '输入您的核心职责、运营航线及 PSC / ISM 安全迎检表现...',
      newCertTitle: '新增 STCW 专业证书',
      newCertIssuer: '海事局 / 船员培训中心',
      newEduSchool: '海事大学 / 船员培训学院',
      newEduMajor: '航海技术 / 轮机工程专业',
      newEduDetails: '填写毕业证书或 STCW 专项培训情况...',
      newSkillCategory: '新增技能项',
      newSkillContent: '填写船舶设备、主机型号、软件系统或海事英语能力...',
      newRefName: '证明人 / 上任船长姓名',
      newRefRole: '职务与船东 / 船员管理公司',
      newRefContact: '核验联系邮箱或电话',
      printCertColTitle: '证书名称',
      printCertColNumber: '证书编号',
      printCertColIssuer: '签发机构',
      printCertColExpiry: '有效期至',
    },
    galleryModal: {
      badge: '9 套海事专业简历范本库',
      title: '先预览完整范本并筛选适合您的模块，再开始编辑',
      previewHeaderBadge: '👁 在线预览 A4 范本 • 导入前自由勾选所需模块',
      galleryHeaderBadge: '9 套海事专业简历范本库',
      galleryHeaderTitle: '先预览完整范本并挑选最匹配您背景的简历模板',
      backToGalleryShortBtn: '← 全部 9 套范本',
      guideBannerTitle: '💡 根据您目前的资历挑选最合适的简历范本',
      guideBannerSub:
        '点击任意范本上的“👁 预览范本与自定义模块”，查看完整 A4 样式并关闭暂无项（如船历、护照、证明人等）后再一键导入您的简历。',
      suitablePrefix: '适用人群：{text}',
      previewAndCustomizeBtn: '👁 预览范本与自定义模块',
      quickUseBtn: '⚡ 快速套用',
      createNewShortBtn: '+ 新建版本',
      designOnlyPrompt: '🎨 只想快速更换当前简历的版式 / 配色（完整保留已有文字）？',
      collapseShort: '▴ 收起',
      expandShort: '▾ 展开',
      section1Heading: '1. 快速切换版式与主色调（完整保留当前已填写内容）',
      primaryColorLabel: '主题颜色：',
      section2Heading: '2. 9 套按职务定制的海事简历范本',
      useAndAutoFillBtn: '⚡ 使用该模板并自动填充我的信息',
      createNewCvBtn: '+ 新建为独立简历版本',
      previewConfigHint: '勾选或取消下方模块 — A4 预览图会实时刷新，确认无误后再导入。',
      sampleDataPill: '📄 标准示范数据',
      mergeMyInfoPill: '👤 预览我的个人信息',
      layoutMiniLabel: '版式：',
      colorMiniLabel: '配色：',
      headingLangMiniLabel: '标题：',
      langNativeShort: '中文',
      langEnShort: 'English',
      langBilingualShort: '双语',
      check1Title: '1. 简历核心模块（点击移除暂无模块或启用额外模块）：',
      extraSectionOnPrefix: '✓ 已添加：',
      extraSectionOffPrefix: '+ 添加：',
      check2Title: '2. 可选个人信息（如暂无海员证 / 护照 / 适任证可取消勾选）：',
      skeletonModeLabel: '范本初始内容：',
      keepSampleContentBtn: '📋 保留范本参考内容（便于快速改写）',
      emptySkeletonBtn: '📝 仅取空白框架（不含示例船名与证书）',
      previewDeskPrefix: '👁 A4 简历范本实时预览 — ',
      previewDeskMyInfo: '正在预览您的个人信息',
      previewDeskSampleData: '标准示范简历 ({name})',
      footerViewOtherSamplesBtn: '← 查看其他范本',
      footerCreateNewCvBtn: '➕ 另存为新简历',
      footerCommitApplyBtn: '✅ 选用此范本并导入简历',
    },
    importModal: {
      badge: '智能简历解析 • 一键自动填充',
      title: '上传简历文件或粘贴个人资料，系统自动填充',
      mobilePasteHint: '移动端请直接将简历文本或聊天履历粘贴到下方文本框，即可自动提取填入简历。',
      scannedFileHint:
        '已读取“{name}”，但该文件为无文本层的扫描图片。请复制文字粘贴至下方即可立即自动填充。',
      fileReadSuccessHint: '✓ 已读取“{name}”内容，点击“解析并自动填入简历”即可生成！',
      section1Title: '1. 从本地设备上传已有简历 / 备份文件',
      section1Helper:
        '支持文本类文件（.txt、CrewLink .json 备份、.html、.md、.csv 及含文字层 .doc/.pdf）。',
      changeFileBtn: '更换文件 ({name})',
      chooseFileBtn: '选择本地简历文件',
      vaultSyncedLine: '已从离线证照库同步 {certs} 项 STCW 证书与 {trips} 段船历至简历',
      pullFromVaultBtn: '🛡 从 STCW 证照库一键导入 ({certs} 项证书)',
      section2Title: '2. 或直接粘贴个人简历 / 旧 CV / 聊天自我介绍',
      section2Helper:
        '自动识别姓名、电话、邮箱、职务、海员证号、期望月薪、STCW 证书、毕业院校与海上资历。',
      trySampleLabel: '使用海员样例文本快速体验：',
      pastePlaceholder:
        '将个人资料粘贴至此（如：姓名、电话、邮箱、职务、海员证号、STCW 证书、曾服务船舶...）',
      parsedSuccessTitle: '✓ 已成功自动填入 {count} 组简历信息！',
      parsedEmptyTitle: '未识别到明确字段 — 请补充姓名、电话、职务，或点击上方样例测试。',
      analyzeAndFillBtn: '✨ 智能解析并填入简历',
      viewCvNowBtn: '立即查看简历 →',
      closeBtn: '关闭',
    },
    network: {
      serverErrorFallback: '服务器连接异常',
    },
  },

  ja: {
    quickStrip: {
      activePrimaryCv: '📄 応募用メイン履歴書：{title}',
      savedCvsCount: '保存済み履歴書 {count} 件',
      autoFillTemplatesBtn: '📥 自動入力 / CVテンプレート',
      editPreviewCvBtn: '✏ 履歴書を編集＆プレビュー',
      viewSampleProfilesBtn: '👁 見本プロフ表示',
    },
    jobDetailCv: {
      attachHeader: '📄 添付する履歴書を選択（{count} 件保存済み）',
      hidePreviewBtn: 'プレビューを閉じる',
      previewCvBtn: '👁 CVプレビュー',
      editCvBtn: '✏ CVを編集',
      openTopCvTemplatesBtn: '🎨 CVテンプレートを開く',
      previewMatchingSampleBtn: '👁 適合見本をプレビュー',
    },
    talentsCv: {
      createEditCvBtn: '📄 履歴書を作成・編集',
    },
    employerExtra: {
      defaultCompanyName: 'ドンハイ海運株式会社',
      workCountryLabel: '勤務国・乗船国（多国籍クルー募集対応）',
      crewNationalityPolicyLabel: '船員国籍ポリシー',
      atsBioPrefix: '経歴サマリー：{bio}',
      atsCoverNotePrefix: '応募メッセージ：「{note}」',
      atsAttachedCvPrefix: '📄 添付履歴書：{title}',
      viewCandidateCvBtn: '👁 応募者の履歴書を表示',
      candidateCvFallbackTitle: '応募者履歴書',
      closeModalBtn: '✕ 閉じる',
    },
    studio: {
      tabCvStudio: '✏ 海事履歴書エディタ',
      tabMyCvs: '🗂 保存済みCV管理 ({count})',
      tabOfflineVault: '🛡 オフラインSTCW証書庫 ({count})',
      goApplyOnBoardBtn: '⚓ 求人ボードで応募する →',
      openCvTitleLabel: '編集中の履歴書タイトル：',
      cvTitlePlaceholder: '管理用の履歴書名を入力...',
      smartImportBtn: '📥 情報取込・自動入力',
      chooseTemplateBtn: '🎨 履歴書テンプレート選択',
      viewSamplesAndChooseBtn: '👁 見本表示・テンプレート選択',
      addRemoveSectionsBtn: '🧩 項目を追加/削除 ({count})',
      backToEditBtn: '✏ 編集に戻る',
      previewCvBtn: '👁 CVプレビュー',
      savingBtn: '保存中...',
      saveCvBtn: '💾 履歴書を保存',
      switchCvLabel: '履歴書切替：',
      layoutLabel: 'レイアウト：',
      colorLabel: 'テーマ色：',
      cvHeadingLangLabel: 'CV見出し言語：',
      docLangNative: '日本語',
      docLangEn: 'English',
      docLangBilingual: '日英併記',
      setPrimaryBtn: '⭐ メイン履歴書に設定',
      isPrimaryBadge: '⭐ メイン履歴書',
      printExportPdfBtn: '🖨 印刷 / PDF出力',
      downloadJsonBtn: '⬇ JSON保存',
      structurePanelTitle: '🧩 履歴書の項目・個人情報を追加または削除（不要な項目を非表示に）',
      collapseBtn: '閉じる ▴',
      structureSub1: '1. メイン項目（未保有の項目を非表示・再表示）：',
      addExtraSectionChip: '+ 項目追加：{label}',
      structureSub2: '2. ヘッダー個人情報（旅券・船員手帳・海技免状がない場合はオフ）：',
      extraInfoDefaultLabel: '補足情報',
      addCustomPersonalFieldBtn: '+ 任意の個人項目を追加',
      structureSub3: '3. テンプレートの例文を消去してゼロから入力：',
      clearSampleTripsBtn: '🧹 例文の乗船歴 {count} 件をクリア',
      clearSampleCertsBtn: '🧹 例文の証書 {count} 件をクリア',
      clearSampleRefsBtn: '🧹 例文の照会先をクリア',
      hiddenSectionsLabel: '非表示項目（タップして再表示）：',
      hiddenItemsLabel: '非表示中の項目（タップしてCVに再表示）：',
      restoreSectionChip: '+ {section} を表示',
      restoreSectionItemChip: '+ 項目を表示：{section}',
      restorePersonalFieldChip: '+ {field} を表示',
      previewTip:
        '👁 クリーンプレビュー表示中（船主・配乗会社へ提出される実物イメージ。非表示・空欄項目は自動で整頓）。「🖨 印刷 / PDF出力」でA4出力できます。',
      editorTip:
        '💡 編集のヒント：下のA4履歴書上の任意の行をタップして直接編集。「🧩 項目を追加/削除」で項目を調整、「👁 見本表示・テンプレート選択」で9種の見本を確認できます。',
      managerBadge: 'マイ海事履歴書管理 • CREWLINK STUDIO',
      managerTitle: '船主へすぐ提出できる履歴書を {count} 件保存中',
      managerSub:
        '外航バルク・タンカー・内航船など船種別に複数バージョンの履歴書を作成できます。1件をメイン履歴書に設定するとワンタップ応募時に自動添付されます。',
      createNewFromTemplateBtn: '+ テンプレートから新規作成',
      createWithAutoFillBtn: '📥 自動入力で新規作成',
      publishingBtn: '公開中...',
      publishPrimaryCvBtn: '⚡ メイン履歴書を船員プールへ公開',
      primaryRibbonTag: '⭐ メインCV',
      savedCvMetaLine: '乗船歴 {trips} 件 • STCW証書 {certs} 件 • 希望給与：{salary}',
      updatedPrefix: '更新日時：{date}',
      editBtn: '✏ 編集',
      previewBtn: '👁 プレビュー',
      setPrimaryShortBtn: '⭐ メイン設定',
      duplicateBtn: '📋 複製',
      deleteBtn: '🗑 削除',
      pushVaultToCvBtn: '📄 編集中のCVへ反映',
      noticePublishedTalent: '✓ メイン履歴書「{title}」を即乗船可能船員プールへ公開しました！',
      noticeSavedServer:
        '✓ 履歴書「{title}」をサーバーへ保存し、全求人のSTCW適合スコアを同期しました！',
      noticeSavedOffline:
        '✓ 履歴書「{title}」を端末へオフライン保存し、求人ボード適合度を更新しました！',
      noticePrintWebOnly:
        'プレビューの準備完了！直接A4 PDF印刷はWebブラウザ版でご利用いただけます。',
      noticePrintOpened:
        '✓ A4印刷用画面を開きました — 印刷ダイアログで「PDFに保存」を選択してください！',
      noticeHtmlDownloaded: '✓ A4履歴書ファイル (.html) をダウンロードしました！',
      noticeJsonWebOnly: 'JSONバックアップのダウンロードはWebブラウザ版に対応しています。',
      noticeJsonDownloaded:
        '✓ 履歴書バックアップ (.json) を保存しました — いつでも「自動入力」から復元できます！',
      noticeSetPrimary: '✓ 「{title}」を応募用メイン履歴書に設定しました。',
      noticeDuplicated: '✓ 「{title}」として履歴書を複製しました。',
      noticePushedFromVault:
        '✓ 証書庫から STCW証書 {certs} 件・乗船履歴 {trips} 件を現在のCVへ反映しました！',
      noticeParsedRaw:
        '✓ {count} 項目の情報を自動抽出してCVへ入力しました！直接微調整するか保存してください。',
      noticePulledFromVault: '✓ オフライン証書庫のSTCW証書と乗船履歴を現在のCVへ読み込みました！',
      noticeAppliedPreset: '✓ 選択した構成で見本「{title}」を履歴書へ反映しました！',
      noticeCreatedFromPreset: '✓ プレビュー構成で新規履歴書「{title}」を作成しました！',
      noticeAddedPersonalField: '✓ 個人情報に「{label}」項目を追加しました。',
      noticeAddedCustomSection: '✓ カスタム項目「{title}」をCV末尾へ追加しました。',
      noticeClearedSampleTrips: '✓ 例文の乗船歴をクリアしました — 新規追加または非表示にできます。',
      noticeClearedSampleCerts: '✓ 例文の証書一覧をクリアしました。',
      noticeClearedSampleRefs: '✓ 例文の照会先をクリアしました。',
    },
    canvas: {
      addBtn: '+ 追加',
      hideBtn: '非表示',
      clearSampleBtn: '🧹 例文クリア',
      removeSectionBtn: '✕ 項目を削除',
      emptySectionGuideText:
        'この項目はまだ空です — 「+ 追加」で入力するか、不要な場合は「✕ 項目を削除」を押してください。',
      addNewRowBtn: '+ 新しい行を追加',
      removeThisSectionBtn: '✕ この項目を削除',
      phoneLabel: '電話番号',
      emailLabel: 'メール',
      dobLabel: '生年月日',
      addressLabel: '居住地',
      addressPlaceholder: 'ベトナム・ハイフォン',
      seamanBookLabel: '船員手帳番号',
      seamanBookPlaceholder: '船員手帳番号を入力',
      passportLabel: '旅券番号',
      passportPlaceholder: 'パスポート番号（任意）',
      expectedSalaryLabel: '希望月給',
      expectedSalaryPlaceholder: '例：$6,800/月',
      availabilityLabel: '乗船可能時期',
      availabilityPlaceholder: '例：2027-01-05 より乗船可能',
      customFieldLabelPlaceholder: '項目名（例：身分証番号）',
      customFieldValuePlaceholder: '値を入力...',
      collapsePersonalAddBtn: '▴ 項目追加を閉じる',
      expandPersonalAddBtn: '+ 個人情報項目を追加',
      restoreFieldPill: '+ {field} を表示',
      personalPresetHeading: 'タップしてCVへ個人情報項目を追加：',
      defaultCustomFieldLabel: '補足情報',
      addCustomFieldChip: '+ 任意項目',
      fullNamePlaceholder: '船員氏名',
      targetPositionPlaceholder: '希望職位',
      certGradePlaceholder: '海技免状区分 (CoC/CoP)',
      summaryPlaceholder: 'タップして職務要約・乗船キャリアの概要を入力...',
      vesselOrCompanyPlaceholder: '船名 / 船主会社',
      periodPlaceholder: '乗船期間',
      roleTitlePlaceholder: '担当職位',
      vesselSpecsPlaceholder: '船種 • DWT • 主機出力 kW',
      achievementsPlaceholder: '主な担当業務・就航航路・PSC/安全検査の実績を入力...',
      certTitlePlaceholder: 'STCW証書名',
      certIssuerPlaceholder: '発行機関',
      certNumberPlaceholder: '証書番号',
      schoolNamePlaceholder: '海事大学・船員訓練機関名',
      schoolPeriodPlaceholder: '在籍期間',
      majorTitlePlaceholder: '専攻・課程',
      eduDetailsPlaceholder: '学位・訓練内容の詳細...',
      skillCategoryPlaceholder: 'スキル区分',
      skillDetailsPlaceholder: '専門スキル・主機型式・語学・システム経験を入力...',
      refNamePlaceholder: '照会先・船長氏名',
      refRoleCompanyPlaceholder: '役職・所属船主会社',
      refContactPlaceholder: '照会用メールまたは電話番号',
      customSectionTitlePlaceholder: 'カスタム見出し',
      addRowShortBtn: '+ 行を追加',
      deleteSectionBtn: '🗑 セクション削除',
      emptyCustomSectionText:
        'このセクションに内容がありません — 「+ 行を追加」または「🗑 セクション削除」を選択。',
      customItemTitlePlaceholder: '見出しタイトル',
      customItemSubtitlePlaceholder: '機関・補足',
      customItemDescPlaceholder: '詳細内容を入力...',
      newCustomItemTitle: '新規項目（タップして編集）',
      newCustomItemSubtitle: '所属・補足メモ',
      newCustomItemPeriod: '期間',
      newCustomItemDesc: '詳細説明を入力...',
      bottomAddSectionHeading:
        '➕ CVへセクションを追加（非表示セクションの再表示またはカスタム追加）：',
      reenableSectionChip: '+ 再表示：{section}',
      newExpVessel: 'MV 新規船舶 / 船主会社',
      newExpPeriod: '2026/01 - 現在（8ヶ月）',
      newExpAchievements: '主な業務内容、就航航路、PSC / ISM 安全管理の実績を入力してください...',
      newCertTitle: '新規 STCW 資格・免状',
      newCertIssuer: '海事局 / 船員訓練センター',
      newEduSchool: '海事大学 / 船員養成機関',
      newEduMajor: '航海科 / 機関科',
      newEduDetails: '卒業資格またはSTCW専門訓練の概要を入力...',
      newSkillCategory: '新しいスキル区分',
      newSkillContent: '専門技術・主機設備・ソフトまたは語学スキルを入力...',
      newRefName: '照会先・前任船長氏名',
      newRefRole: '役職・船主 / 配乗会社名',
      newRefContact: '確認用メールアドレスまたは電話番号',
      printCertColTitle: '資格・STCW証書',
      printCertColNumber: '証書番号',
      printCertColIssuer: '発行機関',
      printCertColExpiry: '有効期限',
    },
    galleryModal: {
      badge: '海事・国際標準 CV見本ギャラリー（9種）',
      title: '見本をプレビューして自分に合った構成を選んでから編集',
      previewHeaderBadge: '👁 A4見本プレビュー • 適用前に必要な項目を自由に選択',
      galleryHeaderBadge: '海事CV見本ギャラリー（9テンプレート）',
      galleryHeaderTitle: '編集前にA4見本をプレビューして最適な履歴書を選択',
      backToGalleryShortBtn: '← 9見本一覧へ',
      guideBannerTitle: '💡 現在の保有資格・経験に最も合う見本を選びましょう',
      guideBannerSub:
        '「👁 見本プレビュー＆項目調整」を押すとA4全体を確認でき、未取得の項目（乗船歴・パスポート・照会先など）をオフにしてから履歴書へ反映できます。',
      suitablePrefix: '対象：{text}',
      previewAndCustomizeBtn: '👁 見本プレビュー＆項目調整',
      quickUseBtn: '⚡ すぐ反映',
      createNewShortBtn: '+ 新規作成',
      designOnlyPrompt:
        '🎨 入力済みの文章は変えずに、今のCVのレイアウトと配色だけ変更しますか？',
      collapseShort: '▴ 閉じる',
      expandShort: '▾ 開く',
      section1Heading: '1. レイアウト＆配色を即時変更（入力済み内容はそのまま保持）',
      primaryColorLabel: 'テーマカラー：',
      section2Heading: '2. 職位別 9種の海事CV見本',
      useAndAutoFillBtn: '⚡ テンプレート適用＆自動入力',
      createNewCvBtn: '+ 新規履歴書として作成',
      previewConfigHint:
        '下のチェックを切り替えると、適用前にA4プレビューがリアルタイムで更新されます。',
      sampleDataPill: '📄 標準サンプルデータ',
      mergeMyInfoPill: '👤 自分の情報でプレビュー',
      layoutMiniLabel: '構成：',
      colorMiniLabel: '色：',
      headingLangMiniLabel: '見出し：',
      langNativeShort: '日本語',
      langEnShort: 'English',
      langBilingualShort: '併記',
      check1Title: '1. CV主要セクション（不要な項目をオフまたは追加項目をオン）：',
      extraSectionOnPrefix: '✓ 追加済：',
      extraSectionOffPrefix: '+ 追加：',
      check2Title: '2. 任意の個人情報（船員手帳・旅券・海技免状がない場合はオフ）：',
      skeletonModeLabel: '初期テンプレート本文：',
      keepSampleContentBtn: '📋 サンプル例文を残す（編集しやすい）',
      emptySkeletonBtn: '📝 空の枠組みを使う（例文の船名・証書なし）',
      previewDeskPrefix: '👁 A4見本ライブプレビュー — ',
      previewDeskMyInfo: 'あなたの個人情報を反映中',
      previewDeskSampleData: '標準サンプル（{name}）',
      footerViewOtherSamplesBtn: '← 他の見本を見る',
      footerCreateNewCvBtn: '➕ 新規CVとして保存',
      footerCommitApplyBtn: '✅ この見本を自分のCVに適用',
    },
    importModal: {
      badge: 'スマートCV自動入力 • 情報自動抽出',
      title: 'CVファイルをアップロードまたはテキスト貼付で自動入力',
      mobilePasteHint:
        'モバイル環境では下の入力欄へ履歴書テキストやメッセージを貼り付けると自動で抽出・入力されます。',
      scannedFileHint:
        '「{name}」を読み込みましたが、テキスト層のないスキャン画像ファイルです。下の欄へ本文を貼り付けてご利用ください。',
      fileReadSuccessHint:
        '✓ 「{name}」の本文を読み込みました。「解析してCVへ自動入力」を押してください！',
      section1Title: '1. 端末から既存のCV / バックアップファイルを選択',
      section1Helper:
        'テキスト形式（.txt、CrewLink .json バックアップ、.html、.md、.csv、テキスト入り .doc/.pdf）に対応。',
      changeFileBtn: 'ファイルを変更 ({name})',
      chooseFileBtn: '端末からCVファイルを選択',
      vaultSyncedLine: 'オフライン証書庫から STCW証書 {certs} 件・乗船歴 {trips} 件をCVへ同期しました',
      pullFromVaultBtn: '🛡 STCW証書庫から一括取込 ({certs} 件)',
      section2Title: '2. または経歴テキスト / 旧履歴書 / チャット紹介文を貼り付け',
      section2Helper:
        '氏名・電話・メール・職位・船員手帳番号・希望給与・STCW証書・学歴・乗船履歴を自動認識して履歴書へ反映します。',
      trySampleLabel: 'サンプル経歴ですぐ試す：',
      pastePlaceholder:
        'ここにプロフィール情報を貼り付けてください（氏名、電話、メール、職位、船員手帳、STCW証書、乗船船名など）',
      parsedSuccessTitle: '✓ {count} 項目の情報をCVへ自動入力しました！',
      parsedEmptyTitle:
        '抽出可能な情報が見つかりませんでした — 氏名・電話・職位を追記するかサンプルをお試しください。',
      analyzeAndFillBtn: '✨ 解析してCVへ自動入力',
      viewCvNowBtn: 'CVシートを見る →',
      closeBtn: '閉じる',
    },
    network: {
      serverErrorFallback: 'サーバー接続エラーが発生しました',
    },
  },

  ko: {
    quickStrip: {
      activePrimaryCv: '📄 기본 지원용 대표 이력서: {title}',
      savedCvsCount: '저장된 이력서 {count}건',
      autoFillTemplatesBtn: '📥 자동 입력 / CV 템플릿',
      editPreviewCvBtn: '✏ 이력서 편집 및 미리보기',
      viewSampleProfilesBtn: '👁 샘플 프로필 보기',
    },
    jobDetailCv: {
      attachHeader: '📄 첨부할 이력서 선택 ({count}건 저장됨)',
      hidePreviewBtn: '미리보기 숨기기',
      previewCvBtn: '👁 CV 미리보기',
      editCvBtn: '✏ CV 편집',
      openTopCvTemplatesBtn: '🎨 해사 CV 템플릿 열기',
      previewMatchingSampleBtn: '👁 맞춤 샘플 미리보기',
    },
    talentsCv: {
      createEditCvBtn: '📄 이력서 작성 및 편집',
    },
    employerExtra: {
      defaultCompanyName: '동해해운 주식회사',
      workCountryLabel: '근무 국가 / 승선항 국가 (다국적 채용)',
      crewNationalityPolicyLabel: '선원 국적 채용 정책',
      atsBioPrefix: '프로필 요약: {bio}',
      atsCoverNotePrefix: '지원 메시지: "{note}"',
      atsAttachedCvPrefix: '📄 첨부 이력서: {title}',
      viewCandidateCvBtn: '👁 지원자 이력서 보기',
      candidateCvFallbackTitle: '지원자 이력서',
      closeModalBtn: '✕ 닫기',
    },
    studio: {
      tabCvStudio: '✏ 해사 이력서 스튜디오',
      tabMyCvs: '🗂 저장된 이력서 관리 ({count})',
      tabOfflineVault: '🛡 오프라인 STCW 증서함 ({count})',
      goApplyOnBoardBtn: '⚓ 채용 보드에서 지원하기 →',
      openCvTitleLabel: '현재 편집 중인 이력서 이름:',
      cvTitlePlaceholder: '관리할 이력서 제목을 입력하세요...',
      smartImportBtn: '📥 정보 가져오기 / 자동 입력',
      chooseTemplateBtn: '🎨 이력서 템플릿 선택',
      viewSamplesAndChooseBtn: '👁 샘플 보기 및 템플릿 선택',
      addRemoveSectionsBtn: '🧩 항목 추가 / 제거 ({count})',
      backToEditBtn: '✏ 편집 모드로 돌아가기',
      previewCvBtn: '👁 CV 미리보기',
      savingBtn: '저장 중...',
      saveCvBtn: '💾 이력서 저장',
      switchCvLabel: '이력서 전환:',
      layoutLabel: '레이아웃:',
      colorLabel: '테마 색상:',
      cvHeadingLangLabel: '이력서 제목 언어:',
      docLangNative: '한국어',
      docLangEn: 'English',
      docLangBilingual: '한영 병기',
      setPrimaryBtn: '⭐ 대표 이력서로 지정',
      isPrimaryBadge: '⭐ 현재 대표 이력서',
      printExportPdfBtn: '🖨 인쇄 / PDF 내보내기',
      downloadJsonBtn: '⬇ JSON 백업',
      structurePanelTitle: '🧩 이력서 항목 및 인적사항 추가/제거 (없는 항목 숨기기 • 맞춤 항목 추가)',
      collapseBtn: '접기 ▴',
      structureSub1: '1. 이력서 주요 섹션 (클릭하여 숨기거나 다시 표시):',
      addExtraSectionChip: '+ 섹션 추가: {label}',
      structureSub2: '2. 상단 인적사항 (여권·선원수첩·면허가 없으면 선택 해제):',
      extraInfoDefaultLabel: '추가 정보',
      addCustomPersonalFieldBtn: '+ 맞춤 인적 항목 추가',
      structureSub3: '3. 처음부터 작성하려면 템플릿 예시 데이터를 빠르게 비우세요:',
      clearSampleTripsBtn: '🧹 예시 승선 경력 {count}건 비우기',
      clearSampleCertsBtn: '🧹 예시 증서 {count}건 비우기',
      clearSampleRefsBtn: '🧹 예시 추천인 비우기',
      hiddenSectionsLabel: '숨겨진 섹션 (클릭하여 다시 표시):',
      hiddenItemsLabel: '숨김 처리됨 (클릭하여 CV에 다시 표시):',
      restoreSectionChip: '+ {section} 표시',
      restoreSectionItemChip: '+ 섹션 표시: {section}',
      restorePersonalFieldChip: '+ {field} 표시',
      previewTip:
        '👁 깔끔한 미리보기 모드입니다 (숨긴 항목과 빈 항목은 자동으로 정리됨). "🖨 인쇄 / PDF 내보내기"로 A4 출력하거나 "✏ 편집 모드로 돌아가기"를 누르세요.',
      editorTip:
        '💡 편집 팁: 아래 A4 이력서 텍스트를 직접 클릭해 수정하세요. "🧩 항목 추가 / 제거"(또는 시트 위 ✕ 버튼)로 항목을 조절하고 "👁 샘플 보기 및 템플릿 선택"에서 9종 샘플을 미리 볼 수 있습니다.',
      managerBadge: '내 해사 이력서 관리 • CREWLINK STUDIO',
      managerTitle: '선주사에 바로 제출할 수 있는 이력서 {count}건이 저장되어 있습니다',
      managerSub:
        '외항 벌크선, 탱커, 연안선 등 선종별로 여러 버전의 이력서를 보관할 수 있습니다. 1건을 대표 이력서로 지정하면 원터치 지원 시 자동 첨부됩니다.',
      createNewFromTemplateBtn: '+ 템플릿으로 새 이력서 만들기',
      createWithAutoFillBtn: '📥 자동 입력으로 새 이력서 만들기',
      publishingBtn: '등록 중...',
      publishPrimaryCvBtn: '⚡ 대표 이력서를 인재풀에 등록',
      primaryRibbonTag: '⭐ 대표 CV',
      savedCvMetaLine: '승선 경력 {trips}건 • STCW 증서 {certs}건 • 희망 급여: {salary}',
      updatedPrefix: '업데이트: {date}',
      editBtn: '✏ 편집',
      previewBtn: '👁 미리보기',
      setPrimaryShortBtn: '⭐ 대표 지정',
      duplicateBtn: '📋 복제',
      deleteBtn: '🗑 삭제',
      pushVaultToCvBtn: '📄 열린 이력서로 동기화',
      noticePublishedTalent: '✓ 대표 이력서 "{title}"을(를) 즉시 승선 인재풀에 등록했습니다!',
      noticeSavedServer:
        '✓ 이력서 "{title}"을(를) 서버에 저장하고 전체 채용 공고 STCW 매칭 점수를 동기화했습니다!',
      noticeSavedOffline:
        '✓ 이력서 "{title}"을(를) 기기에 오프라인 안전 저장하고 채용 보드 매칭에 반영했습니다!',
      noticePrintWebOnly:
        '이력서 미리보기가 준비되었습니다! 직접 A4 PDF 인쇄는 웹 브라우저에서 지원됩니다.',
      noticePrintOpened:
        '✓ A4 인쇄 창을 열었습니다 — 인쇄 대화상자에서 "PDF로 저장"을 선택하세요!',
      noticeHtmlDownloaded: '✓ A4 이력서 파일(.html)을 다운로드했습니다!',
      noticeJsonWebOnly: 'JSON 백업 다운로드는 웹 브라우저에서 지원됩니다.',
      noticeJsonDownloaded:
        '✓ 이력서 백업(.json)을 다운로드했습니다 — 언제든 자동 입력 메뉴에서 복원할 수 있습니다!',
      noticeSetPrimary: '✓ "{title}"을(를) 선주사 지원용 대표 이력서로 설정했습니다.',
      noticeDuplicated: '✓ "{title}"(으)로 이력서를 복제했습니다.',
      noticePushedFromVault:
        '✓ 증서함의 STCW 증서 {certs}건과 승선 경력 {trips}건을 현재 이력서로 동기화했습니다!',
      noticeParsedRaw:
        '✓ {count}개 항목을 자동 추출하여 이력서에 입력했습니다! 직접 수정하거나 저장하세요.',
      noticePulledFromVault: '✓ 오프라인 증서함의 STCW 증서와 승선 경력을 현재 이력서로 불러왔습니다!',
      noticeAppliedPreset: '✓ 선택한 항목 구성으로 "{title}" 샘플을 이력서에 적용했습니다!',
      noticeCreatedFromPreset: '✓ 미리보기 구성대로 새 이력서 "{title}"을(를) 생성했습니다!',
      noticeAddedPersonalField: '✓ 인적사항에 "{label}" 항목을 추가했습니다.',
      noticeAddedCustomSection: '✓ 맞춤 섹션 "{title}"을(를) 이력서 하단에 추가했습니다.',
      noticeClearedSampleTrips: '✓ 예시 승선 경력을 비웠습니다 — 직접 추가하거나 섹션을 숨기세요.',
      noticeClearedSampleCerts: '✓ 예시 증서 목록을 비웠습니다.',
      noticeClearedSampleRefs: '✓ 예시 추천인 항목을 비웠습니다.',
    },
    canvas: {
      addBtn: '+ 추가',
      hideBtn: '숨김',
      clearSampleBtn: '🧹 예시 비우기',
      removeSectionBtn: '✕ 섹션 제거',
      emptySectionGuideText:
        '아직 이 섹션에 내용이 없습니다 — "+ 추가"로 입력하거나 해당 사항이 없으면 "✕ 섹션 제거"를 누르세요.',
      addNewRowBtn: '+ 새 항목 추가',
      removeThisSectionBtn: '✕ 이 섹션 제거',
      phoneLabel: '연락처',
      emailLabel: '이메일',
      dobLabel: '생년월일',
      addressLabel: '거주지',
      addressPlaceholder: '베트남 하이퐁',
      seamanBookLabel: '선원수첩 번호',
      seamanBookPlaceholder: '선원수첩 번호 입력',
      passportLabel: '여권 번호',
      passportPlaceholder: '여권 번호 (선택)',
      expectedSalaryLabel: '희망 급여',
      expectedSalaryPlaceholder: '예: $6,800/월',
      availabilityLabel: '승선 가능일',
      availabilityPlaceholder: '예: 2027-01-05부터 승선 가능',
      customFieldLabelPlaceholder: '항목명 (예: 신분증 번호)',
      customFieldValuePlaceholder: '내용 입력...',
      collapsePersonalAddBtn: '▴ 항목 추가 닫기',
      expandPersonalAddBtn: '+ 인적사항 항목 추가',
      restoreFieldPill: '+ {field} 표시',
      personalPresetHeading: '클릭하여 CV에 인적사항 항목을 추가하세요:',
      defaultCustomFieldLabel: '추가 정보',
      addCustomFieldChip: '+ 맞춤 항목',
      fullNamePlaceholder: '선원 성명',
      targetPositionPlaceholder: '희망 직책',
      certGradePlaceholder: '해기사 면허 등급 (CoC/CoP)',
      summaryPlaceholder: '클릭하여 경력 목표 및 해사 승선 경력 요약을 입력하세요...',
      vesselOrCompanyPlaceholder: '선박명 / 선사',
      periodPlaceholder: '승선 기간',
      roleTitlePlaceholder: '담당 직책',
      vesselSpecsPlaceholder: '선종 • DWT • 주기관 출력 kW',
      achievementsPlaceholder: '주요 직무, 운항 항로 및 PSC/안전 수검 성과를 입력하세요...',
      certTitlePlaceholder: 'STCW 증서명',
      certIssuerPlaceholder: '발급 기관',
      certNumberPlaceholder: '증서 번호',
      schoolNamePlaceholder: '해양대학 / 해사 교육기관',
      schoolPeriodPlaceholder: '재학 기간',
      majorTitlePlaceholder: '전공 학과',
      eduDetailsPlaceholder: '학위 또는 전문 교육 내용...',
      skillCategoryPlaceholder: '기술 분류',
      skillDetailsPlaceholder: '전문 기술, 주기관, 소프트웨어 또는 어학 능력 입력...',
      refNamePlaceholder: '추천인 / 선장 성명',
      refRoleCompanyPlaceholder: '직책 및 소속 선사',
      refContactPlaceholder: '확인용 이메일 또는 연락처',
      customSectionTitlePlaceholder: '맞춤 섹션 제목',
      addRowShortBtn: '+ 행 추가',
      deleteSectionBtn: '🗑 섹션 삭제',
      emptyCustomSectionText:
        '이 섹션에 내용이 없습니다 — "+ 행 추가"로 입력하거나 "🗑 섹션 삭제"를 누르세요.',
      customItemTitlePlaceholder: '항목 제목',
      customItemSubtitlePlaceholder: '기관 / 부제목',
      customItemDescPlaceholder: '상세 내용 입력...',
      newCustomItemTitle: '새 항목 제목 (클릭하여 수정)',
      newCustomItemSubtitle: '기관 / 간단 메모',
      newCustomItemPeriod: '기간',
      newCustomItemDesc: '상세 설명을 입력하세요...',
      bottomAddSectionHeading:
        '➕ 이력서에 섹션 추가 (숨긴 섹션 복원 또는 맞춤 섹션 추가):',
      reenableSectionChip: '+ 복원: {section}',
      newExpVessel: 'MV 신규 선박 / 선사',
      newExpPeriod: '2026/01 - 현재 (8개월)',
      newExpAchievements: '주요 직무, 운항 항로 및 PSC / ISM 안전 점검 성과를 입력하세요...',
      newCertTitle: '신규 STCW 증서 / 면허',
      newCertIssuer: '해양수산청 / 해사연수원',
      newEduSchool: '해양대학교 / 해사교육원',
      newEduMajor: '항해학 / 기관공학',
      newEduDetails: '졸업 학위 또는 STCW 전문 훈련 내역을 입력하세요...',
      newSkillCategory: '새 역량 항목',
      newSkillContent: '선박 설비, 주기관 기종, 소프트웨어 또는 해사 영어 역량 입력...',
      newRefName: '추천인 / 전임 선장 성명',
      newRefRole: '직책 및 선주사 / 선원관리사',
      newRefContact: '확인용 이메일 또는 전화번호',
      printCertColTitle: '증서명',
      printCertColNumber: '증서 번호',
      printCertColIssuer: '발급 기관',
      printCertColExpiry: '만료일',
    },
    galleryModal: {
      badge: '9종 해사 & 글로벌 CV 샘플 갤러리',
      title: '편집 전에 샘플을 미리 보고 나에게 맞는 구성을 선택하세요',
      previewHeaderBadge: '👁 A4 샘플 미리보기 • 적용 전에 필요한 항목 자유 선택',
      galleryHeaderBadge: '9종 해사 CV 샘플 템플릿 갤러리',
      galleryHeaderTitle: '편집 전 A4 샘플을 미리 보고 가장 적합한 이력서를 선택하세요',
      backToGalleryShortBtn: '← 9종 샘플 목록',
      guideBannerTitle: '💡 현재 보유한 정보와 경력에 가장 알맞은 샘플을 선택하세요',
      guideBannerSub:
        '원하는 샘플에서 "👁 샘플 미리보기 및 항목 조정"을 눌러 A4 전체를 확인하고, 아직 없는 항목(승선 경력, 여권, 추천인 등)을 끈 뒤 내 이력서에 바로 적용할 수 있습니다.',
      suitablePrefix: '추천 대상: {text}',
      previewAndCustomizeBtn: '👁 샘플 미리보기 및 항목 조정',
      quickUseBtn: '⚡ 바로 적용',
      createNewShortBtn: '+ 새로 생성',
      designOnlyPrompt:
        '🎨 작성한 내용은 그대로 두고 현재 CV의 레이아웃과 색상만 바꾸시겠습니까?',
      collapseShort: '▴ 접기',
      expandShort: '▾ 펼치기',
      section1Heading: '1. 레이아웃 및 색상 즉시 변경 (작성한 내용은 그대로 유지)',
      primaryColorLabel: '포인트 색상:',
      section2Heading: '2. 직책별 9종 해사 CV 샘플',
      useAndAutoFillBtn: '⚡ 템플릿 적용 및 내 정보 자동 입력',
      createNewCvBtn: '+ 새 이력서 버전으로 생성',
      previewConfigHint:
        '아래에서 없는 항목을 체크 해제하면 적용 전 A4 미리보기가 즉시 반영됩니다.',
      sampleDataPill: '📄 표준 샘플 데이터',
      mergeMyInfoPill: '👤 내 정보로 미리보기',
      layoutMiniLabel: '레이아웃:',
      colorMiniLabel: '색상:',
      headingLangMiniLabel: '제목:',
      langNativeShort: '한국어',
      langEnShort: 'English',
      langBilingualShort: '병기',
      check1Title: '1. 주요 이력서 섹션 (없는 섹션은 끄고 필요한 추가 섹션은 켜세요):',
      extraSectionOnPrefix: '✓ 추가됨: ',
      extraSectionOffPrefix: '+ 추가: ',
      check2Title: '2. 선택 인적사항 (선원수첩 / 여권 / 해기사 면허가 없다면 해제):',
      skeletonModeLabel: '템플릿 초기 내용:',
      keepSampleContentBtn: '📋 샘플 예시 유지 (빠른 수정용)',
      emptySkeletonBtn: '📝 빈 양식 가져오기 (예시 선박·증서 제외)',
      previewDeskPrefix: '👁 A4 샘플 실시간 미리보기 — ',
      previewDeskMyInfo: '내 인적사항 반영 중',
      previewDeskSampleData: '표준 샘플 ({name})',
      footerViewOtherSamplesBtn: '← 다른 샘플 보기',
      footerCreateNewCvBtn: '➕ 새 CV로 저장',
      footerCommitApplyBtn: '✅ 이 샘플을 내 CV에 적용',
    },
    importModal: {
      badge: '스마트 CV 자동 입력 • 자동 추출',
      title: '이력서 파일 업로드 또는 텍스트 붙여넣기로 자동 입력',
      mobilePasteHint:
        '모바일 앱에서는 아래 입력창에 이력서 텍스트나 메시지를 붙여넣으면 자동으로 추출해 입력합니다.',
      scannedFileHint:
        '"{name}" 파일을 받았으나 텍스트가 없는 스캔 이미지입니다. 아래 입력창에 텍스트를 복사해 붙여넣어 주세요.',
      fileReadSuccessHint:
        '✓ "{name}" 내용을 불러왔습니다. "분석 및 CV 자동 입력"을 클릭하세요!',
      section1Title: '1. 기기에서 기존 이력서 / 백업 파일 불러오기',
      section1Helper:
        '텍스트 기반 파일 지원 (.txt, CrewLink .json 백업, .html, .md, .csv, 텍스트 포함 .doc/.pdf).',
      changeFileBtn: '파일 변경 ({name})',
      chooseFileBtn: '기기에서 CV 파일 선택',
      vaultSyncedLine:
        '오프라인 증서함의 STCW 증서 {certs}건과 승선 경력 {trips}건을 이력서에 동기화했습니다',
      pullFromVaultBtn: '🛡 STCW 증서함에서 바로 불러오기 ({certs}건)',
      section2Title: '2. 또는 개인 정보 / 기존 이력서 / 메시지 붙여넣기',
      section2Helper:
        '성명, 연락처, 이메일, 직책, 선원수첩 번호, 희망 급여, STCW 증서, 학력, 승선 경력을 자동 인식합니다.',
      trySampleLabel: '샘플 선원 프로필로 빠르게 테스트:',
      pastePlaceholder:
        '여기에 프로필 정보를 붙여넣으세요 (성명, 연락처, 이메일, 직책, 선원수첩, STCW 증서, 승선 선박 등)',
      parsedSuccessTitle: '✓ {count}개 정보 그룹을 이력서에 자동 입력했습니다!',
      parsedEmptyTitle:
        '인식된 항목이 없습니다 — 성명, 연락처, 직책을 추가하거나 위 샘플을 사용해 보세요.',
      analyzeAndFillBtn: '✨ 분석 및 CV 자동 입력',
      viewCvNowBtn: '이력서 시트 보기 →',
      closeBtn: '닫기',
    },
    network: {
      serverErrorFallback: '서버 연결 오류가 발생했습니다',
    },
  },
};

export function getCvUiDictionary(lang: AppLanguage): CvUiDictionary {
  return CV_UI_DICTIONARIES[lang] ?? CV_UI_DICTIONARIES.vi;
}
