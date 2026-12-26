import { router } from 'expo-router';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getLifecycleDictionary } from '@crewlink/maritime-constants';
import type { NotificationDto } from '@crewlink/shared-types';
import { RoleGuard } from '../src/features/shell/guards';
import { Page } from '../src/features/shell/Page';
import { api } from '../src/services/api-client';
import { useAuthStore } from '../src/store/auth.store';
import { useI18n } from '../src/store/language.store';
import {
  Badge,
  Button,
  Card,
  Divider,
  Empty,
  Loading,
  Row,
  SectionTitle,
  space,
  T,
  Tap,
  useCopy,
  useTheme,
} from '../src/ui';

export default function NotificationsScreen() {
  return (
    <RoleGuard allow={['SEAFARER', 'EMPLOYER', 'ADMIN']}>
      <NotificationsCenter />
    </RoleGuard>
  );
}

function NotificationsCenter() {
  const { color } = useTheme();
  const userId = useAuthStore((s) => s.user?.id);
  const role = useAuthStore((s) => s.user?.role);
  const queryClient = useQueryClient();
  const { language, langOption } = useI18n();
  const chatCopy = getLifecycleDictionary(language).chatAndNotifications;
  const c = useCopy();

  const notifQuery = useQuery({
    queryKey: ['notifications-all', userId],
    queryFn: () => api.notifications.getNotifications(false),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => api.notifications.markRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications-all', userId] });
      void queryClient.invalidateQueries({ queryKey: ['notifications-unread', userId] });
    },
  });

  const markAllRead = useMutation({
    mutationFn: () => api.notifications.markAllRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications-all', userId] });
      void queryClient.invalidateQueries({ queryKey: ['notifications-unread', userId] });
    },
  });

  const openNotification = (item: NotificationDto) => {
    if (!item.isRead) {
      markRead.mutate(item.id);
    }
    const data = item.dataJson ?? {};
    const threadId = typeof data.threadId === 'string' ? data.threadId : null;
    const jobId = typeof data.jobId === 'string' ? data.jobId : null;

    if (threadId && (role === 'SEAFARER' || role === 'EMPLOYER')) {
      router.push(`/chat/${threadId}` as never);
      return;
    }
    if (item.type === 'CERT_EXPIRY' && role === 'SEAFARER') {
      router.push('/vault?mode=VAULT' as never);
      return;
    }
    if (
      (item.type === 'JOB_INVITATION' ||
        item.type === 'INTERVIEW_SCHEDULED' ||
        item.type === 'OFFER_RECEIVED' ||
        item.type === 'APPLICATION_STAGE') &&
      role === 'SEAFARER'
    ) {
      router.push('/my-jobs' as never);
      return;
    }
    if (role === 'EMPLOYER') {
      router.push('/dashboard' as never);
      return;
    }
    if (jobId) {
      router.push(`/jobs/${jobId}` as never);
    }
  };

  const items = notifQuery.data?.items ?? [];
  const unreadCount =
    notifQuery.data?.unreadCount ?? items.filter((n) => !n.isRead).length;

  return (
    <Page title={chatCopy.notificationsTitle} maxWidth={860}>
      <Card>
        <SectionTitle
          title={chatCopy.notificationsTitle}
          action={
            unreadCount > 0 ? (
              <Button
                kind="secondary"
                size="sm"
                icon="check"
                loading={markAllRead.isPending}
                label={chatCopy.markAllReadBtn}
                onPress={() => markAllRead.mutate()}
              />
            ) : undefined
          }
        />

        {notifQuery.isPending ? (
          <Loading />
        ) : notifQuery.isError ? (
          <Empty icon="wifi-off" title={c('resultsLoadError')}>
            <Button kind="secondary" label={c('retry')} onPress={() => void notifQuery.refetch()} />
          </Empty>
        ) : items.length === 0 ? (
          <Empty icon="bell" title={chatCopy.emptyNotifications} />
        ) : (
          <View>
            {items.map((n, idx) => {
              const title = language === 'vi' ? n.titleVi : n.titleEn;
              const body = language === 'vi' ? n.bodyVi : n.bodyEn;
              return (
                <View key={n.id}>
                  {idx > 0 && <Divider />}
                  <Tap
                    onPress={() => openNotification(n)}
                    style={[
                      { paddingVertical: 12, paddingHorizontal: 8, borderRadius: 8, gap: 4 },
                      !n.isRead && { backgroundColor: color.shoal },
                    ]}
                  >
                    <Row style={{ justifyContent: 'space-between' }} gap={space.sm}>
                      <T variant="strong" style={{ flex: 1 }}>
                        {title}
                      </T>
                      {!n.isRead && <Badge tone="primary" label="NEW" />}
                    </Row>
                    <T variant="small" tone="inkSoft">
                      {body}
                    </T>
                    <T variant="tiny" tone="inkMuted">
                      {`${n.type} • ${new Date(n.createdAt).toLocaleString(langOption.htmlLang)}`}
                    </T>
                  </Tap>
                </View>
              );
            })}
          </View>
        )}
      </Card>
    </Page>
  );
}
