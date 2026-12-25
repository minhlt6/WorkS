'use client';

import { memo, useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Columns2,
  ExternalLink,
  FileSearch,
  FileText,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  type AppLanguage,
  getCertificateName,
  getLifecycleDictionary,
  getVerifyStatusLabel,
} from '@crewlink/maritime-constants';
import type {
  AdminCertificateDto,
  CertificateOcrFieldsDto,
  CertificateOcrResultDto,
  CertificateOcrStatus,
} from '@crewlink/shared-types';
import {
  listCertificates,
  presignView,
  runCertificateOcr,
  verifyCertificate,
} from '@/lib/admin-api';
import { Badge, clean } from './ui';

type FilterStatus = 'ALL' | 'PENDING' | 'UNVERIFIED' | 'VERIFIED' | 'REJECTED';

interface CertificateEditDraft {
  certNumber: string;
  issuingAuthority: string;
  issueDate: string;
  expiryDate: string;
}

const VALID_OCR_STATUSES = new Set<CertificateOcrStatus>([
  'NOT_CONFIGURED',
  'NO_FILE_ATTACHED',
  'EXTRACTED',
  'FAILED',
]);

function parseOcrResult(
  raw: AdminCertificateDto['ocrExtractedJson'],
): CertificateOcrResultDto | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const candidate = raw as Partial<CertificateOcrResultDto>;
  if (
    typeof candidate.status !== 'string' ||
    !VALID_OCR_STATUSES.has(candidate.status as CertificateOcrStatus)
  ) {
    return null;
  }
  const status = candidate.status as CertificateOcrStatus;
  const confidence =
    status === 'EXTRACTED' &&
    typeof candidate.confidence === 'number' &&
    Number.isFinite(candidate.confidence)
      ? Math.max(0, Math.min(1, candidate.confidence))
      : null;

  const extractedFields: CertificateOcrFieldsDto | null =
    status === 'EXTRACTED' &&
    candidate.extractedFields &&
    typeof candidate.extractedFields === 'object' &&
    !Array.isArray(candidate.extractedFields)
      ? candidate.extractedFields
      : null;

  return {
    status,
    provider: typeof candidate.provider === 'string' ? candidate.provider : null,
    confidence,
    extractedFields,
    messageVi: typeof candidate.messageVi === 'string' ? candidate.messageVi : '',
    errorMessage: typeof candidate.errorMessage === 'string' ? candidate.errorMessage : null,
    checkedAt:
      typeof candidate.checkedAt === 'string'
        ? candidate.checkedAt
        : new Date().toISOString(),
  };
}

function hasAnyOcrSuggestion(fields: CertificateOcrFieldsDto | null | undefined): boolean {
  if (!fields) return false;
  return Boolean(
    fields.certNumber?.trim() ||
      fields.issuingAuthority?.trim() ||
      fields.issueDate?.trim() ||
      fields.expiryDate?.trim(),
  );
}

function detectScanKind(privateFileKey: string | null | undefined): 'pdf' | 'image' | 'other' {
  if (!privateFileKey) return 'other';
  const cleanKey = (privateFileKey.split('?')[0] ?? '').toLowerCase();
  if (cleanKey.endsWith('.pdf')) return 'pdf';
  if (
    cleanKey.endsWith('.jpg') ||
    cleanKey.endsWith('.jpeg') ||
    cleanKey.endsWith('.png') ||
    cleanKey.endsWith('.webp')
  ) {
    return 'image';
  }
  return 'other';
}

const COPY: Record<
  AppLanguage,
  {
    title: string;
    subtitle: string;
    filterAll: string;
    empty: string;
    viewScan: string;
    openNewTab: string;
    noScan: string;
    compareAndEdit: string;
    hideCompare: string;
    scanPreviewTitle: string;
    loadingScan: string;
    manualVerifyTitle: string;
    applyOcrBtn: string;
    saveAndVerifyBtn: string;
    ocrNotConfigured: string;
    ocrNoFile: string;
    ocrFailed: string;
    ocrExtracted: string;
    ocrMatchChip: string;
    ocrSuggestChip: string;
    declaredPrefix: string;
    certNumber: string;
    authority: string;
    issueDate: string;
    expiryDate: string;
    rejectionLabel: string;
    refresh: string;
  }
> = {
  vi: {
    title: 'Kiểm duyệt Chứng chỉ STCW & Sổ Thuyền viên',
    subtitle: 'Xem bản scan gốc trên S3, đối chiếu thủ công hoặc trích xuất OCR khi được cấu hình.',
    filterAll: 'Tất cả',
    empty: 'Không có chứng chỉ nào thuộc trạng thái này.',
    viewScan: 'Xem bản scan',
    openNewTab: 'Mở tab mới',
    noScan: 'Chưa đính kèm scan',
    compareAndEdit: 'Đối chiếu & Chỉnh sửa',
    hideCompare: 'Đóng đối chiếu',
    scanPreviewTitle: 'Bản scan gốc đính kèm',
    loadingScan: 'Đang tải bản xem trước chứng chỉ...',
    manualVerifyTitle: 'Thông tin đối chiếu & xác thực',
    applyOcrBtn: 'Áp dụng gợi ý OCR',
    saveAndVerifyBtn: 'Lưu chỉnh sửa & Xác thực',
    ocrNotConfigured: 'Chưa cấu hình OCR — Duyệt thủ công',
    ocrNoFile: 'Chưa đính kèm scan',
    ocrFailed: 'OCR lỗi',
    ocrExtracted: 'Đã trích xuất OCR',
    ocrMatchChip: 'Khớp OCR',
    ocrSuggestChip: 'Gợi ý OCR',
    declaredPrefix: 'Khai báo gốc',
    certNumber: 'Số hiệu',
    authority: 'Nơi cấp',
    issueDate: 'Ngày cấp',
    expiryDate: 'Ngày hết hạn',
    rejectionLabel: 'Lý do từ chối',
    refresh: 'Tải lại',
  },
  en: {
    title: 'STCW Certificate & Seaman Book Review',
    subtitle: 'Inspect S3 original scans side-by-side, edit fields if needed, and verify credentials.',
    filterAll: 'All',
    empty: 'No certificates found for this filter.',
    viewScan: 'View Scan',
    openNewTab: 'Mở tab mới',
    noScan: 'No scan attached',
    compareAndEdit: 'Đối chiếu & Chỉnh sửa',
    hideCompare: 'Close Review Drawer',
    scanPreviewTitle: 'Original Attached Scan',
    loadingScan: 'Loading certificate scan preview...',
    manualVerifyTitle: 'Side-by-Side Verification & Field Correction',
    applyOcrBtn: 'Áp dụng gợi ý OCR',
    saveAndVerifyBtn: 'Save Edits & Verify',
    ocrNotConfigured: 'Chưa cấu hình OCR — Duyệt thủ công',
    ocrNoFile: 'Chưa đính kèm scan',
    ocrFailed: 'OCR lỗi',
    ocrExtracted: 'Đã trích xuất OCR',
    ocrMatchChip: 'Matches OCR',
    ocrSuggestChip: 'OCR Suggestion',
    declaredPrefix: 'Declared',
    certNumber: 'Number',
    authority: 'Issuer',
    issueDate: 'Issued',
    expiryDate: 'Expires',
    rejectionLabel: 'Rejection reason',
    refresh: 'Refresh',
  },
  zh: {
    title: 'STCW 证书与海员证审核',
    subtitle: '并排对照 S3 原始扫描件，按需修正字段并核验船员证书。',
    filterAll: '全部',
    empty: '该筛选条件下暂无证书记录。',
    viewScan: '查看扫描件',
    openNewTab: '新标签页打开',
    noScan: '未附扫描件',
    compareAndEdit: '对照与编辑',
    hideCompare: '收起对照',
    scanPreviewTitle: '原始扫描件预览',
    loadingScan: '正在加载扫描件预览...',
    manualVerifyTitle: '人工核对与字段修正',
    applyOcrBtn: '应用 OCR 建议',
    saveAndVerifyBtn: '保存修改并通过审核',
    ocrNotConfigured: '未配置 OCR — 请人工审核',
    ocrNoFile: '未附扫描件',
    ocrFailed: 'OCR 失败',
    ocrExtracted: 'OCR 已提取',
    ocrMatchChip: '与 OCR 一致',
    ocrSuggestChip: 'OCR 建议',
    declaredPrefix: '原始填报',
    certNumber: '证书编号',
    authority: '签发机构',
    issueDate: '签发日期',
    expiryDate: '有效期至',
    rejectionLabel: '驳回原因',
    refresh: '刷新',
  },
  ja: {
    title: 'STCW 証書・船員手帳審査',
    subtitle: 'S3 の原本スキャンを並べて照合し、必要に応じて項目を修正して承認します。',
    filterAll: 'すべて',
    empty: '該当する証書はありません。',
    viewScan: 'スキャン表示',
    openNewTab: '新しいタブで開く',
    noScan: 'スキャン未添付',
    compareAndEdit: '照合・編集',
    hideCompare: '照合を閉じる',
    scanPreviewTitle: '添付スキャン原本',
    loadingScan: 'スキャンプレビューを読み込み中...',
    manualVerifyTitle: '手動照合・項目修正',
    applyOcrBtn: 'OCR 候補を適用',
    saveAndVerifyBtn: '修正を保存して承認',
    ocrNotConfigured: 'OCR 未設定 — 手動審査',
    ocrNoFile: 'スキャン未添付',
    ocrFailed: 'OCR エラー',
    ocrExtracted: 'OCR 抽出済み',
    ocrMatchChip: 'OCR 一致',
    ocrSuggestChip: 'OCR 候補',
    declaredPrefix: '申告値',
    certNumber: '証書番号',
    authority: '発行機関',
    issueDate: '発行日',
    expiryDate: '有効期限',
    rejectionLabel: '却下理由',
    refresh: '更新',
  },
  ko: {
    title: 'STCW 증서 및 선원수첩 심사',
    subtitle: 'S3 원본 스캔본을 나란히 대조하고 필요 시 항목을 수정하여 검증합니다.',
    filterAll: '전체',
    empty: '해당 상태의 증서가 없습니다.',
    viewScan: '스캔 보기',
    openNewTab: '새 탭에서 열기',
    noScan: '스캔 미첨부',
    compareAndEdit: '대조 및 수정',
    hideCompare: '대조 닫기',
    scanPreviewTitle: '첨부된 원본 스캔',
    loadingScan: '스캔 미리보기를 불러오는 중...',
    manualVerifyTitle: '수동 대조 및 정보 수정',
    applyOcrBtn: 'OCR 제안 적용',
    saveAndVerifyBtn: '수정 저장 및 승인',
    ocrNotConfigured: 'OCR 미설정 — 수동 심사',
    ocrNoFile: '스캔 미첨부',
    ocrFailed: 'OCR 오류',
    ocrExtracted: 'OCR 추출 완료',
    ocrMatchChip: 'OCR 일치',
    ocrSuggestChip: 'OCR 제안',
    declaredPrefix: '신고 값',
    certNumber: '증서 번호',
    authority: '발급 기관',
    issueDate: '발급일',
    expiryDate: '만료일',
    rejectionLabel: '반려 사유',
    refresh: '새로고침',
  },
};

function buildInitialDraft(cert: AdminCertificateDto): CertificateEditDraft {
  return {
    certNumber: cert.certNumber ?? '',
    issuingAuthority: cert.issuingAuthority ?? '',
    issueDate: cert.issueDate ?? '',
    expiryDate: cert.expiryDate ?? '',
  };
}

export const CertificatesPanel = memo(function CertificatesPanel({
  language,
}: {
  language: AppLanguage;
}) {
  const ext = getLifecycleDictionary(language).adminExtended;
  const copy = COPY[language] ?? COPY.vi;

  const [filter, setFilter] = useState<FilterStatus>('ALL');
  const [items, setItems] = useState<AdminCertificateDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [ocrBusyId, setOcrBusyId] = useState<string | null>(null);
  const [scanBusyId, setScanBusyId] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [scanUrls, setScanUrls] = useState<Record<string, string>>({});
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [drafts, setDrafts] = useState<Record<string, CertificateEditDraft>>({});

  const load = useCallback(async (status: FilterStatus) => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listCertificates(status);
      setItems(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách chứng chỉ');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(filter);
  }, [filter, load]);

  const fetchScanPreviewUrl = useCallback(
    async (cert: AdminCertificateDto, openWindow: boolean) => {
      if (!cert.privateFileKey) return;
      setScanBusyId(cert.id);
      setError(null);
      try {
        const res = await presignView(cert.privateFileKey, {
          seafarerUserId: cert.seafarerId,
        });
        setScanUrls((prev) => ({ ...prev, [cert.id]: res.viewUrl }));
        if (openWindow && typeof window !== 'undefined') {
          window.open(res.viewUrl, '_blank', 'noopener,noreferrer');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không thể mở bản scan chứng chỉ');
      } finally {
        setScanBusyId(null);
      }
    },
    [],
  );

  const toggleCompareDrawer = (cert: AdminCertificateDto) => {
    const nextOpen = !expandedIds[cert.id];
    setExpandedIds((prev) => ({ ...prev, [cert.id]: nextOpen }));
    if (nextOpen) {
      setDrafts((prev) =>
        prev[cert.id] ? prev : { ...prev, [cert.id]: buildInitialDraft(cert) },
      );
      if (cert.privateFileKey && !scanUrls[cert.id]) {
        void fetchScanPreviewUrl(cert, false);
      }
    }
  };

  const updateDraftField = (
    cert: AdminCertificateDto,
    field: keyof CertificateEditDraft,
    value: string,
  ) => {
    setDrafts((prev) => {
      const current = prev[cert.id] ?? buildInitialDraft(cert);
      return {
        ...prev,
        [cert.id]: {
          ...current,
          [field]: value,
        },
      };
    });
  };

  const applyOcrSuggestions = (cert: AdminCertificateDto, ocr: CertificateOcrResultDto) => {
    if (ocr.status !== 'EXTRACTED' || !ocr.extractedFields) return;
    const fields = ocr.extractedFields;
    setDrafts((prev) => {
      const current = prev[cert.id] ?? buildInitialDraft(cert);
      return {
        ...prev,
        [cert.id]: {
          certNumber: fields.certNumber?.trim() || current.certNumber,
          issuingAuthority: fields.issuingAuthority?.trim() || current.issuingAuthority,
          issueDate: fields.issueDate?.trim() || current.issueDate,
          expiryDate: fields.expiryDate?.trim() || current.expiryDate,
        },
      };
    });
  };

  const handleVerify = async (
    cert: AdminCertificateDto,
    status: 'VERIFIED' | 'REJECTED',
  ) => {
    setBusyId(cert.id);
    setError(null);
    try {
      const reason = reasons[cert.id]?.trim();
      const draft = drafts[cert.id];
      const correctedFields =
        status === 'VERIFIED' && draft
          ? {
              certNumber: draft.certNumber.trim() || cert.certNumber,
              issuingAuthority: draft.issuingAuthority.trim() || null,
              issueDate: draft.issueDate.trim() || null,
              expiryDate: draft.expiryDate.trim() || null,
            }
          : {};

      const updated = await verifyCertificate(cert.id, {
        verifyStatus: status,
        ...(status === 'REJECTED' && reason ? { rejectionReason: reason } : {}),
        ...correctedFields,
      });
      setItems((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
      setDrafts((prev) =>
        prev[updated.id]
          ? { ...prev, [updated.id]: buildInitialDraft(updated) }
          : prev,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cập nhật chứng chỉ thất bại');
    } finally {
      setBusyId(null);
    }
  };

  const handleOcr = async (cert: AdminCertificateDto) => {
    setOcrBusyId(cert.id);
    setError(null);
    try {
      const result = await runCertificateOcr(cert.id);
      setItems((prev) =>
        prev.map((row) =>
          row.id === cert.id ? { ...row, ocrExtractedJson: result.ocrExtractedJson } : row,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chạy OCR thất bại');
    } finally {
      setOcrBusyId(null);
    }
  };

  const renderOcrStatusBadge = (ocr: CertificateOcrResultDto) => {
    if (ocr.status === 'NOT_CONFIGURED') {
      return <Badge tone="sand">{copy.ocrNotConfigured}</Badge>;
    }
    if (ocr.status === 'NO_FILE_ATTACHED') {
      return <Badge tone="neutral">{copy.ocrNoFile}</Badge>;
    }
    if (ocr.status === 'FAILED') {
      return <Badge tone="danger">{copy.ocrFailed}</Badge>;
    }
    const confSuffix =
      typeof ocr.confidence === 'number'
        ? ` (${Math.round(ocr.confidence * 100)}%)`
        : '';
    return (
      <Badge tone="ok">
        {copy.ocrExtracted}
        {confSuffix}
      </Badge>
    );
  };

  const renderFieldComparisonChip = (
    cert: AdminCertificateDto,
    field: keyof CertificateEditDraft,
    draftValue: string,
    ocrValue: string | null | undefined,
    declaredValue: string | null | undefined,
  ) => {
    const cleanOcr = ocrValue?.trim() ?? '';
    const cleanDraft = draftValue.trim();
    const cleanDeclared = declaredValue?.trim() ?? '';

    return (
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
        {cleanDeclared !== cleanDraft && (
          <span className="rounded bg-sunken px-1.5 py-0.5 text-ink-muted">
            {copy.declaredPrefix}: {cleanDeclared || '—'}
          </span>
        )}
        {cleanOcr &&
          (cleanOcr === cleanDraft ? (
            <span className="inline-flex items-center gap-1 rounded bg-ok-bg px-1.5 py-0.5 font-medium text-ok">
              <CheckCircle2 size={11} aria-hidden />
              {copy.ocrMatchChip}: {cleanOcr}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => updateDraftField(cert, field, cleanOcr)}
              className="inline-flex items-center gap-1 rounded bg-sand-bg px-1.5 py-0.5 font-medium text-sand hover:underline"
            >
              <Sparkles size={11} aria-hidden />
              {copy.ocrSuggestChip}: {cleanOcr}
            </button>
          ))}
      </div>
    );
  };

  const filterOptions: FilterStatus[] = ['ALL', 'PENDING', 'UNVERIFIED', 'VERIFIED', 'REJECTED'];

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4">
        <div>
          <h2 className="text-base font-semibold">{copy.title}</h2>
          <p className="mt-0.5 text-xs text-ink-soft">{copy.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-lg bg-sunken p-1">
            {filterOptions.map((opt) => (
              <button
                key={opt}
                type="button"
                data-testid={`admin-cert-filter-${opt}`}
                onClick={() => setFilter(opt)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  filter === opt ? 'bg-white text-primary shadow-sm' : 'text-ink-soft hover:text-ink'
                }`}
              >
                {opt === 'ALL' ? copy.filterAll : clean(getVerifyStatusLabel(opt, language))}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void load(filter)}
            className="btn btn-secondary h-8 text-xs"
          >
            <RefreshCw size={14} aria-hidden className={loading ? 'animate-spin' : ''} />
            {copy.refresh}
          </button>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="border-b border-line bg-danger-bg px-4 py-2.5 text-xs font-medium text-danger"
        >
          {error}
        </p>
      )}

      {items.length === 0 ? (
        <p className="px-4 py-10 text-center text-ink-muted">
          {loading ? '...' : copy.empty}
        </p>
      ) : (
        <ul>
          {items.map((cert) => {
            const busy = busyId === cert.id;
            const scanUrl = scanUrls[cert.id];
            const certTitle = getCertificateName(cert.certTypeCode, language);
            const ocr = parseOcrResult(cert.ocrExtractedJson);
            const isExpanded = Boolean(expandedIds[cert.id]);
            const draft = drafts[cert.id] ?? buildInitialDraft(cert);
            const scanKind = detectScanKind(cert.privateFileKey);

            return (
              <li
                key={cert.id}
                data-testid={`admin-cert-row-${cert.id}`}
                className="space-y-3 border-b border-line px-4 py-4 last:border-b-0"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 basis-80 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{certTitle}</h3>
                      <span className="font-mono text-xs text-ink-muted">{cert.certTypeCode}</span>
                      <Badge
                        tone={
                          cert.verifyStatus === 'VERIFIED'
                            ? 'ok'
                            : cert.verifyStatus === 'REJECTED'
                              ? 'danger'
                              : 'sand'
                        }
                      >
                        {clean(getVerifyStatusLabel(cert.verifyStatus, language))}
                      </Badge>
                      {ocr && renderOcrStatusBadge(ocr)}
                    </div>
                    <p className="text-[13px] text-ink-soft">
                      {cert.seafarerName} ({cert.seafarerEmail})
                    </p>
                    <p className="text-xs text-ink-muted">
                      {copy.certNumber}:{' '}
                      <span className="font-medium text-ink">{cert.certNumber}</span>
                      {cert.issuingAuthority ? ` • ${copy.authority}: ${cert.issuingAuthority}` : ''}
                      {cert.issueDate ? ` • ${copy.issueDate}: ${cert.issueDate}` : ''}
                      {cert.expiryDate ? ` • ${copy.expiryDate}: ${cert.expiryDate}` : ''}
                    </p>
                    {cert.rejectionReason && (
                      <p className="rounded bg-danger-bg px-2.5 py-1 text-xs text-danger">
                        {copy.rejectionLabel}: {cert.rejectionReason}
                      </p>
                    )}
                    {ocr?.messageVi && (
                      <p className="text-xs text-ink-soft">
                        {ocr.messageVi}
                        {ocr.status === 'FAILED' && ocr.errorMessage
                          ? ` (${ocr.errorMessage})`
                          : ''}
                      </p>
                    )}
                    {scanUrl && !isExpanded && (
                      <a
                        href={scanUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary underline"
                      >
                        <ExternalLink size={13} aria-hidden />
                        {copy.openNewTab}
                      </a>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {cert.privateFileKey ? (
                        <button
                          type="button"
                          disabled={scanBusyId === cert.id}
                          onClick={() => void fetchScanPreviewUrl(cert, true)}
                          className="btn btn-secondary h-8 text-xs"
                        >
                          <FileText size={14} aria-hidden />
                          {copy.viewScan}
                        </button>
                      ) : (
                        <span className="text-xs text-ink-muted">{copy.noScan}</span>
                      )}

                      <button
                        type="button"
                        data-testid={`admin-cert-compare-btn-${cert.id}`}
                        onClick={() => toggleCompareDrawer(cert)}
                        className="btn btn-secondary h-8 text-xs"
                      >
                        <Columns2 size={14} aria-hidden />
                        {isExpanded ? copy.hideCompare : copy.compareAndEdit}
                      </button>

                      <button
                        type="button"
                        disabled={ocrBusyId === cert.id}
                        data-testid={`admin-cert-ocr-btn-${cert.id}`}
                        onClick={() => void handleOcr(cert)}
                        className="btn btn-secondary h-8 text-xs"
                      >
                        <FileSearch size={14} aria-hidden />
                        {ext.runOcrBtn}
                      </button>

                      {cert.verifyStatus !== 'REJECTED' && (
                        <button
                          type="button"
                          disabled={busy}
                          data-testid={`admin-cert-reject-btn-${cert.id}`}
                          onClick={() => void handleVerify(cert, 'REJECTED')}
                          className="btn btn-danger h-8 text-xs"
                        >
                          {ext.rejectCertBtn}
                        </button>
                      )}

                      {cert.verifyStatus !== 'VERIFIED' && (
                        <button
                          type="button"
                          disabled={busy}
                          data-testid={`admin-cert-approve-btn-${cert.id}`}
                          onClick={() => void handleVerify(cert, 'VERIFIED')}
                          className="btn btn-primary h-8 text-xs"
                        >
                          {ext.approveCertBtn}
                        </button>
                      )}
                    </div>

                    {cert.verifyStatus !== 'REJECTED' && (
                      <input
                        type="text"
                        placeholder={ext.rejectionReasonPlaceholder}
                        className="field h-8 w-full min-w-[240px] text-xs sm:w-72"
                        value={reasons[cert.id] ?? ''}
                        onChange={(e) =>
                          setReasons((prev) => ({ ...prev, [cert.id]: e.target.value }))
                        }
                      />
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div
                    data-testid={`admin-cert-compare-drawer-${cert.id}`}
                    className="grid gap-4 rounded-lg border border-line bg-canvas p-4 lg:grid-cols-2"
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-ink">{copy.scanPreviewTitle}</p>
                        {scanUrl && (
                          <a
                            href={scanUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary underline"
                          >
                            <ExternalLink size={13} aria-hidden />
                            {copy.openNewTab}
                          </a>
                        )}
                      </div>

                      {!cert.privateFileKey ? (
                        <div className="flex h-64 items-center justify-center rounded border border-dashed border-line bg-white px-4 text-xs text-ink-muted">
                          {copy.noScan}
                        </div>
                      ) : !scanUrl ? (
                        <div className="flex h-64 flex-col items-center justify-center gap-2 rounded border border-line bg-white px-4 text-xs text-ink-soft">
                          <span>{scanBusyId === cert.id ? copy.loadingScan : copy.viewScan}</span>
                          {scanBusyId !== cert.id && (
                            <button
                              type="button"
                              onClick={() => void fetchScanPreviewUrl(cert, false)}
                              className="btn btn-secondary h-7 text-xs"
                            >
                              {copy.refresh}
                            </button>
                          )}
                        </div>
                      ) : scanKind === 'image' ? (
                        <img
                          src={scanUrl}
                          alt={certTitle}
                          className="max-h-96 w-full rounded border border-line bg-white object-contain"
                        />
                      ) : (
                        <iframe
                          src={scanUrl}
                          title={certTitle}
                          className="h-96 w-full rounded border border-line bg-white"
                        />
                      )}
                    </div>

                    <div className="flex flex-col justify-between gap-3">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-ink">
                            {copy.manualVerifyTitle}
                          </p>
                          {ocr?.status === 'EXTRACTED' &&
                            hasAnyOcrSuggestion(ocr.extractedFields) && (
                              <button
                                type="button"
                                onClick={() => applyOcrSuggestions(cert, ocr)}
                                className="btn btn-secondary h-7 text-xs"
                              >
                                <Sparkles size={13} aria-hidden />
                                {copy.applyOcrBtn}
                              </button>
                            )}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-medium text-ink-soft">
                              {copy.certNumber}
                            </label>
                            <input
                              type="text"
                              className="field h-8 w-full text-xs"
                              value={draft.certNumber}
                              onChange={(e) =>
                                updateDraftField(cert, 'certNumber', e.target.value)
                              }
                            />
                            {renderFieldComparisonChip(
                              cert,
                              'certNumber',
                              draft.certNumber,
                              ocr?.extractedFields?.certNumber,
                              cert.certNumber,
                            )}
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-medium text-ink-soft">
                              {copy.authority}
                            </label>
                            <input
                              type="text"
                              className="field h-8 w-full text-xs"
                              value={draft.issuingAuthority}
                              onChange={(e) =>
                                updateDraftField(cert, 'issuingAuthority', e.target.value)
                              }
                            />
                            {renderFieldComparisonChip(
                              cert,
                              'issuingAuthority',
                              draft.issuingAuthority,
                              ocr?.extractedFields?.issuingAuthority,
                              cert.issuingAuthority,
                            )}
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-medium text-ink-soft">
                              {copy.issueDate}
                            </label>
                            <input
                              type="date"
                              className="field h-8 w-full text-xs"
                              value={draft.issueDate}
                              onChange={(e) =>
                                updateDraftField(cert, 'issueDate', e.target.value)
                              }
                            />
                            {renderFieldComparisonChip(
                              cert,
                              'issueDate',
                              draft.issueDate,
                              ocr?.extractedFields?.issueDate,
                              cert.issueDate,
                            )}
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-medium text-ink-soft">
                              {copy.expiryDate}
                            </label>
                            <input
                              type="date"
                              className="field h-8 w-full text-xs"
                              value={draft.expiryDate}
                              onChange={(e) =>
                                updateDraftField(cert, 'expiryDate', e.target.value)
                              }
                            />
                            {renderFieldComparisonChip(
                              cert,
                              'expiryDate',
                              draft.expiryDate,
                              ocr?.extractedFields?.expiryDate,
                              cert.expiryDate,
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex justify-end pt-2">
                        <button
                          type="button"
                          disabled={busy || !draft.certNumber.trim()}
                          onClick={() => void handleVerify(cert, 'VERIFIED')}
                          className="btn btn-primary h-8 text-xs"
                        >
                          {copy.saveAndVerifyBtn}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
});
