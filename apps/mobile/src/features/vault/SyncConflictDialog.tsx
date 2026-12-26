import { useState } from 'react';
import { View } from 'react-native';
import {
  getCertificateName,
  getRankName,
  getVesselTypeName,
} from '@crewlink/maritime-constants';
import type { SyncConflictEntityType, SyncConflictItemDto } from '@crewlink/shared-types';

type SupportedLanguage = Parameters<typeof getCertificateName>[1];
import { useI18n } from '../../store/language.store';
import { useSeafarerStore } from '../../store/seafarer.store';
import {
  Badge,
  Button,
  Card,
  Dialog,
  Divider,
  Notice,
  radius,
  Row,
  space,
  T,
  useTheme,
} from '../../ui';

const FIELD_LABELS: Record<string, { vi: string; en: string }> = {
  certTypeCode: { vi: 'Loại chứng chỉ', en: 'Certificate type' },
  certNumber: { vi: 'Số chứng chỉ', en: 'Certificate No.' },
  issuingAuthority: { vi: 'Cơ quan cấp', en: 'Issuing authority' },
  issueDate: { vi: 'Ngày cấp', en: 'Issue date' },
  expiryDate: { vi: 'Ngày hết hạn', en: 'Expiry date' },
  privateFileKey: { vi: 'Tệp bản chụp', en: 'Attached scan' },
  vesselName: { vi: 'Tên tàu', en: 'Vessel name' },
  vesselTypeCode: { vi: 'Loại tàu', en: 'Vessel type' },
  imoOrVrNumber: { vi: 'Số IMO / Đăng kiểm', en: 'IMO / VR No.' },
  flagState: { vi: 'Quốc tịch tàu', en: 'Flag state' },
  dwt: { vi: 'Trọng tải (DWT)', en: 'DWT' },
  grt: { vi: 'Dung tích (GRT)', en: 'GRT' },
  engineKw: { vi: 'Công suất máy (kW)', en: 'Engine power (kW)' },
  mainEngineMake: { vi: 'Đời máy chính', en: 'Main engine make' },
  rankCode: { vi: 'Chức danh', en: 'Rank' },
  companyName: { vi: 'Công ty quản lý', en: 'Company' },
  signOnDate: { vi: 'Ngày xuống tàu', en: 'Sign-on date' },
  signOffDate: { vi: 'Ngày rời tàu', en: 'Sign-off date' },
  monthsServed: { vi: 'Số tháng đi biển', en: 'Months served' },
  fullName: { vi: 'Họ và tên', en: 'Full name' },
  phone: { vi: 'Số điện thoại', en: 'Phone' },
  dateOfBirth: { vi: 'Ngày sinh', en: 'Date of birth' },
  homeCityVi: { vi: 'Tỉnh / Thành phố', en: 'Home city' },
  nearestPortCode: { vi: 'Cảng gần nhất', en: 'Nearest port' },
  seamanBookNumber: { vi: 'Sổ thuyền viên', en: 'Seaman book No.' },
  passportNumber: { vi: 'Số hộ chiếu', en: 'Passport No.' },
  currentRankCode: { vi: 'Chức danh hiện tại', en: 'Current rank' },
  certificateGradeVi: { vi: 'Hạng bằng chuyên môn', en: 'Certificate grade' },
  englishLevelVi: { vi: 'Trình độ Tiếng Anh', en: 'English level' },
  isAvailable: { vi: 'Trạng thái sẵn sàng', en: 'Availability' },
  readyToJoinDate: { vi: 'Ngày sẵn sàng nhận tàu', en: 'Ready-to-join date' },
  preferredRoute: { vi: 'Tuyến hành trình', en: 'Preferred route' },
  preferredVesselTypes: { vi: 'Loại tàu mong muốn', en: 'Preferred vessel types' },
  expectedSalaryMin: { vi: 'Mức lương mong muốn', en: 'Expected salary' },
  expectedCurrency: { vi: 'Đơn vị tiền tệ', en: 'Currency' },
  bio: { vi: 'Giới thiệu bản thân', en: 'Bio' },
  defaultCoverNote: { vi: 'Thư ngỏ mặc định', en: 'Default cover note' },
  cvTitle: { vi: 'Tiêu đề CV', en: 'CV title' },
  targetPositionTitle: { vi: 'Vị trí ứng tuyển', en: 'Target position' },
  summaryText: { vi: 'Tóm tắt kinh nghiệm', en: 'Summary' },
};

function getEntityBadgeLabel(entityType: SyncConflictEntityType, isVi: boolean): string {
  switch (entityType) {
    case 'CERTIFICATE':
      return isVi ? 'Chứng chỉ' : 'Certificate';
    case 'SEA_SERVICE':
      return isVi ? 'Nhật ký đi biển' : 'Sea service';
    case 'PROFILE':
      return isVi ? 'Hồ sơ cá nhân' : 'Profile';
    case 'CV':
      return isVi ? 'Hồ sơ CV' : 'CV Document';
  }
}

function getFieldLabel(field: string, isVi: boolean): string {
  const entry = FIELD_LABELS[field];
  if (entry) return isVi ? entry.vi : entry.en;
  return field;
}

function formatConflictValue(
  field: string,
  val: unknown,
  language: SupportedLanguage,
  isVi: boolean,
): string {
  if (val === null || val === undefined || val === '') {
    return isVi ? '(Trống)' : '(Empty)';
  }
  if (typeof val === 'boolean') {
    return val ? (isVi ? 'Có' : 'Yes') : isVi ? 'Không' : 'No';
  }
  if (field === 'certTypeCode' && typeof val === 'string') {
    return getCertificateName(val, language);
  }
  if ((field === 'rankCode' || field === 'currentRankCode') && typeof val === 'string') {
    return getRankName(val, language, { withShortCode: true });
  }
  if (field === 'vesselTypeCode' && typeof val === 'string') {
    return getVesselTypeName(val, language);
  }
  if (field === 'privateFileKey' && typeof val === 'string') {
    return val.split('/').pop() ?? val;
  }
  if (Array.isArray(val)) {
    return val.length === 0
      ? isVi
        ? '(Trống)'
        : '(Empty)'
      : val.map((item) => (typeof item === 'string' ? item : JSON.stringify(item))).join(', ');
  }
  if (typeof val === 'object') {
    return JSON.stringify(val);
  }
  return String(val);
}

function summarizeRecord(
  entityType: SyncConflictEntityType,
  rec: Record<string, unknown> | null,
  language: SupportedLanguage,
  isVi: boolean,
): string {
  if (!rec) return isVi ? '(Đã xóa)' : '(Deleted)';
  if (entityType === 'CERTIFICATE') {
    const typeName =
      typeof rec.certTypeCode === 'string'
        ? getCertificateName(rec.certTypeCode, language)
        : '';
    const num = typeof rec.certNumber === 'string' ? rec.certNumber : '';
    const exp =
      typeof rec.expiryDate === 'string' && rec.expiryDate
        ? rec.expiryDate
        : isVi
          ? 'Vô thời hạn'
          : 'Permanent';
    return [typeName, num ? `#${num}` : '', `${isVi ? 'HSD' : 'Exp'}: ${exp}`]
      .filter(Boolean)
      .join(' • ');
  }
  if (entityType === 'SEA_SERVICE') {
    const vessel = typeof rec.vesselName === 'string' ? rec.vesselName : '';
    const rank =
      typeof rec.rankCode === 'string'
        ? getRankName(rec.rankCode, language, { withShortCode: true })
        : '';
    const months =
      typeof rec.monthsServed === 'number'
        ? `${rec.monthsServed} ${isVi ? 'tháng' : 'mo'}`
        : '';
    return [vessel, rank, months].filter(Boolean).join(' • ');
  }
  if (entityType === 'CV') {
    return typeof rec.cvTitle === 'string' && rec.cvTitle
      ? rec.cvTitle
      : isVi
        ? 'Bản CV đã cập nhật'
        : 'Updated CV';
  }
  return typeof rec.fullName === 'string' && rec.fullName
    ? rec.fullName
    : isVi
      ? 'Hồ sơ thuyền viên'
      : 'Seafarer profile';
}

export function SyncConflictDialog({
  visible,
  onClose,
  onResolved,
}: {
  visible: boolean;
  onClose: () => void;
  onResolved?: (noticeText: string) => void;
}) {
  const { color } = useTheme();
  const conflicts = useSeafarerStore((st) => st.syncConflicts);
  const resolveSyncConflict = useSeafarerStore((st) => st.resolveSyncConflict);
  const { language } = useI18n();
  const isVi = language === 'vi';

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleResolve = async (
    item: SyncConflictItemDto,
    choice: 'KEEP_LOCAL' | 'KEEP_SERVER',
  ) => {
    setErrorMsg(null);
    const key = `${item.conflictId}:${choice}`;
    setBusyKey(key);
    try {
      await resolveSyncConflict(item.conflictId, choice);
      const remaining = useSeafarerStore.getState().syncConflicts.length;
      onResolved?.(
        choice === 'KEEP_LOCAL'
          ? isVi
            ? 'Đã giữ bản trên máy này và đồng bộ lên đám mây.'
            : 'Kept local version and synced to cloud.'
          : isVi
            ? 'Đã cập nhật theo bản trên máy chủ.'
            : 'Applied server version.',
      );
      if (remaining === 0) {
        onClose();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isVi
            ? 'Không thể xử lý xung đột đồng bộ. Vui lòng kiểm tra kết nối mạng.'
            : 'Failed to resolve sync conflict. Please check your network connection.',
      );
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <Dialog
      visible={visible}
      title={isVi ? 'Giải quyết xung đột đồng bộ đa thiết bị' : 'Resolve Multi-Device Sync Conflicts'}
      sub={
        isVi
          ? 'Các mục dưới đây vừa được chỉnh sửa đồng thời trên một thiết bị khác. Hãy chọn phiên bản bạn muốn giữ lại.'
          : 'These items were modified concurrently on another device. Choose which version to keep.'
      }
      width={680}
      onClose={onClose}
      footer={
        <Button
          kind="ghost"
          label={isVi ? 'Đóng' : 'Close'}
          onPress={onClose}
        />
      }
    >
      {errorMsg ? <Notice tone="danger">{errorMsg}</Notice> : null}

      {conflicts.length === 0 ? (
        <Notice tone="ok">
          {isVi
            ? 'Tất cả xung đột đồng bộ đã được giải quyết.'
            : 'All sync conflicts have been resolved.'}
        </Notice>
      ) : (
        <View style={{ gap: space.lg }}>
          {conflicts.map((item) => {
            const isItemBusy = busyKey?.startsWith(`${item.conflictId}:`) ?? false;
            const kindLabel =
              item.kind === 'DELETE_MODIFIED'
                ? isVi
                  ? 'Xóa trên máy này vs Sửa trên máy chủ'
                  : 'Deleted locally vs Modified on server'
                : item.kind === 'MODIFY_DELETED'
                  ? isVi
                    ? 'Sửa trên máy này vs Đã xóa trên máy chủ'
                    : 'Modified locally vs Deleted on server'
                  : isVi
                    ? 'Khác biệt dữ liệu cùng trường'
                    : 'Overlapping field edits';

            return (
              <Card key={item.conflictId} style={{ padding: space.lg, gap: space.md }}>
                <Row wrap gap={space.sm} style={{ justifyContent: 'space-between' }}>
                  <Row wrap gap={space.sm} style={{ flex: 1 }}>
                    <Badge
                      tone="primary"
                      label={getEntityBadgeLabel(item.entityType, isVi)}
                    />
                    <Badge tone="sand" label={kindLabel} />
                  </Row>
                  <Badge
                    tone="neutral"
                    label={`v${item.clientBaseVersion} → v${item.serverVersion}`}
                  />
                </Row>

                <T variant="h3">{item.labelVi}</T>

                {item.kind === 'DELETE_MODIFIED' ? (
                  <Notice tone="sand">
                    {isVi
                      ? `Bạn đã xóa mục này khi ngoại tuyến, nhưng một thiết bị khác đã cập nhật mục này trên máy chủ (${summarizeRecord(item.entityType, item.serverRecord, language, isVi)}).`
                      : `You deleted this item offline, while another device updated it on the server (${summarizeRecord(item.entityType, item.serverRecord, language, isVi)}).`}
                  </Notice>
                ) : item.kind === 'MODIFY_DELETED' ? (
                  <Notice tone="sand">
                    {isVi
                      ? `Bạn đã chỉnh sửa mục này trên máy (${summarizeRecord(item.entityType, item.clientRecord, language, isVi)}), nhưng mục này đã bị xóa từ thiết bị khác.`
                      : `You edited this item locally (${summarizeRecord(item.entityType, item.clientRecord, language, isVi)}), while another device deleted it on the server.`}
                  </Notice>
                ) : (
                  <View
                    style={{
                      backgroundColor: color.sunken,
                      borderRadius: radius.md,
                      padding: space.md,
                      gap: space.sm,
                    }}
                  >
                    {item.conflictingFields.map((diff, idx) => (
                      <View key={diff.field} style={{ gap: 4 }}>
                        {idx > 0 ? <Divider /> : null}
                        <T variant="label" tone="inkSoft">
                          {getFieldLabel(diff.field, isVi)}
                        </T>
                        <Row wrap gap={space.md} style={{ alignItems: 'flex-start' }}>
                          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0, gap: 2 }}>
                            <T variant="tiny" tone="primary">
                              {isVi ? 'Bản trên máy này' : 'This device'}
                            </T>
                            <T variant="strong">
                              {formatConflictValue(diff.field, diff.clientValue, language, isVi)}
                            </T>
                          </View>
                          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0, gap: 2 }}>
                            <T variant="tiny" tone="sand">
                              {isVi ? 'Bản trên máy chủ' : 'Server version'}
                            </T>
                            <T variant="strong">
                              {formatConflictValue(diff.field, diff.serverValue, language, isVi)}
                            </T>
                          </View>
                        </Row>
                      </View>
                    ))}
                  </View>
                )}

                <Row wrap gap={space.sm} style={{ justifyContent: 'flex-end' }}>
                  <Button
                    kind="secondary"
                    size="sm"
                    icon="download-cloud"
                    disabled={isItemBusy}
                    loading={busyKey === `${item.conflictId}:KEEP_SERVER`}
                    label={isVi ? 'Lấy bản trên máy chủ' : 'Use server version'}
                    onPress={() => void handleResolve(item, 'KEEP_SERVER')}
                  />
                  <Button
                    kind="primary"
                    size="sm"
                    icon="upload-cloud"
                    disabled={isItemBusy}
                    loading={busyKey === `${item.conflictId}:KEEP_LOCAL`}
                    label={isVi ? 'Giữ bản trên máy này' : 'Keep local version'}
                    onPress={() => void handleResolve(item, 'KEEP_LOCAL')}
                  />
                </Row>
              </Card>
            );
          })}
        </View>
      )}
    </Dialog>
  );
}
