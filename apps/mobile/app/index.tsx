import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { JobSearchResponseDto, MaritimeJobListingDto } from '@crewlink/shared-types';
import { getCompactFilterLabels } from '../src/constants/filter-bar-i18n';
import {
  countFilters,
  describeWorkplace,
  EMPTY_FILTERS,
  type JobFilters,
  type Workplace,
} from '../src/features/jobs/filters';
import { JobDetail } from '../src/features/jobs/JobDetail';
import { JobRow } from '../src/features/jobs/JobRow';
import { LocationDialog } from '../src/features/jobs/LocationDialog';
import { SearchPanel } from '../src/features/jobs/SearchPanel';
import { useJobMatcher } from '../src/features/jobs/useJobMatcher';
import { useRecommendations } from '../src/features/jobs/useRecommendations';
import { SeafarerOnboardingCard } from '../src/features/shell/SeafarerOnboardingCard';
import { useDebouncedValue } from '../src/hooks/useDebouncedValue';
import { apiRequest } from '../src/services/api-client';
import { useAuthStore } from '../src/store/auth.store';
import { useI18n } from '../src/store/language.store';
import { useSeafarerStore, type RecentJobSearchItem } from '../src/store/seafarer.store';
import { bp, Button, color, Empty, Loading, Row, Select, space, T, useCopy } from '../src/ui';

export default function JobBoardScreen() {
  const { width } = useWindowDimensions();
  const split = width >= bp.desktop;
  const { language, dict, extra, fmt } = useI18n();
  const labels = getCompactFilterLabels(language);
  const c = useCopy();

  const isSeafarer = useAuthStore((s) => s.isHydrated && s.user?.role === 'SEAFARER');
  const region = useSeafarerStore((s) => s.selectedWorkRegion);
  const country = useSeafarerStore((s) => s.selectedWorkCountry);
  const port = useSeafarerStore((s) => s.selectedJoiningPortCode);
  const locationQuery = useSeafarerStore((s) => s.locationQuery);
  const locationOpen = useSeafarerStore((s) => s.isLocationModalOpen);
  const recentSearches = useSeafarerStore((s) => s.recentSearches);
  const savedJobIds = useSeafarerStore((s) => s.savedJobIds);
  const setWorkplaceFilter = useSeafarerStore((s) => s.setWorkplaceFilter);
  const setLocationOpen = useSeafarerStore((s) => s.setLocationModalOpen);
  const recordRecentSearch = useSeafarerStore((s) => s.recordRecentSearch);
  const removeRecentSearch = useSeafarerStore((s) => s.removeRecentSearch);
  const clearRecentSearches = useSeafarerStore((s) => s.clearRecentSearches);
  const recordViewedJob = useSeafarerStore((s) => s.recordViewedJob);
  const toggleSavedJob = useSeafarerStore((s) => s.toggleSavedJob);

  const [keyword, setKeyword] = useState('');
  const [filters, setFilters] = useState<JobFilters>(EMPTY_FILTERS);
  const [pickedSort, setPickedSort] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const patchFilters = useCallback((patch: Partial<JobFilters>) => setFilters((f) => ({ ...f, ...patch })), []);

  const debouncedKeyword = useDebouncedValue(keyword, 250).trim();
  const debouncedLocation = useDebouncedValue(locationQuery, 250).trim();
  const defaultSort = isSeafarer ? 'match_desc' : 'urgent_first';
  const sortBy = pickedSort && (isSeafarer || pickedSort !== 'match_desc') ? pickedSort : defaultSort;

  const queryParams = useMemo(() => {
    const p = new URLSearchParams();
    const set = (key: string, value: string) => {
      if (value && value !== 'ALL') p.set(key, value);
    };
    set('q', debouncedKeyword);
    set('department', filters.department);
    set('rankCode', filters.rankCode);
    set('vesselTypeCode', filters.vesselTypeCode);
    set('routeScope', filters.routeScope);
    set('workRegion', region);
    set('workCountry', country);
    set('joiningPortCode', port);
    set('locationQuery', debouncedLocation);
    if (filters.openGlobalOnly) p.set('crewNationalityMode', 'OPEN_GLOBAL');
    if (filters.urgentOnly) p.set('urgentOnly', 'true');
    if (filters.acceptsNewOnly) p.set('acceptsNewOnly', 'true');
    set('dwtBand', filters.dwtBand);
    p.set('sortBy', sortBy === 'match_desc' ? 'urgent_first' : sortBy);
    return p.toString();
  }, [country, debouncedKeyword, debouncedLocation, filters, port, region, sortBy]);

  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ['marketplace-jobs', queryParams],
    queryFn: () => apiRequest<JobSearchResponseDto>(`/jobs?${queryParams}`),
    placeholderData: (previous) => previous,
  });

  const isFiltered =
    keyword.trim() !== '' ||
    locationQuery.trim() !== '' ||
    countFilters(filters) > 0 ||
    [region, country, port].some((v) => v !== 'ALL');

  // Giữ danh sách chưa lọc làm nguồn đề xuất, tránh gọi thêm GET /jobs.
  const pool = useRef<MaritimeJobListingDto[]>([]);
  if (!isFiltered && data?.items.length) pool.current = data.items;

  const matchJob = useJobMatcher();
  const recommendations = useRecommendations(
    pool.current.length ? pool.current : (data?.items ?? []),
    recentSearches,
    matchJob,
  );

  const rows = useMemo(() => {
    const scored = (data?.items ?? []).map((job) => ({ job, match: matchJob(job) }));
    if (sortBy !== 'match_desc') return scored;
    return scored.sort(
      (a, b) =>
        (b.match?.totalScore ?? 0) - (a.match?.totalScore ?? 0) || Number(b.job.isUrgent) - Number(a.job.isUrgent),
    );
  }, [data?.items, matchJob, sortBy]);

  const active = rows.find((r) => r.job.id === selectedId) ?? rows[0] ?? null;
  const detailScroll = useRef<ScrollView>(null);
  useEffect(() => {
    detailScroll.current?.scrollTo({ y: 0, animated: false });
  }, [active?.job.id]);

  const resetAll = useCallback(() => {
    setKeyword('');
    setFilters(EMPTY_FILTERS);
    setPickedSort(null);
    setWorkplaceFilter({ workRegion: 'ALL', workCountry: 'ALL', joiningPortCode: 'ALL', locationQuery: '' });
  }, [setWorkplaceFilter]);

  const commitSearch = (patch: Partial<JobFilters> = {}) => {
    const f = { ...filters, ...patch };
    recordRecentSearch({
      keyword: patch.rankCode || patch.vesselTypeCode ? '' : keyword,
      department: f.department,
      rankCode: f.rankCode,
      vesselTypeCode: f.vesselTypeCode,
      workRegion: region,
      workCountry: country,
      joiningPortCode: port,
      locationQuery,
    });
  };

  const applyRecent = (item: RecentJobSearchItem) => {
    setKeyword(item.keyword);
    patchFilters({
      department: item.department,
      rankCode: item.rankCode,
      vesselTypeCode: item.vesselTypeCode,
    });
    setWorkplaceFilter({
      workRegion: item.workRegion,
      workCountry: item.workCountry,
      joiningPortCode: item.joiningPortCode,
      locationQuery: item.locationQuery,
    });
  };

  const selectJob = useCallback(
    (job: MaritimeJobListingDto) => {
      recordViewedJob(job.id);
      if (split) setSelectedId(job.id);
      else router.push(`/jobs/${job.id}` as never);
    },
    [recordViewedJob, split],
  );

  const workplace: Workplace = { region, country, port };
  const setWorkplace = (w: Workplace) =>
    setWorkplaceFilter({ workRegion: w.region, workCountry: w.country, joiningPortCode: w.port });

  const j = dict.jobBoard;
  const stats = data?.stats;
  const visibleRecommendations = recommendations.filter((r) => !isFiltered || rows.some((x) => x.job.id === r.job.id));

  const header = (
    <View style={{ gap: space.lg, zIndex: 10 }}>
      <Row wrap gap={space.lg} style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <T variant="h1" accessibilityRole="header">
          {extra.heroConsole.heading}
        </T>
        {stats && (
          <T variant="small" tone="inkSoft">
            {[
              `${stats.totalActiveJobs} ${j.statActivePositions}`,
              `${stats.urgentJobs} ${j.statUrgentVessels}`,
              `${stats.verifiedCompanies} ${j.statVerifiedCompanies}`,
            ].join(' • ')}
          </T>
        )}
      </Row>
      {isSeafarer && <SeafarerOnboardingCard />}
      <SearchPanel
        keyword={keyword}
        onKeyword={setKeyword}
        locationQuery={locationQuery}
        onLocationQuery={(q) => setWorkplaceFilter({ locationQuery: q })}
        workplaceLabel={describeWorkplace(workplace, language)}
        onClearWorkplace={() => setWorkplace({ region: 'ALL', country: 'ALL', port: 'ALL' })}
        onOpenLocation={() => setLocationOpen(true)}
        filters={filters}
        onFilters={patchFilters}
        recentSearches={recentSearches}
        onApplyRecent={applyRecent}
        onRemoveRecent={removeRecentSearch}
        onClearRecents={clearRecentSearches}
        onSubmit={commitSearch}
      />
    </View>
  );

  const list = (
    <View style={{ gap: space.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="strong" accessibilityLiveRegion="polite" style={{ flex: 1 }}>
          {isFetching && !data ? j.filtering : fmt(j.matchingVesselsCount, { count: data?.total ?? 0 })}
        </T>
        <View style={{ width: 178 }}>
          <Select
            label={j.sortUrgentFirst}
            value={sortBy}
            onChange={setPickedSort}
            options={[
              ...(isSeafarer ? [{ value: 'match_desc', label: labels.bestMatchSort }] : []),
              { value: 'urgent_first', label: j.sortUrgentFirst },
              { value: 'salary_desc', label: j.sortSalaryDesc },
              { value: 'sign_on_soon', label: j.sortSignOnSoon },
            ]}
          />
        </View>
      </Row>

      {isPending ? (
        <Loading label={j.filtering} />
      ) : isError && !data ? (
        <Empty icon="wifi-off" title={c('resultsLoadError')}>
          <Button kind="secondary" label={c('retry')} onPress={() => void refetch()} />
        </Empty>
      ) : rows.length === 0 ? (
        <Empty icon="search" title={j.emptyTitle} sub={j.emptySub}>
          <Button kind="secondary" label={j.emptyResetBtn} onPress={resetAll} />
        </Empty>
      ) : (
        <>
          {visibleRecommendations.length > 0 && (
            <View style={styles.recommend}>
              <T variant="h3">{c('recommended')}</T>
              {visibleRecommendations.map(({ job, reason }) => (
                <JobRow
                  key={job.id}
                  job={job}
                  reason={reason}
                  selected={split && active?.job.id === job.id}
                  onSelect={selectJob}
                />
              ))}
            </View>
          )}
          {rows.map(({ job, match }) => (
            <JobRow
              key={job.id}
              job={job}
              score={match?.totalScore}
              selected={split && active?.job.id === job.id}
              saved={isSeafarer && savedJobIds.includes(job.id)}
              onSelect={selectJob}
              onToggleSave={isSeafarer ? toggleSavedJob : undefined}
            />
          ))}
        </>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      {split ? (
        <View style={styles.split}>
          {header}
          <View style={styles.panes}>
            <ScrollView style={{ flex: 43 }} contentContainerStyle={styles.pane}>
              {list}
            </ScrollView>
            <ScrollView ref={detailScroll} style={{ flex: 57 }} contentContainerStyle={styles.pane}>
              {active && <JobDetail key={active.job.id} job={active.job} match={active.match} />}
            </ScrollView>
          </View>
        </View>
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.single}>
          {header}
          {list}
        </ScrollView>
      )}

      <LocationDialog
        visible={locationOpen}
        value={workplace}
        openGlobalOnly={filters.openGlobalOnly}
        countryCounts={stats?.countryCounts}
        recentSearches={recentSearches}
        onClose={() => setLocationOpen(false)}
        onApply={(next, openGlobalOnly) => {
          setWorkplace(next);
          patchFilters({ openGlobalOnly });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  split: {
    flex: 1,
    width: '100%',
    maxWidth: 1440,
    alignSelf: 'center',
    paddingHorizontal: space.xl,
    paddingTop: space.xl,
    gap: space.lg,
  },
  panes: { flex: 1, minHeight: 0, flexDirection: 'row', gap: space.lg },
  pane: { paddingBottom: space.xl, paddingRight: 4 },
  single: { padding: space.lg, paddingBottom: 48, gap: space.xl },
  recommend: { gap: space.sm, paddingBottom: space.lg, borderBottomWidth: 1, borderBottomColor: color.line },
});
