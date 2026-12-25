import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getLifecycleDictionary } from '@crewlink/maritime-constants';
import type { JobApplicationDto, VesselSpecDto } from '@crewlink/shared-types';
import { Applicants } from '../../src/features/employer/Applicants';
import { CompanyKyc } from '../../src/features/employer/CompanyKyc';
import { EmployerAnalytics } from '../../src/features/employer/EmployerAnalytics';
import { EmployerOnboardingCard } from '../../src/features/employer/EmployerOnboardingCard';
import { Fleet } from '../../src/features/employer/Fleet';
import { ManageJobs } from '../../src/features/employer/ManageJobs';
import { MembersQuota } from '../../src/features/employer/MembersQuota';
import { PostJob } from '../../src/features/employer/PostJob';
import { RoleGuard } from '../../src/features/shell/guards';
import { Page } from '../../src/features/shell/Page';
import { api, apiRequest } from '../../src/services/api-client';
import { useAuthStore } from '../../src/store/auth.store';
import { useI18n } from '../../src/store/language.store';
import { Button, clean, Notice, Tabs, useCopy } from '../../src/ui';

type Tab =
  | 'POST_JOB'
  | 'MANAGE_JOBS'
  | 'ATS'
  | 'FLEET'
  | 'COMPANY_KYC'
  | 'MEMBERS_QUOTA'
  | 'ANALYTICS';

export default function EmployerScreen() {
  return (
    <RoleGuard allow={['EMPLOYER']}>
      <EmployerConsole />
    </RoleGuard>
  );
}

function EmployerConsole() {
  const userId = useAuthStore((s) => s.user?.id);
  const { language, dict, fmt } = useI18n();
  const t = dict.employer;
  const life = getLifecycleDictionary(language).employerExtended;
  const c = useCopy();
  const [tab, setTab] = useState<Tab>('POST_JOB');

  const company = useQuery({
    queryKey: ['employer-company', userId],
    queryFn: () => api.employer.getCompany(),
  });
  const fleet = useQuery({
    queryKey: ['employer-fleet', userId],
    queryFn: () => apiRequest<VesselSpecDto[]>('/employer/fleet', { authenticated: true }),
  });
  const employerJobs = useQuery({
    queryKey: ['employer-jobs', userId],
    queryFn: () => api.employer.getEmployerJobs(),
  });
  const applications = useQuery({
    queryKey: ['marketplace-applications', userId],
    queryFn: () => apiRequest<JobApplicationDto[]>('/applications', { authenticated: true }),
  });
  const failed = fleet.isError || applications.isError;

  return (
    <Page title={clean(dict.header.navEmployer)} maxWidth={1040}>
      {company.data && company.data.verifyStatus !== 'VERIFIED' && (
        <Notice tone={company.data.verifyStatus === 'REJECTED' ? 'danger' : 'sand'}>
          {company.data.verifyStatus === 'REJECTED'
            ? fmt(life.rejectedKycBanner, { reason: company.data.kycRejectionReason ?? '—' })
            : life.pendingKycBanner}
        </Notice>
      )}
      <EmployerOnboardingCard
        userId={userId}
        company={company.data}
        fleetCount={fleet.data?.length ?? 0}
        jobsCount={employerJobs.data?.length ?? 0}
        onSelectTab={(nextTab) => setTab(nextTab)}
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { key: 'POST_JOB', label: clean(t.tabPostJob) },
          { key: 'MANAGE_JOBS', label: life.tabManageJobs },
          { key: 'ATS', label: fmt(t.tabAts, { count: applications.data?.length ?? 0 }) },
          { key: 'FLEET', label: fmt(t.tabFleet, { count: fleet.data?.length ?? 0 }) },
          { key: 'COMPANY_KYC', label: life.tabCompanyKyc },
          { key: 'MEMBERS_QUOTA', label: `${life.tabMembers} & ${life.tabQuota}` },
          {
            key: 'ANALYTICS',
            testID: 'employer-tab-analytics',
            label: language === 'vi' ? 'Thống kê' : 'Analytics',
          },
        ]}
      />
      {failed && (
        <Notice tone="danger" title={c('resultsLoadError')}>
          <Button
            kind="secondary"
            size="sm"
            style={{ alignSelf: 'flex-start' }}
            label={c('retry')}
            onPress={() => {
              void fleet.refetch();
              void applications.refetch();
            }}
          />
        </Notice>
      )}
      {tab === 'POST_JOB' && (
        <PostJob
          fleet={fleet.data ?? []}
          defaultCompany={company.data?.name ?? applications.data?.[0]?.companyName ?? ''}
        />
      )}
      {tab === 'MANAGE_JOBS' && <ManageJobs />}
      {tab === 'ATS' && !applications.isError && (
        <Applicants applications={applications.data ?? []} loading={applications.isPending} />
      )}
      {tab === 'FLEET' && !fleet.isError && (
        <Fleet fleet={fleet.data ?? []} loading={fleet.isPending} />
      )}
      {tab === 'COMPANY_KYC' && <CompanyKyc />}
      {tab === 'MEMBERS_QUOTA' && <MembersQuota />}
      {tab === 'ANALYTICS' && <EmployerAnalytics />}
    </Page>
  );
}
