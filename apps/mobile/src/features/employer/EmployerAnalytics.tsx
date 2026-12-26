import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { getRankName } from '@crewlink/maritime-constants';
import type { JobRecruitmentBreakdownDto } from '@crewlink/shared-types';
import { api } from '../../services/api-client';
import { useAuthStore } from '../../store/auth.store';
import { useI18n } from '../../store/language.store';
import {
  Badge,
  Button,
  Card,
  Divider,
  Empty,
  Fact,
  Loading,
  Meter,
  Row,
  SectionTitle,
  space,
  T,
  useCopy,
} from '../../ui';

function pct(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.min(100, Math.round((part / whole) * 1000) / 10);
}

function statusBadgeTone(status: JobRecruitmentBreakdownDto['status']) {
  if (status === 'ACTIVE') return 'ok' as const;
  if (status === 'PENDING_KYC') return 'sand' as const;
  return 'neutral' as const;
}

export function EmployerAnalytics() {
  const userId = useAuthStore((s) => s.user?.id);
  const { language } = useI18n();
  const c = useCopy();
  const isVi = language === 'vi';

  const analyticsQuery = useQuery({
    queryKey: ['employer-analytics', userId],
    queryFn: () => api.employer.getAnalytics(),
  });

  if (analyticsQuery.isPending) {
    return (
      <Card>
        <Loading label={isVi ? 'Đang tải thống kê tuyển dụng...' : 'Loading recruitment analytics...'} />
      </Card>
    );
  }

  if (analyticsQuery.isError || !analyticsQuery.data) {
    return (
      <Card>
        <Empty icon="bar-chart-2" title={c('resultsLoadError')}>
          <Button
            kind="secondary"
            label={c('retry')}
            onPress={() => void analyticsQuery.refetch()}
          />
        </Empty>
      </Card>
    );
  }

  const { funnel, velocity, jobBreakdowns } = analyticsQuery.data;
  const viewToApplyPct = pct(funnel.applications, funnel.views);

  const funnelStages = [
    {
      key: 'views',
      label: isVi ? 'Lượt xem tin tuyển dụng' : 'Job Views',
      count: funnel.views,
      rateLabel: '100%',
      meterValue: funnel.views > 0 ? 100 : 0,
      tone: 'primary' as const,
    },
    {
      key: 'applications',
      label: isVi ? 'Hồ sơ ứng tuyển' : 'Applications',
      count: funnel.applications,
      rateLabel:
        funnel.views > 0
          ? `${viewToApplyPct}% ${isVi ? 'từ lượt xem' : 'of views'}`
          : '—',
      meterValue: funnel.views > 0 ? viewToApplyPct : funnel.applications > 0 ? 100 : 0,
      tone: 'primary' as const,
    },
    {
      key: 'shortlisted',
      label: isVi ? 'Đạt sơ loại (Shortlisted)' : 'Shortlisted',
      count: funnel.shortlisted,
      rateLabel:
        funnel.applications > 0
          ? `${pct(funnel.shortlisted, funnel.applications)}% ${isVi ? 'hồ sơ' : 'of apps'}`
          : '—',
      meterValue: pct(funnel.shortlisted, funnel.applications),
      tone: 'primary' as const,
    },
    {
      key: 'interviewed',
      label: isVi ? 'Phỏng vấn (Interview)' : 'Interviewed',
      count: funnel.interviewed,
      rateLabel:
        funnel.applications > 0
          ? `${pct(funnel.interviewed, funnel.applications)}% ${isVi ? 'hồ sơ' : 'of apps'}`
          : '—',
      meterValue: pct(funnel.interviewed, funnel.applications),
      tone: 'primary' as const,
    },
    {
      key: 'offered',
      label: isVi ? 'Đã gửi Offer nhập tàu' : 'Offered',
      count: funnel.offered,
      rateLabel:
        funnel.applications > 0
          ? `${pct(funnel.offered, funnel.applications)}% ${isVi ? 'hồ sơ' : 'of apps'}`
          : '—',
      meterValue: pct(funnel.offered, funnel.applications),
      tone: 'primary' as const,
    },
    {
      key: 'signedOn',
      label: isVi ? 'Xác nhận nhập tàu (Signed On)' : 'Signed On',
      count: funnel.signedOn,
      rateLabel:
        funnel.applications > 0
          ? `${pct(funnel.signedOn, funnel.applications)}% ${isVi ? 'hồ sơ' : 'of apps'}`
          : '—',
      meterValue: pct(funnel.signedOn, funnel.applications),
      tone: 'ok' as const,
    },
  ];

  const factCell = { flexGrow: 1, flexBasis: 190 } as const;

  return (
    <View testID="employer-analytics-panel" style={{ gap: space.xl }}>
      <Card>
        <SectionTitle
          title={isVi ? 'Phễu chuyển đổi tuyển dụng' : 'Recruitment Conversion Funnel'}
          sub={
            isVi
              ? 'Theo dõi lưu lượng từ lượt xem tin đến số thuyền viên xác nhận nhập tàu.'
              : 'Track candidate progression from job views through confirmed vessel sign-on.'
          }
          action={
            <Button
              kind="ghost"
              size="sm"
              icon="refresh-cw"
              loading={analyticsQuery.isFetching}
              label={isVi ? 'Làm mới' : 'Refresh'}
              onPress={() => void analyticsQuery.refetch()}
            />
          }
        />

        <View style={{ gap: space.md }}>
          {funnelStages.map((stage) => (
            <View key={stage.key} style={{ gap: 6, minWidth: 0 }}>
              <Row wrap gap={space.xs} style={{ justifyContent: 'space-between' }}>
                <T variant="strong" style={{ flexShrink: 1 }}>{stage.label}</T>
                <Row gap={space.sm}>
                  <T variant="small" tone="inkMuted">
                    {stage.rateLabel}
                  </T>
                  <Badge tone={stage.tone} label={String(stage.count)} />
                </Row>
              </Row>
              <Meter value={stage.meterValue} label={stage.label} tone={stage.tone} />
            </View>
          ))}
        </View>

        <Divider />

        <Row wrap gap={space.md}>
          <Badge
            tone="neutral"
            label={
              isVi
                ? `Từ chối: ${funnel.rejected}`
                : `Rejected: ${funnel.rejected}`
            }
          />
          <Badge
            tone="neutral"
            label={
              isVi
                ? `Ứng viên rút đơn: ${funnel.withdrawn}`
                : `Withdrawn: ${funnel.withdrawn}`
            }
          />
        </Row>
      </Card>

      <Card>
        <SectionTitle
          title={isVi ? 'Tốc độ phản hồi & Hiệu suất tuyển dụng' : 'Hiring Velocity & Responsiveness'}
          sub={
            isVi
              ? velocity.noteVi
              : 'Velocity timings are measured strictly from recorded stage transition events without extrapolating historical data.'
          }
        />

        <Row wrap gap={space.xl}>
          <Fact
            style={factCell}
            label={isVi ? 'Tỷ lệ phản hồi ứng viên' : 'Employer Response Rate'}
            value={
              velocity.responseRatePercent !== null
                ? `${velocity.responseRatePercent}% (${velocity.respondedApplicationsCount}/${velocity.trackedApplicationsCount})`
                : '—'
            }
          />
          <Fact
            style={factCell}
            label={isVi ? 'TG phản hồi đầu tiên (TB)' : 'Avg. Time to First Response'}
            value={
              velocity.avgHoursToFirstResponse !== null
                ? `${velocity.avgHoursToFirstResponse} ${isVi ? 'giờ' : 'hrs'}`
                : '—'
            }
          />
          <Fact
            style={factCell}
            label={isVi ? 'TG tuyển & nhập tàu (TB)' : 'Avg. Time to Sign-On'}
            value={
              velocity.avgDaysToSignOn !== null
                ? `${velocity.avgDaysToSignOn} ${isVi ? 'ngày' : 'days'}`
                : '—'
            }
          />
          <Fact
            style={factCell}
            label={isVi ? 'Tỷ lệ chấp nhận Offer' : 'Offer Acceptance Rate'}
            value={
              velocity.offerAcceptanceRatePercent !== null
                ? `${velocity.offerAcceptanceRatePercent}%`
                : '—'
            }
          />
        </Row>
      </Card>

      <Card>
        <SectionTitle
          title={
            isVi
              ? `Hiệu quả theo từng tin tuyển dụng (${jobBreakdowns.length})`
              : `Per-Job Performance Breakdown (${jobBreakdowns.length})`
          }
        />

        {jobBreakdowns.length === 0 ? (
          <Empty
            icon="briefcase"
            title={
              isVi
                ? 'Chưa có tin tuyển dụng nào để thống kê'
                : 'No job postings available for analytics yet'
            }
          />
        ) : (
          <View>
            {jobBreakdowns.map((job, idx) => (
              <View key={job.jobId}>
                {idx > 0 && <Divider />}
                <View style={{ paddingVertical: space.md, gap: space.sm }}>
                  <Row wrap gap={space.sm} style={{ justifyContent: 'space-between' }}>
                    <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0, gap: 2 }}>
                      <T variant="strong">{job.title}</T>
                      <T variant="small" tone="inkMuted">
                        {getRankName(job.rankCode, language, { withShortCode: true })}
                      </T>
                    </View>
                    <Badge tone={statusBadgeTone(job.status)} label={job.status} />
                  </Row>

                  <Row wrap gap={space.lg}>
                    <Fact
                      label={isVi ? 'Lượt xem' : 'Views'}
                      value={String(job.views)}
                    />
                    <Fact
                      label={isVi ? 'Ứng tuyển' : 'Applied'}
                      value={`${job.applications} (${job.conversionViewToApplyPercent}%)`}
                    />
                    <Fact
                      label={isVi ? 'Sơ loại+' : 'Shortlisted+'}
                      value={String(job.shortlistedOrBeyond)}
                    />
                    <Fact
                      label={isVi ? 'Phỏng vấn+' : 'Interview+'}
                      value={String(job.interviewedOrBeyond)}
                    />
                    <Fact
                      label={isVi ? 'Offer+' : 'Offered+'}
                      value={String(job.offeredOrBeyond)}
                    />
                    <Fact
                      label={isVi ? 'Nhập tàu' : 'Signed On'}
                      value={`${job.signedOn} (${job.conversionApplyToSignOnPercent}%)`}
                    />
                  </Row>
                </View>
              </View>
            ))}
          </View>
        )}
      </Card>
    </View>
  );
}
