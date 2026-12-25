'use client';

import { memo, useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
  type AppLanguage,
  formatMaritimeSalary,
  formatText,
  getApplicationStageLabel,
  getRankName,
  localizeApplicationContent,
  localizeJobContent,
  type UiDictionary,
} from '@crewlink/maritime-constants';
import type {
  AdminOverviewDto,
  JobApplicationDto,
  MaritimeJobListingDto,
  RecruitmentAnalyticsDto,
} from '@crewlink/shared-types';
import { adminFetch } from '@/lib/admin-api';
import { Badge } from './ui';

type Dict = UiDictionary['webAdmin'];
type ToggleJob = (jobId: string, status: 'ACTIVE' | 'PAUSED', isUrgent: boolean) => void;

const SEARCH: Record<AppLanguage, string> = {
  vi: 'Tìm theo vị trí, tàu, công ty',
  en: 'Search position, vessel, company',
  zh: '搜索职位、船舶、公司',
  ja: '職位・船舶・会社で検索',
  ko: '직책, 선박, 회사 검색',
};
const NO_RESULT: Record<AppLanguage, string> = {
  vi: 'Không có tin nào khớp. Thử từ khóa khác.',
  en: 'No matching vacancies. Try another keyword.',
  zh: '没有匹配的职位，请更换关键词。',
  ja: '該当する求人がありません。別のキーワードをお試しください。',
  ko: '일치하는 공고가 없습니다. 다른 검색어를 입력하세요.',
};

function jobStatus(status: string, t: Dict) {
  if (status === 'ACTIVE') return { label: t.statusActive, tone: 'ok' as const };
  if (status === 'PENDING_KYC') return { label: t.statusPendingKyc, tone: 'sand' as const };
  if (status === 'PAUSED') return { label: t.statusPaused, tone: 'neutral' as const };
  return { label: t.statusClosed, tone: 'neutral' as const };
}
const sentence = (s: string) => s.charAt(0) + s.slice(1).toLocaleLowerCase('vi');

const JobRow = memo(function JobRow({
  job,
  language,
  t,
  busy,
  onToggle,
}: {
  job: MaritimeJobListingDto;
  language: AppLanguage;
  t: Dict;
  busy: boolean;
  onToggle: ToggleJob;
}) {
  const loc = localizeJobContent(job, language);
  const status = jobStatus(job.status, t);
  const active = job.status === 'ACTIVE';
  return (
    <tr data-testid={`admin-job-row-${job.id}`} className="hover:bg-canvas">
      <td className="min-w-[220px]">
        <p className="font-semibold">{loc.title}</p>
        <p className="mt-0.5 text-[13px] text-ink-muted">
          {loc.routeLabel} • {t.joiningPrefix}: {job.estimatedSignOnDate}
        </p>
      </td>
      <td className="min-w-[140px]">{loc.companyName}</td>
      <td className="whitespace-nowrap font-medium tabular-nums">
        {formatMaritimeSalary(job.salaryMin, job.salaryMax, job.currency, language)}
      </td>
      <td className="text-right tabular-nums">{job.appliedCount}</td>
      <td>
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={status.tone}>{sentence(status.label)}</Badge>
          {job.isUrgent && <Badge tone="urgent">{sentence(t.urgentTag)}</Badge>}
        </div>
      </td>
      <td>
        <div className="flex justify-end gap-1.5">
          <button
            type="button"
            disabled={busy}
            data-testid={`admin-job-toggle-urgent-${job.id}`}
            onClick={() => onToggle(job.id, job.status === 'PAUSED' ? 'PAUSED' : 'ACTIVE', !job.isUrgent)}
            className="btn btn-ghost h-8 px-2"
          >
            {job.isUrgent ? t.removeUrgentBtn : t.markUrgentBtn}
          </button>
          <button
            type="button"
            disabled={busy}
            data-testid={`admin-job-toggle-status-${job.id}`}
            onClick={() => onToggle(job.id, active ? 'PAUSED' : 'ACTIVE', job.isUrgent)}
            className="btn btn-secondary h-8 min-w-[84px] px-2"
          >
            {active ? t.pauseBtn : t.activateBtn}
          </button>
        </div>
      </td>
    </tr>
  );
});

function ApplicationRow({ app, language, t }: { app: JobApplicationDto; language: AppLanguage; t: Dict }) {
  const loc = localizeApplicationContent(app, language);
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line px-4 py-3 last:border-b-0">
      <div className="min-w-0 flex-1 basis-72">
        <p className="font-semibold">{app.candidateName}</p>
        <p className="mt-0.5 text-[13px] text-ink-muted">
          {getRankName(app.currentRankCode, language, { withShortCode: true })} •{' '}
          {formatText(t.seaMonthsUnit, { months: app.totalSeaMonths })}
        </p>
      </div>
      <p className="min-w-0 flex-[1.4] basis-80 text-ink-soft">
        {loc.jobTitle} • {loc.companyName}
      </p>
      <span className="w-20 text-right font-medium tabular-nums">
        {formatText(t.matchScoreTag, { score: app.matchScore })}
      </span>
      <Badge tone={app.stage === 'SIGNED_ON' ? 'ok' : app.stage === 'REJECTED' ? 'neutral' : 'primary'}>
        {getApplicationStageLabel(app.stage, language)}
      </Badge>
    </li>
  );
}

function calcPct(part: number, whole: number): string {
  if (whole <= 0) return '0%';
  return `${Math.min(100, Math.round((part / whole) * 1000) / 10)}%`;
}

function PlatformAnalyticsCard({
  analytics,
  loading,
  language,
}: {
  analytics: RecruitmentAnalyticsDto | null;
  loading: boolean;
  language: AppLanguage;
}) {
  const isVi = language === 'vi';
  if (!analytics && !loading) {
    return null;
  }

  return (
    <section data-testid="admin-recruitment-analytics" className="panel p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
        <div>
          <h2 className="text-base font-semibold">
            {isVi
              ? 'Phễu & Hiệu quả Tuyển dụng Toàn sàn'
              : 'Platform Recruitment Funnel & Velocity'}
          </h2>
          {analytics && (
            <p className="mt-0.5 text-xs text-ink-muted">
              {isVi
                ? analytics.velocity.noteVi
                : 'Velocity metrics are computed strictly from recorded stage transition events without extrapolating historical data.'}
            </p>
          )}
        </div>
        {analytics && (
          <div className="flex flex-wrap gap-1.5">
            <Badge tone="neutral">
              {isVi
                ? `Từ chối: ${analytics.funnel.rejected}`
                : `Rejected: ${analytics.funnel.rejected}`}
            </Badge>
            <Badge tone="neutral">
              {isVi
                ? `Rút đơn: ${analytics.funnel.withdrawn}`
                : `Withdrawn: ${analytics.funnel.withdrawn}`}
            </Badge>
          </div>
        )}
      </div>

      {!analytics ? (
        <p className="py-4 text-sm text-ink-muted">
          {isVi ? 'Đang tải thống kê phễu tuyển dụng...' : 'Loading recruitment funnel analytics...'}
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg bg-canvas p-3">
              <p className="text-xs text-ink-muted">{isVi ? 'Lượt xem tin' : 'Job Views'}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{analytics.funnel.views}</p>
              <p className="text-xs text-ink-soft">100%</p>
            </div>
            <div className="rounded-lg bg-canvas p-3">
              <p className="text-xs text-ink-muted">{isVi ? 'Ứng tuyển' : 'Applications'}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">
                {analytics.funnel.applications}
              </p>
              <p className="text-xs text-ink-soft">
                {analytics.funnel.views > 0
                  ? `${calcPct(analytics.funnel.applications, analytics.funnel.views)} ${isVi ? 'từ xem tin' : 'of views'}`
                  : '—'}
              </p>
            </div>
            <div className="rounded-lg bg-canvas p-3">
              <p className="text-xs text-ink-muted">{isVi ? 'Sơ loại' : 'Shortlisted'}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">
                {analytics.funnel.shortlisted}
              </p>
              <p className="text-xs text-ink-soft">
                {analytics.funnel.applications > 0
                  ? `${calcPct(analytics.funnel.shortlisted, analytics.funnel.applications)} ${isVi ? 'hồ sơ' : 'of apps'}`
                  : '—'}
              </p>
            </div>
            <div className="rounded-lg bg-canvas p-3">
              <p className="text-xs text-ink-muted">{isVi ? 'Phỏng vấn' : 'Interviewed'}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">
                {analytics.funnel.interviewed}
              </p>
              <p className="text-xs text-ink-soft">
                {analytics.funnel.applications > 0
                  ? `${calcPct(analytics.funnel.interviewed, analytics.funnel.applications)} ${isVi ? 'hồ sơ' : 'of apps'}`
                  : '—'}
              </p>
            </div>
            <div className="rounded-lg bg-canvas p-3">
              <p className="text-xs text-ink-muted">{isVi ? 'Đã gửi Offer' : 'Offered'}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{analytics.funnel.offered}</p>
              <p className="text-xs text-ink-soft">
                {analytics.funnel.applications > 0
                  ? `${calcPct(analytics.funnel.offered, analytics.funnel.applications)} ${isVi ? 'hồ sơ' : 'of apps'}`
                  : '—'}
              </p>
            </div>
            <div className="rounded-lg bg-ok-bg p-3">
              <p className="text-xs text-ok">{isVi ? 'Đã nhập tàu' : 'Signed On'}</p>
              <p className="mt-1 text-lg font-semibold text-ok tabular-nums">
                {analytics.funnel.signedOn}
              </p>
              <p className="text-xs text-ok">
                {analytics.funnel.applications > 0
                  ? `${calcPct(analytics.funnel.signedOn, analytics.funnel.applications)} ${isVi ? 'hồ sơ' : 'of apps'}`
                  : '—'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-line pt-3 sm:grid-cols-4">
            <div>
              <p className="text-xs text-ink-muted">
                {isVi ? 'Tỷ lệ phản hồi (Response Rate)' : 'Response Rate'}
              </p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums">
                {analytics.velocity.responseRatePercent !== null
                  ? `${analytics.velocity.responseRatePercent}% (${analytics.velocity.respondedApplicationsCount}/${analytics.velocity.trackedApplicationsCount})`
                  : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">
                {isVi ? 'TG phản hồi đầu (Time-to-First-Response)' : 'Time-to-First-Response'}
              </p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums">
                {analytics.velocity.avgHoursToFirstResponse !== null
                  ? `${analytics.velocity.avgHoursToFirstResponse} ${isVi ? 'giờ' : 'hrs'}`
                  : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">
                {isVi ? 'TG nhập tàu (Time-to-Hire)' : 'Time-to-Hire'}
              </p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums">
                {analytics.velocity.avgDaysToSignOn !== null
                  ? `${analytics.velocity.avgDaysToSignOn} ${isVi ? 'ngày' : 'days'}`
                  : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">
                {isVi ? 'Tỷ lệ nhận Offer (Offer Acceptance)' : 'Offer Acceptance Rate'}
              </p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums">
                {analytics.velocity.offerAcceptanceRatePercent !== null
                  ? `${analytics.velocity.offerAcceptanceRatePercent}%`
                  : '—'}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export const OperationsPanel = memo(function OperationsPanel({
  overview,
  loading,
  language,
  t,
  mutatingJobIds,
  onToggleJobStatus,
}: {
  overview: AdminOverviewDto | null;
  loading: boolean;
  language: AppLanguage;
  t: Dict;
  mutatingJobIds: ReadonlySet<string>;
  onToggleJobStatus: ToggleJob;
}) {
  const [query, setQuery] = useState('');
  const [analytics, setAnalytics] = useState<RecruitmentAnalyticsDto | null>(
    overview?.recruitmentAnalytics ?? null,
  );
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  useEffect(() => {
    if (overview?.recruitmentAnalytics) {
      setAnalytics(overview.recruitmentAnalytics);
    }
  }, [overview?.recruitmentAnalytics]);

  useEffect(() => {
    let cancelled = false;
    setAnalyticsLoading(true);
    adminFetch<RecruitmentAnalyticsDto>('/admin/analytics', { skipAuthRedirect: true })
      .then((res) => {
        if (!cancelled) {
          setAnalytics(res);
        }
      })
      .catch(() => {
        // Non-blocking: Jobs table continues rendering even if analytics endpoint is unavailable
      })
      .finally(() => {
        if (!cancelled) {
          setAnalyticsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const allJobs = overview?.jobs;
  const jobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allJobs ?? [];
    return (allJobs ?? []).filter((job) => {
      const loc = localizeJobContent(job, language);
      return `${loc.title} ${loc.companyName} ${loc.routeLabel}`.toLowerCase().includes(q);
    });
  }, [allJobs, language, query]);

  if (!overview) {
    return <p className="panel px-4 py-10 text-center text-ink-muted">{loading ? t.connectingApi : '—'}</p>;
  }

  return (
    <div className="space-y-6">
      <PlatformAnalyticsCard
        analytics={analytics}
        loading={analyticsLoading}
        language={language}
      />
      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
          <h2 className="text-base font-semibold">
            {formatText(t.jobsTableTitle, { count: overview.jobs.length })}
          </h2>
          <label className="relative w-full sm:w-80">
            <Search size={16} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              aria-label={SEARCH[language]}
              placeholder={SEARCH[language]}
              className="field pl-9"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
        {jobs.length === 0 ? (
          <p className="border-t border-line px-4 py-10 text-center text-ink-muted">{NO_RESULT[language]}</p>
        ) : (
          <div className="overflow-x-auto border-t border-line">
            <table className="w-full border-collapse">
              <thead className="table-head bg-canvas">
                <tr>
                  <th>{t.colPositionVessel}</th>
                  <th>{t.colEmployer}</th>
                  <th>{t.colSalary}</th>
                  <th className="!text-right">{t.colApplicants}</th>
                  <th>{t.colStatus}</th>
                  <th className="!text-right">{t.colActions}</th>
                </tr>
              </thead>
              <tbody className="table-body">
                {jobs.map((job) => (
                  <JobRow
                    key={job.id}
                    job={job}
                    language={language}
                    t={t}
                    busy={mutatingJobIds.has(job.id)}
                    onToggle={onToggleJobStatus}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {overview.recentApplications.length > 0 && (
        <section className="panel">
          <h2 className="border-b border-line px-4 py-4 text-base font-semibold">{t.recentAppsTitle}</h2>
          <ul>
            {overview.recentApplications.map((app) => (
              <ApplicationRow key={app.id} app={app} language={language} t={t} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
});
