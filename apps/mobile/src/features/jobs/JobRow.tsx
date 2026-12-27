import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  formatHiringConfirmationFreshnessVi,
  formatJoiningCountdown,
  formatMaritimeSalary,
  getCountryName,
  getOnboardInternetLabel,
  getPortName,
  getRankName,
  getVesselTypeName,
  getVictuallingModeLabel,
  getVisaRequirementLabel,
  localizeFlagState,
  localizeJobContent,
  type QualificationMatchResult,
  type ThreeTapJobEvaluation,
} from '@crewlink/maritime-constants';
import type { MaritimeJobListingDto } from '@crewlink/shared-types';
import { useM5Copy } from '../../constants/m5-i18n';
import { useI18n } from '../../store/language.store';
import {
  Badge,
  Button,
  clean,
  Icon,
  IconButton,
  radius,
  Row,
  space,
  T,
  Tap,
  useScreenSize,
  useTheme,
  type ColorPalette,
} from '../../ui';

/**
 * "Phiếu Nhận Tàu" đọc trong 3 giây (Đợt 1 - Mục 1.3):
 * 1) Chức danh · Loại tàu · DWT + Chủ tàu xác thực · Cờ tàu · Máy chính
 * 2) Lương tháng / Day Rate · Hợp đồng + Định mức ăn trên tàu vs Phụ cấp ăn trả tiền mặt (KHÔNG có dấu '+' gây hiểu lầm)
 * 3) Cảng nhập tàu · Ngày dự kiến + Nhịp xác nhận "🟢 Còn tuyển — Công ty xác nhận X giờ trước"
 * 4) Các thẻ ra quyết định trung thực ([Hợp hồ sơ: XX/100], [Lịch: Kịp nhận], [Giấy tờ: X mục cần xem]) + [Gửi anh em]
 */
export const JobRow = memo(function JobRow({
  job,
  score,
  match,
  quickMatch,
  selected,
  saved,
  reason,
  onSelect,
  onToggleSave,
  onShareZalo,
}: {
  job: MaritimeJobListingDto;
  score?: number | null;
  match?: QualificationMatchResult | null;
  quickMatch?: ThreeTapJobEvaluation | null;
  selected?: boolean;
  saved?: boolean;
  reason?: string;
  onSelect: (job: MaritimeJobListingDto) => void;
  onToggleSave?: (jobId: string) => void;
  onShareZalo?: (job: MaritimeJobListingDto) => void;
}) {
  const { compact } = useScreenSize();
  const { color } = useTheme();
  const styles = useJobRowStyles(color);
  const { language, dict, fmt } = useI18n();
  const m5 = useM5Copy();
  const t = dict.jobCard;
  const isVi = language === 'vi';
  const loc = localizeJobContent(job, language);
  const joining = formatJoiningCountdown(job.estimatedSignOnDate, language);
  const place = `${getPortName(job.joiningPortCode, language, { short: true })}, ${getCountryName(job.workCountryCode, language)}`;

  const v = job.vessel;
  const rankHeadline = getRankName(job.rankCode, language, { withShortCode: true });
  const vesselTypeShort = getVesselTypeName(job.vesselTypeCode, language, { short: true });
  const dwtVal = v?.dwt ?? job.minDwt;
  const dwtText = dwtVal && dwtVal > 0 ? `${dwtVal.toLocaleString('en-US')} DWT` : null;
  const headlineLine = [rankHeadline, vesselTypeShort, dwtText].filter(Boolean).join(' · ');

  const flagText = v?.flagState
    ? fmt(m5('flagShortPrefix'), { flag: localizeFlagState(v.flagState, language) })
    : job.hideVesselName
      ? isVi
        ? 'Mở tên tàu khi gửi Offer'
        : 'Vessel disclosed at Offer'
      : null;

  const engineShort = v
    ? `${v.mainEngineMake}${v.engineKw > 0 ? ` (${v.engineKw.toLocaleString('en-US')} kW)` : ''}`
    : job.cargoGearOrEngineReqVi || null;

  const vacancies = job.vacanciesCount ?? 1;
  const internetLabel = getOnboardInternetLabel(job.onboardInternet, language, true);
  const hasVisaTag = Boolean(job.visaRequirement && job.visaRequirement !== 'NONE');

  const victuallingPrefix = getVictuallingModeLabel(
    job.victuallingMode ?? 'ONBOARD_CATERING',
    language,
  );
  const victuallingClearLine = loc.victuallingAllowance
    ? `${victuallingPrefix}: ${loc.victuallingAllowance}`
    : null;

  const freshnessLabel = isVi
    ? formatHiringConfirmationFreshnessVi(job.lastHiringConfirmedAt, job.createdAt).badgeVi
    : 'Still hiring — Confirmed by crewing desk';

  const effectiveScore = match?.totalScore ?? score;
  const certIssuesCount = match
    ? match.missingOrExpiredCertCodes.length + (match.needsVerificationCertCodes?.length ?? 0)
    : null;
  const schedulePill = match
    ? match.availabilityScore >= 8
      ? {
          tone: 'ok' as const,
          label: isVi ? 'Lịch: Kịp nhận tàu' : 'Schedule: On time',
        }
      : match.availabilityScore >= 5
        ? {
            tone: 'sand' as const,
            label: isVi ? 'Lịch: Sát ngày / Trao đổi' : 'Schedule: Tight relief',
          }
        : {
            tone: 'neutral' as const,
            label: isVi ? 'Lịch: Cần chốt lại ngày' : 'Schedule: Check dates',
          }
    : null;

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
        {/* 1. Đầu thẻ 3 giây: CHỨC DANH · LOẠI TÀU · DWT & Chủ tàu + Cờ tàu + Máy chính */}
        <View style={{ gap: 3, minWidth: 0, paddingRight: onToggleSave ? 36 : 0 }}>
          <T variant="h3" weight={700} numberOfLines={2}>
            {headlineLine}
          </T>
          <Row wrap gap={5}>
            <T variant="small" weight={600} tone="inkSoft" numberOfLines={1} style={{ flexShrink: 1, minWidth: 0 }}>
              {loc.companyName}
            </T>
            {job.company.verifyStatus === 'VERIFIED' && (
              <Icon name="check-circle" size={13} tone="ok" />
            )}
            {flagText ? (
              <T variant="tiny" tone="inkMuted" numberOfLines={1}>
                {`· ${flagText}`}
              </T>
            ) : null}
          </Row>
          {engineShort ? (
            <T variant="tiny" tone="inkMuted" numberOfLines={1}>
              {engineShort}
            </T>
          ) : null}
        </View>

        {/* 2. Lương rõ ràng · Hợp đồng & Định mức ăn tách bạch (bỏ dấu '+' gây hiểu nhầm tiền mặt) */}
        <View style={{ gap: 3 }}>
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
            <T variant="small" weight={500} tone="inkSoft">
              {`· ${isVi ? 'HĐ' : 'Contract'} ${loc.contractTolerance}`}
            </T>
          </Row>
          <Row wrap gap={6}>
            {victuallingClearLine ? (
              <T variant="tiny" tone={job.victuallingMode === 'CASH_ALLOWANCE' ? 'ok' : 'inkSoft'}>
                {victuallingClearLine}
              </T>
            ) : null}
            <T variant="tiny" tone="inkMuted">
              {`${victuallingClearLine ? '· ' : ''}${internetLabel}`}
            </T>
          </Row>
        </View>

        {/* 3. Hộp Lịch Nhập Tàu & Nhịp Xác Nhận Còn Tuyển (đưa lên trước để chốt nhanh trong 3 giây) */}
        <View style={styles.joiningBox}>
          <Row wrap gap={space.sm} style={{ justifyContent: 'space-between' }}>
            <Row gap={6} style={{ flexShrink: 1, minWidth: 0 }}>
              <Icon name="map-pin" size={13} tone="primary" />
              <T variant="small" weight={600} numberOfLines={1} style={{ flexShrink: 1 }}>
                {`${isVi ? 'Nhập tàu' : 'Join'}: ${place} · ${job.estimatedSignOnDate}`}
              </T>
            </Row>
            <Badge tone={joining.isSoon ? 'urgent' : 'neutral'} label={joining.label} />
          </Row>
          <Row gap={6} style={{ alignItems: 'center' }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color.ok }} />
            <T variant="tiny" weight={600} tone="ok" numberOfLines={1} style={{ flex: 1 }}>
              {freshnessLabel}
            </T>
          </Row>
        </View>

        {/* 4. Huy hiệu ra quyết định (Hợp hồ sơ / Lịch / Giấy tờ / Nhãn 3 chạm trung thực) & Nút hành động */}
        <Row
          wrap
          gap={6}
          style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 2 }}
        >
          <Row wrap gap={6} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 190, minWidth: 0 }}>
            {typeof effectiveScore === 'number' && (
              <Badge
                tone={effectiveScore >= 75 ? 'ok' : effectiveScore >= 50 ? 'primary' : 'neutral'}
                label={
                  isVi
                    ? `Hợp hồ sơ: ${effectiveScore}/100`
                    : fmt(clean(t.matchBadge), { score: effectiveScore })
                }
              />
            )}
            {schedulePill && <Badge tone={schedulePill.tone} label={schedulePill.label} />}
            {certIssuesCount !== null && (
              <Badge
                tone={certIssuesCount === 0 ? 'ok' : 'sand'}
                label={
                  certIssuesCount === 0
                    ? isVi
                      ? 'Giấy tờ: Đủ yêu cầu'
                      : 'Docs: Ready'
                    : isVi
                      ? `Giấy tờ: ${certIssuesCount} mục cần xem`
                      : `Docs: ${certIssuesCount} to check`
                }
              />
            )}
            {!match &&
              quickMatch?.isActiveFilter &&
              quickMatch.honestBadgesVi.map((b: string) => (
                <Badge key={b} tone="ok" icon="check" label={b} />
              ))}
            {job.isUrgent && <Badge tone="urgent" label={clean(dict.jobBoard.quickUrgent)} />}
            {vacancies > 1 && (
              <Badge tone="sand" label={fmt(m5('vacanciesBadge'), { count: vacancies })} />
            )}
            {job.acceptsCadet && (
              <Badge tone="primary" label={isVi ? 'Nhận Thực tập (Cadet)' : 'Accepts Cadet'} />
            )}
            {job.acceptsFirstInRank && (
              <Badge tone="primary" label={isVi ? 'Nhận Mới lên chức' : 'First-in-Rank OK'} />
            )}
            {!job.acceptsCadet && !job.acceptsFirstInRank && job.acceptsNewOrCadet && (
              <Badge label={t.acceptsNewBadge} />
            )}
            {hasVisaTag && (
              <Badge label={getVisaRequirementLabel(job.visaRequirement, language, true)} />
            )}
            {reason ? <Badge tone="primary" label={reason} /> : null}
          </Row>

          <Row
            gap={6}
            style={{
              flexShrink: 0,
              paddingLeft: onShareZalo ? (isVi ? 96 : 74) : 0,
            }}
          >
            <T variant="tiny" weight={700} tone="primary">
              {m5('viewJobDetailLink')}
            </T>
          </Row>
        </Row>
      </Tap>

      {onShareZalo && (
        <View style={[styles.shareSlot, compact && { right: 56, bottom: 9 }]}>
          <Button
            testID={`job-share-zalo-${job.id}`}
            kind="ghost"
            size="sm"
            icon="share-2"
            label={isVi ? 'Gửi anh em' : 'Share'}
            onPress={() => onShareZalo(job)}
          />
        </View>
      )}

      {onToggleSave && (
        <View style={styles.save}>
          <IconButton
            testID={`job-bookmark-${job.id}`}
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

function useJobRowStyles(color: ColorPalette) {
  return useMemo(
    () =>
      StyleSheet.create({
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
        joiningBox: {
          gap: 5,
          minWidth: 0,
          maxWidth: '100%',
          paddingHorizontal: 11,
          paddingVertical: 9,
          borderRadius: radius.md,
          backgroundColor: color.sunken,
          borderWidth: 1,
          borderColor: color.line,
        },
        save: { position: 'absolute', right: 8, top: 8 },
        shareSlot: { position: 'absolute', right: 64, bottom: 12 },
      }),
    [color],
  );
}
