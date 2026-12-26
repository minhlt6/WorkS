import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  formatJoiningCountdown,
  formatMaritimeSalary,
  getCountryName,
  getOnboardInternetLabel,
  getPortName,
  getVesselTypeName,
  getVisaRequirementLabel,
  localizeFlagState,
  localizeJobContent,
} from '@crewlink/maritime-constants';
import type { MaritimeJobListingDto } from '@crewlink/shared-types';
import { useM5Copy } from '../../constants/m5-i18n';
import { useI18n } from '../../store/language.store';
import {
  Badge,
  clean,
  color,
  Icon,
  IconButton,
  type IconName,
  radius,
  Row,
  space,
  T,
  Tap,
  useScreenSize,
} from '../../ui';

/** Thẻ tóm tắt tin tuyển dụng ngoài danh sách. `score` và `onToggleSave` chỉ có khi người xem là thuyền viên. */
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
  const { compact } = useScreenSize();
  const { language, dict, fmt } = useI18n();
  const m5 = useM5Copy();
  const t = dict.jobCard;
  const loc = localizeJobContent(job, language);
  const joining = formatJoiningCountdown(job.estimatedSignOnDate, language);
  const place = `${getPortName(job.joiningPortCode, language, { short: true })}, ${getCountryName(job.workCountryCode, language)}`;

  const v = job.vessel;
  const vesselTypeShort = getVesselTypeName(job.vesselTypeCode, language, { short: true });
  const dwtVal = v?.dwt ?? job.minDwt;
  const dwtText = dwtVal && dwtVal > 0 ? `${dwtVal.toLocaleString('en-US')} DWT` : null;
  const flagText = v?.flagState
    ? fmt(m5('flagShortPrefix'), { flag: localizeFlagState(v.flagState, language) })
    : null;
  const vesselSpecLine = [vesselTypeShort, dwtText, flagText].filter(Boolean).join(' • ');

  const engineSpecLine = v
    ? `${v.mainEngineMake}${v.engineKw > 0 ? ` • ${v.engineKw.toLocaleString('en-US')} kW` : ''}`
    : job.cargoGearOrEngineReqVi || null;

  const vacancies = job.vacanciesCount ?? 1;
  const hasStarlink = job.onboardInternet === 'STARLINK_FREE';
  const hasVisaTag = Boolean(job.visaRequirement && job.visaRequirement !== 'NONE');

  return (
    <View style={{ flex: 1, minWidth: 0, maxWidth: '100%' }}>
      <Tap
        testID={`job-row-${job.id}`}
        accessibilityState={{ selected: Boolean(selected) }}
        onPress={() => onSelect(job)}
        style={({ hovered }) => [
          styles.row,
          compact && { padding: 13, gap: 8 },
          hovered && { borderColor: color.primary },
          selected && { borderColor: color.primary, backgroundColor: color.shoal },
        ]}
      >
        {/* 1. Chức danh & Đơn vị Chủ tàu / Crewing */}
        <View style={{ gap: 3, minWidth: 0, paddingRight: onToggleSave ? 36 : 0 }}>
          <T variant="h3" numberOfLines={2}>
            {loc.title}
          </T>
          <Row gap={5}>
            <T variant="small" tone="inkSoft" numberOfLines={1} style={{ flexShrink: 1, minWidth: 0 }}>
              {loc.companyName}
            </T>
            {job.company.verifyStatus === 'VERIFIED' && (
              <Icon name="check-circle" size={13} tone="ok" />
            )}
          </Row>
        </View>

        {/* 2. Mức lương (Tháng hoặc Day Rate) & Phụ cấp tiền ăn */}
        <Row wrap gap={space.sm} style={{ alignItems: 'baseline' }}>
          <T variant="h3" weight={700} tone="primary" style={{ flexShrink: 1 }}>
            {formatMaritimeSalary(
              job.salaryMin,
              job.salaryMax,
              job.currency,
              language,
              job.wageUnit ?? 'PER_MONTH',
            )}
          </T>
          {loc.victuallingAllowance ? (
            <T variant="tiny" tone="inkMuted" style={{ flexShrink: 1 }}>
              {`+ ${loc.victuallingAllowance}`}
            </T>
          ) : null}
        </Row>

        {/* 3. Khung thông số Tàu, Trọng tải DWT, Cờ tàu & Máy chính (Chuẩn Martide / Maritime Union) */}
        <View style={styles.specBox}>
          <SpecLine icon="anchor" text={vesselSpecLine} compact={compact} />
          {engineSpecLine ? <SpecLine icon="cpu" text={engineSpecLine} compact={compact} /> : null}
          {loc.routeLabel ? <SpecLine icon="compass" text={loc.routeLabel} compact={compact} /> : null}
        </View>

        {/* 4. Cảng nhập tàu, Thời gian xuống tàu & Thời hạn hợp đồng / Xoay ca */}
        <Row wrap gap={compact ? space.sm : space.md}>
          <Meta icon="map-pin" text={place} />
          <Meta icon="calendar" text={joining.label} />
          <Meta icon="clock" text={loc.contractTolerance} />
        </Row>

        {/* 5. Huy hiệu sàng lọc nhanh & Nút điều hướng xem chi tiết */}
        <Row
          wrap
          gap={6}
          style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 2 }}
        >
          <Row wrap gap={6} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0 }}>
            {typeof score === 'number' && (
              <Badge
                tone={score >= 75 ? 'ok' : score >= 50 ? 'primary' : 'neutral'}
                label={fmt(clean(t.matchBadge), { score })}
              />
            )}
            {job.isUrgent && <Badge tone="urgent" label={clean(dict.jobBoard.quickUrgent)} />}
            {vacancies > 1 && (
              <Badge tone="sand" label={fmt(m5('vacanciesBadge'), { count: vacancies })} />
            )}
            {job.acceptsNewOrCadet && <Badge label={t.acceptsNewBadge} />}
            {hasStarlink && (
              <Badge tone="ok" label={getOnboardInternetLabel('STARLINK_FREE', language, true)} />
            )}
            {job.minMarlinsScore ? (
              <Badge label={`Marlins >= ${job.minMarlinsScore}%`} />
            ) : null}
            {hasVisaTag && (
              <Badge label={getVisaRequirementLabel(job.visaRequirement, language, true)} />
            )}
            {reason ? <Badge tone="primary" label={reason} /> : null}
          </Row>
          <T variant="tiny" weight={600} tone="primary" style={{ flexShrink: 0 }}>
            {m5('viewJobDetailLink')}
          </T>
        </Row>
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

function SpecLine({
  icon,
  text,
  compact,
}: {
  icon: IconName;
  text: string;
  compact?: boolean;
}) {
  return (
    <Row gap={6} style={{ maxWidth: '100%', alignItems: 'flex-start' }}>
      <View style={{ paddingTop: 2 }}>
        <Icon name={icon} size={12} tone="inkMuted" />
      </View>
      <T variant="tiny" tone="ink" numberOfLines={compact ? 2 : 1} style={{ flex: 1, minWidth: 0 }}>
        {text}
      </T>
    </Row>
  );
}

function Meta({ icon, text }: { icon: 'map-pin' | 'calendar' | 'clock'; text: string }) {
  return (
    <Row gap={5} style={{ maxWidth: '100%', minWidth: 0, flexShrink: 1 }}>
      <Icon name={icon} size={13} tone="inkMuted" />
      <T variant="small" tone="inkSoft" style={{ flexShrink: 1, minWidth: 0 }}>
        {text}
      </T>
    </Row>
  );
}

const styles = StyleSheet.create({
  row: {
    flex: 1,
    minWidth: 0,
    maxWidth: '100%',
    gap: 10,
    padding: space.lg,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
  },
  specBox: {
    gap: 4,
    minWidth: 0,
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: color.sunken,
    borderWidth: 1,
    borderColor: color.line,
  },
  save: { position: 'absolute', right: 8, top: 8 },
});
