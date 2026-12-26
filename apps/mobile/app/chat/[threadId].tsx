import { useEffect, useMemo, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { getLifecycleDictionary } from '@crewlink/maritime-constants';
import type { ChatMessageDto, PaginatedChatMessagesDto } from '@crewlink/shared-types';
import { useM5Copy } from '../../src/constants/m5-i18n';
import { RoleGuard } from '../../src/features/shell/guards';
import { Page } from '../../src/features/shell/Page';
import { api, getAccessToken, getApiOrigin } from '../../src/services/api-client';
import { pickDocumentOrImage } from '../../src/services/file-picker';
import { useAuthStore } from '../../src/store/auth.store';
import { useI18n } from '../../src/store/language.store';
import {
  Badge,
  Button,
  Card,
  Empty,
  Input,
  Loading,
  Notice,
  radius,
  Row,
  space,
  T,
  useCopy,
  useTheme,
} from '../../src/ui';

export default function ChatThreadScreen() {
  return (
    <RoleGuard allow={['SEAFARER', 'EMPLOYER']}>
      <ChatThread />
    </RoleGuard>
  );
}

function ChatThread() {
  const { threadId } = useLocalSearchParams<{ threadId: string }>();
  const { color: palette } = useTheme();
  const styles = useChatStyles(palette);
  const userId = useAuthStore((s) => s.user?.id);
  const role = useAuthStore((s) => s.user?.role);
  const queryClient = useQueryClient();
  const { language, dict, langOption } = useI18n();
  const chatCopy = getLifecycleDictionary(language).chatAndNotifications;
  const m5 = useM5Copy();
  const c = useCopy();

  const [draft, setDraft] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [olderMessages, setOlderMessages] = useState<ChatMessageDto[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const loadedOlderCursorRef = useRef(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    setOlderMessages([]);
    setNextCursor(null);
    setHasMore(false);
    setLoadingOlder(false);
    loadedOlderCursorRef.current = false;
  }, [threadId]);

  const threadsQuery = useQuery({
    queryKey: ['chat-threads', userId],
    queryFn: () => api.chat.getThreads(),
  });

  const thread = useMemo(
    () => (threadsQuery.data ?? []).find((t) => t.id === threadId) ?? null,
    [threadsQuery.data, threadId],
  );

  const messagesQuery = useQuery({
    queryKey: ['chat-messages', threadId],
    queryFn: () => api.chat.getMessagesPage(threadId!, { limit: 30 }),
    enabled: Boolean(threadId),
    refetchInterval: socketConnected ? 30_000 : 8_000,
  });

  useEffect(() => {
    if (!messagesQuery.data || loadedOlderCursorRef.current) return;
    setNextCursor(messagesQuery.data.nextCursor);
    setHasMore(messagesQuery.data.hasMore);
  }, [messagesQuery.data]);

  useEffect(() => {
    if (!threadId) return;
    void api.chat
      .markThreadRead(threadId)
      .then(() => queryClient.invalidateQueries({ queryKey: ['chat-threads', userId] }))
      .catch(() => {});
  }, [threadId, userId, queryClient]);

  useEffect(() => {
    if (!threadId) return;
    let active = true;
    let socket: Socket | null = null;

    void (async () => {
      const token = await getAccessToken();
      if (!active || !token) return;

      socket = io(`${getApiOrigin()}/ws`, {
        auth: { token },
        transports: ['websocket', 'polling'],
      });
      socketRef.current = socket;

      socket.on('connect', () => {
        if (!active) return;
        setSocketConnected(true);
        socket?.emit('join_thread', { threadId });
      });

      socket.on('disconnect', () => {
        if (active) setSocketConnected(false);
      });

      socket.on('connect_error', () => {
        if (active) setSocketConnected(false);
      });

      socket.on('chat:message', (incoming: ChatMessageDto) => {
        if (!active || incoming.threadId !== threadId) return;
        queryClient.setQueryData<PaginatedChatMessagesDto>(
          ['chat-messages', threadId],
          (prev) => {
            const base = prev ?? { items: [], nextCursor: null, hasMore: false };
            if (base.items.some((m) => m.id === incoming.id)) return base;
            return {
              ...base,
              items: [...base.items, incoming],
            };
          },
        );
        void api.chat.markThreadRead(threadId).catch(() => {});
      });
    })();

    return () => {
      active = false;
      if (socket) {
        socket.emit('leave_thread', { threadId });
        socket.disconnect();
      }
      socketRef.current = null;
      setSocketConnected(false);
    };
  }, [threadId, queryClient]);

  const sendMutation = useMutation({
    mutationFn: (payload: {
      body?: string;
      attachmentFileKey?: string;
      attachmentMime?: string;
      attachmentName?: string;
    }) => api.chat.sendMessage(threadId!, payload),
    onSuccess: (msg) => {
      queryClient.setQueryData<PaginatedChatMessagesDto>(
        ['chat-messages', threadId],
        (prev) => {
          const base = prev ?? { items: [], nextCursor: null, hasMore: false };
          if (base.items.some((m) => m.id === msg.id)) return base;
          return {
            ...base,
            items: [...base.items, msg],
          };
        },
      );
      void queryClient.invalidateQueries({ queryKey: ['chat-threads', userId] });
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : dict.auth.tryAgainFallback);
    },
  });

  const handleSendText = () => {
    const text = draft.trim();
    if (!text || !threadId) return;
    setError(null);
    setDraft('');
    sendMutation.mutate({ body: text });
  };

  const handleAttach = async (mode: 'DOCUMENT' | 'GALLERY') => {
    if (!threadId) return;
    setError(null);
    setUploading(true);
    try {
      const file = await pickDocumentOrImage(mode);
      if (!file) return;
      const uploaded = await api.storage.uploadAndVerify('chat-attachments', file, threadId);
      await sendMutation.mutateAsync({
        attachmentFileKey: uploaded.fileKey,
        attachmentMime: file.contentType,
        attachmentName: file.fileName,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.auth.tryAgainFallback);
    } finally {
      setUploading(false);
    }
  };

  const handleOpenAttachment = async (msg: ChatMessageDto) => {
    if (!msg.attachmentFileKey || !threadId) return;
    setError(null);
    try {
      const res = await api.storage.presignView({
        privateFileKey: msg.attachmentFileKey,
        threadId,
      });
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.open(res.viewUrl, '_blank', 'noopener,noreferrer');
      } else {
        await Linking.openURL(res.viewUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : m5('viewScanError'));
    }
  };

  const handleLoadOlder = async () => {
    const cursorToFetch = loadedOlderCursorRef.current
      ? nextCursor
      : (nextCursor ?? messagesQuery.data?.nextCursor ?? null);
    if (!threadId || !cursorToFetch || loadingOlder) return;
    setLoadingOlder(true);
    setError(null);
    try {
      const page = await api.chat.getMessagesPage(threadId, {
        before: cursorToFetch,
        limit: 30,
      });
      loadedOlderCursorRef.current = true;
      setOlderMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const uniqueOlder = page.items.filter((m) => !existingIds.has(m.id));
        return [...uniqueOlder, ...prev];
      });
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.auth.tryAgainFallback);
    } finally {
      setLoadingOlder(false);
    }
  };

  const peerName = thread
    ? role === 'EMPLOYER'
      ? thread.seafarerName ?? 'Seafarer'
      : thread.companyName ?? 'Employer'
    : chatCopy.chatTitle;
  const zaloTarget = thread?.peerZalo || thread?.peerContactPhone;
  const messages = useMemo(() => {
    const latest = messagesQuery.data?.items ?? [];
    if (olderMessages.length === 0) return latest;
    const seen = new Set<string>();
    const combined: ChatMessageDto[] = [];
    for (const m of [...olderMessages, ...latest]) {
      if (!seen.has(m.id)) {
        seen.add(m.id);
        combined.push(m);
      }
    }
    return combined;
  }, [olderMessages, messagesQuery.data?.items]);

  return (
    <Page title={peerName} sub={thread?.jobTitle} maxWidth={860}>
      <Row wrap style={{ justifyContent: 'space-between' }}>
        <Button
          kind="ghost"
          size="sm"
          icon="arrow-left"
          label={c('back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/chat' as never))}
        />
        <Row wrap gap={space.xs}>
          <Badge
            tone={socketConnected ? 'ok' : 'neutral'}
            label={socketConnected ? m5('realtimeOnline') : m5('realtimePolling')}
          />
          {thread?.peerContactPhone && (
            <Button
              kind="secondary"
              size="sm"
              icon="phone"
              label={chatCopy.callPhoneBtn}
              onPress={() => void Linking.openURL(`tel:${thread.peerContactPhone}`)}
            />
          )}
          {zaloTarget && (
            <Button
              kind="secondary"
              size="sm"
              icon="message-circle"
              label={chatCopy.openZaloBtn}
              onPress={() => {
                const digits = zaloTarget.replace(/\D/g, '');
                const url = `https://zalo.me/${digits}`;
                if (Platform.OS === 'web' && typeof window !== 'undefined') {
                  window.open(url, '_blank', 'noopener,noreferrer');
                } else {
                  void Linking.openURL(url);
                }
              }}
            />
          )}
        </Row>
      </Row>

      {error && <Notice tone="danger">{error}</Notice>}

      <Card style={{ gap: space.md }}>
        {messagesQuery.isPending ? (
          <Loading />
        ) : messagesQuery.isError ? (
          <Empty icon="wifi-off" title={c('resultsLoadError')}>
            <Button kind="secondary" label={c('retry')} onPress={() => void messagesQuery.refetch()} />
          </Empty>
        ) : messages.length === 0 ? (
          <Empty icon="message-square" title={chatCopy.chatEmpty} />
        ) : (
          <View style={{ gap: space.sm }}>
            {hasMore && (
              <Button
                kind="secondary"
                size="sm"
                icon="chevrons-up"
                loading={loadingOlder}
                style={{ alignSelf: 'center' }}
                label={language === 'vi' ? 'Tải tin nhắn cũ hơn' : 'Load older messages'}
                onPress={() => void handleLoadOlder()}
              />
            )}
            {messages.map((msg) => {
              const mine = msg.senderUserId === userId;
              return (
                <View
                  key={msg.id}
                  style={[styles.bubble, mine ? styles.bubbleMine : styles.bubblePeer]}
                >
                  <T variant="tiny" weight={600} tone={mine ? 'onDark' : 'inkSoft'}>
                    {msg.senderName ?? msg.senderRole ?? ''}
                  </T>
                  {msg.body ? (
                    <T tone={mine ? 'onDark' : 'ink'}>{msg.body}</T>
                  ) : null}
                  {msg.attachmentFileKey ? (
                    <Button
                      kind={mine ? 'secondary' : 'ghost'}
                      size="sm"
                      icon="paperclip"
                      style={{ alignSelf: 'flex-start' }}
                      label={msg.attachmentName || m5('viewAttachment')}
                      onPress={() => void handleOpenAttachment(msg)}
                    />
                  ) : null}
                  <T
                    variant="tiny"
                    tone={mine ? 'onDark' : 'inkMuted'}
                    style={{ opacity: mine ? 0.8 : 1 }}
                  >
                    {new Date(msg.createdAt).toLocaleTimeString(langOption.htmlLang, {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </T>
                </View>
              );
            })}
          </View>
        )}
      </Card>

      <Card style={{ padding: space.md, gap: space.sm }}>
        <Row gap={space.sm}>
          <Input
            style={{ flex: 1, minWidth: 0 }}
            value={draft}
            onChangeText={setDraft}
            placeholder={chatCopy.messagePlaceholder}
            onSubmitEditing={handleSendText}
          />
          <Button
            loading={sendMutation.isPending}
            disabled={!draft.trim()}
            icon="send"
            label={chatCopy.sendBtn}
            onPress={handleSendText}
          />
        </Row>
        <Row wrap gap={space.xs}>
          <Button
            kind="ghost"
            size="sm"
            icon="paperclip"
            loading={uploading}
            label={chatCopy.attachFileBtn}
            onPress={() => void handleAttach('DOCUMENT')}
          />
          <Button
            kind="ghost"
            size="sm"
            icon="image"
            loading={uploading}
            label={m5('pickFromGallery')}
            onPress={() => void handleAttach('GALLERY')}
          />
        </Row>
      </Card>
    </Page>
  );
}

function useChatStyles(c: { primary: string; canvas: string; line: string }) {
  return useMemo(
    () =>
      StyleSheet.create({
        bubble: {
          maxWidth: '82%',
          paddingHorizontal: space.md,
          paddingVertical: space.sm,
          borderRadius: radius.lg,
          gap: 4,
        },
        bubbleMine: {
          alignSelf: 'flex-end',
          backgroundColor: c.primary,
        },
        bubblePeer: {
          alignSelf: 'flex-start',
          backgroundColor: c.canvas,
          borderWidth: 1,
          borderColor: c.line,
        },
      }),
    [c.canvas, c.line, c.primary],
  );
}

