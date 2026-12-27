import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  formatJoiningCountdown,
  formatMaritimeSalary,
  getPortName,
  getRankName,
  getRelatedReasonLabel,
  getVesselTypeName,
  type RelatedJobReasonCode,
} from '@crewlink/maritime-constants';
import type { MaritimeJobListingDto, RelatedJobListingDto } from '@crewlink/shared-types';
import { useI18n } from '../../store/language.store';
import {
  Badge,
  bp,
  Button,
  Icon,
  radius,
  Row,
  space,
  T,
  Tap,
  useScreenSize,
  useTheme,
} from '../../ui';

/** Thẻ gọn cho khu "Công việc liên quan": chỉ giữ thông tin ra quyết định + lý do gợi ý. */
const RelatedJobCard = memo(function RelatedJobCard({
  job,
  reasons,
  score,
  onSelect,
}: {
  job: MaritimeJobListingDto;
  reasons: RelatedJobReasonCode[];
  score?: number | null;
  onSelect: (job: MaritimeJobListingDto) => void;
}) {
  const { color } = useTheme();
  const { language } = useI18n();
  const isVi = language === 'vi';
  const dwt = job.vessel?.dwt ?? job.minDwt;
  const joining = formatJoiningCountdown(job.estimatedSignOnDate, language);

  return (
    <Tap
      testID={`related-job-${job.id}`}
      onPress={() => onSelect(job)}
      style={({ hovered }) => [
        styles.card,
        { backgroundColor: color.surface, borderColor: hovered ? color.primary : color.line },
      ]}
    >
      <View style={{ gap: 2, minWidth: 0 }}>
        <T variant="strong" numberOfLines={1}>
          {getRankName(job.rankCode, language, { withShortCode: true })}
        </T>
        <T variant="tiny" tone="inkSoft" numberOfLines={1}>
          {[
            getVesselTypeName(job.vesselTypeCode, language, { short: true }),
            dwt && dwt > 0 ? `${dwt.toLocaleString('en-US')} DWT` : null,
            job.company.name,
          ]
            .filter(Boolean)
            .join(' · ')}
        </T>
      </View>

      <T variant="small" weight={700} tone="primary" numberOfLines={1}>
        {formatMaritimeSalary(
          job.salaryMin,
          job.salaryMax,
          job.currency,
          language,
          job.wageUnit ?? 'PER_MONTH',
        )}
      </T>

      <Row gap={5} style={{ minWidth: 0 }}>
        <Icon name="map-pin" size={12} tone="inkMuted" />
        <T variant="tiny" tone="inkSoft" numberOfLines={1} style={{ flexShrink: 1 }}>
          {`${getPortName(job.joiningPortCode, language, { short: true })} · ${joining.label}`}
        </T>
      </Row>

      <Row wrap gap={5} style={{ marginTop: 'auto' }}>
        {reasons.slice(0, 3).map((code) => (
          <Badge key={code} tone="primary" label={getRelatedReasonLabel(code, language)} />
        ))}
        {job.isUrgent && <Badge tone="urgent" label={isVi ? 'Gấp' : 'Urgent'} />}
        {typeof score === 'number' && (
          <Badge tone="neutral" label={isVi ? `Hợp hồ sơ ${score}/100` : `Match ${score}/100`} />
        )}
      </Row>
    </Tap>
  );
});

export function RelatedJobsSection({
  baseJob,
  related,
  getMatchScore,
  onSelect,
  onBrowseAll,
}: {
  baseJob: MaritimeJobListingDto;
  related: RelatedJobListingDto[];
  getMatchScore?: (job: MaritimeJobListingDto) => number | null | undefined;
  onSelect: (job: MaritimeJobListingDto) => void;
  onBrowseAll: () => void;
}) {
  const { color } = useTheme();
  const { language, dict } = useI18n();
  const { width } = useScreenSize();
  const isVi = language === 'vi';
  const twoCols = width >= bp.tablet;

  const rankName = getRankName(baseJob.rankCode, language);
  const vesselName = getVesselTypeName(baseJob.vesselTypeCode, language, { short: true });

  return (
    <View
      testID="related-jobs-section"
      style={[styles.section, { backgroundColor: color.sunken, borderColor: color.line }]}
    >
      <View style={{ gap: 2 }}>
        <T variant="h2">{dict.jobDetail.similarHeading}</T>
        <T variant="small" tone="inkSoft">
          {isVi
            ? `Gợi ý theo tin bạn đang xem: ${rankName} · ${vesselName} — ưu tiên cùng chức danh, chức danh kề cận, cùng loại tàu và cùng công ty.`
            : `Based on this job: ${rankName} · ${vesselName} — prioritising same or adjacent rank, vessel type and company.`}
        </T>
      </View>

      {related.length === 0 ? (
        <View style={{ gap: space.sm, alignItems: 'flex-start' }}>
          <T variant="small" tone="inkMuted">
            {isVi
              ? 'Hiện chưa có tin khác đủ liên quan tới vị trí này.'
              : 'No other sufficiently related jobs right now.'}
          </T>
          <Button kind="secondary" size="sm" icon="search" label={isVi ? 'Xem tất cả việc làm' : 'Browse all jobs'} onPress={onBrowseAll} />
        </View>
      ) : (
        <>
          <View style={[styles.grid, twoCols && styles.gridTwo]}>
            {related.map((job) => (
              <View key={job.id} style={twoCols ? styles.cellTwo : styles.cellOne}>
                <RelatedJobCard
                  job={job}
                  reasons={job.relatedReasons ?? []}
                  score={getMatchScore?.(job)}
                  onSelect={onSelect}
                />
              </View>
            ))}
          </View>
          <Button
            kind="ghost"
            size="sm"
            icon="arrow-right"
            style={{ alignSelf: 'flex-start', marginLeft: -12 }}
            label={isVi ? 'Xem tất cả việc làm trên sàn' : 'Browse all jobs'}
            onPress={onBrowseAll}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  grid: { gap: space.sm, width: '100%' },
  gridTwo: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  cellOne: { width: '100%' },
  cellTwo: { width: '49%', minWidth: 0 },
  card: {
    flex: 1,
    gap: 6,
    minHeight: 132,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
});
