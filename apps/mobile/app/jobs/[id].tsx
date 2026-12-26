import { useMemo } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { JobSearchResponseDto, MaritimeJobDetailDto } from '@crewlink/shared-types';
import { JobDetail } from '../../src/features/jobs/JobDetail';
import { JobRow } from '../../src/features/jobs/JobRow';
import { useJobMatcher } from '../../src/features/jobs/useJobMatcher';
import { Page } from '../../src/features/shell/Page';
import { apiRequest } from '../../src/services/api-client';
import { useI18n } from '../../src/store/language.store';
import { Button, clean, Empty, Loading, space, T, useCopy } from '../../src/ui';

export default function JobDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { dict } = useI18n();
  const c = useCopy();
  const matchJob = useJobMatcher();

  const cachedFromBoard = useMemo<MaritimeJobDetailDto | undefined>(() => {
    if (!id) return undefined;
    const queries = queryClient.getQueriesData<JobSearchResponseDto>({
      queryKey: ['marketplace-jobs'],
    });
    for (const [, boardData] of queries) {
      const found = boardData?.items?.find((item) => item.id === id);
      if (found) {
        const similarJobs = (boardData?.items ?? [])
          .filter((item) => item.id !== id && item.department === found.department)
          .slice(0, 3);
        return {
          ...found,
          similarJobs,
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
          {job.similarJobs.length > 0 && (
            <View style={{ gap: space.md }}>
              <T variant="h2">{dict.jobDetail.similarHeading}</T>
              {job.similarJobs.map((sim) => (
                <JobRow
                  key={sim.id}
                  job={sim}
                  score={matchJob(sim)?.totalScore}
                  onSelect={(next) => router.push(`/jobs/${next.id}` as never)}
                />
              ))}
            </View>
          )}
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
