import { useMemo, useState, type ReactNode } from 'react';
import { router, usePathname } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BRAND_CONFIG, MARITIME_RANKS } from '@crewlink/maritime-constants';
import { useM5Copy } from '../../constants/m5-i18n';
import { api } from '../../services/api-client';
import { useAuthStore } from '../../store/auth.store';
import { useI18n } from '../../store/language.store';
import { useNetworkModeStore } from '../../store/network-mode.store';
import { useSeafarerStore } from '../../store/seafarer.store';
import type { ThemeMode } from '../../store/theme.store';
import {
  Badge,
  bp,
  Button,
  Dialog,
  Icon,
  IconButton,
  radius,
  Row,
  space,
  T,
  Tap,
  useTheme,
  type ColorPalette,
  type IconName,
} from '../../ui';
import { AccountSecurityDialog } from '../account/AccountSecurityDialog';

interface NavItem {
  label: string;
  href: string;
  icon: IconName;
  badge?: number;
}

function useNavItems(): NavItem[] {
  const role = useAuthStore((s) => (s.isHydrated ? s.user?.role : undefined));
  const savedCount = useSeafarerStore((s) => s.savedJobIds.length);
  const { dict } = useI18n();
  const h = dict.header;
  const jobs: NavItem = { label: h.navFindJobs, href: '/', icon: 'search' };
  const talents: NavItem = { label: h.navTalents, href: '/talents', icon: 'users' };

  switch (role) {
    case 'SEAFARER':
      return [
        jobs,
        { label: h.navMyJobs, href: '/my-jobs', icon: 'briefcase', badge: savedCount },
        { label: h.navVault, href: '/vault', icon: 'file-text' },
      ];
    case 'EMPLOYER':
      return [{ label: h.navEmployer, href: '/dashboard', icon: 'clipboard' }, talents, jobs];
    case 'ADMIN':
      return [{ label: h.navAdminOta, href: '/quick-review', icon: 'shield' }, talents, jobs];
    default:
      return [jobs];
  }
}

function isActive(href: string, pathname: string): boolean {
  if (href === '/') return pathname === '/' || pathname.startsWith('/jobs');
  if (href === '/vault') return pathname.startsWith('/vault') || pathname.startsWith('/cv-builder');
  return pathname.startsWith(href);
}

function CountBadge({ value, bg }: { value?: number; bg: string }) {
  if (!value) return null;
  return (
    <View
      style={{
        minWidth: 18,
        height: 18,
        borderRadius: 9,
        paddingHorizontal: 5,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: bg,
      }}
    >
      <T variant="tiny" weight={600} tone="onDark">
        {value > 99 ? '99+' : value}
      </T>
    </View>
  );
}

function getThemeLabel(mode: ThemeMode, lang: string): { short: string; full: string; icon: IconName } {
  if (mode === 'LOW_LIGHT_SEA') {
    return {
      short: lang === 'vi' ? 'Dịu mắt' : 'Low-glare',
      full:
        lang === 'vi'
          ? 'Ánh sáng thấp trên biển (Ca trực đêm / Buồng lái)'
          : 'Bridge Low-Light Sea Mode (Night Watch)',
      icon: 'sunset',
    };
  }
  if (mode === 'DARK') {
    return {
      short: lang === 'vi' ? 'Tối' : 'Dark',
      full: lang === 'vi' ? 'Tối trong cabin (Nền xanh đen sâu)' : 'Cabin Dark Mode',
      icon: 'moon',
    };
  }
  return {
    short: lang === 'vi' ? 'Sáng' : 'Light',
    full: lang === 'vi' ? 'Sáng ban ngày (Hải đồ Admiralty)' : 'Admiralty Daylight Mode',
    icon: 'sun',
  };
}

export function AppShell({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const desktop = width >= bp.desktop;
  const compact = width < bp.compact;
  const ultraCompact = width < 390;
  const tightDesktop = desktop && width < 1180;
  const pathname = usePathname();
  const items = useNavItems();
  const queryClient = useQueryClient();

  const { mode, color, setThemeMode, cycleThemeMode } = useTheme();
  const styles = useShellStyles(color);

  const isHydrated = useAuthStore((s) => s.isHydrated);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const rankCode = useSeafarerStore((s) => s.currentRankCode);
  const isAvailable = useSeafarerStore((s) => s.isAvailable);
  const pendingSyncCount = useSeafarerStore((s) => s.pendingSyncCount);

  const atSeaMode = useNetworkModeStore((s) => s.atSeaMode);
  const toggleAtSeaMode = useNetworkModeStore((s) => s.toggleAtSeaMode);
  const otaDeferredByAtSea = useNetworkModeStore((s) => s.otaDeferredByAtSea);
  const queuedApplications = useNetworkModeStore((s) => s.queuedApplications);
  const isFlushingQueue = useNetworkModeStore((s) => s.isFlushingQueue);

  const { language, setLanguage, dict, langOption, languages } = useI18n();
  const m5 = useM5Copy();
  const [langOpen, setLangOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [queueFeedback, setQueueFeedback] = useState<string | null>(null);

  const unreadQuery = useQuery({
    queryKey: ['notifications-unread', user?.id],
    queryFn: () => api.notifications.getNotifications(true),
    enabled: Boolean(isHydrated && user),
    refetchInterval: atSeaMode ? 120_000 : 30_000,
  });
  const unreadCount = unreadQuery.data?.unreadCount ?? 0;

  const go = (href: string) => router.push(href as never);
  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };
  const rankShort = MARITIME_RANKS.find((r) => r.code === rankCode)?.shortCode;
  const themeMeta = getThemeLabel(mode, language);

  const flushQueuedApplications = async () => {
    const net = useNetworkModeStore.getState();
    if (net.isFlushingQueue || net.queuedApplications.length === 0) return;
    net.setFlushingQueue(true);
    setQueueFeedback(null);
    let sentCount = 0;
    try {
      for (const item of [...net.queuedApplications]) {
        try {
          net.setSubmissionTrace(item.jobId, 'SENDING');
          const created = await api.applications.applyToJob(item.jobId, item.payload);
          await net.removeQueuedApplication(item.queueId);
          net.setSubmissionTrace(item.jobId, 'SERVER_RECEIVED', { applicationId: created.id });
          sentCount += 1;
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Chưa có sóng ổn định để gửi đơn';
          await net.markQueueAttemptError(item.queueId, msg);
          net.setSubmissionTrace(item.jobId, 'QUEUED_FOR_SIGNAL', { errorVi: msg });
        }
      }
      if (sentCount > 0) {
        void queryClient.invalidateQueries({ queryKey: ['marketplace-applications', user?.id] });
        void queryClient.invalidateQueries({ queryKey: ['marketplace-jobs'] });
        setQueueFeedback(
          language === 'vi'
            ? `Đã gửi thành công ${sentCount} đơn ứng tuyển lên máy chủ!`
            : `Sent ${sentCount} queued application(s) to server!`,
        );
      }
    } finally {
      useNetworkModeStore.getState().setFlushingQueue(false);
    }
  };

  const showSeaBanner = atSeaMode || queuedApplications.length > 0 || Boolean(queueFeedback);

  return (
    <View style={{ flex: 1, minWidth: 0, width: '100%', backgroundColor: color.canvas }}>
      <View
        role="banner"
        style={[
          styles.bar,
          {
            paddingTop: insets.top,
            height: (compact ? 54 : 60) + insets.top,
            paddingHorizontal: compact ? space.md : space.lg,
            gap: compact ? space.xs : space.md,
          },
        ]}
      >
        <Tap
          accessibilityLabel={BRAND_CONFIG.appName}
          onPress={() => go('/')}
          style={[styles.brand, { flexShrink: 1, minWidth: 0 }]}
        >
          <View style={styles.mark}>
            <Icon name="anchor" size={17} tone="onDark" />
          </View>
          {(!ultraCompact || !user) && (
            <T variant={compact ? 'h3' : 'h2'} weight={700} numberOfLines={1}>
              {BRAND_CONFIG.shortName}
            </T>
          )}
        </Tap>

        {desktop ? (
          <View role="navigation" style={styles.nav}>
            {items.map((item) => {
              const on = isActive(item.href, pathname);
              return (
                <Tap
                  key={item.href}
                  accessibilityRole="link"
                  aria-current={on ? 'page' : undefined}
                  onPress={() => go(item.href)}
                  style={({ hovered }) => [
                    styles.navItem,
                    tightDesktop && { paddingHorizontal: 10 },
                    hovered && !on && { backgroundColor: color.sunken },
                    on && { backgroundColor: color.shoal },
                  ]}
                >
                  <T weight={on ? 600 : 500} tone={on ? 'primary' : 'inkSoft'} numberOfLines={1}>
                    {item.label}
                  </T>
                  <CountBadge value={item.badge} bg={color.primary} />
                </Tap>
              );
            })}
          </View>
        ) : (
          <View style={{ flex: 1, minWidth: 4 }} />
        )}

        <Row gap={compact ? 4 : space.xs} style={{ flexShrink: 0 }}>
          {isHydrated && user?.role === 'SEAFARER' && desktop && !tightDesktop && (
            <Tap
              accessibilityLabel={isAvailable ? dict.header.readyToJoin : dict.header.onBoard}
              onPress={() => go('/vault')}
              style={styles.ready}
            >
              <View style={[styles.dot, { backgroundColor: isAvailable ? color.ok : color.lineStrong }]} />
              <T variant="label" tone="inkSoft">
                {rankShort ?? 'CV'}
              </T>
            </Tap>
          )}

          <Tap
            testID="header-at-sea-toggle"
            accessibilityRole="switch"
            accessibilityState={{ checked: atSeaMode }}
            accessibilityLabel={
              language === 'vi'
                ? `Chế độ Mạng biển: ${atSeaMode ? 'Đang BẬT (Chỉ tải chữ)' : 'Đang TẮT'}`
                : `At-Sea Data Saver: ${atSeaMode ? 'ON' : 'OFF'}`
            }
            onPress={() => void toggleAtSeaMode()}
            style={({ hovered }) => [
              styles.pillToggle,
              compact && { paddingHorizontal: 7 },
              atSeaMode
                ? { backgroundColor: color.sandBg, borderColor: color.sand }
                : hovered
                  ? { backgroundColor: color.sunken }
                  : null,
            ]}
          >
            <Icon name={atSeaMode ? 'wifi-off' : 'radio'} size={15} tone={atSeaMode ? 'sand' : 'inkSoft'} />
            {!ultraCompact && (
              <T variant="tiny" weight={600} tone={atSeaMode ? 'sand' : 'inkSoft'} numberOfLines={1}>
                {compact
                  ? atSeaMode
                    ? language === 'vi'
                      ? 'Biển: BẬT'
                      : 'Sea: ON'
                    : language === 'vi'
                      ? 'Mạng biển'
                      : 'Sea'
                  : language === 'vi'
                    ? `Mạng biển: ${atSeaMode ? 'BẬT' : 'TẮT'}`
                    : `At-Sea: ${atSeaMode ? 'ON' : 'OFF'}`}
              </T>
            )}
          </Tap>

          <Tap
            testID="header-theme-switcher"
            accessibilityLabel={
              language === 'vi'
                ? `Chế độ hiển thị: ${themeMeta.full}. Bấm để đổi giao diện Sáng / Tối / Dịu mắt`
                : `Display theme: ${themeMeta.full}`
            }
            onPress={() => void cycleThemeMode()}
            onLongPress={() => setThemeOpen(true)}
            style={({ hovered }) => [
              styles.pillToggle,
              compact && { paddingHorizontal: 7 },
              mode !== 'LIGHT'
                ? { backgroundColor: color.shoal, borderColor: color.shoalLine }
                : hovered
                  ? { backgroundColor: color.sunken }
                  : null,
            ]}
          >
            <Icon name={themeMeta.icon} size={15} tone={mode !== 'LIGHT' ? 'primary' : 'inkSoft'} />
            {!compact && (
              <T variant="tiny" weight={600} tone={mode !== 'LIGHT' ? 'primary' : 'inkSoft'} numberOfLines={1}>
                {themeMeta.short}
              </T>
            )}
          </Tap>

          {isHydrated && user && (user.role === 'SEAFARER' || user.role === 'EMPLOYER') && (
            <IconButton
              testID="header-chat-btn"
              icon="message-square"
              label={m5('messagesInbox')}
              active={pathname.startsWith('/chat')}
              onPress={() => go('/chat')}
            />
          )}
          {isHydrated && user && (
            <View>
              <IconButton
                testID="header-notifications-btn"
                icon="bell"
                label={m5('unreadNotifications')}
                active={pathname.startsWith('/notifications')}
                onPress={() => go('/notifications')}
              />
              {unreadCount > 0 && (
                <View style={styles.bellBadge} pointerEvents="none">
                  <CountBadge value={unreadCount} bg={color.primary} />
                </View>
              )}
            </View>
          )}
          {isHydrated && user && (
            <IconButton
              testID="header-security-btn"
              icon="lock"
              label={m5('securityBtn')}
              onPress={() => setSecurityOpen(true)}
            />
          )}
          <Tap
            testID="language-switcher-trigger"
            accessibilityLabel={`${dict.header.languageModalTitle}: ${langOption.nativeName}`}
            onPress={() => setLangOpen(true)}
            style={({ hovered }) => [
              styles.lang,
              compact && { paddingHorizontal: 7 },
              hovered && { backgroundColor: color.sunken },
            ]}
          >
            <Icon name="globe" />
            {(!compact || !user) && (
              <T variant="label" tone="inkSoft">
                {langOption.shortLabel}
              </T>
            )}
          </Tap>
          {isHydrated && user ? (
            desktop ? (
              <Button
                kind="secondary"
                size="sm"
                icon="log-out"
                label={`${user.fullName.trim().split(/\s+/).pop() ?? ''} • ${dict.header.logout}`}
                onPress={() => void handleLogout()}
              />
            ) : (
              <IconButton icon="log-out" label={dict.header.logout} onPress={() => void handleLogout()} />
            )
          ) : isHydrated && pathname !== '/login' ? (
            <Button size="sm" label={dict.header.login} onPress={() => go('/login')} />
          ) : null}
        </Row>
      </View>

      {showSeaBanner && (
        <View testID="at-sea-status-strip" style={styles.seaStrip}>
          <Row wrap gap={space.sm} style={{ justifyContent: 'space-between', flex: 1 }}>
            <Row wrap gap={space.sm} style={{ flexShrink: 1 }}>
              {atSeaMode && (
                <Badge
                  tone="sand"
                  icon="wifi-off"
                  label={
                    language === 'vi'
                      ? 'Mạng biển: Chỉ tải chữ • Chặn tự tải bản scan nặng'
                      : 'At-Sea Saver: Text-only • Heavy scans on-demand'
                  }
                />
              )}
              {otaDeferredByAtSea && (
                <T variant="tiny" tone="inkSoft">
                  {language === 'vi'
                    ? '🔄 Đã tạm hoãn tự tải bản cập nhật OTA để tiết kiệm data tàu'
                    : '🔄 Auto OTA download deferred to save vessel data'}
                </T>
              )}
              {pendingSyncCount > 0 && (
                <T variant="tiny" tone="inkSoft">
                  {language === 'vi'
                    ? `• Hồ sơ đã lưu máy (${pendingSyncCount} mục chờ đồng bộ)`
                    : `• Saved locally (${pendingSyncCount} pending sync)`}
                </T>
              )}
              {queuedApplications.length > 0 && (
                <T variant="tiny" weight={600} tone="urgent">
                  {language === 'vi'
                    ? `• ${queuedApplications.length} đơn ứng tuyển đã lưu máy chờ gửi khi có sóng`
                    : `• ${queuedApplications.length} application(s) queued offline`}
                </T>
              )}
              {queueFeedback && (
                <T variant="tiny" weight={600} tone="ok">
                  {queueFeedback}
                </T>
              )}
            </Row>
            <Row wrap gap={6}>
              {queuedApplications.length > 0 && user?.role === 'SEAFARER' && (
                <Button
                  size="sm"
                  kind="primary"
                  icon="send"
                  loading={isFlushingQueue}
                  label={language === 'vi' ? 'Gửi đơn ngay' : 'Send queued now'}
                  onPress={() => void flushQueuedApplications()}
                />
              )}
              <Button
                size="sm"
                kind="ghost"
                icon={themeMeta.icon}
                label={
                  language === 'vi'
                    ? `Màn hình: ${themeMeta.short}`
                    : `Theme: ${themeMeta.short}`
                }
                onPress={() => setThemeOpen(true)}
              />
            </Row>
          </Row>
        </View>
      )}

      <View role="main" style={{ flex: 1, minHeight: 0, minWidth: 0, width: '100%', overflow: 'hidden' }}>
        {children}
      </View>

      {!desktop && items.length > 1 && (
        <View role="navigation" style={[styles.bottom, { paddingBottom: insets.bottom }]}>
          {items.map((item) => {
            const on = isActive(item.href, pathname);
            return (
              <Tap
                key={item.href}
                accessibilityRole="link"
                aria-current={on ? 'page' : undefined}
                onPress={() => go(item.href)}
                style={styles.bottomItem}
              >
                <View>
                  <Icon name={item.icon} size={20} tone={on ? 'primary' : 'inkMuted'} />
                  {item.badge ? (
                    <View style={{ position: 'absolute', left: 13, top: -7 }}>
                      <CountBadge value={item.badge} bg={color.primary} />
                    </View>
                  ) : null}
                </View>
                <T variant="tiny" weight={on ? 600 : 500} tone={on ? 'primary' : 'inkMuted'} numberOfLines={1}>
                  {item.label.replace(/^\+\s*/, '')}
                </T>
              </Tap>
            );
          })}
        </View>
      )}

      <Dialog
        visible={themeOpen}
        title={language === 'vi' ? 'Chế độ hiển thị & Ca trực đêm' : 'Display & Night-Watch Theme'}
        sub={
          language === 'vi'
            ? 'Bảo vệ mắt trong cabin tối hoặc ca trực đêm trên buồng lái'
            : 'Comfortable contrast for daylight, cabin, or night bridge watch'
        }
        onClose={() => setThemeOpen(false)}
        width={440}
        padded={false}
      >
        <View style={{ padding: space.sm, gap: 4 }}>
          {(['LIGHT', 'DARK', 'LOW_LIGHT_SEA'] as const).map((m) => {
            const on = mode === m;
            const meta = getThemeLabel(m, language);
            return (
              <Tap
                key={m}
                testID={`theme-option-${m}`}
                accessibilityState={{ selected: on }}
                onPress={() => {
                  void setThemeMode(m);
                  setThemeOpen(false);
                }}
                style={({ hovered }) => [
                  styles.langRow,
                  hovered && { backgroundColor: color.sunken },
                  on && { backgroundColor: color.shoal },
                ]}
              >
                <Row gap={space.md} style={{ flex: 1 }}>
                  <Icon name={meta.icon} size={18} tone={on ? 'primary' : 'inkSoft'} />
                  <View style={{ flex: 1 }}>
                    <T weight={on ? 600 : 500}>{meta.full}</T>
                  </View>
                </Row>
                {on && <Icon name="check" size={18} tone="primary" />}
              </Tap>
            );
          })}
        </View>
      </Dialog>

      <Dialog
        visible={langOpen}
        title={dict.header.languageModalTitle}
        onClose={() => setLangOpen(false)}
        width={400}
        padded={false}
      >
        <View style={{ padding: space.sm }}>
          {languages.map((opt) => {
            const on = opt.code === language;
            return (
              <Tap
                key={opt.code}
                testID={`language-option-${opt.code}`}
                accessibilityState={{ selected: on }}
                onPress={() => {
                  void setLanguage(opt.code);
                  setLangOpen(false);
                }}
                style={({ hovered }) => [
                  styles.langRow,
                  hovered && { backgroundColor: color.sunken },
                  on && { backgroundColor: color.shoal },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <T weight={on ? 600 : 500}>{opt.nativeName}</T>
                  <T variant="small" tone="inkMuted">
                    {opt.englishName}
                  </T>
                </View>
                {on && <Icon name="check" size={18} tone="primary" />}
              </Tap>
            );
          })}
        </View>
      </Dialog>
      <AccountSecurityDialog visible={securityOpen} onClose={() => setSecurityOpen(false)} />
    </View>
  );
}

function useShellStyles(color: ColorPalette) {
  return useMemo(
    () =>
      StyleSheet.create({
        bar: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.lg,
          paddingHorizontal: space.lg,
          backgroundColor: color.surface,
          borderBottomWidth: 1,
          borderBottomColor: color.line,
        },
        seaStrip: {
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: space.lg,
          paddingVertical: 8,
          backgroundColor: color.sunken,
          borderBottomWidth: 1,
          borderBottomColor: color.line,
        },
        brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
        mark: {
          width: 32,
          height: 32,
          borderRadius: radius.md,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: color.primary,
        },
        nav: {
          flex: 1,
          minWidth: 0,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          marginLeft: space.xs,
        },
        navItem: {
          flexDirection: 'row',
          alignItems: 'center',
          flexShrink: 1,
          minWidth: 0,
          gap: 6,
          height: 38,
          paddingHorizontal: 14,
          borderRadius: radius.md,
        },
        ready: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 34, paddingHorizontal: 8 },
        dot: { width: 8, height: 8, borderRadius: 4 },
        pillToggle: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
          height: 32,
          paddingHorizontal: 9,
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor: color.line,
          backgroundColor: color.surface,
        },
        lang: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          height: 34,
          paddingHorizontal: 10,
          borderRadius: radius.md,
        },
        langRow: {
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 56,
          paddingHorizontal: space.lg,
          borderRadius: radius.md,
        },
        bottom: {
          flexDirection: 'row',
          backgroundColor: color.surface,
          borderTopWidth: 1,
          borderTopColor: color.line,
        },
        bellBadge: {
          position: 'absolute',
          top: -4,
          right: -4,
        },
        bottomItem: {
          flex: 1,
          minWidth: 0,
          height: 58,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
          paddingHorizontal: 4,
        },
      }),
    [color],
  );
}
