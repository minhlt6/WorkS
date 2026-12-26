import { View } from 'react-native';
import type { ApplicationStage } from '@crewlink/shared-types';
import { useI18n } from '../../store/language.store';
import type { SubmissionStepCode } from '../../store/network-mode.store';
import { Icon, radius, Row, space, T, useTheme } from '../../ui';

export function resolveSubmissionStepFromStage(
  stage?: ApplicationStage | null,
  fallback?: SubmissionStepCode | null,
): SubmissionStepCode {
  if (stage) {
    if (
      stage === 'SHORTLISTED' ||
      stage === 'INTERVIEW' ||
      stage === 'OFFERED' ||
      stage === 'SIGNED_ON' ||
      stage === 'REJECTED'
    ) {
      return 'EMPLOYER_VIEWED';
    }
    return 'SERVER_RECEIVED';
  }
  return fallback ?? 'SAVED_LOCAL';
}

export function SubmissionTraceBar({
  step,
  errorVi,
}: {
  step: SubmissionStepCode;
  errorVi?: string | null;
}) {
  const { language } = useI18n();
  const { color } = useTheme();
  const isVi = language === 'vi';

  const activeIdx =
    step === 'EMPLOYER_VIEWED'
      ? 3
      : step === 'SERVER_RECEIVED'
        ? 2
        : step === 'SENDING' || step === 'QUEUED_FOR_SIGNAL'
          ? 1
          : 0;

  const isQueued = step === 'QUEUED_FOR_SIGNAL';

  const items = [
    {
      label: isVi ? 'Đã lưu máy' : 'Saved on device',
      done: activeIdx >= 0,
      pending: false,
    },
    {
      label: isQueued
        ? isVi
          ? 'Chờ sóng gửi'
          : 'Waiting signal'
        : step === 'SENDING'
          ? isVi
            ? 'Đang gửi...'
            : 'Sending...'
          : isVi
            ? 'Đã gửi đi'
            : 'Dispatched',
      done: activeIdx >= 2,
      pending: activeIdx === 1,
    },
    {
      label: isVi ? 'Máy chủ đã nhận' : 'Server received',
      done: activeIdx >= 2,
      pending: false,
    },
    {
      label: isVi ? 'Công ty đã xem' : 'Company reviewed',
      done: activeIdx >= 3,
      pending: false,
    },
  ];

  return (
    <View
      testID="submission-trace-bar"
      style={{
        padding: space.sm,
        borderRadius: radius.md,
        backgroundColor: color.sunken,
        borderWidth: 1,
        borderColor: isQueued ? color.sand : color.line,
        gap: 6,
      }}
    >
      <Row wrap gap={6} style={{ alignItems: 'center' }}>
        <T variant="tiny" weight={600} tone="inkSoft">
          {isVi ? 'Trạng thái gửi đơn:' : 'Delivery trace:'}
        </T>
        {items.map((item, idx) => (
          <Row key={item.label} gap={4} style={{ alignItems: 'center' }}>
            {idx > 0 && (
              <T variant="tiny" tone="inkMuted">
                {'→'}
              </T>
            )}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: 7,
                paddingVertical: 2,
                borderRadius: radius.sm,
                backgroundColor: item.done
                  ? color.okBg
                  : item.pending
                    ? color.sandBg
                    : color.surface,
                borderWidth: 1,
                borderColor: item.done
                  ? color.ok
                  : item.pending
                    ? color.sand
                    : color.line,
              }}
            >
              <Icon
                name={item.done ? 'check' : item.pending ? 'clock' : 'circle'}
                size={11}
                tone={item.done ? 'ok' : item.pending ? 'sand' : 'inkMuted'}
              />
              <T
                variant="tiny"
                weight={item.done || item.pending ? 600 : 400}
                tone={item.done ? 'ok' : item.pending ? 'sand' : 'inkMuted'}
              >
                {item.label}
              </T>
            </View>
          </Row>
        ))}
      </Row>
      {isQueued && (
        <T variant="tiny" tone="sand">
          {errorVi
            ? `${errorVi} — ${isVi ? 'Đơn đã giữ an toàn trên máy, có sóng bấm "Gửi đơn ngay" để đẩy lên.' : 'Saved safely offline; tap Send when signal returns.'}`
            : isVi
              ? 'Đơn đã lưu an toàn trên máy và sẽ gửi lên máy chủ ngay khi có sóng.'
              : 'Application saved safely on device and queued for next signal window.'}
        </T>
      )}
    </View>
  );
}
