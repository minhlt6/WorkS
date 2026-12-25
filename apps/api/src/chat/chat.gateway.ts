import { Logger, OnModuleDestroy, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { SendChatMessageSchema, type ChatMessageDto } from '@crewlink/shared-types';
import { createAdapter } from '@socket.io/redis-adapter';
import type Redis from 'ioredis';
import type { Server, Socket } from 'socket.io';
import type { JwtUserPayload } from '../common/decorators/current-user.decorator';
import { CacheService } from '../infra/cache.service';
import { ChatService } from './chat.service';

@WebSocketGateway({
  namespace: '/ws',
  cors: { origin: true, credentials: true },
})
export class ChatGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(ChatGateway.name);
  private pubClient: Redis | null = null;
  private subClient: Redis | null = null;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly chatService: ChatService,
    @Optional() private readonly cache?: CacheService,
  ) {}

  afterInit(server: Server): void {
    const baseClient = this.cache?.getRedisClient();
    if (!baseClient) {
      this.logger.log('Socket.IO /ws sử dụng in-memory adapter (Redis không hoạt động).');
      return;
    }

    try {
      this.pubClient = baseClient.duplicate();
      this.subClient = baseClient.duplicate();
      this.pubClient.on('error', (err) =>
        this.logger.warn(`Socket.IO Redis pubClient error: ${err.message}`),
      );
      this.subClient.on('error', (err) =>
        this.logger.warn(`Socket.IO Redis subClient error: ${err.message}`),
      );
      server.adapter(createAdapter(this.pubClient, this.subClient));
      this.logger.log('Socket.IO /ws đã gắn @socket.io/redis-adapter.');
    } catch (err) {
      this.logger.warn(
        `Không thể gắn Redis adapter cho Socket.IO: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.allSettled([
      this.pubClient?.quit(),
      this.subClient?.quit(),
    ]);
  }

  async handleConnection(client: Socket): Promise<void> {
    try {
      const authToken =
        (client.handshake.auth?.token as string | undefined) ??
        (client.handshake.headers?.authorization as string | undefined);

      if (!authToken) {
        client.disconnect(true);
        return;
      }

      const token = authToken.startsWith('Bearer ')
        ? authToken.slice(7).trim()
        : authToken.trim();

      const payload = await this.jwtService.verifyAsync<JwtUserPayload>(token, {
        secret:
          this.configService.get<string>('JWT_ACCESS_SECRET') ??
          'change_me_access_secret_at_least_32_chars_long',
      });

      client.data.user = payload;
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(_client: Socket): void {
    // Socket.IO cleans up room memberships automatically
  }

  @SubscribeMessage('join_thread')
  async handleJoinThread(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { threadId?: string },
  ) {
    const user = client.data.user as JwtUserPayload | undefined;
    const threadId = payload?.threadId;
    if (!user || !threadId) {
      return { joined: false, error: 'Unauthorized' };
    }

    try {
      await this.chatService.assertThreadParticipant(user, threadId);
      await client.join(`thread:${threadId}`);
      return { joined: true, threadId };
    } catch (err) {
      return {
        joined: false,
        error: err instanceof Error ? err.message : 'Forbidden',
      };
    }
  }

  @SubscribeMessage('leave_thread')
  async handleLeaveThread(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { threadId?: string },
  ) {
    const threadId = payload?.threadId;
    if (threadId) {
      await client.leave(`thread:${threadId}`);
    }
    return { left: true, threadId };
  }

  @SubscribeMessage('send_message')
  async handleSocketSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { threadId?: string; body?: string; attachmentFileKey?: string },
  ) {
    const user = client.data.user as JwtUserPayload | undefined;
    const threadId = payload?.threadId;
    if (!user || !threadId) {
      return { ok: false, error: 'Unauthorized' };
    }

    const parsed = SendChatMessageSchema.safeParse(payload);
    if (!parsed.success) {
      return { ok: false, error: 'Invalid message payload' };
    }

    try {
      const message = await this.chatService.sendMessage(user, threadId, parsed.data);
      this.emitNewMessage(threadId, message);
      return { ok: true, message };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Forbidden' };
    }
  }

  emitNewMessage(threadId: string, message: ChatMessageDto): void {
    this.server?.to(`thread:${threadId}`).emit('chat:message', message);
  }
}
