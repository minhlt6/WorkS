import type { AppLanguage } from './types';

export interface ExtraUiDictionary {
  heroConsole: {
    eyebrow: string;
    heading: string;
    subtitle: string;
    kpiOpenPositions: string;
    kpiCountries: string;
    kpiUrgentVessels: string;
    kpiVerifiedShipowners: string;
    positionSegmentLabel: string;
    positionPlaceholder: string;
    locationSegmentLabel: string;
    clearLocationLink: string;
    locationMorePlaceholder: string;
    locationEmptyPlaceholder: string;
    pickCountryBtn: string;
    departmentLabel: string;
    searchNowBtn: string;
    suggestionsHeading: string;
    featuredLocationsCaption: string;
    globalAllPill: string;
    moreCountriesBtn: string;
    recentSearchesCaption: string;
    clearHistoryLink: string;
    openGlobalQuickChip: string;
  };
  locationModal: {
    eyebrow: string;
    title: string;
    searchPlaceholder: string;
    recentLocationsLabel: string;
    globalAllTitle: string;
    globalAllSub: string;
    multiNatTitle: string;
    multiNatSub: string;
    regionsLabel: string;
    countriesLabel: string;
    portsInCountryLabel: string;
    portsMatchingLabel: string;
    allPortsInCountry: string;
    selectedFooterLabel: string;
    summaryGlobalAll: string;
    summaryCountryAllPorts: string;
    summaryRegionPrefix: string;
    summaryMultiNatSuffix: string;
    resetGlobalBtn: string;
    applyLocationBtn: string;
  };
  recommendations: {
    sectionTitle: string;
    autoBadge: string;
    subWithSearches: string;
    subFallback: string;
    expandBtn: string;
    collapseBtn: string;
    reasonStcwMatch: string;
    reasonRecentSearch: string;
    urgentShort: string;
    contractShort: string;
    matchShort: string;
    similarFilterBtn: string;
    openGlobalHint: string;
    quickViewCta: string;
  };
  vaultTemplates: {
    completenessBadge: string;
    completenessTitle: string;
    completenessReady: string;
    completenessNeedMore: string;
    templatesBadge: string;
    templatesTitle: string;
    templatesSub: string;
    applyFullBtn: string;
    applyCertsOnlyBtn: string;
    appliedTemplateBanner: string;
    syncMissingCertsBtn: string;
    syncMissingDone: string;
    syncMissingNone: string;
    identitySectionTitle: string;
    fullNameLabel: string;
    phoneLabel: string;
    homeCityLabel: string;
    seamanBookLabel: string;
    certGradeLabel: string;
    englishLevelLabel: string;
    bioLabel: string;
    autoBioBtn: string;
    deleteBtn: string;
    quickCoverTemplatesLabel: string;
    preferredCountriesLabel: string;
  };
  jobCardMetrics: {
    salaryLabel: string;
    joiningLabel: string;
    contractLabel: string;
  };
  jobDetailApply: {
    completenessPill: string;
    fullConfigBtn: string;
    contactHeading: string;
    fullNamePlaceholder: string;
    phonePlaceholder: string;
    emailPlaceholder: string;
    errFullName: string;
    errPhone: string;
    errEmail: string;
  };
  talentsExtra: {
    eyebrow: string;
    configProfileBtn: string;
    searchPlaceholder: string;
    resetBtn: string;
    deptLabel: string;
    countryLabel: string;
    allCountriesPill: string;
    filteringHint: string;
    showingCount: string;
    emptyTitle: string;
    resetEmptyBtn: string;
    openToWorkIn: string;
  };
}

export const EXTRA_UI_DICTIONARIES: Record<AppLanguage, ExtraUiDictionary> = {
  vi: {
    heroConsole: {
      eyebrow: '🌏 CỔNG VIỆC LÀM HÀNG HẢI & OFFSHORE ĐA QUỐC GIA',
      heading: 'Tìm Tàu & Hợp Đồng Đi Biển Quốc Tế Chuẩn STCW',
      subtitle:
        'Mở tuyển trực tiếp tại Việt Nam, Singapore, Nhật Bản, Hàn Quốc, Trung Đông, Châu Âu & Úc — đối chiếu bằng cấp STCW tức thì.',
      kpiOpenPositions: 'Vị trí đang mở',
      kpiCountries: 'Quốc gia tuyển',
      kpiUrgentVessels: 'Tàu thay ca gấp',
      kpiVerifiedShipowners: 'Chủ tàu xác thực',
      positionSegmentLabel: 'VỊ TRÍ CÔNG VIỆC / CHỨC DANH / TÀU',
      positionPlaceholder: 'Đại phó (C/O), Máy 2, ETO, LNG, MAN B&W...',
      locationSegmentLabel: 'ĐỊA ĐIỂM LÀM VIỆC / QUỐC GIA & CẢNG',
      clearLocationLink: 'Xóa địa điểm',
      locationMorePlaceholder: 'Lọc thêm cảng / thành phố...',
      locationEmptyPlaceholder: 'Tìm quốc gia, cảng (VD: Singapore, Rotterdam, Nhật...)',
      pickCountryBtn: 'Chọn nước ▾',
      departmentLabel: 'BỘ PHẬN',
      searchNowBtn: 'Tìm việc ngay',
      suggestionsHeading: 'Gợi ý chức danh & loại tàu phổ biến:',
      featuredLocationsCaption: 'ĐỊA ĐIỂM NỔI BẬT:',
      globalAllPill: '🌐 Toàn cầu ({count})',
      moreCountriesBtn: '+ Chọn nước / Cảng khác',
      recentSearchesCaption: '🕒 TÌM KIẾM GẦN ĐÂY:',
      clearHistoryLink: 'Xóa lịch sử',
      openGlobalQuickChip: '🌏 Mở đa quốc tịch',
    },
    locationModal: {
      eyebrow: 'ĐỊA ĐIỂM LÀM VIỆC ĐA QUỐC GIA',
      title: 'Chọn Quốc gia, Khu vực Biển hoặc Cảng Nhập tàu',
      searchPlaceholder:
        'Tìm quốc gia, khu vực hoặc cảng (VD: Singapore, Rotterdam, Nhật Bản, Busan, UAE...)',
      recentLocationsLabel: '🕒 Địa điểm bạn tìm gần đây',
      globalAllTitle: '🌐 Toàn cầu (Tất cả quốc gia)',
      globalAllSub: 'Xem toàn bộ việc làm mở trên nhiều quốc gia',
      multiNatTitle: '🌏 Chỉ việc mở đa quốc tịch',
      multiNatSub: 'Ưu tiên tuyển thuyền viên quốc tế / đa quốc gia',
      regionsLabel: 'Khu vực Hàng hải',
      countriesLabel: 'Quốc gia làm việc & Nhập tàu ({count})',
      portsInCountryLabel: '⚓ Cảng nhập tàu cụ thể tại {country}',
      portsMatchingLabel: '⚓ Cảng nhập tàu cụ thể khớp tìm kiếm',
      allPortsInCountry: 'Tất cả cảng tại {country}',
      selectedFooterLabel: 'Đang chọn:',
      summaryGlobalAll: '🌐 Toàn cầu • Tất cả quốc gia',
      summaryCountryAllPorts: '{flag} {country} (Mọi cảng)',
      summaryRegionPrefix: '{icon} Khu vực {region}',
      summaryMultiNatSuffix: ' • Mở đa quốc tịch',
      resetGlobalBtn: 'Đặt lại Toàn cầu',
      applyLocationBtn: 'Áp dụng địa điểm',
    },
    recommendations: {
      sectionTitle: '✨ Đề xuất theo các vị trí bạn tìm gần đây',
      autoBadge: 'CẬP NHẬT TỰ ĐỘNG',
      subWithSearches:
        'Gợi ý cá nhân hóa dựa trên {count} vị trí & địa điểm bạn vừa tìm kiếm gần đây',
      subFallback:
        'Gợi ý những vị trí phù hợp nhất với hồ sơ STCW và kinh nghiệm đi biển của bạn',
      expandBtn: 'Mở rộng đề xuất ▾',
      collapseBtn: 'Thu gọn ▴',
      reasonStcwMatch: '✓ Khớp hồ sơ STCW {score}%',
      reasonRecentSearch: '🕒 Theo tìm gần đây: {detail}',
      urgentShort: '⚡ Gấp',
      contractShort: 'HĐ {months}T',
      matchShort: 'Khớp {score}%',
      similarFilterBtn: 'Lọc tương tự',
      openGlobalHint: '🌏 Mở đa quốc gia',
      quickViewCta: 'Xem nhanh →',
    },
    vaultTemplates: {
      completenessBadge: 'ĐỘ HOÀN THIỆN HỒ SƠ THUYỀN VIÊN',
      completenessTitle: 'Hồ sơ đạt {score}% ({done}/{total} mục chuẩn STCW)',
      completenessReady: '✓ Đủ tiêu chuẩn ứng tuyển 1 chạm ngay',
      completenessNeedMore: 'Bổ sung thêm thông tin để tăng tỷ lệ duyệt ATS',
      templatesBadge: 'MẪU HỒ SƠ STCW TẠO NHANH (1 CHẠM)',
      templatesTitle: 'Chọn Mẫu Hồ sơ Chuẩn Hàng hải theo Chức danh',
      templatesSub:
        'Tự động nạp bộ chứng chỉ STCW chuẩn, hạng bằng CoC/CoP và tóm tắt năng lực chỉ với 1 bấm.',
      applyFullBtn: 'Áp dụng toàn bộ mẫu',
      applyCertsOnlyBtn: 'Chỉ thêm chứng chỉ thiếu',
      appliedTemplateBanner: '✓ Đã áp dụng mẫu hồ sơ thành công!',
      syncMissingCertsBtn: '+ Tự thêm chứng chỉ STCW còn thiếu theo chức danh',
      syncMissingDone: '✓ Đã tự động bổ sung {count} chứng chỉ STCW vào Ví Offline.',
      syncMissingNone: '✓ Ví STCW của bạn đã đủ các chứng chỉ đề xuất cho chức danh này.',
      identitySectionTitle: 'Thông tin Cơ bản & Tóm tắt Năng lực (CV Hàng hải)',
      fullNameLabel: 'Họ và tên thuyền viên',
      phoneLabel: 'Số điện thoại / Zalo',
      homeCityLabel: 'Tỉnh / Thành phố thường trú',
      seamanBookLabel: 'Số Sổ thuyền viên (Seaman Book)',
      certGradeLabel: 'Hạng bằng chuyên môn (CoC / CoP)',
      englishLevelLabel: 'Trình độ Tiếng Anh Hàng hải',
      bioLabel: 'Tóm tắt năng lực & kinh nghiệm đi biển (Bio)',
      autoBioBtn: '✨ Tự viết Bio từ hồ sơ',
      deleteBtn: 'Xóa',
      quickCoverTemplatesLabel: 'Mẫu ghi chú ứng tuyển nhanh:',
      preferredCountriesLabel: 'Quốc gia sẵn sàng nhập tàu',
    },
    jobCardMetrics: {
      salaryLabel: 'MỨC LƯƠNG',
      joiningLabel: 'LỊCH NHẬP TÀU',
      contractLabel: 'HỢP ĐỒNG',
    },
    jobDetailApply: {
      completenessPill: 'Hồ sơ {score}%',
      fullConfigBtn: 'Cấu hình đầy đủ',
      contactHeading: 'Thông tin liên hệ cơ bản gửi Phòng Thuyền viên',
      fullNamePlaceholder: 'Họ và tên *',
      phonePlaceholder: 'SĐT / Zalo *',
      emailPlaceholder: 'Email *',
      errFullName: 'Vui lòng nhập Họ và tên thuyền viên (tối thiểu 2 ký tự).',
      errPhone: 'Vui lòng nhập Số điện thoại / Zalo hợp lệ (tối thiểu 8 ký tự).',
      errEmail: 'Vui lòng nhập địa chỉ Email hợp lệ để nhận lịch phỏng vấn.',
    },
    talentsExtra: {
      eyebrow: '🌏 NGUỒN THUYỀN VIÊN QUỐC TẾ SẴN SÀNG NHẬP TÀU',
      configProfileBtn: '⚙ Cấu hình & Mẫu Hồ sơ',
      searchPlaceholder:
        'Tìm theo tên thuyền viên, chức danh (C/O, 2/E, ETO...), chứng chỉ STCW, thành phố...',
      resetBtn: 'Đặt lại',
      deptLabel: 'Bộ phận:',
      countryLabel: 'Địa điểm:',
      allCountriesPill: '🌐 Mọi quốc gia',
      filteringHint: 'Đang lọc hồ sơ thuyền viên...',
      showingCount: 'Hiển thị {count} thuyền viên sẵn sàng nhận tàu',
      emptyTitle: 'Chưa có thuyền viên nào khớp bộ lọc từ khóa và quốc gia này',
      resetEmptyBtn: 'Xem toàn bộ thuyền viên sẵn sàng',
      openToWorkIn: 'Sẵn sàng làm việc tại:',
    },
  },

  en: {
    heroConsole: {
      eyebrow: '🌏 MULTI-COUNTRY MARITIME & OFFSHORE JOB PORTAL',
      heading: 'Find Vessels & International STCW Sea Contracts',
      subtitle:
        'Direct hiring across Vietnam, Singapore, Japan, South Korea, Middle East, Europe & Australia — with instant STCW match scoring.',
      kpiOpenPositions: 'Open Vacancies',
      kpiCountries: 'Hiring Countries',
      kpiUrgentVessels: 'Urgent Reliefs',
      kpiVerifiedShipowners: 'Verified Owners',
      positionSegmentLabel: 'POSITION / RANK / VESSEL KEYWORD',
      positionPlaceholder: 'Chief Officer (C/O), 2/E, ETO, LNG, MAN B&W...',
      locationSegmentLabel: 'WORKPLACE / COUNTRY & JOINING PORT',
      clearLocationLink: 'Clear location',
      locationMorePlaceholder: 'Filter port or city...',
      locationEmptyPlaceholder: 'Search country or port (e.g. Singapore, Rotterdam, Japan...)',
      pickCountryBtn: 'Countries ▾',
      departmentLabel: 'DEPARTMENT',
      searchNowBtn: 'Search Jobs',
      suggestionsHeading: 'Popular ranks & vessel types:',
      featuredLocationsCaption: 'FEATURED LOCATIONS:',
      globalAllPill: '🌐 Global ({count})',
      moreCountriesBtn: '+ More Countries / Ports',
      recentSearchesCaption: '🕒 RECENT SEARCHES:',
      clearHistoryLink: 'Clear history',
      openGlobalQuickChip: '🌏 Open Multi-Nationality',
    },
    locationModal: {
      eyebrow: 'MULTI-COUNTRY WORKPLACE FILTER',
      title: 'Select Country, Maritime Region, or Joining Port',
      searchPlaceholder:
        'Search country, region, or port (e.g. Singapore, Rotterdam, Japan, Busan, UAE...)',
      recentLocationsLabel: '🕒 Recently Searched Locations',
      globalAllTitle: '🌐 Global (All Countries)',
      globalAllSub: 'View all active maritime contracts worldwide',
      multiNatTitle: '🌏 Open Multi-Nationality Only',
      multiNatSub: 'Prioritize vacancies open to international / mixed crew',
      regionsLabel: 'Maritime Regions',
      countriesLabel: 'Workplace & Joining Countries ({count})',
      portsInCountryLabel: '⚓ Joining Ports in {country}',
      portsMatchingLabel: '⚓ Matching Joining Ports',
      allPortsInCountry: 'All ports in {country}',
      selectedFooterLabel: 'Selected:',
      summaryGlobalAll: '🌐 Global • All Countries',
      summaryCountryAllPorts: '{flag} {country} (All ports)',
      summaryRegionPrefix: '{icon} {region} Region',
      summaryMultiNatSuffix: ' • Multi-Nationality',
      resetGlobalBtn: 'Reset Global',
      applyLocationBtn: 'Apply Location',
    },
    recommendations: {
      sectionTitle: '✨ Recommended From Your Recent Searches',
      autoBadge: 'LIVE MATCHING',
      subWithSearches:
        'Personalized picks based on your {count} recent position & location searches',
      subFallback:
        'Top vessel vacancies tailored to your STCW certificates and sea service profile',
      expandBtn: 'Show Recommendations ▾',
      collapseBtn: 'Collapse ▴',
      reasonStcwMatch: '✓ STCW Profile Match {score}%',
      reasonRecentSearch: '🕒 Recent search: {detail}',
      urgentShort: '⚡ Urgent',
      contractShort: '{months}m Contract',
      matchShort: '{score}% Match',
      similarFilterBtn: 'Filter Similar',
      openGlobalHint: '🌏 Open Multi-Nat',
      quickViewCta: 'Quick View →',
    },
    vaultTemplates: {
      completenessBadge: 'SEAFARER PROFILE COMPLETENESS',
      completenessTitle: 'Profile {score}% Complete ({done}/{total} STCW checklist items)',
      completenessReady: '✓ Ready for 1-Tap Application now',
      completenessNeedMore: 'Complete remaining items to boost ATS shortlisting rate',
      templatesBadge: '1-TAP STCW PROFILE TEMPLATES',
      templatesTitle: 'Quick-Start Maritime Profile Templates by Rank',
      templatesSub:
        'Automatically populate standard STCW certificates, CoC/CoP grade, and maritime bio in one tap.',
      applyFullBtn: 'Apply Full Template',
      applyCertsOnlyBtn: 'Add Missing Certs Only',
      appliedTemplateBanner: '✓ Profile template applied successfully!',
      syncMissingCertsBtn: '+ Auto-Add Recommended STCW Certs for Current Rank',
      syncMissingDone: '✓ Added {count} recommended STCW certificate(s) to Offline Vault.',
      syncMissingNone: '✓ Your STCW Vault already contains all recommended certificates.',
      identitySectionTitle: 'Basic Details & Maritime CV Summary',
      fullNameLabel: 'Seafarer Full Name',
      phoneLabel: 'Phone / WhatsApp / Zalo',
      homeCityLabel: 'Home City / Province',
      seamanBookLabel: 'Seaman Book Number',
      certGradeLabel: 'Certificate of Competency Grade (CoC / CoP)',
      englishLevelLabel: 'Maritime English Proficiency',
      bioLabel: 'Maritime Experience Summary (Bio)',
      autoBioBtn: '✨ Auto-Generate Bio',
      deleteBtn: 'Remove',
      quickCoverTemplatesLabel: 'Quick cover note templates:',
      preferredCountriesLabel: 'Preferred joining countries',
    },
    jobCardMetrics: {
      salaryLabel: 'SALARY',
      joiningLabel: 'JOINING',
      contractLabel: 'CONTRACT',
    },
    jobDetailApply: {
      completenessPill: 'Profile {score}%',
      fullConfigBtn: 'Full Profile Setup',
      contactHeading: 'Basic Contact Info Sent to Crewing Dept',
      fullNamePlaceholder: 'Full Name *',
      phonePlaceholder: 'Phone / Zalo *',
      emailPlaceholder: 'Email *',
      errFullName: 'Please enter seafarer full name (at least 2 characters).',
      errPhone: 'Please enter a valid Phone / Zalo number (at least 8 characters).',
      errEmail: 'Please enter a valid email address to receive interview updates.',
    },
    talentsExtra: {
      eyebrow: '🌏 READY-TO-JOIN INTERNATIONAL CREW POOL',
      configProfileBtn: '⚙ Profile & Templates',
      searchPlaceholder:
        'Search seafarer name, rank (C/O, 2/E, ETO...), STCW cert, city...',
      resetBtn: 'Reset',
      deptLabel: 'Dept:',
      countryLabel: 'Country:',
      allCountriesPill: '🌐 All Countries',
      filteringHint: 'Filtering seafarers...',
      showingCount: 'Showing {count} ready-to-join seafarers',
      emptyTitle: 'No seafarers match this keyword and country filter',
      resetEmptyBtn: 'View all available crew',
      openToWorkIn: 'Open to work in:',
    },
  },

  zh: {
    heroConsole: {
      eyebrow: '🌏 跨国海事与海工船员招聘门户',
      heading: '查找符合 STCW 标准的国际船舶与海员合同',
      subtitle:
        '覆盖越南、新加坡、日本、韩国、中东、欧洲与澳大利亚直招 — 实时核验 STCW 证书匹配度。',
      kpiOpenPositions: '在招职位',
      kpiCountries: '招聘国家',
      kpiUrgentVessels: '急招换班船',
      kpiVerifiedShipowners: '认证船东',
      positionSegmentLabel: '招聘职位 / 职务 / 船型关键词',
      positionPlaceholder: '大副 (C/O)、大管轮、ETO、LNG、MAN B&W...',
      locationSegmentLabel: '工作地点 / 国家与登船港',
      clearLocationLink: '清除地点',
      locationMorePlaceholder: '继续筛选港口 / 城市...',
      locationEmptyPlaceholder: '搜索国家或港口（如: 新加坡、鹿特丹、日本...）',
      pickCountryBtn: '选择国家 ▾',
      departmentLabel: '部门',
      searchNowBtn: '立即找船',
      suggestionsHeading: '热门职务与船型推荐：',
      featuredLocationsCaption: '热门登船国家：',
      globalAllPill: '🌐 全球 ({count})',
      moreCountriesBtn: '+ 更多国家 / 港口',
      recentSearchesCaption: '🕒 最近搜索：',
      clearHistoryLink: '清空记录',
      openGlobalQuickChip: '🌏 面向多国籍开放',
    },
    locationModal: {
      eyebrow: '多国工作地点筛选',
      title: '选择国家、海运区域或具体登船港',
      searchPlaceholder: '搜索国家、区域或港口（如: 新加坡、鹿特丹、日本、釜山、阿联酋...）',
      recentLocationsLabel: '🕒 最近搜索的地点',
      globalAllTitle: '🌐 全球（所有国家）',
      globalAllSub: '查看全球所有开放的海事招聘职位',
      multiNatTitle: '🌏 仅看面向多国籍船员职位',
      multiNatSub: '优先筛选面向国际混派 / 多国籍船员的职位',
      regionsLabel: '海运航区',
      countriesLabel: '工作与登船国家 ({count})',
      portsInCountryLabel: '⚓ {country} 具体登船港口',
      portsMatchingLabel: '⚓ 匹配的登船港口',
      allPortsInCountry: '{country} 全部港口',
      selectedFooterLabel: '当前选择：',
      summaryGlobalAll: '🌐 全球 • 全部国家',
      summaryCountryAllPorts: '{flag} {country} (全部港口)',
      summaryRegionPrefix: '{icon} {region} 区域',
      summaryMultiNatSuffix: ' • 多国籍开放',
      resetGlobalBtn: '重置为全球',
      applyLocationBtn: '应用地点筛选',
    },
    recommendations: {
      sectionTitle: '✨ 根据您近期搜索为您智能推荐',
      autoBadge: '实时更新',
      subWithSearches: '基于您最近搜索的 {count} 条职务与地点记录生成个性化推荐',
      subFallback: '根据您的 STCW 证书与海上资历匹配最合适的在招船舶',
      expandBtn: '展开推荐 ▾',
      collapseBtn: '收起 ▴',
      reasonStcwMatch: '✓ STCW 简历匹配度 {score}%',
      reasonRecentSearch: '🕒 关联近期搜索: {detail}',
      urgentShort: '⚡ 急招',
      contractShort: '{months}个月合同',
      matchShort: '匹配 {score}%',
      similarFilterBtn: '筛选同类',
      openGlobalHint: '🌏 开放多国籍',
      quickViewCta: '快速查看 →',
    },
    vaultTemplates: {
      completenessBadge: '船员档案完整度',
      completenessTitle: '简历完整度 {score}%（已完成 {done}/{total} 项 STCW 标准）',
      completenessReady: '✓ 已满足一键投递标准',
      completenessNeedMore: '完善剩余项目可大幅提高 ATS 初筛通过率',
      templatesBadge: '一键套用 STCW 简历模板',
      templatesTitle: '按船员职务快速套用海事标准模板',
      templatesSub: '一键自动填充标准 STCW 证书、适任证书等级及海员个人简介。',
      applyFullBtn: '应用完整模板',
      applyCertsOnlyBtn: '仅补充缺失证书',
      appliedTemplateBanner: '✓ 已成功套用简历模板！',
      syncMissingCertsBtn: '+ 按当前职务自动补充推荐 STCW 证书',
      syncMissingDone: '✓ 已自动添加 {count} 项推荐 STCW 证书至离线库。',
      syncMissingNone: '✓ 您的 STCW 证照库已包含该职务全部推荐证书。',
      identitySectionTitle: '基本信息与海员资历简介 (CV)',
      fullNameLabel: '船员姓名',
      phoneLabel: '联系电话 / Zalo',
      homeCityLabel: '常驻省市',
      seamanBookLabel: '海员证号 (Seaman Book)',
      certGradeLabel: '适任证书等级 (CoC / CoP)',
      englishLevelLabel: '海事英语水平',
      bioLabel: '个人能力与海上资历简介 (Bio)',
      autoBioBtn: '✨ 自动生成简介',
      deleteBtn: '删除',
      quickCoverTemplatesLabel: '快捷应聘备注模板：',
      preferredCountriesLabel: '意向登船国家',
    },
    jobCardMetrics: {
      salaryLabel: '月薪标准',
      joiningLabel: '预计登船',
      contractLabel: '合同期限',
    },
    jobDetailApply: {
      completenessPill: '简历 {score}%',
      fullConfigBtn: '完整配置',
      contactHeading: '发送至船员部的基本联系方式',
      fullNamePlaceholder: '姓名 *',
      phonePlaceholder: '电话 / Zalo *',
      emailPlaceholder: '电子邮箱 *',
      errFullName: '请输入船员姓名（至少 2 个字符）。',
      errPhone: '请输入有效的联系电话 / Zalo（至少 8 位）。',
      errEmail: '请输入有效的电子邮箱以接收面试通知。',
    },
    talentsExtra: {
      eyebrow: '🌏 随时可登船的国际船员人才库',
      configProfileBtn: '⚙ 简历配置与模板',
      searchPlaceholder: '搜索船员姓名、职务（C/O、2/E、ETO...）、STCW 证书、城市...',
      resetBtn: '重置',
      deptLabel: '部门：',
      countryLabel: '国家：',
      allCountriesPill: '🌐 所有国家',
      filteringHint: '正在筛选船员简历...',
      showingCount: '共显示 {count} 位随时可登船的船员',
      emptyTitle: '没有符合当前关键词和国家筛选条件的船员',
      resetEmptyBtn: '查看全部待命船员',
      openToWorkIn: '意向工作国家：',
    },
  },

  ja: {
    heroConsole: {
      eyebrow: '🌏 多国籍海事・オフショア船員求人ポータル',
      heading: 'STCW 準拠の国際船舶・乗船契約を検索',
      subtitle:
        'ベトナム・シンガポール・日本・韓国・中東・欧州・豪州の直営求人を網羅 — STCW資格をリアルタイム照合。',
      kpiOpenPositions: '募集中職位',
      kpiCountries: '募集国数',
      kpiUrgentVessels: '緊急交代船',
      kpiVerifiedShipowners: '認証済み船主',
      positionSegmentLabel: '職位・船種・キーワード',
      positionPlaceholder: '一等航海士 (C/O)、一等機関士、ETO、LNG、MAN B&W...',
      locationSegmentLabel: '勤務地・国・乗船港',
      clearLocationLink: '場所をクリア',
      locationMorePlaceholder: '港湾・都市でさらに絞り込む...',
      locationEmptyPlaceholder: '国・港湾を検索（例: シンガポール、ロッテルダム、日本...）',
      pickCountryBtn: '国を選択 ▾',
      departmentLabel: '部門',
      searchNowBtn: '求人を検索',
      suggestionsHeading: '人気の職位・船種：',
      featuredLocationsCaption: '注目の乗船エリア：',
      globalAllPill: '🌐 グローバル ({count})',
      moreCountriesBtn: '+ 他の国・港を選択',
      recentSearchesCaption: '🕒 最近の検索：',
      clearHistoryLink: '履歴を削除',
      openGlobalQuickChip: '🌏 多国籍クルー応募可',
    },
    locationModal: {
      eyebrow: '多国籍勤務地フィルター',
      title: '国・海域または具体的な乗船港を選択',
      searchPlaceholder: '国・地域・港湾を検索（例: シンガポール、ロッテルダム、日本、釜山、UAE...）',
      recentLocationsLabel: '🕒 最近検索した場所',
      globalAllTitle: '🌐 グローバル（すべての国）',
      globalAllSub: '世界各国の公開中船員求人をすべて表示',
      multiNatTitle: '🌏 多国籍クルー応募可のみ',
      multiNatSub: '国際混乗・多国籍船員歓迎の求人を優先表示',
      regionsLabel: '海事エリア',
      countriesLabel: '勤務・乗船国 ({count})',
      portsInCountryLabel: '⚓ {country} の乗船港',
      portsMatchingLabel: '⚓ 検索に一致する乗船港',
      allPortsInCountry: '{country} のすべての港',
      selectedFooterLabel: '選択中：',
      summaryGlobalAll: '🌐 グローバル • すべての国',
      summaryCountryAllPorts: '{flag} {country} (全港湾)',
      summaryRegionPrefix: '{icon} {region} エリア',
      summaryMultiNatSuffix: ' • 多国籍応募可',
      resetGlobalBtn: 'グローバルに戻す',
      applyLocationBtn: '勤務地を適用',
    },
    recommendations: {
      sectionTitle: '✨ 最近の検索に基づくおすすめ船舶求人',
      autoBadge: '自動更新',
      subWithSearches: '直近 {count} 件の職位・勤務地検索に基づくパーソナライズ提案',
      subFallback: '保有STCW証書と乗船履歴に最も適合する求人をピックアップ',
      expandBtn: 'おすすめを展開 ▾',
      collapseBtn: '折りたたむ ▴',
      reasonStcwMatch: '✓ STCW適合度 {score}%',
      reasonRecentSearch: '🕒 最近の検索: {detail}',
      urgentShort: '⚡ 緊急',
      contractShort: '契約 {months}ヶ月',
      matchShort: '適合 {score}%',
      similarFilterBtn: '類似条件で絞る',
      openGlobalHint: '🌏 多国籍可',
      quickViewCta: 'クイック表示 →',
    },
    vaultTemplates: {
      completenessBadge: '船員プロフィール完成度',
      completenessTitle: 'プロフィール完成度 {score}%（{done}/{total} 項目完了）',
      completenessReady: '✓ ワンタップ応募の準備完了',
      completenessNeedMore: '残りの項目を補完してATS書類通過率を高めましょう',
      templatesBadge: 'ワンタップ STCW テンプレート',
      templatesTitle: '職位別の海事標準プロフィールテンプレート',
      templatesSub: '標準STCW証書一式・海技免状区分・自己PRをワンクリックで自動設定できます。',
      applyFullBtn: 'テンプレート全体を適用',
      applyCertsOnlyBtn: '不足証書のみ追加',
      appliedTemplateBanner: '✓ プロフィールテンプレートを適用しました！',
      syncMissingCertsBtn: '+ 現在の職位に推奨される不足STCW証書を自動追加',
      syncMissingDone: '✓ 推奨STCW証書 {count} 件をオフラインウォレットへ追加しました。',
      syncMissingNone: '✓ 現在の職位に必要な推奨STCW証書はすべて登録済みです。',
      identitySectionTitle: '基本情報＆海事履歴書サマリー',
      fullNameLabel: '船員氏名',
      phoneLabel: '電話番号 / Zalo',
      homeCityLabel: '居住都市・省',
      seamanBookLabel: '船員手帳番号 (Seaman Book)',
      certGradeLabel: '海技免状区分 (CoC / CoP)',
      englishLevelLabel: '海事英語レベル',
      bioLabel: '乗船実績・スキル要約 (Bio)',
      autoBioBtn: '✨ プロフィールから自動作成',
      deleteBtn: '削除',
      quickCoverTemplatesLabel: '応募メッセージ定型文：',
      preferredCountriesLabel: '希望乗船国',
    },
    jobCardMetrics: {
      salaryLabel: '月給',
      joiningLabel: '乗船予定',
      contractLabel: '契約期間',
    },
    jobDetailApply: {
      completenessPill: 'プロフィール {score}%',
      fullConfigBtn: '詳細設定',
      contactHeading: '配乗部へ送信する基本連絡先',
      fullNamePlaceholder: '氏名 *',
      phonePlaceholder: '電話番号 / Zalo *',
      emailPlaceholder: 'メール *',
      errFullName: '船員氏名を入力してください（2文字以上）。',
      errPhone: '有効な電話番号 / Zalo を入力してください（8文字以上）。',
      errEmail: '面接案内を受信できる有効なメールアドレスを入力してください。',
    },
    talentsExtra: {
      eyebrow: '🌏 即乗船可能な国際船員タレントプール',
      configProfileBtn: '⚙ プロフィール＆テンプレート',
      searchPlaceholder: '船員名・職位（C/O, 2/E, ETO...）・STCW証書・都市名で検索...',
      resetBtn: 'リセット',
      deptLabel: '部門：',
      countryLabel: '国・地域：',
      allCountriesPill: '🌐 すべての国',
      filteringHint: '船員プロフィールを絞り込み中...',
      showingCount: '即乗船可能な船員 {count} 名を表示中',
      emptyTitle: 'このキーワードと国条件に一致する船員が見つかりません',
      resetEmptyBtn: 'すべての乗船可能船員を見る',
      openToWorkIn: '希望勤務国：',
    },
  },

  ko: {
    heroConsole: {
      eyebrow: '🌏 다국적 해사 & 오프쇼어 선원 채용 포털',
      heading: 'STCW 표준 국제 선박 및 승선 계약 검색',
      subtitle:
        '베트남, 싱가포르, 일본, 한국, 중동, 유럽 및 호주 직접 채용 — 실시간 STCW 자격 매칭 지원.',
      kpiOpenPositions: '모집 중 포지션',
      kpiCountries: '채용 국가',
      kpiUrgentVessels: '긴급 교대 선박',
      kpiVerifiedShipowners: '인증 선주사',
      positionSegmentLabel: '직책 / 선종 / 키워드',
      positionPlaceholder: '1등항해사 (C/O), 1등기관사, ETO, LNG, MAN B&W...',
      locationSegmentLabel: '근무 지역 / 국가 및 승선항',
      clearLocationLink: '지역 초기화',
      locationMorePlaceholder: '항구 또는 도시 추가 필터...',
      locationEmptyPlaceholder: '국가, 항구 검색 (예: 싱가포르, 로테르담, 일본...)',
      pickCountryBtn: '국가 선택 ▾',
      departmentLabel: '부서',
      searchNowBtn: '채용 검색',
      suggestionsHeading: '인기 직책 및 선종 추천:',
      featuredLocationsCaption: '주요 승선 국가:',
      globalAllPill: '🌐 글로벌 ({count})',
      moreCountriesBtn: '+ 다른 국가 / 항구',
      recentSearchesCaption: '🕒 최근 검색:',
      clearHistoryLink: '기록 삭제',
      openGlobalQuickChip: '🌏 다국적 선원 가능',
    },
    locationModal: {
      eyebrow: '다국적 근무지 필터',
      title: '국가, 해역 또는 승선항 선택',
      searchPlaceholder: '국가, 해역 또는 항구 검색 (예: 싱가포르, 로테르담, 일본, 부산, UAE...)',
      recentLocationsLabel: '🕒 최근 검색한 지역',
      globalAllTitle: '🌐 글로벌 (전체 국가)',
      globalAllSub: '전 세계에 열려 있는 모든 해사 채용 공고 보기',
      multiNatTitle: '🌏 다국적 지원 가능 공고만',
      multiNatSub: '국제 혼승 / 다국적 선원 모집 공고 우선 표시',
      regionsLabel: '해사 권역',
      countriesLabel: '근무 및 승선 국가 ({count})',
      portsInCountryLabel: '⚓ {country} 세부 승선항',
      portsMatchingLabel: '⚓ 검색 일치 승선항',
      allPortsInCountry: '{country} 전체 항구',
      selectedFooterLabel: '선택됨:',
      summaryGlobalAll: '🌐 글로벌 • 전체 국가',
      summaryCountryAllPorts: '{flag} {country} (전체 항구)',
      summaryRegionPrefix: '{icon} {region} 권역',
      summaryMultiNatSuffix: ' • 다국적 지원 가능',
      resetGlobalBtn: '글로벌 초기화',
      applyLocationBtn: '지역 적용',
    },
    recommendations: {
      sectionTitle: '✨ 최근 검색 기반 맞춤 추천 공고',
      autoBadge: '자동 업데이트',
      subWithSearches: '최근 검색한 {count}건의 직책 및 지역 이력을 바탕으로 추천합니다',
      subFallback: '보유한 STCW 증서와 승선 경력에 가장 잘 맞는 선박 공고를 추천합니다',
      expandBtn: '추천 펼치기 ▾',
      collapseBtn: '접기 ▴',
      reasonStcwMatch: '✓ STCW 프로필 적합 {score}%',
      reasonRecentSearch: '🕒 최근 검색 일치: {detail}',
      urgentShort: '⚡ 긴급',
      contractShort: '계약 {months}개월',
      matchShort: '적합 {score}%',
      similarFilterBtn: '유사 조건 필터',
      openGlobalHint: '🌏 다국적 오픈',
      quickViewCta: '빠른 보기 →',
    },
    vaultTemplates: {
      completenessBadge: '선원 프로필 완성도',
      completenessTitle: '프로필 완성도 {score}% ({done}/{total} 항목 완료)',
      completenessReady: '✓ 지금 바로 원터치 지원 가능',
      completenessNeedMore: '남은 항목을 입력하면 ATS 서류 통과율이 높아집니다',
      templatesBadge: '원터치 STCW 프로필 템플릿',
      templatesTitle: '직책별 표준 해사 프로필 빠른 설정',
      templatesSub: '표준 STCW 증서 세트, 해기사 면허 등급, 자기소개를 한 번에 자동 입력합니다.',
      applyFullBtn: '전체 템플릿 적용',
      applyCertsOnlyBtn: '누락 증서만 추가',
      appliedTemplateBanner: '✓ 프로필 템플릿이 성공적으로 적용되었습니다!',
      syncMissingCertsBtn: '+ 현재 직책 권장 STCW 누락 증서 자동 추가',
      syncMissingDone: '✓ 권장 STCW 증서 {count}건을 오프라인 지갑에 추가했습니다.',
      syncMissingNone: '✓ 현재 직책에 권장되는 모든 STCW 증서가 이미 등록되어 있습니다.',
      identitySectionTitle: '기본 인적사항 및 해사 이력서 요약',
      fullNameLabel: '선원 성명',
      phoneLabel: '연락처 / Zalo',
      homeCityLabel: '거주 도시',
      seamanBookLabel: '선원수첩 번호 (Seaman Book)',
      certGradeLabel: '해기사 면허 등급 (CoC / CoP)',
      englishLevelLabel: '해사 영어 수준',
      bioLabel: '승선 경력 및 역량 요약 (Bio)',
      autoBioBtn: '✨ 프로필로 자동 작성',
      deleteBtn: '삭제',
      quickCoverTemplatesLabel: '빠른 지원 메모 템플릿:',
      preferredCountriesLabel: '희망 승선 국가',
    },
    jobCardMetrics: {
      salaryLabel: '월 급여',
      joiningLabel: '승선 일정',
      contractLabel: '계약 기간',
    },
    jobDetailApply: {
      completenessPill: '프로필 {score}%',
      fullConfigBtn: '전체 설정',
      contactHeading: '선원부에 전달할 기본 연락처',
      fullNamePlaceholder: '성명 *',
      phonePlaceholder: '연락처 / Zalo *',
      emailPlaceholder: '이메일 *',
      errFullName: '선원 성명을 입력해 주세요 (최소 2자 이상).',
      errPhone: '유효한 연락처 / Zalo 번호를 입력해 주세요 (최소 8자 이상).',
      errEmail: '면접 일정을 받을 유효한 이메일 주소를 입력해 주세요.',
    },
    talentsExtra: {
      eyebrow: '🌏 즉시 승선 가능한 국제 선원 인재풀',
      configProfileBtn: '⚙ 프로필 및 템플릿 설정',
      searchPlaceholder: '선원 성명, 직책(C/O, 2/E, ETO...), STCW 증서, 도시 검색...',
      resetBtn: '초기화',
      deptLabel: '부서:',
      countryLabel: '국가:',
      allCountriesPill: '🌐 전체 국가',
      filteringHint: '선원 프로필 필터링 중...',
      showingCount: '승선 가능한 선원 {count}명 표시 중',
      emptyTitle: '해당 키워드 및 국가 조건에 일치하는 선원이 없습니다',
      resetEmptyBtn: '승선 가능한 전체 선원 보기',
      openToWorkIn: '근무 희망 국가:',
    },
  },
};

export function getExtraUiDictionary(lang: AppLanguage): ExtraUiDictionary {
  return EXTRA_UI_DICTIONARIES[lang] ?? EXTRA_UI_DICTIONARIES.vi;
}
