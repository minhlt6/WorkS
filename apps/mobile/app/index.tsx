import { useCallback, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import {
  getDepartmentFilterLabel,
  type MaritimeDepartment,
} from '@crewlink/maritime-constants';
import type { JobSearchResponseDto, MaritimeJobListingDto } from '@crewlink/shared-types';
import { getCompactFilterLabels } from '../src/constants/filter-bar-i18n';
import { useM5Copy } from '../src/constants/m5-i18n';
import {
  countFilters,
  describeWorkplace,
  EMPTY_FILTERS,
  type JobFilters,
  type Workplace,
} from '../src/features/jobs/filters';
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
import {
  bp,
  Button,
  color,
  Empty,
  Icon,
  type IconName,
  Loading,
  radius,
  Row,
  Select,
  space,
  T,
  Tap,
  useCopy,
} from '../src/ui';

const DEPT_CARDS: readonly {
  code: 'ALL' | MaritimeDepartment;
  icon: IconName;
}[] = [
  { code: 'ALL', icon: 'compass' },
  { code: 'DECK', icon: 'anchor' },
  { code: 'ENGINE', icon: 'settings' },
  { code: 'ELECTRO', icon: 'cpu' },
  { code: 'GALLEY', icon: 'coffee' },
];

export default function JobBoardScreen() {
  const { width } = useWindowDimensions();
  const compact = width < bp.compact;
  const twoColumns = width >= bp.desktop;
  const { language, dict, extra, fmt } = useI18n();
  const labels = getCompactFilterLabels(language);
  const m5 = useM5Copy();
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
  const patchFilters = useCallback(
    (patch: Partial<JobFilters>) => setFilters((f) => ({ ...f, ...patch })),
    [],
  );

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

  // Giữ danh sách chưa lọc làm nguồn thống kê bộ phận & đề xuất, tránh gọi thêm GET /jobs.
  const pool = useRef<MaritimeJobListingDto[]>([]);
  if (!isFiltered && data?.items.length) pool.current = data.items;

  const sourcePool = pool.current.length ? pool.current : (data?.items ?? []);

  const deptCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: sourcePool.length,
      DECK: 0,
      ENGINE: 0,
      ELECTRO: 0,
      GALLEY: 0,
    };
    for (const item of sourcePool) {
      counts[item.department] = (counts[item.department] ?? 0) + 1;
    }
    return counts;
  }, [sourcePool]);

  const matchJob = useJobMatcher();
  const recommendations = useRecommendations(sourcePool, recentSearches, matchJob);

  const rows = useMemo(() => {
    const scored = (data?.items ?? []).map((job) => ({ job, match: matchJob(job) }));
    if (sortBy !== 'match_desc') return scored;
    return scored.sort(
      (a, b) =>
        (b.match?.totalScore ?? 0) - (a.match?.totalScore ?? 0) ||
        Number(b.job.isUrgent) - Number(a.job.isUrgent),
    );
  }, [data?.items, matchJob, sortBy]);

  const resetAll = useCallback(() => {
    setKeyword('');
    setFilters(EMPTY_FILTERS);
    setPickedSort(null);
    setWorkplaceFilter({
      workRegion: 'ALL',
      workCountry: 'ALL',
      joiningPortCode: 'ALL',
      locationQuery: '',
    });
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

  // Khi nhấn vào tin tuyển dụng mới mở sang trang chi tiết /jobs/[id], không ép mở sẵn tin đầu tiên ở trang chủ.
  const openJobDetail = useCallback(
    (job: MaritimeJobListingDto) => {
      recordViewedJob(job.id);
      router.push(`/jobs/${job.id}` as never);
    },
    [recordViewedJob],
  );

  const workplace: Workplace = { region, country, port };
  const setWorkplace = (w: Workplace) =>
    setWorkplaceFilter({ workRegion: w.region, workCountry: w.country, joiningPortCode: w.port });

  const j = dict.jobBoard;
  const stats = data?.stats;
  const visibleRecommendations = recommendations.filter(
    (r) => !isFiltered || rows.some((x) => x.job.id === r.job.id),
  );

  return (
    <View style={{ flex: 1, minWidth: 0, width: '100%' }}>
      <ScrollView
        style={{ flex: 1, width: '100%' }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.page,
          compact && { padding: space.md, paddingBottom: 44, gap: space.lg },
          twoColumns && { paddingHorizontal: space.xl, paddingTop: space.xl },
        ]}
      >
        {/* 1. Khối Tổng quan Sàn & Bộ tìm kiếm trung tâm */}
        <View style={[styles.heroCard, compact && { padding: 14, gap: space.md }]}>
          <Row wrap gap={compact ? space.md : space.lg} style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: compact ? '100%' : 260, minWidth: 0, gap: 4 }}>
              <T variant="h1" accessibilityRole="header">
                {extra.heroConsole.heading}
              </T>
              <T variant="small" tone="inkSoft">
                {extra.heroConsole.subtitle}
              </T>
            </View>
            {stats && (
              <Row wrap gap={compact ? 6 : space.sm} style={{ maxWidth: '100%' }}>
                <StatPill
                  icon="briefcase"
                  value={stats.totalActiveJobs}
                  label={j.statActivePositions}
                  tone="primary"
                  compact={compact}
                />
                <StatPill
                  icon="zap"
                  value={stats.urgentJobs}
                  label={j.statUrgentVessels}
                  tone="urgent"
                  compact={compact}
                />
                <StatPill
                  icon="shield"
                  value={stats.verifiedCompanies}
                  label={j.statVerifiedCompanies}
                  tone="ok"
                  compact={compact}
                />
              </Row>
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

        {/* 2. Lối tắt Tổng quan theo Bộ phận Tàu biển */}
        {sourcePool.length > 0 && (
          <View style={{ gap: space.sm }}>
            <T variant="label" tone="inkMuted">
              {m5('overviewDepartmentsHeading')}
            </T>
            <Row wrap gap={space.sm}>
              {DEPT_CARDS.map((dept) => {
                const activeDept = filters.department === dept.code;
                const label =
                  dept.code === 'ALL'
                    ? m5('overviewAllDepts')
                    : getDepartmentFilterLabel(dept.code, language);
                const count =
                  dept.code === 'ALL'
                    ? (stats?.totalActiveJobs ?? deptCounts.ALL ?? 0)
                    : (deptCounts[dept.code] ?? 0);
                return (
                  <Tap
                    key={dept.code}
                    testID={`dept-overview-${dept.code.toLowerCase()}`}
                    accessibilityState={{ selected: activeDept }}
                    onPress={() =>
                      patchFilters({
                        department: activeDept && dept.code !== 'ALL' ? 'ALL' : dept.code,
                        rankCode: 'ALL',
                      })
                    }
                    style={({ hovered }) => [
                      styles.deptCard,
                      compact && { flexBasis: '46%', paddingHorizontal: 10, paddingVertical: 8 },
                      hovered && { borderColor: color.lineStrong },
                      activeDept && {
                        borderColor: color.primary,
                        backgroundColor: color.shoal,
                      },
                    ]}
                  >
                    <Row gap={8} style={{ alignItems: 'center' }}>
                      <Icon
                        name={dept.icon}
                        size={16}
                        tone={activeDept ? 'primary' : 'inkSoft'}
                      />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <T
                          variant="label"
                          weight={600}
                          tone={activeDept ? 'primary' : 'ink'}
                          numberOfLines={1}
                        >
                          {label}
                        </T>
                        <T variant="tiny" tone="inkMuted" numberOfLines={1}>
                          {`${count} ${m5('overviewJobsSuffix')}`}
                        </T>
                      </View>
                    </Row>
                  </Tap>
                );
              })}
            </Row>
          </View>
        )}

        {/* 3. Mục Đề xuất cho người dùng (khi có gợi ý phù hợp) */}
        {!isPending && visibleRecommendations.length > 0 && (
          <View style={styles.recommendSection}>
            <T variant="h2">{c('recommended')}</T>
            <View style={[styles.grid, twoColumns && styles.gridTwoCols]}>
              {visibleRecommendations.map(({ job, reason }) => (
                <View key={job.id} style={twoColumns ? styles.gridCell : undefined}>
                  <JobRow job={job} reason={reason} onSelect={openJobDetail} />
                </View>
              ))}
            </View>
          </View>
        )}

        {/* 4. Danh sách Tin tuyển dụng Hàng hải (Dạng lưới tổng quan, nhấn vào từng thẻ để xem chi tiết) */}
        <View style={{ gap: space.md, minWidth: 0 }}>
          <Row wrap gap={space.sm} style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <T
              variant="h2"
              accessibilityLiveRegion="polite"
              style={{ flexGrow: 1, flexShrink: 1, flexBasis: compact ? '100%' : 220, minWidth: 0 }}
            >
              {isFetching && !data
                ? j.filtering
                : fmt(j.matchingVesselsCount, { count: data?.total ?? 0 })}
            </T>
            <View style={{ width: compact ? '100%' : 200, maxWidth: '100%', minWidth: 0 }}>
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
            <View style={[styles.grid, twoColumns && styles.gridTwoCols]}>
              {rows.map(({ job, match }) => (
                <View key={job.id} style={twoColumns ? styles.gridCell : undefined}>
                  <JobRow
                    job={job}
                    score={match?.totalScore}
                    saved={isSeafarer && savedJobIds.includes(job.id)}
                    onSelect={openJobDetail}
                    onToggleSave={isSeafarer ? toggleSavedJob : undefined}
                  />
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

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

function StatPill({
  icon,
  value,
  label,
  tone,
  compact,
}: {
  icon: IconName;
  value: number;
  label: string;
  tone: 'primary' | 'urgent' | 'ok';
  compact?: boolean;
}) {
  const iconTone: keyof typeof color =
    tone === 'urgent' ? 'danger' : tone === 'ok' ? 'ok' : 'primary';
  return (
    <View style={[styles.statPill, compact && { paddingHorizontal: 10, paddingVertical: 5 }]}>
      <Icon name={icon} size={13} tone={iconTone} />
      <T variant="strong" weight={700} tone={iconTone}>
        {String(value)}
      </T>
      <T variant="tiny" tone="inkSoft" style={{ flexShrink: 1 }}>
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    width: '100%',
    minWidth: 0,
    maxWidth: 1260,
    alignSelf: 'center',
    padding: space.lg,
    paddingBottom: 56,
    gap: space.xl,
  },
  heroCard: {
    gap: space.lg,
    zIndex: 10,
    minWidth: 0,
    maxWidth: '100%',
    padding: space.lg,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    minWidth: 0,
    maxWidth: '100%',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: color.sunken,
    borderWidth: 1,
    borderColor: color.line,
  },
  deptCard: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 160,
    minWidth: 0,
    maxWidth: '100%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  recommendSection: {
    gap: space.md,
    minWidth: 0,
    paddingBottom: space.lg,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
  },
  grid: {
    gap: space.md,
    minWidth: 0,
    width: '100%',
  },
  gridTwoCols: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'stretch',
  },
  gridCell: {
    width: '49%',
    maxWidth: '49%',
    minWidth: 0,
  },
});
