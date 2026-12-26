import { router } from 'expo-router';
import { Linking, Platform, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { getLifecycleDictionary } from '@crewlink/maritime-constants';
import { useM5Copy } from '../../src/constants/m5-i18n';
import { RoleGuard } from '../../src/features/shell/guards';
import { Page } from '../../src/features/shell/Page';
import { api } from '../../src/services/api-client';
import { useAuthStore } from '../../src/store/auth.store';
import { useI18n } from '../../src/store/language.store';
import {
  Badge,
  Button,
  Card,
  Divider,
  Empty,
  Loading,
  Row,
  space,
  T,
  Tap,
  useCopy,
} from '../../src/ui';

export default function ChatInboxScreen() {
  return (
    <RoleGuard allow={['SEAFARER', 'EMPLOYER']}>
      <ChatInbox />
    </RoleGuard>
  );
}

function ChatInbox() {
  const userId = useAuthStore((s) => s.user?.id);
  const role = useAuthStore((s) => s.user?.role);
  const { language, fmt, langOption } = useI18n();
  const chatCopy = getLifecycleDictionary(language).chatAndNotifications;
  const m5 = useM5Copy();
  const c = useCopy();

  const threadsQuery = useQuery({
    queryKey: ['chat-threads', userId],
    queryFn: () => api.chat.getThreads(),
    refetchInterval: 15_000,
  });

  const openPhone = (phone: string) => {
    void Linking.openURL(`tel:${phone}`);
  };

  const openZalo = (zaloOrPhone: string) => {
    const digits = zaloOrPhone.replace(/\D/g, '');
    if (!digits) return;
    const url = `https://zalo.me/${digits}`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      void Linking.openURL(url);
    }
  };

  const threads = threadsQuery.data ?? [];

  return (
    <Page title={chatCopy.chatTitle} maxWidth={860}>
      {threadsQuery.isPending ? (
        <Loading />
      ) : threadsQuery.isError ? (
        <Empty icon="wifi-off" title={c('resultsLoadError')}>
          <Button kind="secondary" label={c('retry')} onPress={() => void threadsQuery.refetch()} />
        </Empty>
      ) : threads.length === 0 ? (
        <Card>
          <Empty icon="message-square" title={m5('noThreads')} sub={m5('noThreadsSub')} />
        </Card>
      ) : (
        <Card>
          {threads.map((thread, idx) => {
            const peerName =
              role === 'EMPLOYER'
                ? thread.seafarerName ?? 'Seafarer'
                : thread.companyName ?? 'Employer';
            const zaloTarget = thread.peerZalo || thread.peerContactPhone;
            return (
              <View key={thread.id}>
                {idx > 0 && <Divider />}
                <Row wrap gap={space.md} style={{ paddingVertical: 12 }}>
                  <Tap
                    onPress={() => router.push(`/chat/${thread.id}` as never)}
                    style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0, gap: 3 }}
                  >
                    <Row gap={space.sm}>
                      <T variant="h3">{peerName}</T>
                      {Boolean(thread.unreadCount && thread.unreadCount > 0) && (
                        <Badge
                          tone="primary"
                          label={fmt(chatCopy.unreadBadge, { count: thread.unreadCount ?? 0 })}
                        />
                      )}
                    </Row>
                    {thread.jobTitle ? (
                      <T variant="small" tone="primary">
                        {thread.jobTitle}
                      </T>
                    ) : null}
                    <T variant="small" tone="inkMuted" numberOfLines={1}>
                      {thread.lastMessagePreview || chatCopy.chatEmpty}
                    </T>
                    {thread.lastMessageAt ? (
                      <T variant="tiny" tone="inkMuted">
                        {new Date(thread.lastMessageAt).toLocaleString(langOption.htmlLang)}
                      </T>
                    ) : null}
                  </Tap>

                  <Row wrap gap={space.xs}>
                    {thread.peerContactPhone && (
                      <Button
                        kind="ghost"
                        size="sm"
                        icon="phone"
                        label={chatCopy.callPhoneBtn}
                        onPress={() => openPhone(thread.peerContactPhone!)}
                      />
                    )}
                    {zaloTarget && (
                      <Button
                        kind="ghost"
                        size="sm"
                        icon="message-circle"
                        label={chatCopy.openZaloBtn}
                        onPress={() => openZalo(zaloTarget)}
                      />
                    )}
                    <Button
                      size="sm"
                      icon="message-square"
                      label={chatCopy.chatTitle}
                      onPress={() => router.push(`/chat/${thread.id}` as never)}
                    />
                  </Row>
                </Row>
              </View>
            );
          })}
        </Card>
      )}
    </Page>
  );
}
