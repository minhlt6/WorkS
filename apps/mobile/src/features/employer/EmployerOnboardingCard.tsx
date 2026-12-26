import { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { CompanyFullDto } from '@crewlink/shared-types';
import { useI18n } from '../../store/language.store';
import {
  Badge,
  Button,
  Card,
  Icon,
  Meter,
  radius,
  Row,
  SectionTitle,
  space,
  T,
  Tap,
  useTheme,
} from '../../ui';

export type EmployerOnboardingTab = 'COMPANY_KYC' | 'FLEET' | 'POST_JOB';

export interface EmployerOnboardingCardProps {
  userId?: string | null;
  company: CompanyFullDto | null | undefined;
  fleetCount: number;
  jobsCount: number;
  onSelectTab: (tab: EmployerOnboardingTab) => void;
}

function dismissStorageKey(userId?: string | null): string {
  return `crewlink_employer_onboarding_dismissed_v1_${userId || 'anon'}`;
}

function readDismissed(userId?: string | null): boolean {
  try {
    if (typeof globalThis.localStorage === 'undefined') return false;
    return globalThis.localStorage.getItem(dismissStorageKey(userId)) === '1';
  } catch {
    return false;
  }
}

function writeDismissed(userId?: string | null): void {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem(dismissStorageKey(userId), '1');
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function EmployerOnboardingCard({
  userId,
  company,
  fleetCount,
  jobsCount,
  onSelectTab,
}: EmployerOnboardingCardProps) {
  const { color } = useTheme();
  const { language } = useI18n();
  const isVi = language === 'vi';
  const [dismissed, setDismissed] = useState<boolean>(() => readDismissed(userId));

  useEffect(() => {
    setDismissed(readDismissed(userId));
  }, [userId]);

  const steps: Array<{
    key: string;
    label: string;
    actionLabel: string;
    done: boolean;
    targetTab: EmployerOnboardingTab;
  }> = [
    {
      key: 'kyc',
      label: isVi
        ? 'Cập nhật MST, liên hệ Zalo & tải Giấy phép KYC'
        : 'Add Tax ID, Zalo contact & upload KYC License',
      actionLabel: isVi ? 'Cập nhật KYC' : 'Update KYC',
      done: Boolean(company?.taxCode && company?.licensePrivateFileKey),
      targetTab: 'COMPANY_KYC',
    },
    {
      key: 'fleet',
      label: isVi
        ? 'Khai báo tàu đầu tiên vào Đội tàu'
        : 'Register your first vessel in Fleet',
      actionLabel: isVi ? 'Thêm tàu' : 'Add Vessel',
      done: fleetCount > 0,
      targetTab: 'FLEET',
    },
    {
      key: 'job',
      label: isVi
        ? 'Đăng tin tuyển dụng đầu tiên'
        : 'Publish your first job vacancy',
      actionLabel: isVi ? 'Đăng tin' : 'Post Job',
      done: jobsCount > 0,
      targetTab: 'POST_JOB',
    },
  ];

  const completed = steps.filter((s) => s.done).length;
  const total = steps.length;

  if (dismissed || completed >= total) {
    return null;
  }

  const progressPercent = Math.round((completed / total) * 100);

  return (
    <Card testID="employer-onboarding-card" style={{ padding: space.lg, gap: space.md }}>
      <SectionTitle
        title={
          isVi
            ? 'Thiết lập nhanh phòng Tuyển dụng Thuyền viên'
            : 'Quick Crewing Desk Onboarding'
        }
        sub={
          isVi
            ? 'Hoàn tất 3 bước để kích hoạt tuyển dụng công khai và tiếp cận thuyền viên.'
            : 'Complete 3 quick steps to verify your company and publish public vacancies.'
        }
        action={
          <Row gap={space.sm}>
            <Badge
              tone="primary"
              label={`${completed}/${total} ${isVi ? 'hoàn tất' : 'done'}`}
            />
            <Button
              testID="employer-onboarding-dismiss-btn"
              kind="ghost"
              size="sm"
              label={isVi ? 'Tạm ẩn' : 'Dismiss'}
              onPress={() => {
                writeDismissed(userId);
                setDismissed(true);
              }}
            />
          </Row>
        }
      />

      <Meter
        value={progressPercent}
        label={`${completed}/${total}`}
        tone="primary"
      />

      <View style={{ gap: space.sm }}>
        {steps.map((step) => (
          <Tap
            key={step.key}
            testID={`employer-onboarding-step-${step.key}`}
            onPress={() => onSelectTab(step.targetTab)}
            style={({ hovered, pressed }) => ({
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              minWidth: 0,
              gap: space.sm,
              paddingVertical: 10,
              paddingHorizontal: 12,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: step.done ? color.line : color.shoalLine,
              backgroundColor:
                hovered || pressed
                  ? color.shoal
                  : step.done
                    ? color.canvas
                    : color.surface,
            })}
          >
            <Row gap={space.sm} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0 }}>
              <Icon
                name={step.done ? 'check-circle' : 'circle'}
                size={17}
                tone={step.done ? 'ok' : 'primary'}
              />
              <T
                variant={step.done ? 'body' : 'strong'}
                tone={step.done ? 'inkMuted' : 'ink'}
                style={{ flex: 1 }}
              >
                {step.label}
              </T>
            </Row>
            {step.done ? (
              <Badge tone="ok" label={isVi ? 'Xong' : 'Done'} />
            ) : (
              <Button
                kind="secondary"
                size="sm"
                label={step.actionLabel}
                onPress={() => onSelectTab(step.targetTab)}
              />
            )}
          </Tap>
        ))}
      </View>
    </Card>
  );
}
