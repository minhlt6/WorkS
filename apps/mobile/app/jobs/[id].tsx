import { useMemo } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { rankRelatedJobs, type RelatedJobComparable } from '@crewlink/maritime-constants';
import type {
  JobSearchResponseDto,
  MaritimeJobDetailDto,
  MaritimeJobListingDto,
} from '@crewlink/shared-types';
import { JobDetail } from '../../src/features/jobs/JobDetail';
import { RelatedJobsSection } from '../../src/features/jobs/RelatedJobsSection';
import { useJobMatcher } from '../../src/features/jobs/useJobMatcher';
import { Page } from '../../src/features/shell/Page';
import { apiRequest } from '../../src/services/api-client';
import { useI18n } from '../../src/store/language.store';
import { Button, clean, Empty, Loading, useCopy } from '../../src/ui';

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
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { dict } = useI18n();
  const c = useCopy();
  const matchJob = useJobMatcher();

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

  const job = fetchedJob ?? cachedFromBoard;

  return (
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
          <JobDetail key={job.id} job={job} match={matchJob(job)} />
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
  );
}
