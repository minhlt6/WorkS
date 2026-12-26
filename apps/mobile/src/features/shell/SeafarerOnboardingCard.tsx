import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { useAuthStore } from '../../store/auth.store';
import { useI18n } from '../../store/language.store';
import { useSeafarerStore } from '../../store/seafarer.store';
import {
  Badge,
  Button,
  Card,
  Icon,
  Meter,
  radius,
  Row,
  space,
  T,
  Tap,
  useTheme,
} from '../../ui';

function dismissStorageKey(userId?: string | null): string {
  return `crewlink_seafarer_onboarding_dismissed_v1_${userId || 'anon'}`;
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

export function SeafarerOnboardingCard() {
  const { color } = useTheme();
  const authUserId = useAuthStore((s) => s.user?.id ?? null);
  const { language } = useI18n();
  const isVi = language === 'vi';

  const activeUserId = useSeafarerStore((s) => s.activeUserId);
  const isVaultLoaded = useSeafarerStore((s) => s.isVaultLoaded);
  const loadVault = useSeafarerStore((s) => s.loadVault);
  const currentRankCode = useSeafarerStore((s) => s.currentRankCode);
  const phone = useSeafarerStore((s) => s.phone);
  const readyToJoinDate = useSeafarerStore((s) => s.readyToJoinDate);
  const savedCvs = useSeafarerStore((s) => s.savedCvs);
  const certificates = useSeafarerStore((s) => s.certificates);
  const isAvailable = useSeafarerStore((s) => s.isAvailable);

  const effectiveUserId = activeUserId ?? authUserId;
  const [dismissed, setDismissed] = useState<boolean>(() => readDismissed(effectiveUserId));

  useEffect(() => {
    if (authUserId && !isVaultLoaded) {
      void loadVault(authUserId);
    }
  }, [authUserId, isVaultLoaded, loadVault]);

  useEffect(() => {
    setDismissed(readDismissed(effectiveUserId));
  }, [effectiveUserId]);

  const steps = [
    {
      key: 'profile',
      label: isVi
        ? 'Hoàn thiện chức danh, SĐT & ngày sẵn sàng'
        : 'Complete rank, phone & ready-to-join date',
      done: Boolean(
        currentRankCode &&
          phone.trim().length >= 8 &&
          readyToJoinDate.trim().length >= 8,
      ),
      href: '/vault?mode=MY_CVS',
    },
    {
      key: 'cv',
      label: isVi
        ? 'Tạo hoặc nhập CV Hàng hải đầu tiên'
        : 'Create or import your first Maritime CV',
      done: savedCvs.length > 0,
      href: '/vault?mode=CV_STUDIO',
    },
    {
      key: 'certs',
      label: isVi
        ? 'Thêm chứng chỉ STCW & tải ảnh scan gốc'
        : 'Add STCW certificates & upload original scans',
      done:
        certificates.length > 0 &&
        certificates.some((c) => Boolean(c.remotePrivateKey)),
      href: '/vault?mode=VAULT',
    },
    {
      key: 'available',
      label: isVi
        ? 'Bật trạng thái "Sẵn sàng nhận tàu"'
        : 'Turn on "Available for Joining" status',
      done: isAvailable === true,
      href: '/vault?mode=MY_CVS',
    },
  ];

  const completed = steps.filter((s) => s.done).length;
  const total = steps.length;

  if (dismissed || completed >= total) {
    return null;
  }

  const progressPercent = Math.round((completed / total) * 100);

  return (
    <Card
      testID="seafarer-onboarding-card"
      style={{ padding: space.lg, gap: space.sm }}
    >
      <Row wrap gap={space.sm} style={{ justifyContent: 'space-between' }}>
        <Row wrap gap={space.sm} style={{ flex: 1 }}>
          <T variant="h3">
            {isVi
              ? 'Hoàn thiện hồ sơ để tăng độ khớp ứng tuyển'
              : 'Complete your profile for higher job match'}
          </T>
          <Badge
            tone="primary"
            label={`${completed}/${total} ${isVi ? 'bước' : 'steps'}`}
          />
        </Row>
        <Button
          testID="seafarer-onboarding-dismiss-btn"
          kind="ghost"
          size="sm"
          label={isVi ? 'Tạm ẩn' : 'Dismiss'}
          onPress={() => {
            writeDismissed(effectiveUserId);
            setDismissed(true);
          }}
        />
      </Row>

      <Meter
        value={progressPercent}
        label={`${completed}/${total}`}
        tone="primary"
      />

      <Row wrap gap={space.sm} style={{ alignItems: 'stretch' }}>
        {steps.map((step) => (
          <Tap
            key={step.key}
            testID={`seafarer-onboarding-step-${step.key}`}
            onPress={() => router.push(step.href as never)}
            style={({ hovered, pressed }) => ({
              flexGrow: 1,
              flexShrink: 1,
              flexBasis: 220,
              minWidth: 0,
              maxWidth: '100%',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: space.sm,
              paddingVertical: 8,
              paddingHorizontal: 10,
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
            <Row gap={space.sm} style={{ flex: 1 }}>
              <Icon
                name={step.done ? 'check-circle' : 'circle'}
                size={15}
                tone={step.done ? 'ok' : 'primary'}
              />
              <T
                variant="small"
                weight={step.done ? 400 : 600}
                tone={step.done ? 'inkMuted' : 'ink'}
                style={{ flex: 1 }}
              >
                {step.label}
              </T>
            </Row>
            <Icon
              name={step.done ? 'check' : 'chevron-right'}
              size={14}
              tone={step.done ? 'ok' : 'primary'}
            />
          </Tap>
        ))}
      </Row>
    </Card>
  );
}
