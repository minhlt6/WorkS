import { useState, type ReactNode } from 'react';
import { router, usePathname } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { BRAND_CONFIG, MARITIME_RANKS } from '@crewlink/maritime-constants';
import { useM5Copy } from '../../constants/m5-i18n';
import { api } from '../../services/api-client';
import { useAuthStore } from '../../store/auth.store';
import { useI18n } from '../../store/language.store';
import { useSeafarerStore } from '../../store/seafarer.store';
import {
  bp,
  Button,
  color,
  Dialog,
  Icon,
  IconButton,
  radius,
  Row,
  space,
  T,
  Tap,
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

function CountBadge({ value }: { value?: number }) {
  if (!value) return null;
  return (
    <View style={styles.count}>
      <T variant="tiny" weight={600} tone="onDark">
        {value > 99 ? '99+' : value}
      </T>
    </View>
  );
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
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const rankCode = useSeafarerStore((s) => s.currentRankCode);
  const isAvailable = useSeafarerStore((s) => s.isAvailable);
  const { language, setLanguage, dict, langOption, languages } = useI18n();
  const m5 = useM5Copy();
  const [langOpen, setLangOpen] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);

  const unreadQuery = useQuery({
    queryKey: ['notifications-unread', user?.id],
    queryFn: () => api.notifications.getNotifications(true),
    enabled: Boolean(isHydrated && user),
    refetchInterval: 30_000,
  });
  const unreadCount = unreadQuery.data?.unreadCount ?? 0;

  const go = (href: string) => router.push(href as never);
  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };
  const rankShort = MARITIME_RANKS.find((r) => r.code === rankCode)?.shortCode;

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
            gap: compact ? space.sm : space.md,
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
                  <CountBadge value={item.badge} />
                </Tap>
              );
            })}
          </View>
        ) : (
          <View style={{ flex: 1, minWidth: 4 }} />
        )}

        <Row gap={compact ? 4 : space.sm} style={{ flexShrink: 0 }}>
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
                  <CountBadge value={unreadCount} />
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
                      <CountBadge value={item.badge} />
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

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    paddingHorizontal: space.lg,
    backgroundColor: color.surface,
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
  nav: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: space.xs },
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
  count: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.primary,
  },
  ready: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 34, paddingHorizontal: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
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
});
