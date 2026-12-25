import type { AppLanguage } from '@crewlink/maritime-constants';

export interface CompactFilterLabels {
  advancedFilterBtn: string;
  applyAndSearchBtn: string;
  collapseFilterBtn: string;
  activeFiltersLabel: string;
  departmentAndRankLabel: string;
  vesselAndDwtLabel: string;
  dwtLabel: string;
  allDwt: string;
  routeAndConditionsLabel: string;
  routeLabel: string;
  allRoutes: string;
  bestMatchSort: string;
  sortByPrefix: string;
  searchBtnShort: string;
  cvUsingPrefix: string;
  editCvShort: string;
}

const COMPACT_FILTER_LABELS: Record<AppLanguage, CompactFilterLabels> = {
  vi: {
    advancedFilterBtn: 'Lọc nâng cao',
    applyAndSearchBtn: 'Áp dụng & Tìm kiếm',
    collapseFilterBtn: 'Thu gọn',
    activeFiltersLabel: 'Đang lọc:',
    departmentAndRankLabel: 'Bộ phận & Chức danh',
    vesselAndDwtLabel: 'Loại tàu & Trọng tải DWT',
    dwtLabel: 'Trọng tải DWT',
    allDwt: 'Mọi DWT',
    routeAndConditionsLabel: 'Tuyến hành trình & Điều kiện',
    routeLabel: 'Tuyến chạy:',
    allRoutes: 'Mọi tuyến',
    bestMatchSort: 'Phù hợp nhất',
    sortByPrefix: 'Sắp xếp:',
    searchBtnShort: 'Tìm kiếm',
    cvUsingPrefix: 'CV ứng tuyển:',
    editCvShort: 'Sửa CV ↗',
  },
  en: {
    advancedFilterBtn: 'Filters',
    applyAndSearchBtn: 'Apply & Search',
    collapseFilterBtn: 'Collapse',
    activeFiltersLabel: 'Active:',
    departmentAndRankLabel: 'Department & Rank',
    vesselAndDwtLabel: 'Vessel Type & DWT Tonnage',
    dwtLabel: 'Tonnage (DWT)',
    allDwt: 'All DWT',
    routeAndConditionsLabel: 'Route & Hiring Conditions',
    routeLabel: 'Route:',
    allRoutes: 'All Routes',
    bestMatchSort: 'Best Match',
    sortByPrefix: 'Sort:',
    searchBtnShort: 'Search',
    cvUsingPrefix: 'Active CV:',
    editCvShort: 'Edit CV ↗',
  },
  zh: {
    advancedFilterBtn: '高级筛选',
    applyAndSearchBtn: '应用并搜索',
    collapseFilterBtn: '收起',
    activeFiltersLabel: '已筛选:',
    departmentAndRankLabel: '部门与职务',
    vesselAndDwtLabel: '船型与载重吨 (DWT)',
    dwtLabel: '载重吨',
    allDwt: '全部吨位',
    routeAndConditionsLabel: '航线与招聘条件',
    routeLabel: '航线:',
    allRoutes: '全部航线',
    bestMatchSort: '最匹配',
    sortByPrefix: '排序:',
    searchBtnShort: '搜索',
    cvUsingPrefix: '当前简历:',
    editCvShort: '编辑简历 ↗',
  },
  ja: {
    advancedFilterBtn: '詳細条件',
    applyAndSearchBtn: '適用して検索',
    collapseFilterBtn: '閉じる',
    activeFiltersLabel: '適用中:',
    departmentAndRankLabel: '部門・職位',
    vesselAndDwtLabel: '船種・載貨重量トン (DWT)',
    dwtLabel: 'トン数 (DWT)',
    allDwt: '全DWT',
    routeAndConditionsLabel: '航路・募集条件',
    routeLabel: '航路:',
    allRoutes: '全航路',
    bestMatchSort: 'おすすめ順',
    sortByPrefix: '並び替え:',
    searchBtnShort: '検索',
    cvUsingPrefix: '応募用CV:',
    editCvShort: 'CV編集 ↗',
  },
  ko: {
    advancedFilterBtn: '상세 필터',
    applyAndSearchBtn: '적용 및 검색',
    collapseFilterBtn: '접기',
    activeFiltersLabel: '적용됨:',
    departmentAndRankLabel: '부서 및 직급',
    vesselAndDwtLabel: '선종 및 재화중량톤 (DWT)',
    dwtLabel: '톤수 (DWT)',
    allDwt: '전체 DWT',
    routeAndConditionsLabel: '항로 및 채용 조건',
    routeLabel: '항로:',
    allRoutes: '전체 항로',
    bestMatchSort: '추천순',
    sortByPrefix: '정렬:',
    searchBtnShort: '검색',
    cvUsingPrefix: '지원 CV:',
    editCvShort: 'CV 수정 ↗',
  },
};

export function getCompactFilterLabels(lang: AppLanguage): CompactFilterLabels {
  return COMPACT_FILTER_LABELS[lang] ?? COMPACT_FILTER_LABELS.vi;
}
