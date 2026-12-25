'use client';

import { memo, useCallback, useEffect, useState } from 'react';
import { AlertTriangle, FileClock, RefreshCw } from 'lucide-react';
import { type AppLanguage, getLifecycleDictionary } from '@crewlink/maritime-constants';
import type { AdminAuditLogDto, MlcReportDto } from '@crewlink/shared-types';
import { listAuditLogs, listMlcReports, resolveMlcReport } from '@/lib/admin-api';
import { Badge } from './ui';

type SubTab = 'AUDIT_LOGS' | 'MLC_REPORTS';

const COPY: Record<
  AppLanguage,
  {
    auditTitle: string;
    auditSub: string;
    colTime: string;
    colActor: string;
    colSeafarer: string;
    colFileKey: string;
    colIp: string;
    emptyAudit: string;
    reportsTitle: string;
    reportsSub: string;
    emptyReports: string;
    reporter: string;
    target: string;
    adminNotePlaceholder: string;
    pauseJobLabel: string;
    saveDecision: string;
    allStatus: string;
  }
> = {
  vi: {
    auditTitle: 'Nhật ký Truy cập Tài liệu Nhạy cảm (Document Audit Logs)',
    auditSub: 'Theo dõi mọi lượt xem giấy tờ S3 riêng tư theo Nghị định 13/2023/NĐ-CP.',
    colTime: 'Thời gian',
    colActor: 'Người xem',
    colSeafarer: 'Chủ sở hữu (Thuyền viên)',
    colFileKey: 'Đường dẫn S3',
    colIp: 'Địa chỉ IP',
    emptyAudit: 'Chưa có lượt truy cập tài liệu nhạy cảm nào được ghi nhận.',
    reportsTitle: 'Xử lý Báo cáo Vi phạm Chuẩn MLC 2006',
    reportsSub: 'Kiểm tra tố cáo thu phí môi giới trái phép, tin tuyển dụng giả mạo hoặc sai lệch hợp đồng.',
    emptyReports: 'Chưa có báo cáo vi phạm MLC 2006 nào.',
    reporter: 'Người báo cáo',
    target: 'Đối tượng bị báo cáo',
    adminNotePlaceholder: 'Ghi chú xử lý của Admin gửi người báo cáo...',
    pauseJobLabel: 'Tạm ẩn tin tuyển dụng liên quan',
    saveDecision: 'Cập nhật xử lý',
    allStatus: 'Tất cả trạng thái',
  },
  en: {
    auditTitle: 'Sensitive Document Audit Logs',
    auditSub: 'Track every private S3 document view in compliance with Decree 13/2023/ND-CP.',
    colTime: 'Timestamp',
    colActor: 'Actor',
    colSeafarer: 'Owner (Seafarer)',
    colFileKey: 'S3 File Key',
    colIp: 'IP Address',
    emptyAudit: 'No sensitive document access logs recorded yet.',
    reportsTitle: 'MLC 2006 Violation Reports',
    reportsSub: 'Investigate reports of illegal brokerage fees, fake vacancies, or misleading contract terms.',
    emptyReports: 'No MLC 2006 violation reports found.',
    reporter: 'Reporter',
    target: 'Reported Job / Company',
    adminNotePlaceholder: 'Admin resolution note...',
    pauseJobLabel: 'Pause linked job posting',
    saveDecision: 'Update Resolution',
    allStatus: 'All statuses',
  },
  zh: {
    auditTitle: '敏感文档访问审计日志',
    auditSub: '依据第 13/2023/ND-CP 号法令追踪所有私有 S3 文档访问记录。',
    colTime: '时间',
    colActor: '访问人',
    colSeafarer: '文档所有者（船员）',
    colFileKey: 'S3 路径',
    colIp: 'IP 地址',
    emptyAudit: '暂无敏感文档访问记录。',
    reportsTitle: 'MLC 2006 违规举报处理',
    reportsSub: '处理违规中介费、虚假职位或合同欺诈举报。',
    emptyReports: '暂无 MLC 2006 违规举报。',
    reporter: '举报人',
    target: '被举报职位 / 公司',
    adminNotePlaceholder: '管理员处理备注...',
    pauseJobLabel: '暂停关联职位',
    saveDecision: '保存处理结果',
    allStatus: '所有状态',
  },
  ja: {
    auditTitle: '機微書類アクセス監査ログ',
    auditSub: '政令 13/2023/ND-CP に基づき S3 機密書類の閲覧履歴を追跡します。',
    colTime: '日時',
    colActor: '閲覧者',
    colSeafarer: '所有者（船員）',
    colFileKey: 'S3 キー',
    colIp: 'IP アドレス',
    emptyAudit: '監査ログはまだ記録されていません。',
    reportsTitle: 'MLC 2006 違反報告の処理',
    reportsSub: '違法な紹介手数料、虚偽求人、契約相違などの報告を調査・処理します。',
    emptyReports: 'MLC 2006 違反報告はありません。',
    reporter: '報告者',
    target: '対象求人・企業',
    adminNotePlaceholder: '管理者メモ...',
    pauseJobLabel: '関連求人を一時停止する',
    saveDecision: '処理を更新',
    allStatus: 'すべて',
  },
  ko: {
    auditTitle: '민감 서류 열람 감사 로그',
    auditSub: '시행령 13/2023/ND-CP에 따라 모든 비공개 S3 서류 열람 내역을 추적합니다.',
    colTime: '일시',
    colActor: '열람자',
    colSeafarer: '소유자 (선원)',
    colFileKey: 'S3 파일 키',
    colIp: 'IP 주소',
    emptyAudit: '기록된 문서 열람 로그가 없습니다.',
    reportsTitle: 'MLC 2006 위반 신고 처리',
    reportsSub: '불법 알선 수수료, 허위 공고, 계약 조건 오도 신고를 조사 및 처리합니다.',
    emptyReports: 'MLC 2006 위반 신고가 없습니다.',
    reporter: '신고자',
    target: '신고 대상 공고 / 기업',
    adminNotePlaceholder: '관리자 처리 메모...',
    pauseJobLabel: '연결된 공고 일시 중지',
    saveDecision: '처리 저장',
    allStatus: '전체 상태',
  },
};

export const AuditAndReportsPanel = memo(function AuditAndReportsPanel({
  language,
  initialSubTab = 'AUDIT_LOGS',
}: {
  language: AppLanguage;
  initialSubTab?: SubTab;
}) {
  const ext = getLifecycleDictionary(language).adminExtended;
  const copy = COPY[language] ?? COPY.vi;

  const [subTab, setSubTab] = useState<SubTab>(initialSubTab);
  const [logs, setLogs] = useState<AdminAuditLogDto[]>([]);
  const [reports, setReports] = useState<MlcReportDto[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [drafts, setDrafts] = useState<
    Record<string, { status: MlcReportDto['status']; adminNote: string; pauseJob: boolean }>
  >({});
  const [busyReportId, setBusyReportId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [auditData, reportData] = await Promise.all([
        listAuditLogs(100),
        listMlcReports(statusFilter),
      ]);
      setLogs(auditData);
      setReports(reportData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu kiểm toán & báo cáo');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const getDraft = (report: MlcReportDto) =>
    drafts[report.id] ?? {
      status: report.status,
      adminNote: report.adminNote ?? '',
      pauseJob: false,
    };

  const handleResolveReport = async (report: MlcReportDto) => {
    const draft = getDraft(report);
    setBusyReportId(report.id);
    setError(null);
    try {
      const updated = await resolveMlcReport(report.id, {
        status: draft.status,
        adminNote: draft.adminNote.trim() || undefined,
        pauseJob: draft.pauseJob,
      });
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cập nhật xử lý báo cáo thất bại');
    } finally {
      setBusyReportId(null);
    }
  };

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="inline-flex rounded-lg bg-sunken p-1">
          <button
            type="button"
            data-testid="admin-subtab-audit-logs"
            onClick={() => setSubTab('AUDIT_LOGS')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              subTab === 'AUDIT_LOGS'
                ? 'bg-white text-primary shadow-sm'
                : 'text-ink-soft hover:text-ink'
            }`}
          >
            <FileClock size={14} aria-hidden />
            {ext.tabAuditLogs} ({logs.length})
          </button>
          <button
            type="button"
            data-testid="admin-subtab-mlc-reports"
            onClick={() => setSubTab('MLC_REPORTS')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              subTab === 'MLC_REPORTS'
                ? 'bg-white text-primary shadow-sm'
                : 'text-ink-soft hover:text-ink'
            }`}
          >
            <AlertTriangle size={14} aria-hidden />
            {ext.tabMlcReports} ({reports.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          {subTab === 'MLC_REPORTS' && (
            <select
              className="field h-8 w-auto text-xs"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">{copy.allStatus}</option>
              <option value="OPEN">OPEN</option>
              <option value="INVESTIGATING">INVESTIGATING</option>
              <option value="RESOLVED">RESOLVED</option>
              <option value="DISMISSED">DISMISSED</option>
            </select>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadData()}
            className="btn btn-secondary h-8 px-3 text-xs"
          >
            <RefreshCw size={14} aria-hidden className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="border-b border-line bg-danger-bg px-4 py-2.5 text-xs font-medium text-danger">
          {error}
        </p>
      )}

      {subTab === 'AUDIT_LOGS' ? (
        <div>
          <div className="border-b border-line px-4 py-3">
            <h2 className="text-base font-semibold">{copy.auditTitle}</h2>
            <p className="mt-0.5 text-xs text-ink-soft">{copy.auditSub}</p>
          </div>
          {logs.length === 0 ? (
            <p className="px-4 py-10 text-center text-ink-muted">
              {loading ? '...' : copy.emptyAudit}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead className="table-head bg-canvas">
                  <tr>
                    <th>{copy.colTime}</th>
                    <th>{copy.colActor}</th>
                    <th>{copy.colSeafarer}</th>
                    <th>{copy.colFileKey}</th>
                    <th>{copy.colIp}</th>
                  </tr>
                </thead>
                <tbody className="table-body">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-canvas">
                      <td className="whitespace-nowrap text-xs text-ink-soft">
                        {new Date(log.createdAt).toLocaleString(
                          language === 'vi' ? 'vi-VN' : 'en-US',
                        )}
                      </td>
                      <td>
                        <p className="font-medium">{log.actorName || log.actorUserId}</p>
                        <p className="text-xs text-ink-muted">
                          {log.actorEmail ?? ''} {log.actorRole ? `• ${log.actorRole}` : ''}
                        </p>
                      </td>
                      <td className="text-xs">{log.seafarerName || log.seafarerId || '—'}</td>
                      <td className="max-w-xs truncate font-mono text-xs text-primary">
                        {log.privateFileKey}
                      </td>
                      <td className="whitespace-nowrap font-mono text-xs text-ink-muted">
                        {log.ipAddress ?? '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div>
          <div className="border-b border-line px-4 py-3">
            <h2 className="text-base font-semibold">{copy.reportsTitle}</h2>
            <p className="mt-0.5 text-xs text-ink-soft">{copy.reportsSub}</p>
          </div>
          {reports.length === 0 ? (
            <p className="px-4 py-10 text-center text-ink-muted">
              {loading ? '...' : copy.emptyReports}
            </p>
          ) : (
            <ul>
              {reports.map((rep) => {
                const draft = getDraft(rep);
                const busy = busyReportId === rep.id;
                return (
                  <li
                    key={rep.id}
                    data-testid={`admin-mlc-report-${rep.id}`}
                    className="space-y-3 border-b border-line px-4 py-4 last:border-b-0"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="urgent">{rep.reasonCode}</Badge>
                          <Badge
                            tone={
                              rep.status === 'RESOLVED'
                                ? 'ok'
                                : rep.status === 'DISMISSED'
                                  ? 'neutral'
                                  : 'danger'
                            }
                          >
                            {rep.status}
                          </Badge>
                          <span className="text-xs text-ink-muted">
                            {new Date(rep.createdAt).toLocaleString(
                              language === 'vi' ? 'vi-VN' : 'en-US',
                            )}
                          </span>
                        </div>
                        <p className="text-sm font-medium">{rep.description}</p>
                        <p className="text-xs text-ink-soft">
                          {copy.reporter}: {rep.reporterName ?? rep.reporterUserId}
                          {rep.companyName || rep.jobTitle
                            ? ` • ${copy.target}: ${[rep.companyName, rep.jobTitle].filter(Boolean).join(' — ')}`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 rounded-lg bg-canvas p-3">
                      <select
                        className="field h-8 w-auto text-xs"
                        value={draft.status}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [rep.id]: {
                              ...draft,
                              status: e.target.value as MlcReportDto['status'],
                            },
                          }))
                        }
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="INVESTIGATING">INVESTIGATING</option>
                        <option value="RESOLVED">RESOLVED</option>
                        <option value="DISMISSED">DISMISSED</option>
                      </select>

                      <input
                        type="text"
                        placeholder={copy.adminNotePlaceholder}
                        className="field h-8 min-w-[220px] flex-1 text-xs"
                        value={draft.adminNote}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [rep.id]: { ...draft, adminNote: e.target.value },
                          }))
                        }
                      />

                      {rep.jobId && (
                        <label className="flex items-center gap-1.5 text-xs text-ink-soft">
                          <input
                            type="checkbox"
                            checked={draft.pauseJob}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [rep.id]: { ...draft, pauseJob: e.target.checked },
                              }))
                            }
                          />
                          <span>{copy.pauseJobLabel}</span>
                        </label>
                      )}

                      <button
                        type="button"
                        disabled={busy}
                        data-testid={`admin-mlc-save-${rep.id}`}
                        onClick={() => void handleResolveReport(rep)}
                        className="btn btn-primary h-8 text-xs"
                      >
                        {copy.saveDecision}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
});
