import { useCallback, useEffect, useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  formatMaritimeSalary,
  rankRelatedJobs,
  type RelatedJobComparable,
} from '@crewlink/maritime-constants';
import type {
  JobApplicationDto,
  JobSearchResponseDto,
  MaritimeJobDetailDto,
  MaritimeJobListingDto,
} from '@crewlink/shared-types';
import { JobDetail } from '../../src/features/jobs/JobDetail';
import { RelatedJobsSection } from '../../src/features/jobs/RelatedJobsSection';
import { useJobMatcher } from '../../src/features/jobs/useJobMatcher';
import { Page } from '../../src/features/shell/Page';
import { api, apiRequest } from '../../src/services/api-client';
import { useAuthStore } from '../../src/store/auth.store';
import { useI18n } from '../../src/store/language.store';
import {
  Button,
  clean,
  Empty,
  Loading,
  Row,
  space,
  T,
  useCopy,
  useScreenSize,
  useTheme,
} from '../../src/ui';

function toComparable(j: MaritimeJobListingDto): RelatedJobComparable {
  return {
    id: j.id,
    rankCode: j.rankCode,
    department: j.department,
    vesselTypeCode: j.vesselTypeCode,
    companyId: j.company.id,
    vesselId: j.vessel?.id ?? null,
    routeScope: j.routeScope,
    joiningPortCode: j.joiningPortCode,
    salaryMin: j.salaryMin,
    salaryMax: j.salaryMax,
    currency: j.currency,
    estimatedSignOnDate: j.estimatedSignOnDate,
    isUrgent: j.isUrgent,
  };
}

export default function JobDetailScreen() {
  const { id, apply } = useLocalSearchParams<{ id: string; apply?: string }>();
  const queryClient = useQueryClient();
  const { compact } = useScreenSize();
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const role = user?.role;
  const isSeafarer = role === 'SEAFARER';
  const { language, dict } = useI18n();
  const isVi = language === 'vi';
  const c = useCopy();
  const matchJob = useJobMatcher();
  const [applyRequestedAt, setApplyRequestedAt] = useState(0);
  const [submittedApp, setSubmittedApp] = useState<JobApplicationDto | null>(null);

  useEffect(() => {
    setSubmittedApp(null);
  }, [id]);

  // Mở tức thì từ cache sàn việc làm; khu liên quan tạm tính bằng cùng thuật toán với Backend.
  const cachedFromBoard = useMemo<MaritimeJobDetailDto | undefined>(() => {
    if (!id) return undefined;
    const queries = queryClient.getQueriesData<JobSearchResponseDto>({
      queryKey: ['marketplace-jobs'],
    });
    for (const [, boardData] of queries) {
      const pool = boardData?.items ?? [];
      const found = pool.find((item) => item.id === id);
      if (found) {
        const ranked = rankRelatedJobs(toComparable(found), pool, toComparable);
        return {
          ...found,
          similarJobs: ranked.map((r) => ({
            ...r.item,
            relatedScore: r.score,
            relatedReasons: r.reasons,
          })),
        };
      }
    }
    return undefined;
  }, [id, queryClient]);

  const { data: fetchedJob, isError, refetch } = useQuery({
    queryKey: ['job-detail', id],
    queryFn: () => apiRequest<MaritimeJobDetailDto>(`/jobs/${id}`),
    enabled: Boolean(id),
    placeholderData: cachedFromBoard,
  });

  const applicationsQuery = useQuery({
    queryKey: ['marketplace-applications', user?.id],
    queryFn: () => api.applications.listApplications(),
    enabled: isSeafarer,
  });

  const job = fetchedJob ?? cachedFromBoard;
  const activeApplication = job
    ? (submittedApp ??
      applicationsQuery.data?.find((a) => a.jobId === job.id && a.stage !== 'WITHDRAWN') ??
      null)
    : null;

  const handleAutoOpenApplyConsumed = useCallback(() => {
    router.setParams({ apply: undefined } as never);
  }, []);

  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <Page maxWidth={880}>
        <Button
          kind="ghost"
          size="sm"
          icon="arrow-left"
          style={{ alignSelf: 'flex-start', marginLeft: -12 }}
          label={clean(dict.jobDetail.backToList)}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
        {job ? (
          <>
            <JobDetail
              key={job.id}
              job={job}
              match={matchJob(job)}
              autoOpenApply={apply === '1'}
              onAutoOpenApplyConsumed={handleAutoOpenApplyConsumed}
              applyRequestedAt={applyRequestedAt}
              onSubmitted={(app) => setSubmittedApp(app)}
            />
            <RelatedJobsSection
              baseJob={job}
              related={job.similarJobs}
              getMatchScore={(sim) => matchJob(sim)?.totalScore}
              onSelect={(next) => router.push(`/jobs/${next.id}` as never)}
              onBrowseAll={() => router.replace('/')}
            />
          </>
        ) : isError ? (
          <Empty icon="alert-circle" title={c('resultsLoadError')}>
            <Button kind="secondary" label={c('retry')} onPress={() => void refetch()} />
          </Empty>
        ) : (
          <Loading label={dict.jobDetail.loadingText} />
        )}
      </Page>

      {compact && job && role !== 'EMPLOYER' && role !== 'ADMIN' && (
        <View
          testID="job-detail-sticky-apply-bar"
          style={{
            borderTopWidth: 1,
            borderTopColor: color.line,
            backgroundColor: color.surface,
            paddingHorizontal: space.md,
            paddingTop: space.sm,
            paddingBottom: !role ? Math.max(space.sm, insets.bottom) : space.sm,
          }}
        >
          <Row gap={space.md} style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <T variant="tiny" tone="inkMuted" numberOfLines={1}>
                {isVi ? 'Mức lương' : 'Salary'}
              </T>
              <T variant="strong" tone="primary" numberOfLines={1}>
                {formatMaritimeSalary(
                  job.salaryMin,
                  job.salaryMax,
                  job.currency,
                  language,
                  job.wageUnit ?? 'PER_MONTH',
                )}
              </T>
            </View>
            {!role ? (
              <Button
                size="md"
                label={isVi ? 'Đăng nhập để nộp hồ sơ' : 'Sign in to apply'}
                onPress={() =>
                  router.push(
                    `/login?redirect=${encodeURIComponent(`/jobs/${job.id}?apply=1`)}` as never,
                  )
                }
              />
            ) : activeApplication ? (
              <Button
                kind="secondary"
                size="md"
                icon="check-circle"
                label={isVi ? 'Đã nộp · Xem tiến trình' : 'Applied · Track'}
                onPress={() => router.push('/my-jobs' as never)}
              />
            ) : (
              <Button
                size="md"
                label={isVi ? 'Nộp hồ sơ' : 'Apply now'}
                onPress={() => setApplyRequestedAt((n) => n + 1)}
              />
            )}
          </Row>
        </View>
      )}
    </View>
  );
}
