import { useEffect, useMemo, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import {
  buildVesselLookupResources,
  VESSEL_PREJOINING_CHECKLIST,
} from '@crewlink/maritime-constants';
import type { VesselSpecDto } from '@crewlink/shared-types';
import { useI18n } from '../../store/language.store';
import {
  Badge,
  Button,
  Checkbox,
  Icon,
  Notice,
  radius,
  Row,
  space,
  T,
  useTheme,
} from '../../ui';

function checklistStorageKey(scopeKey: string): string {
  return `crewlink_vessel_checklist_v1_${scopeKey}`;
}

function loadCheckedIds(scopeKey: string): string[] {
  if (Platform.OS === 'web') {
    try {
      const raw = globalThis.localStorage?.getItem(checklistStorageKey(scopeKey));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as string[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function saveCheckedIds(scopeKey: string, ids: string[]): void {
  if (Platform.OS === 'web') {
    try {
      globalThis.localStorage?.setItem(checklistStorageKey(scopeKey), JSON.stringify(ids));
    } catch {
      // Ignore storage error
    }
  }
}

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

export function VesselSafetyLookupBox({
  scopeKey,
  vessel,
  hideVesselName,
  isOfferStageDisclosure = false,
}: {
  scopeKey: string;
  vessel: VesselSpecDto | null;
  hideVesselName?: boolean;
  isOfferStageDisclosure?: boolean;
}) {
  const { language } = useI18n();
  const { color } = useTheme();
  const isVi = language === 'vi';

  const [checkedIds, setCheckedIds] = useState<string[]>(() => loadCheckedIds(scopeKey));
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  useEffect(() => {
    setCheckedIds(loadCheckedIds(scopeKey));
  }, [scopeKey]);

  const resources = useMemo(
    () => buildVesselLookupResources(vessel?.imoOrVrNumber, vessel?.name),
    [vessel?.imoOrVrNumber, vessel?.name],
  );

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveCheckedIds(scopeKey, next);
      return next;
    });
  };

  const copyIdentifier = async (andOpenUrl?: string) => {
    const target = resources.cleanImoDigits ?? (resources.cleanIdentifier || vessel?.name || '');
    if (target) {
      await copyImoText(target);
      setCopiedMsg(
        isVi
          ? `Đã sao chép "${target}" vào bộ nhớ tạm — dán ngay vào ô tìm kiếm để kiểm tra lịch sử tàu!`
          : `Copied "${target}" to clipboard — paste directly into the lookup search box!`,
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
        borderColor: isOfferStageDisclosure ? color.ok : color.shoalLine,
        gap: space.md,
      }}
    >
      <Row wrap gap={space.sm} style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Row gap={space.sm} style={{ flex: 1, minWidth: 200 }}>
          <Icon name="shield" size={18} tone={isOfferStageDisclosure ? 'ok' : 'primary'} />
          <T variant="h3">
            {isOfferStageDisclosure
              ? isVi
                ? 'Danh tính Tàu đã Mở khóa Chính thức trước khi nhận Offer'
                : 'Mandatory Vessel Disclosure Unlocked for Offer Review'
              : isVi
                ? 'Kiểm chứng An toàn Tàu (Equasis / Tokyo MoU / ITF)'
                : 'Vessel Safety & PSC Verification (Equasis / Tokyo MoU / ITF)'}
          </T>
        </Row>
        <Badge
          tone={checkedIds.length === VESSEL_PREJOINING_CHECKLIST.length ? 'ok' : 'primary'}
          label={
            isVi
              ? `Đã rà ${checkedIds.length}/${VESSEL_PREJOINING_CHECKLIST.length} mục`
              : `${checkedIds.length}/${VESSEL_PREJOINING_CHECKLIST.length} checked`
          }
        />
      </Row>

      {!vessel && hideVesselName ? (
        <Notice
          tone="sand"
          title={
            isVi
              ? 'Công bố danh tính tàu theo giai đoạn (Staged Vessel Disclosure)'
              : 'Staged Vessel Identity Disclosure'
          }
        >
          {isVi
            ? 'Chủ tàu tạm ẩn tên tàu ngoài sàn công khai để bảo mật hợp đồng thuê tàu thương mại. CrewLink VN BẮT BUỘC doanh nghiệp mở khóa Tên tàu thật + Số IMO/VR tại bước gửi Offer để bạn tự kiểm tra PSC/ITF trước khi đồng ý nhận tàu.'
            : 'Vessel name is masked publicly for charter privacy. CrewLink VN strictly requires disclosing real Vessel Name & IMO/VR before you accept any Offer.'}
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
                <Badge tone="ok" label={`IMO ${resources.cleanImoDigits}`} />
              ) : vessel.imoOrVrNumber ? (
                <Badge tone="primary" label={vessel.imoOrVrNumber} />
              ) : null}
            </Row>
            <T variant="small" tone="inkSoft">
              {[
                vessel.flagState ? `${isVi ? 'Cờ' : 'Flag'}: ${vessel.flagState}` : null,
                vessel.dwt > 0 ? `${vessel.dwt.toLocaleString('en-US')} DWT` : null,
                vessel.engineKw > 0 ? `${vessel.mainEngineMake} (${vessel.engineKw.toLocaleString('en-US')} kW)` : null,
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
              kind="primary"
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
              kind="secondary"
              icon="external-link"
              label={isVi ? 'Sao chép IMO → Mở Equasis' : 'Copy IMO → Equasis'}
              onPress={() => void copyIdentifier(resources.equasisUrl)}
            />
            <Button
              testID="open-tokyo-mou-btn"
              size="sm"
              kind="secondary"
              icon="external-link"
              label={isVi ? 'Tra cứu PSC Tokyo MoU' : 'Tokyo MoU PSC'}
              onPress={() => void copyIdentifier(resources.tokyoMouUrl)}
            />
            <Button
              testID="open-itf-lookup-btn"
              size="sm"
              kind="secondary"
              icon="external-link"
              label={isVi ? 'Tra cứu ITF / MLC' : 'ITF Lookup'}
              onPress={() => void copyIdentifier(resources.itfLookupUrl)}
            />
          </Row>
        </View>
      ) : null}

      <View style={{ gap: 4 }}>
        <T variant="label" tone="inkSoft">
          {isVi
            ? 'Checklist 4 điểm thuyền viên nên tự rà soát trước khi ký hợp đồng (SEA):'
            : '4-Point Seafarer Pre-Signing Vessel Checklist:'}
        </T>
        {VESSEL_PREJOINING_CHECKLIST.map((item) => (
          <View key={item.id} style={{ gap: 2 }}>
            <Checkbox
              testID={`vessel-check-${item.id}`}
              checked={checkedIds.includes(item.id)}
              onToggle={() => toggleCheck(item.id)}
              label={`${item.titleVi} — ${item.guidanceVi}`}
            />
          </View>
        ))}
      </View>
    </View>
  );
}
