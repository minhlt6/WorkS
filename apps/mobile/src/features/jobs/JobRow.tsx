import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  formatJoiningCountdown,
  formatMaritimeSalary,
  getCountryName,
  getPortName,
  localizeJobContent,
} from '@crewlink/maritime-constants';
import type { MaritimeJobListingDto } from '@crewlink/shared-types';
import { useI18n } from '../../store/language.store';
import { Badge, clean, color, Icon, IconButton, radius, Row, space, T, Tap } from '../../ui';

/** Một tin trong danh sách. `score` và `onToggleSave` chỉ có khi người xem là thuyền viên. */
export const JobRow = memo(function JobRow({
  job,
  score,
  selected,
  saved,
  reason,
  onSelect,
  onToggleSave,
}: {
  job: MaritimeJobListingDto;
  score?: number | null;
  selected?: boolean;
  saved?: boolean;
  reason?: string;
  onSelect: (job: MaritimeJobListingDto) => void;
  onToggleSave?: (jobId: string) => void;
}) {
  const { language, dict, fmt } = useI18n();
  const t = dict.jobCard;
  const loc = localizeJobContent(job, language);
  const joining = formatJoiningCountdown(job.estimatedSignOnDate, language);
  const place = `${getPortName(job.joiningPortCode, language, { short: true })}, ${getCountryName(job.workCountryCode, language)}`;

  return (
    <View>
      <Tap
        testID={`job-row-${job.id}`}
        accessibilityState={{ selected: Boolean(selected) }}
        onPress={() => onSelect(job)}
        style={({ hovered }) => [
          styles.row,
          hovered && { borderColor: color.lineStrong },
          selected && { borderColor: color.primary, backgroundColor: color.shoal },
        ]}
      >
        <View style={{ gap: 3, paddingRight: onToggleSave ? 36 : 0 }}>
          <T variant="h3">{loc.title}</T>
          <Row gap={5}>
            <T variant="small" tone="inkSoft" numberOfLines={1} style={{ flexShrink: 1 }}>
              {loc.companyName}
            </T>
            {job.company.verifyStatus === 'VERIFIED' && <Icon name="check-circle" size={13} tone="ok" />}
          </Row>
        </View>
        <T variant="h3" weight={700}>
          {formatMaritimeSalary(job.salaryMin, job.salaryMax, job.currency, language)}
        </T>
        <Row wrap gap={space.md}>
          <Meta icon="map-pin" text={place} />
          <Meta icon="calendar" text={joining.label} />
          <Meta icon="clock" text={loc.contractTolerance} />
        </Row>
        {(job.isUrgent || job.acceptsNewOrCadet || typeof score === 'number' || reason) && (
          <Row wrap gap={6}>
            {typeof score === 'number' && (
              <Badge
                tone={score >= 75 ? 'ok' : score >= 50 ? 'primary' : 'neutral'}
                label={fmt(clean(t.matchBadge), { score })}
              />
            )}
            {job.isUrgent && <Badge tone="urgent" label={clean(dict.jobBoard.quickUrgent)} />}
            {job.acceptsNewOrCadet && <Badge label={t.acceptsNewBadge} />}
            {reason ? <Badge tone="primary" label={reason} /> : null}
          </Row>
        )}
      </Tap>
      {onToggleSave && (
        <View style={styles.save}>
          <IconButton
            icon="bookmark"
            tone="inkMuted"
            active={saved}
            label={clean(saved ? t.saved : t.save)}
            onPress={() => onToggleSave(job.id)}
          />
        </View>
      )}
    </View>
  );
});

function Meta({ icon, text }: { icon: 'map-pin' | 'calendar' | 'clock'; text: string }) {
  return (
    <Row gap={5} style={{ maxWidth: '100%' }}>
      <Icon name={icon} size={13} tone="inkMuted" />
      <T variant="small" tone="inkSoft" style={{ flexShrink: 1 }}>
        {text}
      </T>
    </Row>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 9,
    padding: space.lg,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
  },
  save: { position: 'absolute', right: 10, top: 10 },
});
