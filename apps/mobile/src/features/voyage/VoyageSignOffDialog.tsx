import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { formatPlainDateVi } from '@crewlink/maritime-constants';
import { useI18n } from '../../store/language.store';
import { useSeafarerStore } from '../../store/seafarer.store';
import {
  Button,
  Checkbox,
  DateField,
  Dialog,
  Field,
  Input,
  Notice,
  Row,
  space,
} from '../../ui';

function addDaysIso(isoDate: string, days: number): string {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return '';
  return new Date(ts + Math.max(0, days) * 86_400_000).toISOString().slice(0, 10);
}

export function VoyageSignOffDialog({
  visible,
  voyageId,
  vesselName,
  signOnDate,
  onCompleted,
  onClose,
}: {
  visible: boolean;
  voyageId: string;
  vesselName: string;
  signOnDate?: string | null;
  onCompleted: (noticeVi: string) => void;
  onClose: () => void;
}) {
  const { language } = useI18n();
  const isVi = language === 'vi';
  const completeVoyageSignOff = useSeafarerStore((st) => st.completeVoyageSignOff);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [signOffDate, setSignOffDate] = useState(todayIso);
  const [restDaysRaw, setRestDaysRaw] = useState('21');
  const restDays = Math.min(365, Math.max(0, parseInt(restDaysRaw.replace(/\D/g, ''), 10) || 0));
  const [customReadyDate, setCustomReadyDate] = useState('');
  const [syncToDefaultCv, setSyncToDefaultCv] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const computedReadyDate = customReadyDate || addDaysIso(signOffDate, restDays);

  const handleConfirm = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await completeVoyageSignOff(voyageId, {
        signOffDate,
        restDays,
        ...(computedReadyDate ? { readyToJoinDate: computedReadyDate } : {}),
        syncToDefaultCv,
      });
      onCompleted(
        isVi
          ? `Đã hoàn tất Sign-off tàu ${vesselName}, đồng bộ vào Sổ Hải Trình${syncToDefaultCv ? ' & CV mặc định' : ''} và chuyển sang trạng thái Đang nghỉ bờ.`
          : `Completed sign-off for ${vesselName} and transitioned profile to Shore Leave.`,
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isVi
            ? 'Không thể hoàn tất Sign-off lúc này.'
            : 'Unable to complete sign-off right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      visible={visible}
      title={isVi ? 'Hoàn tất chuyến / Rời tàu (Sign-off)' : 'Complete Voyage / Sign-off'}
      sub={
        signOnDate
          ? `${vesselName} • Sign-on: ${formatPlainDateVi(signOnDate)}`
          : vesselName
      }
      width={540}
      onClose={onClose}
      footer={
        <>
          <Button kind="ghost" label={isVi ? 'Đóng' : 'Cancel'} onPress={onClose} />
          <Button
            icon="anchor"
            loading={submitting}
            disabled={!signOffDate || signOffDate.length < 8}
            label={isVi ? 'Chốt rời tàu & Nghỉ bờ' : 'Confirm Sign-off'}
            onPress={() => void handleConfirm()}
          />
        </>
      }
    >
      {error && <Notice tone="danger">{error}</Notice>}
      <Notice tone="info">
        {isVi
          ? 'Hệ thống sẽ tính chính xác số tháng đi biển, lưu vào Sổ Hải Trình và chuyển nhịp hồ sơ sang Đang nghỉ bờ để không bị làm phiền khi vừa xuống tàu.'
          : 'Calculates exact sea service months, updates your Sea Service Logbook, and switches your status to Shore Leave.'}
      </Notice>

      <Row wrap gap={space.md}>
        <Field
          label={isVi ? 'Ngày rời tàu thực tế (Sign-off)' : 'Actual sign-off date'}
          style={{ flexGrow: 1, flexBasis: 200 }}
        >
          <DateField
            label={isVi ? 'Ngày rời tàu' : 'Sign-off date'}
            value={signOffDate}
            onChange={(val) => {
              setSignOffDate(val);
              setCustomReadyDate('');
            }}
          />
        </Field>
        <Field
          label={isVi ? 'Dự kiến nghỉ bờ (ngày)' : 'Planned shore leave (days)'}
          style={{ flexGrow: 1, flexBasis: 140 }}
        >
          <Input
            keyboardType="number-pad"
            value={restDaysRaw}
            onChangeText={(val) => {
              setRestDaysRaw(val);
              setCustomReadyDate('');
            }}
          />
        </Field>
      </Row>

      <Field
        label={
          isVi
            ? 'Ngày dự kiến sẵn sàng nhận chuyến mới'
            : 'Estimated next ready-to-join date'
        }
      >
        <DateField
          label={isVi ? 'Nhận tàu mới từ' : 'Next ready date'}
          value={computedReadyDate}
          onChange={setCustomReadyDate}
        />
      </Field>

      <View style={{ paddingTop: 4 }}>
        <Checkbox
          checked={syncToDefaultCv}
          onToggle={() => setSyncToDefaultCv((v) => !v)}
          label={
            isVi
              ? 'Tự động đồng bộ chuyến đi này vào mục Kinh nghiệm trên CV mặc định'
              : 'Automatically sync this completed voyage into my Default CV experience'
          }
        />
      </View>
    </Dialog>
  );
}
