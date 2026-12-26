import { useMemo, useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { formatZaloJobShareCard } from '@crewlink/maritime-constants';
import type { MaritimeJobListingDto } from '@crewlink/shared-types';
import { useI18n } from '../../store/language.store';
import {
  Badge,
  Button,
  Dialog,
  Notice,
  radius,
  Row,
  space,
  T,
  useTheme,
} from '../../ui';

function resolvePublicWebOrigin(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'https://crewlink.vn';
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function ZaloJobShareDialog({
  job,
  visible,
  onClose,
}: {
  job: MaritimeJobListingDto | null;
  visible: boolean;
  onClose: () => void;
}) {
  const { language } = useI18n();
  const { color } = useTheme();
  const isVi = language === 'vi';
  const [notice, setNotice] = useState<string | null>(null);

  const shareCard = useMemo(() => {
    if (!job) return { shareText: '', lightWebUrl: '' };
    return formatZaloJobShareCard({
      id: job.id,
      rankCode: job.rankCode,
      vesselTypeCode: job.vesselTypeCode,
      companyName: job.company.name,
      isVerifiedCompany: job.company.verifyStatus === 'VERIFIED',
      dwt: job.vessel?.dwt ?? job.minDwt ?? null,
      engineKw: job.vessel?.engineKw ?? job.minEngineKw ?? null,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      currency: job.currency,
      wageUnit: job.wageUnit ?? 'PER_MONTH',
      victuallingAllowanceText: job.victuallingAllowanceText,
      victuallingMode: job.victuallingMode ?? 'ONBOARD_CATERING',
      joiningPortCode: job.joiningPortCode,
      estimatedSignOnDate: job.estimatedSignOnDate,
      contractMonths: job.contractMonths,
      status: job.status,
      isUrgent: job.isUrgent,
      vacanciesCount: job.vacanciesCount ?? 1,
      webBaseUrl: resolvePublicWebOrigin(),
    });
  }, [job]);

  const shareText = shareCard.shareText;
  const webUrl = shareCard.lightWebUrl;

  if (!job) return null;

  const isOpen = job.status === 'ACTIVE';

  return (
    <Dialog
      visible={visible}
      title={isVi ? 'Thẻ Tin Tàu & Link Web nhẹ gửi Zalo / Facebook' : 'Zalo Share Card & Light Web Link'}
      sub={
        isVi
          ? 'Mở xem trực tiếp trên trình duyệt không bắt cài App — tự động báo trạng thái Còn tuyển / Đã tuyển đủ.'
          : 'Opens directly in mobile browser without app install — displays live hiring status.'
      }
      width={620}
      onClose={() => {
        setNotice(null);
        onClose();
      }}
      footer={
        <>
          <Button
            kind="ghost"
            label={isVi ? 'Đóng' : 'Close'}
            onPress={() => {
              setNotice(null);
              onClose();
            }}
          />
          <Button
            kind="secondary"
            icon="link"
            label={isVi ? 'Chép Link Web nhẹ' : 'Copy Web Link'}
            onPress={() => {
              void copyText(webUrl).then((ok) => {
                if (ok) {
                  setNotice(
                    isVi
                      ? 'Đã sao chép Link Web nhẹ mở không cần cài App!'
                      : 'Copied light web link!',
                  );
                }
              });
            }}
          />
          <Button
            testID="zalo-share-copy-card-btn"
            icon="copy"
            label={isVi ? 'Sao chép Thẻ Tin gửi Zalo' : 'Copy Zalo Card'}
            onPress={() => {
              void copyText(shareText).then((ok) => {
                if (ok) {
                  setNotice(
                    isVi
                      ? 'Đã sao chép Thẻ Tin Tàu chuẩn Zalo! Bạn có thể dán ngay vào nhóm anh em đi tàu.'
                      : 'Copied Zalo job card to clipboard!',
                  );
                } else {
                  void Share.share({ message: shareText }).catch(() => {});
                }
              });
            }}
          />
        </>
      }
    >
      {notice && <Notice tone="ok">{notice}</Notice>}

      <View
        style={{
          padding: space.lg,
          borderRadius: radius.lg,
          backgroundColor: color.sunken,
          borderWidth: 1,
          borderColor: isOpen ? color.ok : color.danger,
          gap: space.sm,
        }}
      >
        <Row wrap gap={space.sm} style={{ justifyContent: 'space-between' }}>
          <Badge
            tone={isOpen ? 'ok' : 'danger'}
            label={isOpen ? '🟢 ĐANG CÒN TUYỂN' : '🔴 ĐÃ TUYỂN ĐỦ / TẠM ĐÓNG'}
          />
          <Badge
            tone="primary"
            icon="globe"
            label={isVi ? 'Mở xem ngay không cần cài App' : 'No app install required'}
          />
        </Row>
        <T style={{ lineHeight: 22 }}>{shareText}</T>
      </View>
    </Dialog>
  );
}
