'use client';

import { memo, useMemo, useState } from 'react';
import { ExternalLink, FileText, Coins } from 'lucide-react';
import {
  type AppLanguage,
  formatText,
  getCompanyTypeLabel,
  getLifecycleDictionary,
  getVerifyStatusLabel,
  localizeCompany,
  type UiDictionary,
} from '@crewlink/maritime-constants';
import type { QuotaLedgerDto } from '@crewlink/shared-types';
import {
  type AdminCompanySummary,
  presignView,
  updateCompanyQuota,
} from '@/lib/admin-api';
import { Badge, clean } from './ui';

type Verify = (
  companyId: string,
  status: 'VERIFIED' | 'REJECTED',
  rejectionReason?: string,
) => void;

const COPY: Record<
  AppLanguage,
  {
    submittedAt: string;
    rejectionReasonLabel: string;
    noLicense: string;
    quotaTitle: string;
    activeQuota: string;
    unlockCredits: string;
    urgentCredits: string;
    quotaSaved: string;
    previewLinkLabel: string;
  }
> = {
  vi: {
    submittedAt: 'Gửi KYC lúc',
    rejectionReasonLabel: 'Lý do từ chối gần nhất',
    noLicense: 'Chưa tải lên giấy phép KYC',
    quotaTitle: 'Hạn mức B2B (Quota)',
    activeQuota: 'Tin đang mở',
    unlockCredits: 'Lượt mở CV',
    urgentCredits: 'Tin Tuyển gấp',
    quotaSaved: 'Đã cập nhật hạn mức B2B',
    previewLinkLabel: 'Mở tài liệu đã cấp phép',
  },
  en: {
    submittedAt: 'KYC submitted',
    rejectionReasonLabel: 'Latest rejection reason',
    noLicense: 'No KYC license uploaded yet',
    quotaTitle: 'B2B Quota Controls',
    activeQuota: 'Active job quota',
    unlockCredits: 'CV unlock credits',
    urgentCredits: 'Urgent post credits',
    quotaSaved: 'B2B quota updated',
    previewLinkLabel: 'Open signed document',
  },
  zh: {
    submittedAt: 'KYC 提交时间',
    rejectionReasonLabel: '最近驳回原因',
    noLicense: '尚未上传 KYC 营业执照',
    quotaTitle: 'B2B 额度调整',
    activeQuota: '在招职位数额度',
    unlockCredits: '简历解锁额度',
    urgentCredits: '急聘置顶额度',
    quotaSaved: 'B2B 额度已更新',
    previewLinkLabel: '打开授权文件',
  },
  ja: {
    submittedAt: 'KYC 申請日時',
    rejectionReasonLabel: '前回の却下理由',
    noLicense: 'KYC 許可証が未アップロードです',
    quotaTitle: 'B2B 利用枠設定',
    activeQuota: '公開求人枠',
    unlockCredits: '履歴書開示枠',
    urgentCredits: '緊急募集枠',
    quotaSaved: 'B2B 利用枠を更新しました',
    previewLinkLabel: '署名付き書類を開く',
  },
  ko: {
    submittedAt: 'KYC 제출일',
    rejectionReasonLabel: '최근 반려 사유',
    noLicense: '업로드된 KYC 허가증이 없습니다',
    quotaTitle: 'B2B 할당량 설정',
    activeQuota: '활성 공고 한도',
    unlockCredits: '이력서 해제 크레딧',
    urgentCredits: '긴급 공고 크레딧',
    quotaSaved: 'B2B 할당량이 업데이트되었습니다',
    previewLinkLabel: '서명된 문서 열기',
  },
};

export const KycPanel = memo(function KycPanel({
  companies,
  language,
  t,
  mutatingCompanyIds,
  onVerifyCompany,
}: {
  companies: AdminCompanySummary[];
  language: AppLanguage;
  t: UiDictionary['webAdmin'];
  mutatingCompanyIds: ReadonlySet<string>;
  onVerifyCompany: Verify;
}) {
  const ext = getLifecycleDictionary(language).adminExtended;
  const copy = COPY[language] ?? COPY.vi;

  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const [licenseLoadingId, setLicenseLoadingId] = useState<string | null>(null);
  const [licensePreviewUrls, setLicensePreviewUrls] = useState<Record<string, string>>({});
  const [rowFeedback, setRowFeedback] = useState<
    Record<string, { tone: 'ok' | 'danger'; message: string }>
  >({});
  const [quotaDrafts, setQuotaDrafts] = useState<
    Record<string, { activeJobPostQuota: string; cvUnlockCredits: string; urgentPostCredits: string }>
  >({});
  const [quotaBusyId, setQuotaBusyId] = useState<string | null>(null);
  const [quotaResults, setQuotaResults] = useState<Record<string, QuotaLedgerDto>>({});

  // Hồ sơ chờ duyệt lên đầu. Chỉ xếp lại khi tải danh sách mới, để hàng vừa bấm không nhảy chỗ.
  const idKey = companies.map((c) => c.id).join();
  const order = useMemo(
    () =>
      new Map(
        [...companies]
          .sort((a, b) => Number(b.verifyStatus === 'PENDING') - Number(a.verifyStatus === 'PENDING'))
          .map((c, i) => [c.id, i]),
      ),
    [idKey],
  );
  const sorted = [...companies].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));

  const handleViewLicense = async (company: AdminCompanySummary) => {
    if (!company.licensePrivateFileKey) return;
    setLicenseLoadingId(company.id);
    setRowFeedback((prev) => {
      const next = { ...prev };
      delete next[company.id];
      return next;
    });
    try {
      const res = await presignView(company.licensePrivateFileKey, { companyId: company.id });
      setLicensePreviewUrls((prev) => ({ ...prev, [company.id]: res.viewUrl }));
      if (typeof window !== 'undefined') {
        window.open(res.viewUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setRowFeedback((prev) => ({
        ...prev,
        [company.id]: {
          tone: 'danger',
          message: err instanceof Error ? err.message : 'Không thể tạo liên kết xem giấy phép KYC',
        },
      }));
    } finally {
      setLicenseLoadingId(null);
    }
  };

  const getDraft = (companyId: string) =>
    quotaDrafts[companyId] ?? {
      activeJobPostQuota: String(quotaResults[companyId]?.activeJobPostQuota ?? 50),
      cvUnlockCredits: String(quotaResults[companyId]?.cvUnlockCredits ?? 100),
      urgentPostCredits: String(quotaResults[companyId]?.urgentPostCredits ?? 10),
    };

  const handleUpdateQuota = async (companyId: string) => {
    const draft = getDraft(companyId);
    const activeJobPostQuota = Math.max(0, Number.parseInt(draft.activeJobPostQuota, 10) || 0);
    const cvUnlockCredits = Math.max(0, Number.parseInt(draft.cvUnlockCredits, 10) || 0);
    const urgentPostCredits = Math.max(0, Number.parseInt(draft.urgentPostCredits, 10) || 0);

    setQuotaBusyId(companyId);
    try {
      const updated = await updateCompanyQuota(companyId, {
        activeJobPostQuota,
        cvUnlockCredits,
        urgentPostCredits,
      });
      setQuotaResults((prev) => ({ ...prev, [companyId]: updated }));
      setRowFeedback((prev) => ({
        ...prev,
        [companyId]: {
          tone: 'ok',
          message: `${copy.quotaSaved}: ${updated.activeJobPostQuota} / ${updated.cvUnlockCredits} / ${updated.urgentPostCredits}`,
        },
      }));
    } catch (err) {
      setRowFeedback((prev) => ({
        ...prev,
        [companyId]: {
          tone: 'danger',
          message: err instanceof Error ? err.message : 'Cập nhật Quota thất bại',
        },
      }));
    } finally {
      setQuotaBusyId(null);
    }
  };

  return (
    <section className="panel">
      <h2 className="border-b border-line px-4 py-4 text-base font-semibold">{t.kycSectionTitle}</h2>
      <ul>
        {sorted.map((company) => {
          const loc = localizeCompany(company, language);
          const status = company.verifyStatus;
          const busy = mutatingCompanyIds.has(company.id);
          const reasonValue = rejectionReasons[company.id] ?? '';
          const draft = getDraft(company.id);
          const feedback = rowFeedback[company.id];
          const previewUrl = licensePreviewUrls[company.id];
          const phoneDisplay = company.hotlinePhone || company.contactPhone || company.contactPhoneMasked;
          const addressDisplay = company.address || loc.location;

          return (
            <li
              key={company.id}
              data-testid={`admin-kyc-row-${company.id}`}
              className="space-y-3 border-b border-line px-4 py-4 last:border-b-0"
            >
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                <div className="min-w-0 flex-1 basis-96 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{loc.name}</h3>
                    <span className="text-[13px] text-ink-muted">{company.shortCode}</span>
                    <Badge
                      testId={`admin-kyc-status-${company.id}`}
                      tone={status === 'VERIFIED' ? 'ok' : status === 'PENDING' ? 'sand' : 'danger'}
                    >
                      {clean(getVerifyStatusLabel(status, language))}
                    </Badge>
                  </div>

                  <p className="text-[13px] leading-relaxed text-ink-soft">
                    {formatText(t.kycCompanyMeta, {
                      type: getCompanyTypeLabel(company.companyType, language),
                      taxCode: company.taxCode ?? t.taxNotUpdated,
                      location: addressDisplay,
                      vessels: company.managedVesselCount,
                    })}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                    <span>Hotline: {phoneDisplay}</span>
                    {company.contactZalo && <span>Zalo: {company.contactZalo}</span>}
                    {company.contactEmail && <span>Email: {company.contactEmail}</span>}
                    {company.kycSubmittedAt && (
                      <span>
                        {copy.submittedAt}: {new Date(company.kycSubmittedAt).toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US')}
                      </span>
                    )}
                  </div>

                  {company.kycRejectionReason && (
                    <p className="rounded-md bg-danger-bg px-2.5 py-1.5 text-xs text-danger">
                      {copy.rejectionReasonLabel}: {company.kycRejectionReason}
                    </p>
                  )}

                  {previewUrl && (
                    <div className="flex items-center gap-2 text-xs text-primary">
                      <ExternalLink size={14} aria-hidden />
                      <a
                        href={previewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline hover:text-primary-hover"
                      >
                        {copy.previewLinkLabel}
                      </a>
                    </div>
                  )}
                </div>

                <div className="flex flex-col items-end gap-2">
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {company.licensePrivateFileKey ? (
                      <button
                        type="button"
                        disabled={licenseLoadingId === company.id}
                        data-testid={`admin-kyc-license-btn-${company.id}`}
                        onClick={() => void handleViewLicense(company)}
                        className="btn btn-secondary"
                      >
                        <FileText size={15} aria-hidden />
                        {ext.viewLicenseBtn}
                      </button>
                    ) : (
                      <span className="text-xs text-ink-muted">{copy.noLicense}</span>
                    )}

                    {status !== 'REJECTED' && (
                      <button
                        type="button"
                        disabled={busy}
                        data-testid={`admin-kyc-reject-btn-${company.id}`}
                        onClick={() => onVerifyCompany(company.id, 'REJECTED', reasonValue)}
                        className="btn btn-danger"
                      >
                        {t.rejectBtn}
                      </button>
                    )}

                    {status !== 'VERIFIED' && (
                      <button
                        type="button"
                        disabled={busy}
                        data-testid={`admin-kyc-verify-btn-${company.id}`}
                        onClick={() => onVerifyCompany(company.id, 'VERIFIED')}
                        className="btn btn-primary"
                      >
                        {clean(t.grantVerifyBtn)}
                      </button>
                    )}
                  </div>

                  {status !== 'REJECTED' && (
                    <input
                      type="text"
                      data-testid={`admin-kyc-rejection-reason-${company.id}`}
                      placeholder={ext.rejectionReasonPlaceholder}
                      aria-label={ext.rejectionReasonPlaceholder}
                      className="field h-8 w-full min-w-[260px] text-xs sm:w-80"
                      value={reasonValue}
                      onChange={(e) =>
                        setRejectionReasons((prev) => ({ ...prev, [company.id]: e.target.value }))
                      }
                    />
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-end gap-3 rounded-lg bg-canvas px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
                  <Coins size={14} aria-hidden />
                  <span>{copy.quotaTitle}</span>
                </div>
                <label className="flex flex-col gap-1 text-xs text-ink-muted">
                  <span>{copy.activeQuota}</span>
                  <input
                    type="number"
                    min={0}
                    data-testid={`admin-quota-active-${company.id}`}
                    className="field h-8 w-24 text-xs"
                    value={draft.activeJobPostQuota}
                    onChange={(e) =>
                      setQuotaDrafts((prev) => ({
                        ...prev,
                        [company.id]: { ...draft, activeJobPostQuota: e.target.value },
                      }))
                    }
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-ink-muted">
                  <span>{copy.unlockCredits}</span>
                  <input
                    type="number"
                    min={0}
                    data-testid={`admin-quota-unlock-${company.id}`}
                    className="field h-8 w-24 text-xs"
                    value={draft.cvUnlockCredits}
                    onChange={(e) =>
                      setQuotaDrafts((prev) => ({
                        ...prev,
                        [company.id]: { ...draft, cvUnlockCredits: e.target.value },
                      }))
                    }
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-ink-muted">
                  <span>{copy.urgentCredits}</span>
                  <input
                    type="number"
                    min={0}
                    data-testid={`admin-quota-urgent-${company.id}`}
                    className="field h-8 w-24 text-xs"
                    value={draft.urgentPostCredits}
                    onChange={(e) =>
                      setQuotaDrafts((prev) => ({
                        ...prev,
                        [company.id]: { ...draft, urgentPostCredits: e.target.value },
                      }))
                    }
                  />
                </label>
                <button
                  type="button"
                  disabled={quotaBusyId === company.id}
                  data-testid={`admin-quota-save-btn-${company.id}`}
                  onClick={() => void handleUpdateQuota(company.id)}
                  className="btn btn-secondary h-8 text-xs"
                >
                  {ext.topUpQuotaBtn}
                </button>
              </div>

              {feedback && (
                <p
                  role="status"
                  className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                    feedback.tone === 'ok'
                      ? 'bg-ok-bg text-ok'
                      : 'bg-danger-bg text-danger'
                  }`}
                >
                  {feedback.message}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
});
