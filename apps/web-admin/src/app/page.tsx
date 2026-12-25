'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Anchor,
  Award,
  BookOpen,
  BriefcaseBusiness,
  FileWarning,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import {
  BRAND_CONFIG,
  CERTIFICATE_TYPES,
  formatText,
  getLifecycleDictionary,
  MARITIME_PORTS,
  MARITIME_RANKS,
  VESSEL_TYPES,
} from '@crewlink/maritime-constants';
import type { AuthUserDto, MaritimeJobListingDto } from '@crewlink/shared-types';
import { AuditAndReportsPanel } from '@/components/admin/AuditAndReportsPanel';
import { CatalogPanel } from '@/components/admin/CatalogPanel';
import { CertificatesPanel } from '@/components/admin/CertificatesPanel';
import { KycPanel } from '@/components/admin/KycPanel';
import { OperationsPanel } from '@/components/admin/OperationsPanel';
import { OtaPolicyPanel } from '@/components/admin/OtaPolicyPanel';
import { clean, LanguagePicker } from '@/components/admin/ui';
import { UsersPanel } from '@/components/admin/UsersPanel';
import {
  AdminAuthError,
  type AdminCompanySummary,
  type AdminOverviewExtendedDto,
  clearAdminSession,
  fetchAdminOverview,
  getAdminSession,
  logoutAdmin,
  type MasterCatalogResponseDto,
  updateAdminJobStatus,
  verifyAdminCompany,
} from '@/lib/admin-api';
import { useAdminLanguage } from '@/lib/use-admin-language';

type AdminTab =
  | 'OPERATIONS'
  | 'KYC'
  | 'CATALOG'
  | 'CERTIFICATES'
  | 'USERS'
  | 'AUDIT_REPORTS'
  | 'OTA_POLICY';

const diff = <T,>(before: T | undefined, after: T, test: (value: T) => boolean) =>
  before ? Number(test(after)) - Number(test(before)) : 0;
const shift = (value: number, delta: number) => Math.max(0, value + delta);
const withId = (set: Set<string>, id: string) => new Set(set).add(id);
const withoutId = (set: Set<string>, id: string) => new Set([...set].filter((x) => x !== id));

function applyCompany(
  prev: AdminOverviewExtendedDto,
  company: AdminCompanySummary,
): AdminOverviewExtendedDto {
  const before = prev.companies.find((c) => c.id === company.id);
  const merged: AdminCompanySummary = before ? { ...before, ...company } : company;
  return {
    ...prev,
    stats: {
      ...prev.stats,
      verifiedCompanies: shift(
        prev.stats.verifiedCompanies,
        diff(before, merged, (c) => c.verifyStatus === 'VERIFIED'),
      ),
      pendingKycCompanies: shift(
        prev.stats.pendingKycCompanies,
        diff(before, merged, (c) => c.verifyStatus === 'PENDING'),
      ),
    },
    companies: prev.companies.map((c) => (c.id === merged.id ? merged : c)),
    jobs: prev.jobs.map((j) =>
      j.company.id === merged.id
        ? {
            ...j,
            company: merged,
            status:
              merged.verifyStatus === 'VERIFIED' && j.status === 'PENDING_KYC'
                ? 'ACTIVE'
                : j.status,
          }
        : j,
    ),
  };
}

function applyJob(
  prev: AdminOverviewExtendedDto,
  job: MaritimeJobListingDto,
): AdminOverviewExtendedDto {
  const before = prev.jobs.find((j) => j.id === job.id);
  const active = (j: MaritimeJobListingDto) => j.status === 'ACTIVE';
  return {
    ...prev,
    stats: {
      ...prev.stats,
      totalActiveJobs: shift(prev.stats.totalActiveJobs, diff(before, job, active)),
      urgentJobs: shift(prev.stats.urgentJobs, diff(before, job, (j) => active(j) && j.isUrgent)),
      openGlobalJobs: shift(
        prev.stats.openGlobalJobs,
        diff(before, job, (j) => active(j) && j.crewNationalityMode !== 'VIETNAM_CREW'),
      ),
    },
    jobs: prev.jobs.map((j) => (j.id === job.id ? job : j)),
  };
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const { language, selectLanguage, dict } = useAdminLanguage();
  const t = dict.webAdmin;
  const ext = getLifecycleDictionary(language).adminExtended;

  const [admin, setAdmin] = useState<AuthUserDto | null>(null);
  const [tab, setTab] = useState<AdminTab>('OPERATIONS');
  const [overview, setOverview] = useState<AdminOverviewExtendedDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogCounts, setCatalogCounts] = useState<{
    ranks: number;
    certs: number;
    vessels: number;
    ports: number;
  } | null>(null);
  const [busyCompanies, setBusyCompanies] = useState<Set<string>>(() => new Set());
  const [busyJobs, setBusyJobs] = useState<Set<string>>(() => new Set());

  // AdminAuthError: admin-api đã tự chuyển về trang đăng nhập.
  const report = useCallback((err: unknown, fallback: string) => {
    if (!(err instanceof AdminAuthError)) setError(err instanceof Error ? err.message : fallback);
  }, []);

  const loadOverview = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      setOverview(await fetchAdminOverview());
    } catch (err) {
      report(err, 'Không thể tải dữ liệu quản trị');
    } finally {
      setLoading(false);
    }
  }, [report]);

  useEffect(() => {
    const session = getAdminSession();
    if (session?.user.role !== 'ADMIN') {
      clearAdminSession();
      router.replace('/login');
      return;
    }
    setAdmin(session.user);
    void loadOverview();
  }, [router, loadOverview]);

  useEffect(() => {
    if (admin) document.title = `${BRAND_CONFIG.appName} — ${t.headerTitleSuffix}`;
  }, [admin, t]);

  const handleLogout = async () => {
    await logoutAdmin({ redirect: false });
    router.replace('/login');
  };

  const handleVerifyCompany = useCallback(
    async (id: string, status: 'VERIFIED' | 'REJECTED', rejectionReason?: string) => {
      setBusyCompanies((s) => withId(s, id));
      setError(null);
      try {
        const company = await verifyAdminCompany(id, status, rejectionReason);
        setOverview((prev) => prev && applyCompany(prev, company));
      } catch (err) {
        report(err, 'Cập nhật KYC thất bại');
      } finally {
        setBusyCompanies((s) => withoutId(s, id));
      }
    },
    [report],
  );

  const handleToggleJob = useCallback(
    async (id: string, status: 'ACTIVE' | 'PAUSED', isUrgent: boolean) => {
      setBusyJobs((s) => withId(s, id));
      setError(null);
      try {
        const job = await updateAdminJobStatus(id, { status, isUrgent });
        setOverview((prev) => prev && applyJob(prev, job));
      } catch (err) {
        report(err, 'Cập nhật trạng thái tin tuyển dụng thất bại');
      } finally {
        setBusyJobs((s) => withoutId(s, id));
      }
    },
    [report],
  );

  const handleCatalogSync = useCallback((catalog: MasterCatalogResponseDto) => {
    setCatalogCounts({
      ranks: catalog.ranks.length,
      certs: catalog.certificateTypes.length,
      vessels: catalog.vesselTypes.length,
      ports: catalog.ports.length,
    });
  }, []);

  if (!admin) return <div className="min-h-screen" />;

  const stats = overview?.stats;
  const kpis = [
    {
      label: t.kpiActiveJobs,
      value: stats?.totalActiveJobs,
      sub: formatText(t.kpiUrgentSub, { count: stats?.urgentJobs ?? 0 }),
      testId: 'admin-kpi-active-jobs',
    },
    { label: t.kpiAtsApps, value: stats?.totalApplications, sub: t.kpiAtsSub },
    {
      label: t.kpiCompanies,
      value: stats?.verifiedCompanies,
      sub: formatText(t.kpiPendingKycSub, { count: stats?.pendingKycCompanies ?? 0 }),
      testId: 'admin-kpi-verified-companies',
      attention: (stats?.pendingKycCompanies ?? 0) > 0,
    },
    { label: t.kpiReadySeafarers, value: stats?.readySeafarers, sub: t.kpiReadySub },
  ];

  const tabs = [
    { id: 'OPERATIONS' as const, label: t.tabOperations, Icon: BriefcaseBusiness },
    {
      id: 'KYC' as const,
      label: formatText(t.tabKyc, { count: overview?.companies.length ?? 0 }),
      Icon: ShieldCheck,
    },
    { id: 'CERTIFICATES' as const, label: ext.tabCertificates, Icon: Award },
    { id: 'USERS' as const, label: ext.tabUsers, Icon: Users },
    { id: 'CATALOG' as const, label: t.tabCatalog, Icon: BookOpen },
    {
      id: 'AUDIT_REPORTS' as const,
      label: `${ext.tabAuditLogs} & MLC`,
      Icon: FileWarning,
    },
    { id: 'OTA_POLICY' as const, label: ext.tabOtaPolicy, Icon: Smartphone },
  ];

  const showKpiStrip = tab === 'OPERATIONS' || tab === 'KYC';

  return (
    <div data-testid="admin-dashboard-root" className="min-h-screen lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <aside className="border-b border-line bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-2.5 px-5 py-4">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-white">
            <Anchor size={17} aria-hidden />
          </span>
          <span className="text-base font-bold">{BRAND_CONFIG.appName}</span>
        </div>
        <nav
          aria-label={t.headerTitleSuffix}
          className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible"
        >
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              data-testid={`admin-tab-${id}`}
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => setTab(id)}
              className={`flex shrink-0 items-start gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] leading-5 transition-colors ${
                tab === id
                  ? 'bg-shoal font-semibold text-primary'
                  : 'font-medium text-ink-soft hover:bg-canvas hover:text-ink'
              }`}
            >
              <Icon size={18} aria-hidden className="mt-px shrink-0" />
              {label}
            </button>
          ))}
        </nav>
        <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 lg:mt-auto lg:block lg:py-4">
          <p data-testid="admin-user-email" className="min-w-0 truncate text-[13px] text-ink-soft">
            {admin.email}
          </p>
          <button
            type="button"
            data-testid="admin-logout-btn"
            onClick={() => void handleLogout()}
            className="btn btn-ghost -mx-3 lg:mt-1"
          >
            <LogOut size={16} aria-hidden />
            {language === 'vi' ? 'Đăng xuất' : dict.header.logout}
          </button>
        </div>
      </aside>

      <main className="min-w-0 space-y-6 px-4 py-6 sm:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-xl font-bold">{t.headerTitleSuffix}</h1>
          <div className="flex flex-wrap items-center gap-3">
            <LanguagePicker
              language={language}
              onSelect={selectLanguage}
              label={dict.header.languageModalTitle}
              testIdPrefix="admin-lang"
            />
            <button
              type="button"
              data-testid="admin-refresh-btn"
              disabled={loading}
              onClick={() => void loadOverview()}
              className="btn btn-secondary"
            >
              <RefreshCw size={15} aria-hidden className={loading ? 'animate-spin' : ''} />
              {clean(t.refreshBtn)}
            </button>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            data-testid="admin-dashboard-error"
            className="flex items-center justify-between gap-4 rounded-lg bg-danger-bg px-4 py-3 font-medium text-danger"
          >
            {error}
            <button type="button" aria-label={dict.header.close} onClick={() => setError(null)} className="p-1">
              <X size={16} aria-hidden />
            </button>
          </div>
        )}

        {tab === 'CATALOG' && (
          <p className="text-ink-soft">
            {formatText(t.kpiCatalogCounts, {
              ranks: catalogCounts?.ranks ?? MARITIME_RANKS.length,
              certs: catalogCounts?.certs ?? CERTIFICATE_TYPES.length,
            })}{' '}
            •{' '}
            {formatText(t.kpiCatalogSub, {
              vessels: catalogCounts?.vessels ?? VESSEL_TYPES.length,
              ports: catalogCounts?.ports ?? MARITIME_PORTS.length,
            })}
          </p>
        )}

        {showKpiStrip && (
          <dl className="panel grid grid-cols-2 xl:grid-cols-4">
            {kpis.map((kpi) => (
              <div
                key={kpi.label}
                className="border-line p-4 odd:border-r [&:nth-child(-n+2)]:border-b xl:border-b-0 xl:border-r xl:px-5 xl:last:border-r-0 xl:[&:nth-child(-n+2)]:border-b-0"
              >
                <dt className="text-[13px] font-medium text-ink-soft">{kpi.label}</dt>
                <dd data-testid={kpi.testId} className="mt-1 text-[28px] font-semibold leading-9 tabular-nums">
                  {kpi.value ?? '—'}
                </dd>
                <dd className={`mt-0.5 text-[13px] ${kpi.attention ? 'font-medium text-sand' : 'text-ink-muted'}`}>
                  {kpi.sub}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {tab === 'OPERATIONS' && (
          <OperationsPanel
            overview={overview}
            loading={loading}
            language={language}
            t={t}
            mutatingJobIds={busyJobs}
            onToggleJobStatus={handleToggleJob}
          />
        )}
        {tab === 'KYC' && (
          <KycPanel
            companies={overview?.companies ?? []}
            language={language}
            t={t}
            mutatingCompanyIds={busyCompanies}
            onVerifyCompany={handleVerifyCompany}
          />
        )}
        {tab === 'CERTIFICATES' && <CertificatesPanel language={language} />}
        {tab === 'USERS' && <UsersPanel language={language} currentAdminId={admin.id} />}
        {tab === 'CATALOG' && (
          <CatalogPanel
            query={catalogQuery}
            onQueryChange={setCatalogQuery}
            language={language}
            t={t}
            onCatalogSync={handleCatalogSync}
          />
        )}
        {tab === 'AUDIT_REPORTS' && <AuditAndReportsPanel language={language} />}
        {tab === 'OTA_POLICY' && <OtaPolicyPanel language={language} />}
      </main>
    </div>
  );
}
