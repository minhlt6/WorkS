import { useMemo, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import {
  buildVesselLookupResources,
  VESSEL_PREJOINING_CHECKLIST,
} from '@crewlink/maritime-constants';
import type { VesselSpecDto } from '@crewlink/shared-types';
import { useI18n } from '../../store/language.store';
import { Badge, Button, Icon, Notice, radius, Row, space, T, Tap, useTheme } from '../../ui';

async function copyImoText(value: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fallback below
  }
  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = value;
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

function openExternalUrl(url: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    void Linking.openURL(url).catch(() => {});
  }
}

/**
 * Khối "Tự tra cứu thông tin tàu" — CHỈ MANG TÍNH THAM KHẢO.
 * CrewLink VN không ký hợp đồng thay thuyền viên và không yêu cầu hoàn thành bước nào ở đây;
 * hợp đồng lao động (SEA) luôn được ký trực tiếp giữa thuyền viên và chủ tàu / công ty cung ứng.
 */
export function VesselSafetyLookupBox({
  vessel,
  hideVesselName,
  isOfferStageDisclosure = false,
}: {
  /** Giữ lại để tương thích nơi gọi cũ; không còn lưu trạng thái tích chọn. */
  scopeKey?: string;
  vessel: VesselSpecDto | null;
  hideVesselName?: boolean;
  isOfferStageDisclosure?: boolean;
}) {
  const { language } = useI18n();
  const { color } = useTheme();
  const isVi = language === 'vi';

  const [tipsOpen, setTipsOpen] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  const resources = useMemo(
    () => buildVesselLookupResources(vessel?.imoOrVrNumber, vessel?.name),
    [vessel?.imoOrVrNumber, vessel?.name],
  );

  const copyIdentifier = async (andOpenUrl?: string) => {
    const target = resources.cleanImoDigits ?? (resources.cleanIdentifier || vessel?.name || '');
    if (target) {
      await copyImoText(target);
      setCopiedMsg(
        isVi
          ? `Đã sao chép "${target}" — dán vào ô tìm kiếm của trang tra cứu.`
          : `Copied "${target}" — paste it into the lookup search box.`,
      );
    }
    if (andOpenUrl) {
      openExternalUrl(andOpenUrl);
    }
  };

  return (
    <View
      testID="vessel-safety-lookup-box"
      style={{
        padding: space.lg,
        borderRadius: radius.lg,
        backgroundColor: color.sunken,
        borderWidth: 1,
        borderColor: color.line,
        gap: space.md,
      }}
    >
      <Row wrap gap={space.sm} style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Row gap={space.sm} style={{ flex: 1, minWidth: 200 }}>
          <Icon name="info" size={17} tone="inkSoft" />
          <T variant="h3">
            {isOfferStageDisclosure
              ? isVi
                ? 'Thông tin tàu công ty đã công bố trong Offer'
                : 'Vessel identity disclosed in this Offer'
              : isVi
                ? 'Tự tra cứu thông tin tàu'
                : 'Look up this vessel yourself'}
          </T>
        </Row>
        <Badge tone="neutral" label={isVi ? 'Tham khảo' : 'For reference'} />
      </Row>

      <T variant="small" tone="inkSoft">
        {isVi
          ? 'Các liên kết dưới đây giúp bạn tự xem lịch sử tàu trên các nguồn công khai bên ngoài. CrewLink VN không ký hợp đồng thay bạn — hợp đồng thuyền viên (SEA) được ký trực tiếp với chủ tàu / công ty cung ứng.'
          : 'These links let you check the vessel on independent public sources. CrewLink VN never signs contracts on your behalf — the Seafarer Employment Agreement (SEA) is signed directly with the shipowner / manning agency.'}
      </T>

      {!vessel && hideVesselName ? (
        <Notice tone="sand">
          {isVi
            ? 'Chủ tàu đang tạm ẩn tên tàu ngoài sàn công khai. Tên tàu và số IMO/VR sẽ được công bố khi công ty gửi Offer để bạn tự tra cứu trước khi trả lời.'
            : 'The vessel name is hidden publicly. Its name and IMO/VR will be disclosed when the company sends an Offer, so you can check it before replying.'}
        </Notice>
      ) : vessel ? (
        <View style={{ gap: space.sm }}>
          <View
            style={{
              padding: space.md,
              borderRadius: radius.md,
              backgroundColor: color.surface,
              borderWidth: 1,
              borderColor: color.line,
              gap: 4,
            }}
          >
            <Row wrap gap={space.sm} style={{ justifyContent: 'space-between' }}>
              <T variant="strong">{`${vessel.name}${vessel.imoOrVrNumber ? ` • ${vessel.imoOrVrNumber}` : ''}`}</T>
              {resources.cleanImoDigits ? (
                <Badge tone="primary" label={`IMO ${resources.cleanImoDigits}`} />
              ) : null}
            </Row>
            <T variant="small" tone="inkSoft">
              {[
                vessel.flagState ? `${isVi ? 'Cờ' : 'Flag'}: ${vessel.flagState}` : null,
                vessel.dwt > 0 ? `${vessel.dwt.toLocaleString('en-US')} DWT` : null,
                vessel.engineKw > 0
                  ? `${vessel.mainEngineMake} (${vessel.engineKw.toLocaleString('en-US')} kW)`
                  : null,
                vessel.buildYear ? `${isVi ? 'Đóng năm' : 'Built'} ${vessel.buildYear}` : null,
              ]
                .filter(Boolean)
                .join(' • ')}
            </T>
          </View>

          {copiedMsg && <Notice tone="ok">{copiedMsg}</Notice>}

          <Row wrap gap={space.sm}>
            <Button
              testID="copy-imo-btn"
              size="sm"
              kind="secondary"
              icon="copy"
              label={
                resources.cleanImoDigits
                  ? isVi
                    ? `Sao chép IMO ${resources.cleanImoDigits}`
                    : `Copy IMO ${resources.cleanImoDigits}`
                  : isVi
                    ? `Sao chép mã ${vessel.imoOrVrNumber || vessel.name}`
                    : `Copy ${vessel.imoOrVrNumber || vessel.name}`
              }
              onPress={() => void copyIdentifier()}
            />
            <Button
              testID="open-equasis-btn"
              size="sm"
              kind="ghost"
              icon="external-link"
              label="Equasis"
              onPress={() => void copyIdentifier(resources.equasisUrl)}
            />
            <Button
              testID="open-tokyo-mou-btn"
              size="sm"
              kind="ghost"
              icon="external-link"
              label="Tokyo MoU (PSC)"
              onPress={() => void copyIdentifier(resources.tokyoMouUrl)}
            />
            <Button
              testID="open-itf-lookup-btn"
              size="sm"
              kind="ghost"
              icon="external-link"
              label="ITF"
              onPress={() => void copyIdentifier(resources.itfLookupUrl)}
            />
          </Row>
        </View>
      ) : null}

      <Tap
        testID="vessel-lookup-tips-toggle"
        accessibilityState={{ expanded: tipsOpen }}
        onPress={() => setTipsOpen((v) => !v)}
        style={{ alignSelf: 'flex-start' }}
      >
        <Row gap={6}>
          <Icon name={tipsOpen ? 'chevron-up' : 'chevron-down'} size={15} tone="primary" />
          <T variant="label" weight={600} tone="primary">
            {tipsOpen
              ? isVi
                ? 'Ẩn gợi ý nên xem'
                : 'Hide what to look for'
              : isVi
                ? 'Gợi ý những điểm nên xem khi tra cứu'
                : 'What to look for when checking'}
          </T>
        </Row>
      </Tap>

      {tipsOpen && (
        <View testID="vessel-lookup-tips" style={{ gap: space.sm }}>
          {VESSEL_PREJOINING_CHECKLIST.map((item) => (
            <Row key={item.id} gap={space.sm} style={{ alignItems: 'flex-start' }}>
              <View style={{ paddingTop: 3 }}>
                <Icon name="circle" size={8} tone="inkMuted" />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <T variant="small" weight={600}>
                  {item.titleVi}
                </T>
                <T variant="small" tone="inkSoft">
                  {item.guidanceVi}
                </T>
              </View>
            </Row>
          ))}
        </View>
      )}
    </View>
  );
}
