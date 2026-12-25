'use client';

import { type FormEvent, memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Edit3, Plus, RefreshCw, RotateCcw, Search, Trash2 } from 'lucide-react';
import {
  type AppLanguage,
  CERTIFICATE_TYPES,
  formatText,
  getCertificateName,
  getDepartmentName,
  getLifecycleDictionary,
  getRankName,
  getRouteScopeLabel,
  MARITIME_PORTS,
  MARITIME_RANKS,
  type UiDictionary,
  VESSEL_TYPES,
} from '@crewlink/maritime-constants';
import {
  createMasterData,
  deleteMasterData,
  fetchMasterCatalog,
  type MasterCatalogResponseDto,
  type MasterCertTypeRow,
  type MasterDataEntity,
  type MasterPortRow,
  type MasterRankRow,
  type MasterVesselTypeRow,
  updateMasterData,
} from '@/lib/admin-api';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { Badge } from './ui';

const COPY: Record<
  AppLanguage,
  {
    entityRanks: string;
    entityVessels: string;
    entityCerts: string;
    entityPorts: string;
    liveSynced: string;
    saveBtn: string;
    cancelBtn: string;
    editBtn: string;
    deactivateBtn: string;
    reactivateBtn: string;
    inactiveBadge: string;
    activeLabel: string;
    createTitle: string;
    editTitle: string;
    codePlaceholder: string;
    nameViLabel: string;
    nameEnLabel: string;
    shortCodeLabel: string;
    categoryLabel: string;
    stcwRefLabel: string;
    countryCodeLabel: string;
    routeLabel: string;
    departmentLabel: string;
    officerLabel: string;
    tankerLabel: string;
    hasExpiryLabel: string;
    domesticVnLabel: string;
    seniorityLabel: string;
    emptyMsg: string;
    loadError: string;
    saveError: string;
    toggleError: string;
    createdNotice: string;
    updatedNotice: string;
    deactivatedNotice: string;
    reactivatedNotice: string;
  }
> = {
  vi: {
    entityRanks: 'Chức danh (Ranks)',
    entityVessels: 'Loại tàu (Vessel Types)',
    entityCerts: 'Chứng chỉ STCW',
    entityPorts: 'Cảng biển (Ports)',
    liveSynced: 'Đồng bộ từ PostgreSQL',
    saveBtn: 'Lưu bản ghi',
    cancelBtn: 'Hủy',
    editBtn: 'Sửa',
    deactivateBtn: 'Ngưng dùng',
    reactivateBtn: 'Kích hoạt lại',
    inactiveBadge: 'Ngưng dùng',
    activeLabel: 'Đang kích hoạt (Active)',
    createTitle: 'Thêm mới danh mục Master Data',
    editTitle: 'Chỉnh sửa danh mục Master Data',
    codePlaceholder: 'VD: CUSTOM_PORT',
    nameViLabel: 'Tên tiếng Việt',
    nameEnLabel: 'Tên tiếng Anh / Quốc tế',
    shortCodeLabel: 'Viết tắt',
    categoryLabel: 'Phân nhóm',
    stcwRefLabel: 'Tham chiếu STCW',
    countryCodeLabel: 'Mã quốc gia (ISO 2)',
    routeLabel: 'Phạm vi tuyến',
    departmentLabel: 'Bộ phận',
    officerLabel: 'Là Sĩ quan',
    tankerLabel: 'Yêu cầu xác nhận Tanker',
    hasExpiryLabel: 'Có thời hạn',
    domesticVnLabel: 'Cảng nội địa VN',
    seniorityLabel: 'Thứ tự cấp bậc',
    emptyMsg: 'Không có bản ghi nào khớp bộ lọc.',
    loadError: 'Không thể tải danh mục từ máy chủ',
    saveError: 'Lưu Master Data thất bại',
    toggleError: 'Không thể cập nhật trạng thái mục này',
    createdNotice: 'Đã tạo mã {code}',
    updatedNotice: 'Đã cập nhật mã {code}',
    deactivatedNotice: 'Đã vô hiệu hóa mã {code}',
    reactivatedNotice: 'Đã kích hoạt lại mã {code}',
  },
  en: {
    entityRanks: 'Ranks',
    entityVessels: 'Vessel Types',
    entityCerts: 'STCW Certificates',
    entityPorts: 'Maritime Ports',
    liveSynced: 'Synced from PostgreSQL',
    saveBtn: 'Save Record',
    cancelBtn: 'Cancel',
    editBtn: 'Edit',
    deactivateBtn: 'Deactivate',
    reactivateBtn: 'Reactivate',
    inactiveBadge: 'Inactive',
    activeLabel: 'Active',
    createTitle: 'Add Master Data Record',
    editTitle: 'Edit Master Data Record',
    codePlaceholder: 'e.g. CUSTOM_PORT',
    nameViLabel: 'Vietnamese Name',
    nameEnLabel: 'English / STCW Name',
    shortCodeLabel: 'Short Code',
    categoryLabel: 'Category',
    stcwRefLabel: 'STCW Reference',
    countryCodeLabel: 'Country Code (ISO 2)',
    routeLabel: 'Route Scope',
    departmentLabel: 'Department',
    officerLabel: 'Is Officer',
    tankerLabel: 'Requires Tanker Endorsement',
    hasExpiryLabel: 'Has Expiry Date',
    domesticVnLabel: 'Domestic VN Port',
    seniorityLabel: 'Seniority Order',
    emptyMsg: 'No records match your search.',
    loadError: 'Unable to load catalog from server',
    saveError: 'Failed to save Master Data record',
    toggleError: 'Unable to update record status',
    createdNotice: 'Created {code}',
    updatedNotice: 'Updated {code}',
    deactivatedNotice: 'Deactivated {code}',
    reactivatedNotice: 'Reactivated {code}',
  },
  zh: {
    entityRanks: '船员职务 (Ranks)',
    entityVessels: '船舶类型',
    entityCerts: 'STCW 证书类型',
    entityPorts: '港口字典',
    liveSynced: '已与 PostgreSQL 同步',
    saveBtn: '保存记录',
    cancelBtn: '取消',
    editBtn: '编辑',
    deactivateBtn: '停用',
    reactivateBtn: '重新启用',
    inactiveBadge: '已停用',
    activeLabel: '启用状态 (Active)',
    createTitle: '新增主数据记录',
    editTitle: '编辑主数据记录',
    codePlaceholder: '例如：CUSTOM_PORT',
    nameViLabel: '越南语名称',
    nameEnLabel: '英文 / 国际名称',
    shortCodeLabel: '简码',
    categoryLabel: '分类',
    stcwRefLabel: 'STCW 条款',
    countryCodeLabel: '国家代码',
    routeLabel: '航线范围',
    departmentLabel: '部门',
    officerLabel: '高级船员',
    tankerLabel: '需要油化船签注',
    hasExpiryLabel: '有有效期',
    domesticVnLabel: '越南国内港口',
    seniorityLabel: '资历排序',
    emptyMsg: '没有匹配的记录。',
    loadError: '无法从服务器加载主数据目录',
    saveError: '保存主数据失败',
    toggleError: '无法更新该记录状态',
    createdNotice: '已创建 {code}',
    updatedNotice: '已更新 {code}',
    deactivatedNotice: '已停用 {code}',
    reactivatedNotice: '已重新启用 {code}',
  },
  ja: {
    entityRanks: '職位 (Ranks)',
    entityVessels: '船種 (Vessel Types)',
    entityCerts: 'STCW 証書',
    entityPorts: '港湾 (Ports)',
    liveSynced: 'PostgreSQL 同期済み',
    saveBtn: '保存',
    cancelBtn: 'キャンセル',
    editBtn: '編集',
    deactivateBtn: '無効化',
    reactivateBtn: '再有効化',
    inactiveBadge: '無効',
    activeLabel: '有効 (Active)',
    createTitle: 'マスターデータ新規追加',
    editTitle: 'マスターデータ編集',
    codePlaceholder: '例: CUSTOM_PORT',
    nameViLabel: 'ベトナム語名',
    nameEnLabel: '英語 / STCW 名',
    shortCodeLabel: '略称',
    categoryLabel: 'カテゴリ',
    stcwRefLabel: 'STCW 参照',
    countryCodeLabel: '国コード',
    routeLabel: '航路範囲',
    departmentLabel: '部門',
    officerLabel: '士官',
    tankerLabel: 'タンカー裏書要',
    hasExpiryLabel: '有効期限あり',
    domesticVnLabel: 'ベトナム国内港',
    seniorityLabel: '序列',
    emptyMsg: '一致するレコードがありません。',
    loadError: 'サーバーからカタログを取得できませんでした',
    saveError: 'マスターデータの保存に失敗しました',
    toggleError: 'ステータスを更新できませんでした',
    createdNotice: '{code} を作成しました',
    updatedNotice: '{code} を更新しました',
    deactivatedNotice: '{code} を無効化しました',
    reactivatedNotice: '{code} を再有効化しました',
  },
  ko: {
    entityRanks: '직책 (Ranks)',
    entityVessels: '선종 (Vessel Types)',
    entityCerts: 'STCW 증서',
    entityPorts: '항구 (Ports)',
    liveSynced: 'PostgreSQL 동기화됨',
    saveBtn: '저장',
    cancelBtn: '취소',
    editBtn: '수정',
    deactivateBtn: '비활성화',
    reactivateBtn: '다시 활성화',
    inactiveBadge: '비활성',
    activeLabel: '활성 상태 (Active)',
    createTitle: '마스터 데이터 추가',
    editTitle: '마스터 데이터 수정',
    codePlaceholder: '예: CUSTOM_PORT',
    nameViLabel: '베트남어 이름',
    nameEnLabel: '영문 / 국제 명칭',
    shortCodeLabel: '약어',
    categoryLabel: '분류',
    stcwRefLabel: 'STCW 근거',
    countryCodeLabel: '국가 코드',
    routeLabel: '운항 항로',
    departmentLabel: '부서',
    officerLabel: '사관 여부',
    tankerLabel: '탱커 배서 필요',
    hasExpiryLabel: '만료일 있음',
    domesticVnLabel: '베트남 국내항',
    seniorityLabel: '서열 순서',
    emptyMsg: '일치하는 항목이 없습니다.',
    loadError: '서버에서 카탈로그를 불러올 수 없습니다',
    saveError: '마스터 데이터 저장에 실패했습니다',
    toggleError: '항목 상태를 변경할 수 없습니다',
    createdNotice: '{code} 생성됨',
    updatedNotice: '{code} 수정됨',
    deactivatedNotice: '{code} 비활성화됨',
    reactivatedNotice: '{code} 다시 활성화됨',
  },
};

function buildFallbackCatalog(): MasterCatalogResponseDto {
  return {
    departments: [],
    ranks: MARITIME_RANKS.map((r) => ({
      code: r.code,
      department: r.department,
      nameVi: r.nameVi,
      nameEn: r.nameEn,
      shortCode: r.shortCode,
      isOfficer: r.isOfficer,
      seniorityOrder: r.seniorityOrder,
      applicableRoute: r.applicableRoute,
      isActive: true,
    })),
    vesselTypes: VESSEL_TYPES.map((v) => ({
      code: v.code,
      nameVi: v.nameVi,
      nameEn: v.nameEn,
      requiresTankerEndorsement: v.requiresTankerEndorsement,
      typicalRoute: v.typicalRoute,
      isActive: true,
    })),
    certificateTypes: CERTIFICATE_TYPES.map((c) => ({
      code: c.code,
      category: c.category,
      nameVi: c.nameVi,
      nameEn: c.nameEn,
      stcwRef: c.stcwRef ?? null,
      applicableRoute: c.applicableRoute,
      hasExpiry: c.hasExpiry,
      isActive: true,
    })),
    ports: MARITIME_PORTS.map((p) => ({
      code: p.code,
      nameVi: p.nameVi,
      nameEn: p.nameEn,
      countryCode: p.countryCode,
      isDomesticVn: p.isDomesticVn,
      isActive: true,
    })),
  };
}

function mergeInactive<T extends { code: string; isActive: boolean }>(
  activeRows: T[],
  inactiveMap: Record<string, T>,
): T[] {
  const activeCodes = new Set(activeRows.map((r) => r.code));
  const extras = Object.values(inactiveMap).filter((r) => !activeCodes.has(r.code));
  return [...activeRows, ...extras];
}

export const CatalogPanel = memo(function CatalogPanel({
  query,
  onQueryChange,
  language,
  t,
  onCatalogSync,
}: {
  query: string;
  onQueryChange: (query: string) => void;
  language: AppLanguage;
  t: UiDictionary['webAdmin'];
  onCatalogSync?: (catalog: MasterCatalogResponseDto) => void;
}) {
  const ext = getLifecycleDictionary(language).adminExtended;
  const copy = COPY[language] ?? COPY.vi;

  const [entity, setEntity] = useState<MasterDataEntity>('ranks');
  const [catalog, setCatalog] = useState<MasterCatalogResponseDto>(() => buildFallbackCatalog());
  const [inactiveCache, setInactiveCache] = useState<{
    ranks: Record<string, MasterRankRow>;
    'vessel-types': Record<string, MasterVesselTypeRow>;
    'cert-types': Record<string, MasterCertTypeRow>;
    ports: Record<string, MasterPortRow>;
  }>({
    ranks: {},
    'vessel-types': {},
    'cert-types': {},
    ports: {},
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create / Edit drawer state (only opened on button click so search input stays first)
  const [formOpen, setFormOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyCode, setBusyCode] = useState<string | null>(null);

  // Shared form fields
  const [code, setCode] = useState('');
  const [nameVi, setNameVi] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [department, setDepartment] = useState<'DECK' | 'ENGINE' | 'ELECTRO' | 'GALLEY'>('DECK');
  const [isOfficer, setIsOfficer] = useState(false);
  const [seniorityOrder, setSeniorityOrder] = useState('100');
  const [routeScope, setRouteScope] = useState<'DOMESTIC_VRSB' | 'INTERNATIONAL' | 'BOTH'>('BOTH');
  const [requiresTanker, setRequiresTanker] = useState(false);
  const [category, setCategory] = useState('STCW_BASIC');
  const [stcwRef, setStcwRef] = useState('');
  const [hasExpiry, setHasExpiry] = useState(true);
  const [countryCode, setCountryCode] = useState('VN');
  const [isDomesticVn, setIsDomesticVn] = useState(true);
  const [isActiveField, setIsActiveField] = useState(true);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const live = await fetchMasterCatalog();
      setCatalog(live);
      onCatalogSync?.(live);
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.loadError);
    } finally {
      setLoading(false);
    }
  }, [copy.loadError, onCatalogSync]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const debounced = useDebouncedValue(query, 120).trim().toLowerCase();

  const ranks = useMemo(
    () =>
      mergeInactive(catalog.ranks ?? [], inactiveCache.ranks)
        .map((r) => {
          const localized = getRankName(r.code, language);
          const displayName =
            localized !== r.code ? localized : language === 'vi' ? r.nameVi : r.nameEn;
          return {
            ...r,
            displayName,
            haystack: [r.nameVi, r.nameEn, displayName, r.shortCode, r.code].map((s) =>
              s.toLowerCase(),
            ),
          };
        })
        .filter((r) => !debounced || r.haystack.some((s) => s.includes(debounced))),
    [catalog.ranks, inactiveCache.ranks, language, debounced],
  );

  const vesselTypes = useMemo(
    () =>
      mergeInactive(catalog.vesselTypes ?? [], inactiveCache['vessel-types']).filter((v) => {
        if (!debounced) return true;
        return `${v.code} ${v.nameVi} ${v.nameEn}`.toLowerCase().includes(debounced);
      }),
    [catalog.vesselTypes, inactiveCache, debounced],
  );

  const certTypes = useMemo(
    () =>
      mergeInactive(catalog.certificateTypes ?? [], inactiveCache['cert-types']).filter((c) => {
        if (!debounced) return true;
        const localized = getCertificateName(c.code, language);
        return `${c.code} ${c.nameVi} ${c.nameEn} ${localized} ${c.stcwRef ?? ''}`
          .toLowerCase()
          .includes(debounced);
      }),
    [catalog.certificateTypes, inactiveCache, language, debounced],
  );

  const ports = useMemo(
    () =>
      mergeInactive(catalog.ports ?? [], inactiveCache.ports).filter((p) => {
        if (!debounced) return true;
        return `${p.code} ${p.nameVi} ${p.nameEn} ${p.countryCode}`
          .toLowerCase()
          .includes(debounced);
      }),
    [catalog.ports, inactiveCache.ports, debounced],
  );

  const openCreateForm = () => {
    setEditingCode(null);
    setCode('');
    setNameVi('');
    setNameEn('');
    setShortCode('');
    setDepartment('DECK');
    setIsOfficer(false);
    setSeniorityOrder('100');
    setRouteScope('BOTH');
    setRequiresTanker(false);
    setCategory('STCW_BASIC');
    setStcwRef('');
    setHasExpiry(true);
    setCountryCode('VN');
    setIsDomesticVn(true);
    setIsActiveField(true);
    setFormOpen(true);
    setError(null);
    setNotice(null);
  };

  const openEditRank = (r: MasterRankRow) => {
    setEditingCode(r.code);
    setCode(r.code);
    setNameVi(r.nameVi);
    setNameEn(r.nameEn);
    setShortCode(r.shortCode);
    setDepartment(r.department);
    setIsOfficer(r.isOfficer);
    setSeniorityOrder(String(r.seniorityOrder));
    setRouteScope(r.applicableRoute);
    setIsActiveField(r.isActive !== false);
    setFormOpen(true);
  };

  const openEditVessel = (v: MasterVesselTypeRow) => {
    setEditingCode(v.code);
    setCode(v.code);
    setNameVi(v.nameVi);
    setNameEn(v.nameEn);
    setRequiresTanker(v.requiresTankerEndorsement);
    setRouteScope(v.typicalRoute);
    setIsActiveField(v.isActive !== false);
    setFormOpen(true);
  };

  const openEditCert = (c: MasterCertTypeRow) => {
    setEditingCode(c.code);
    setCode(c.code);
    setNameVi(c.nameVi);
    setNameEn(c.nameEn);
    setCategory(c.category);
    setStcwRef(c.stcwRef ?? '');
    setRouteScope(c.applicableRoute);
    setHasExpiry(c.hasExpiry);
    setIsActiveField(c.isActive !== false);
    setFormOpen(true);
  };

  const openEditPort = (p: MasterPortRow) => {
    setEditingCode(p.code);
    setCode(p.code);
    setNameVi(p.nameVi);
    setNameEn(p.nameEn);
    setCountryCode(p.countryCode);
    setIsDomesticVn(p.isDomesticVn);
    setIsActiveField(p.isActive !== false);
    setFormOpen(true);
  };

  const removeFromInactiveCache = (targetEntity: MasterDataEntity, targetCode: string) => {
    setInactiveCache((prev) => {
      const nextBucket = { ...prev[targetEntity] };
      delete nextBucket[targetCode];
      return { ...prev, [targetEntity]: nextBucket };
    });
  };

  const handleSaveRecord = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const cleanCode = code.trim().toUpperCase();
      let payload: Record<string, unknown>;
      if (entity === 'ranks') {
        payload = {
          ...(editingCode ? {} : { code: cleanCode }),
          department,
          nameVi: nameVi.trim(),
          nameEn: nameEn.trim(),
          shortCode: shortCode.trim(),
          isOfficer,
          seniorityOrder: Math.max(1, Number.parseInt(seniorityOrder, 10) || 100),
          applicableRoute: routeScope,
          isActive: isActiveField,
        };
      } else if (entity === 'vessel-types') {
        payload = {
          ...(editingCode ? {} : { code: cleanCode }),
          nameVi: nameVi.trim(),
          nameEn: nameEn.trim(),
          requiresTankerEndorsement: requiresTanker,
          typicalRoute: routeScope,
          isActive: isActiveField,
        };
      } else if (entity === 'cert-types') {
        payload = {
          ...(editingCode ? {} : { code: cleanCode }),
          category: category.trim(),
          nameVi: nameVi.trim(),
          nameEn: nameEn.trim(),
          stcwRef: stcwRef.trim() || null,
          applicableRoute: routeScope,
          hasExpiry,
          isActive: isActiveField,
        };
      } else {
        payload = {
          ...(editingCode ? {} : { code: cleanCode }),
          nameVi: nameVi.trim(),
          nameEn: nameEn.trim(),
          countryCode: countryCode.trim().toUpperCase(),
          isDomesticVn,
          isActive: isActiveField,
        };
      }

      const targetCode = editingCode ?? cleanCode;
      if (editingCode) {
        await updateMasterData(entity, editingCode, payload);
      } else {
        await createMasterData(entity, payload as never);
      }

      if (isActiveField) {
        removeFromInactiveCache(entity, targetCode);
      }
      await loadCatalog();
      setFormOpen(false);
      setNotice(
        formatText(editingCode ? copy.updatedNotice : copy.createdNotice, { code: targetCode }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.saveError);
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (
    targetEntity: MasterDataEntity,
    rowSnapshot:
      | MasterRankRow
      | MasterVesselTypeRow
      | MasterCertTypeRow
      | MasterPortRow,
  ) => {
    setBusyCode(rowSnapshot.code);
    setError(null);
    setNotice(null);
    try {
      await deleteMasterData(targetEntity, rowSnapshot.code);
      setInactiveCache((prev) => ({
        ...prev,
        [targetEntity]: {
          ...prev[targetEntity],
          [rowSnapshot.code]: { ...rowSnapshot, isActive: false },
        },
      }));
      await loadCatalog();
      setNotice(formatText(copy.deactivatedNotice, { code: rowSnapshot.code }));
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.toggleError);
    } finally {
      setBusyCode(null);
    }
  };

  const handleReactivate = async (targetEntity: MasterDataEntity, targetCode: string) => {
    setBusyCode(targetCode);
    setError(null);
    setNotice(null);
    try {
      await updateMasterData(targetEntity, targetCode, { isActive: true });
      removeFromInactiveCache(targetEntity, targetCode);
      await loadCatalog();
      setNotice(formatText(copy.reactivatedNotice, { code: targetCode }));
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.toggleError);
    } finally {
      setBusyCode(null);
    }
  };

  const entityTabs: Array<{ id: MasterDataEntity; label: string; count: number }> = [
    { id: 'ranks', label: copy.entityRanks, count: catalog.ranks.length },
    { id: 'vessel-types', label: copy.entityVessels, count: catalog.vesselTypes.length },
    { id: 'cert-types', label: copy.entityCerts, count: catalog.certificateTypes.length },
    { id: 'ports', label: copy.entityPorts, count: catalog.ports.length },
  ];

  return (
    <div className="space-y-4">
      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold">{t.catalogRanksTitle}</h2>
            <p className="text-xs text-ink-muted">
              {copy.liveSynced} • {catalog.ranks.length} ranks • {catalog.vesselTypes.length} vessels •{' '}
              {catalog.certificateTypes.length} certs • {catalog.ports.length} ports
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative w-full sm:w-72">
              <Search size={16} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                data-testid="admin-catalog-search-input"
                aria-label={t.catalogSearchPlaceholder}
                placeholder={t.catalogSearchPlaceholder}
                className="field pl-9"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
              />
            </label>
            <button
              type="button"
              data-testid="admin-catalog-add-btn"
              onClick={openCreateForm}
              className="btn btn-primary"
            >
              <Plus size={15} aria-hidden />
              {ext.addMasterItemBtn.replace(/^\+\s*/, '')}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadCatalog()}
              className="btn btn-secondary"
              aria-label={copy.liveSynced}
            >
              <RefreshCw size={15} aria-hidden className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-line bg-canvas px-4 py-2.5">
          {entityTabs.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`admin-catalog-entity-${item.id}`}
              onClick={() => {
                setEntity(item.id);
                setFormOpen(false);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                entity === item.id
                  ? 'bg-primary text-white'
                  : 'bg-white text-ink-soft hover:text-ink'
              }`}
            >
              {item.label} ({item.count})
            </button>
          ))}
        </div>

        {error && (
          <p role="alert" className="border-t border-line bg-danger-bg px-4 py-2.5 text-xs font-medium text-danger">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="border-t border-line bg-ok-bg px-4 py-2.5 text-xs font-medium text-ok">
            {notice}
          </p>
        )}

        {formOpen && (
          <form
            onSubmit={(e) => void handleSaveRecord(e)}
            className="space-y-3 border-t border-line bg-shoal/40 px-4 py-4"
          >
            <h3 className="text-sm font-semibold">
              {editingCode ? `${copy.editTitle}: ${editingCode}` : copy.createTitle}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {!editingCode && (
                <label className="space-y-1 text-xs font-medium">
                  <span>{t.colCode}</span>
                  <input
                    type="text"
                    required
                    data-testid="admin-master-input-code"
                    className="field h-9 text-xs"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder={copy.codePlaceholder}
                  />
                </label>
              )}
              <label className="space-y-1 text-xs font-medium">
                <span>{copy.nameViLabel}</span>
                <input
                  type="text"
                  required
                  data-testid="admin-master-input-nameVi"
                  className="field h-9 text-xs"
                  value={nameVi}
                  onChange={(e) => setNameVi(e.target.value)}
                />
              </label>
              <label className="space-y-1 text-xs font-medium">
                <span>{copy.nameEnLabel}</span>
                <input
                  type="text"
                  required
                  data-testid="admin-master-input-nameEn"
                  className="field h-9 text-xs"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                />
              </label>

              {entity === 'ranks' && (
                <>
                  <label className="space-y-1 text-xs font-medium">
                    <span>{copy.shortCodeLabel}</span>
                    <input
                      type="text"
                      required
                      className="field h-9 text-xs"
                      value={shortCode}
                      onChange={(e) => setShortCode(e.target.value)}
                    />
                  </label>
                  <label className="space-y-1 text-xs font-medium">
                    <span>{copy.departmentLabel}</span>
                    <select
                      className="field h-9 text-xs"
                      value={department}
                      onChange={(e) =>
                        setDepartment(e.target.value as 'DECK' | 'ENGINE' | 'ELECTRO' | 'GALLEY')
                      }
                    >
                      <option value="DECK">DECK</option>
                      <option value="ENGINE">ENGINE</option>
                      <option value="ELECTRO">ELECTRO</option>
                      <option value="GALLEY">GALLEY</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-xs font-medium">
                    <span>{copy.routeLabel}</span>
                    <select
                      className="field h-9 text-xs"
                      value={routeScope}
                      onChange={(e) =>
                        setRouteScope(
                          e.target.value as 'DOMESTIC_VRSB' | 'INTERNATIONAL' | 'BOTH',
                        )
                      }
                    >
                      <option value="BOTH">BOTH</option>
                      <option value="DOMESTIC_VRSB">DOMESTIC_VRSB</option>
                      <option value="INTERNATIONAL">INTERNATIONAL</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-xs font-medium">
                    <span>{copy.seniorityLabel}</span>
                    <input
                      type="number"
                      min={1}
                      className="field h-9 text-xs"
                      value={seniorityOrder}
                      onChange={(e) => setSeniorityOrder(e.target.value)}
                    />
                  </label>
                  <label className="flex items-center gap-2 pt-5 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={isOfficer}
                      onChange={(e) => setIsOfficer(e.target.checked)}
                    />
                    <span>{copy.officerLabel}</span>
                  </label>
                </>
              )}

              {entity === 'vessel-types' && (
                <>
                  <label className="space-y-1 text-xs font-medium">
                    <span>{copy.routeLabel}</span>
                    <select
                      className="field h-9 text-xs"
                      value={routeScope}
                      onChange={(e) =>
                        setRouteScope(
                          e.target.value as 'DOMESTIC_VRSB' | 'INTERNATIONAL' | 'BOTH',
                        )
                      }
                    >
                      <option value="BOTH">BOTH</option>
                      <option value="DOMESTIC_VRSB">DOMESTIC_VRSB</option>
                      <option value="INTERNATIONAL">INTERNATIONAL</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-2 pt-5 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={requiresTanker}
                      onChange={(e) => setRequiresTanker(e.target.checked)}
                    />
                    <span>{copy.tankerLabel}</span>
                  </label>
                </>
              )}

              {entity === 'cert-types' && (
                <>
                  <label className="space-y-1 text-xs font-medium">
                    <span>{copy.categoryLabel}</span>
                    <input
                      type="text"
                      required
                      className="field h-9 text-xs"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    />
                  </label>
                  <label className="space-y-1 text-xs font-medium">
                    <span>{copy.stcwRefLabel}</span>
                    <input
                      type="text"
                      className="field h-9 text-xs"
                      value={stcwRef}
                      onChange={(e) => setStcwRef(e.target.value)}
                    />
                  </label>
                  <label className="space-y-1 text-xs font-medium">
                    <span>{copy.routeLabel}</span>
                    <select
                      className="field h-9 text-xs"
                      value={routeScope}
                      onChange={(e) =>
                        setRouteScope(
                          e.target.value as 'DOMESTIC_VRSB' | 'INTERNATIONAL' | 'BOTH',
                        )
                      }
                    >
                      <option value="BOTH">BOTH</option>
                      <option value="DOMESTIC_VRSB">DOMESTIC_VRSB</option>
                      <option value="INTERNATIONAL">INTERNATIONAL</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-2 pt-5 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={hasExpiry}
                      onChange={(e) => setHasExpiry(e.target.checked)}
                    />
                    <span>{copy.hasExpiryLabel}</span>
                  </label>
                </>
              )}

              {entity === 'ports' && (
                <>
                  <label className="space-y-1 text-xs font-medium">
                    <span>{copy.countryCodeLabel}</span>
                    <input
                      type="text"
                      required
                      maxLength={4}
                      className="field h-9 text-xs"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                    />
                  </label>
                  <label className="flex items-center gap-2 pt-5 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={isDomesticVn}
                      onChange={(e) => setIsDomesticVn(e.target.checked)}
                    />
                    <span>{copy.domesticVnLabel}</span>
                  </label>
                </>
              )}

              {editingCode && (
                <label className="flex items-center gap-2 pt-5 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={isActiveField}
                    onChange={(e) => setIsActiveField(e.target.checked)}
                  />
                  <span>{copy.activeLabel}</span>
                </label>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={saving} data-testid="admin-master-save-btn" className="btn btn-primary h-8 text-xs">
                {copy.saveBtn}
              </button>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="btn btn-secondary h-8 text-xs"
              >
                {copy.cancelBtn}
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto border-t border-line">
          {entity === 'ranks' && (
            <table className="w-full border-collapse">
              <thead className="table-head bg-canvas">
                <tr>
                  <th>{t.colShortCode}</th>
                  <th>{t.colLocalizedName}</th>
                  <th>{t.colStcwName}</th>
                  <th>{t.colDepartment}</th>
                  <th>{t.colRoute}</th>
                  <th>{t.colCode}</th>
                  <th className="!text-right">{t.colActions}</th>
                </tr>
              </thead>
              <tbody className="table-body">
                {ranks.map((r) => {
                  const inactive = r.isActive === false;
                  return (
                    <tr
                      key={r.code}
                      data-testid={`admin-rank-row-${r.code}`}
                      className={inactive ? 'bg-sunken/50 opacity-75' : 'hover:bg-canvas'}
                    >
                      <td className="whitespace-nowrap font-semibold text-primary">{r.shortCode}</td>
                      <td className="min-w-[180px] font-medium">
                        <span>{r.displayName}</span>
                        {inactive && (
                          <span className="ml-2">
                            <Badge tone="neutral">{copy.inactiveBadge}</Badge>
                          </span>
                        )}
                      </td>
                      <td className="min-w-[180px] text-ink-soft">{r.nameEn}</td>
                      <td className="whitespace-nowrap">{getDepartmentName(r.department, language)}</td>
                      <td className="whitespace-nowrap">{getRouteScopeLabel(r.applicableRoute, language, 'chip')}</td>
                      <td className="whitespace-nowrap font-mono text-xs text-ink-muted">{r.code}</td>
                      <td className="whitespace-nowrap text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditRank(r)}
                            className="btn btn-ghost h-8 px-2 text-xs"
                          >
                            <Edit3 size={14} aria-hidden />
                            {copy.editBtn}
                          </button>
                          {inactive ? (
                            <button
                              type="button"
                              disabled={busyCode === r.code}
                              data-testid={`admin-master-reactivate-${r.code}`}
                              onClick={() => void handleReactivate('ranks', r.code)}
                              className="btn btn-primary h-8 px-2 text-xs"
                            >
                              <RotateCcw size={14} aria-hidden />
                              {copy.reactivateBtn}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyCode === r.code}
                              onClick={() => void handleDeactivate('ranks', r)}
                              className="btn btn-danger h-8 px-2 text-xs"
                            >
                              <Trash2 size={14} aria-hidden />
                              {copy.deactivateBtn}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {ranks.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-ink-muted">
                      {copy.emptyMsg}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {entity === 'vessel-types' && (
            <table className="w-full border-collapse">
              <thead className="table-head bg-canvas">
                <tr>
                  <th>{t.colCode}</th>
                  <th>{copy.nameViLabel}</th>
                  <th>{copy.nameEnLabel}</th>
                  <th>{t.colRoute}</th>
                  <th>{copy.tankerLabel}</th>
                  <th className="!text-right">{t.colActions}</th>
                </tr>
              </thead>
              <tbody className="table-body">
                {vesselTypes.map((v) => {
                  const inactive = v.isActive === false;
                  return (
                    <tr
                      key={v.code}
                      className={inactive ? 'bg-sunken/50 opacity-75' : 'hover:bg-canvas'}
                    >
                      <td className="whitespace-nowrap font-mono text-xs text-primary">{v.code}</td>
                      <td className="font-medium">
                        <span>{v.nameVi}</span>
                        {inactive && (
                          <span className="ml-2">
                            <Badge tone="neutral">{copy.inactiveBadge}</Badge>
                          </span>
                        )}
                      </td>
                      <td className="text-ink-soft">{v.nameEn}</td>
                      <td className="whitespace-nowrap">{getRouteScopeLabel(v.typicalRoute, language, 'chip')}</td>
                      <td>
                        <Badge tone={v.requiresTankerEndorsement ? 'sand' : 'neutral'}>
                          {v.requiresTankerEndorsement ? 'Tanker' : 'Standard'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditVessel(v)}
                            className="btn btn-ghost h-8 px-2 text-xs"
                          >
                            <Edit3 size={14} aria-hidden />
                            {copy.editBtn}
                          </button>
                          {inactive ? (
                            <button
                              type="button"
                              disabled={busyCode === v.code}
                              data-testid={`admin-master-reactivate-${v.code}`}
                              onClick={() => void handleReactivate('vessel-types', v.code)}
                              className="btn btn-primary h-8 px-2 text-xs"
                            >
                              <RotateCcw size={14} aria-hidden />
                              {copy.reactivateBtn}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyCode === v.code}
                              onClick={() => void handleDeactivate('vessel-types', v)}
                              className="btn btn-danger h-8 px-2 text-xs"
                            >
                              <Trash2 size={14} aria-hidden />
                              {copy.deactivateBtn}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {entity === 'cert-types' && (
            <table className="w-full border-collapse">
              <thead className="table-head bg-canvas">
                <tr>
                  <th>{t.colCode}</th>
                  <th>{copy.nameViLabel}</th>
                  <th>{copy.nameEnLabel}</th>
                  <th>{copy.stcwRefLabel}</th>
                  <th>{copy.hasExpiryLabel}</th>
                  <th className="!text-right">{t.colActions}</th>
                </tr>
              </thead>
              <tbody className="table-body">
                {certTypes.map((c) => {
                  const inactive = c.isActive === false;
                  return (
                    <tr
                      key={c.code}
                      className={inactive ? 'bg-sunken/50 opacity-75' : 'hover:bg-canvas'}
                    >
                      <td className="whitespace-nowrap font-mono text-xs text-primary">{c.code}</td>
                      <td className="font-medium">
                        <span>{c.nameVi}</span>
                        {inactive && (
                          <span className="ml-2">
                            <Badge tone="neutral">{copy.inactiveBadge}</Badge>
                          </span>
                        )}
                      </td>
                      <td className="text-ink-soft">{c.nameEn}</td>
                      <td className="text-xs text-ink-muted">{c.stcwRef ?? '—'}</td>
                      <td>
                        <Badge tone={c.hasExpiry ? 'sand' : 'neutral'}>
                          {c.hasExpiry ? t.certHasExpiry : t.certPermanent}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditCert(c)}
                            className="btn btn-ghost h-8 px-2 text-xs"
                          >
                            <Edit3 size={14} aria-hidden />
                            {copy.editBtn}
                          </button>
                          {inactive ? (
                            <button
                              type="button"
                              disabled={busyCode === c.code}
                              data-testid={`admin-master-reactivate-${c.code}`}
                              onClick={() => void handleReactivate('cert-types', c.code)}
                              className="btn btn-primary h-8 px-2 text-xs"
                            >
                              <RotateCcw size={14} aria-hidden />
                              {copy.reactivateBtn}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyCode === c.code}
                              onClick={() => void handleDeactivate('cert-types', c)}
                              className="btn btn-danger h-8 px-2 text-xs"
                            >
                              <Trash2 size={14} aria-hidden />
                              {copy.deactivateBtn}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {entity === 'ports' && (
            <table className="w-full border-collapse">
              <thead className="table-head bg-canvas">
                <tr>
                  <th>{t.colCode}</th>
                  <th>{copy.nameViLabel}</th>
                  <th>{copy.nameEnLabel}</th>
                  <th>{copy.countryCodeLabel}</th>
                  <th>{copy.domesticVnLabel}</th>
                  <th className="!text-right">{t.colActions}</th>
                </tr>
              </thead>
              <tbody className="table-body">
                {ports.map((p) => {
                  const inactive = p.isActive === false;
                  return (
                    <tr
                      key={p.code}
                      className={inactive ? 'bg-sunken/50 opacity-75' : 'hover:bg-canvas'}
                    >
                      <td className="whitespace-nowrap font-mono text-xs text-primary">{p.code}</td>
                      <td className="font-medium">
                        <span>{p.nameVi}</span>
                        {inactive && (
                          <span className="ml-2">
                            <Badge tone="neutral">{copy.inactiveBadge}</Badge>
                          </span>
                        )}
                      </td>
                      <td className="text-ink-soft">{p.nameEn}</td>
                      <td className="font-mono text-xs">{p.countryCode}</td>
                      <td>
                        <Badge tone={p.isDomesticVn ? 'ok' : 'primary'}>
                          {p.isDomesticVn ? 'VN' : 'INTL'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditPort(p)}
                            className="btn btn-ghost h-8 px-2 text-xs"
                          >
                            <Edit3 size={14} aria-hidden />
                            {copy.editBtn}
                          </button>
                          {inactive ? (
                            <button
                              type="button"
                              disabled={busyCode === p.code}
                              data-testid={`admin-master-reactivate-${p.code}`}
                              onClick={() => void handleReactivate('ports', p.code)}
                              className="btn btn-primary h-8 px-2 text-xs"
                            >
                              <RotateCcw size={14} aria-hidden />
                              {copy.reactivateBtn}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyCode === p.code}
                              onClick={() => void handleDeactivate('ports', p)}
                              className="btn btn-danger h-8 px-2 text-xs"
                            >
                              <Trash2 size={14} aria-hidden />
                              {copy.deactivateBtn}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section className="panel">
        <h2 className="border-b border-line px-4 py-4 text-base font-semibold">
          {formatText(t.catalogCertsTitle, { count: catalog.certificateTypes.length })}
        </h2>
        <ul className="grid lg:grid-cols-2 lg:gap-x-8 lg:px-4">
          {catalog.certificateTypes.slice(0, 12).map((c) => (
            <li
              key={c.code}
              className="flex items-start justify-between gap-4 border-b border-line px-4 py-3 last:border-b-0 lg:px-0"
            >
              <div className="min-w-0">
                <p className="font-medium">
                  {getCertificateName(c.code, language) !== c.code
                    ? getCertificateName(c.code, language)
                    : language === 'vi'
                      ? c.nameVi
                      : c.nameEn}
                </p>
                <p className="mt-0.5 text-[13px] text-ink-muted">
                  {[c.nameEn, c.stcwRef].filter(Boolean).join(' • ')}
                </p>
              </div>
              <Badge tone={c.hasExpiry ? 'sand' : 'neutral'}>
                {c.hasExpiry ? t.certHasExpiry : t.certPermanent}
              </Badge>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
});
