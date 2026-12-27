import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  ChatMessageDto,
  ChatThreadDto,
  CreateChatThreadInput,
  PaginatedChatMessagesDto,
  SendChatMessageInput,
  UserRole,
} from '@crewlink/shared-types';
import {
  and,
  desc,
  eq,
  inArray,
  isNull,
  lt,
  ne,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { JwtUserPayload } from '../common/decorators/current-user.decorator';
import { DRIZZLE_DB, DrizzleDatabase } from '../database/database.module';
import {
  applications,
  chatMessages,
  chatThreads,
  companies,
  companyMembers,
  cvUnlocks,
  jobInvitations,
  jobPosts,
  users,
} from '../database/schema';
import { NotificationsService } from '../notifications/notifications.service';
import { StorageService } from '../storage/storage.service';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(value: string | undefined | null): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

@Injectable()
export class ChatService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: DrizzleDatabase,
    private readonly storageService: StorageService,
    private readonly notifications: NotificationsService,
  ) {}

  async assertThreadParticipant(
    user: JwtUserPayload,
    threadId: string,
  ): Promise<typeof chatThreads.$inferSelect> {
    if (!isValidUuid(threadId)) {
      throw new NotFoundException('Không tìm thấy cuộc hội thoại này');
    }

    const [thread] = await this.db
      .select()
      .from(chatThreads)
      .where(eq(chatThreads.id, threadId))
      .limit(1);

    if (!thread) {
      throw new NotFoundException('Không tìm thấy cuộc hội thoại này');
    }

    if (user.role === 'SEAFARER') {
      if (thread.seafarerUserId !== user.sub) {
        throw new ForbiddenException('Bạn không phải thành viên của cuộc hội thoại này');
      }
      return thread;
    }

    if (user.role === 'EMPLOYER') {
      const [membership] = await this.db
        .select({ id: companyMembers.id })
        .from(companyMembers)
        .where(
          and(
            eq(companyMembers.companyId, thread.companyId),
            eq(companyMembers.userId, user.sub),
          ),
        )
        .limit(1);

      if (!membership) {
        throw new ForbiddenException('Bạn không phải thành viên của cuộc hội thoại này');
      }
      return thread;
    }

    throw new ForbiddenException('Vai trò hiện tại không có quyền truy cập hội thoại');
  }

  async listThreads(
    user: JwtUserPayload,
    onlyThreadId?: string,
  ): Promise<ChatThreadDto[]> {
    let threads: Array<typeof chatThreads.$inferSelect> = [];

    if (user.role === 'SEAFARER') {
      const cond = onlyThreadId
        ? and(eq(chatThreads.seafarerUserId, user.sub), eq(chatThreads.id, onlyThreadId))
        : eq(chatThreads.seafarerUserId, user.sub);
      threads = await this.db
        .select()
        .from(chatThreads)
        .where(cond)
        .orderBy(desc(chatThreads.lastMessageAt), desc(chatThreads.createdAt));
    } else if (user.role === 'EMPLOYER') {
      const companyId = await this.resolveEmployerCompanyId(user.sub);
      const cond = onlyThreadId
        ? and(eq(chatThreads.companyId, companyId), eq(chatThreads.id, onlyThreadId))
        : eq(chatThreads.companyId, companyId);
      threads = await this.db
        .select()
        .from(chatThreads)
        .where(cond)
        .orderBy(desc(chatThreads.lastMessageAt), desc(chatThreads.createdAt));
    } else {
      throw new ForbiddenException('Vai trò hiện tại không có quyền truy cập hội thoại');
    }

    if (threads.length === 0) return [];

    const threadIds = threads.map((t) => t.id);
    const companyIds = Array.from(new Set(threads.map((t) => t.companyId)));
    const seafarerIds = Array.from(new Set(threads.map((t) => t.seafarerUserId)));
    const appIds = threads.map((t) => t.applicationId).filter((x): x is string => Boolean(x));
    const inviteIds = threads.map((t) => t.invitationId).filter((x): x is string => Boolean(x));

    const [companyRows, seafarerRows, appRows, inviteRows, unreadRows, unlockRows] =
      await Promise.all([
        this.db.select().from(companies).where(inArray(companies.id, companyIds)),
        this.db
          .select({ id: users.id, fullName: users.fullName, phone: users.phone })
          .from(users)
          .where(inArray(users.id, seafarerIds)),
        appIds.length > 0
          ? this.db
              .select({ id: applications.id, jobTitle: jobPosts.title })
              .from(applications)
              .innerJoin(jobPosts, eq(applications.jobId, jobPosts.id))
              .where(inArray(applications.id, appIds))
          : Promise.resolve([]),
        inviteIds.length > 0
          ? this.db
              .select({
                id: jobInvitations.id,
                status: jobInvitations.status,
                jobTitle: jobPosts.title,
              })
              .from(jobInvitations)
              .innerJoin(jobPosts, eq(jobInvitations.jobId, jobPosts.id))
              .where(inArray(jobInvitations.id, inviteIds))
          : Promise.resolve([]),
        this.db
          .select({
            threadId: chatMessages.threadId,
            unreadCount: sql<number>`count(*)::int`,
          })
          .from(chatMessages)
          .where(
            and(
              inArray(chatMessages.threadId, threadIds),
              ne(chatMessages.senderUserId, user.sub),
              isNull(chatMessages.readAt),
            ),
          )
          .groupBy(chatMessages.threadId),
        user.role === 'EMPLOYER'
          ? this.db
              .select({ seafarerUserId: cvUnlocks.seafarerUserId })
              .from(cvUnlocks)
              .where(
                and(
                  eq(cvUnlocks.companyId, threads[0]!.companyId),
                  inArray(cvUnlocks.seafarerUserId, seafarerIds),
                ),
              )
          : Promise.resolve([]),
      ]);

    const companyMap = new Map(companyRows.map((c) => [c.id, c]));
    const seafarerMap = new Map(seafarerRows.map((s) => [s.id, s]));
    const appTitleMap = new Map(appRows.map((a) => [a.id, a.jobTitle]));
    const inviteMap = new Map(inviteRows.map((i) => [i.id, i]));
    const unlockedSet = new Set(unlockRows.map((u) => u.seafarerUserId));

    const unreadCountMap = new Map<string, number>();
    for (const row of unreadRows) {
      unreadCountMap.set(row.threadId, Number(row.unreadCount ?? 0));
    }

    const legacyThreadIds = threads
      .filter((t) => Boolean(t.lastMessageAt) && !t.lastMessagePreview)
      .map((t) => t.id);
    const legacyPreviewMap = new Map<string, string>();
    if (legacyThreadIds.length > 0) {
      await Promise.all(
        legacyThreadIds.map(async (legacyId) => {
          const [latest] = await this.db
            .select({
              body: chatMessages.body,
              attachmentName: chatMessages.attachmentName,
            })
            .from(chatMessages)
            .where(eq(chatMessages.threadId, legacyId))
            .orderBy(desc(chatMessages.createdAt), desc(chatMessages.id))
            .limit(1);
          if (latest) {
            const preview = (
              latest.body?.trim() ||
              (latest.attachmentName ? `[Tệp] ${latest.attachmentName.trim()}` : '')
            ).slice(0, 240);
            if (preview) {
              legacyPreviewMap.set(legacyId, preview);
              await this.db
                .update(chatThreads)
                .set({ lastMessagePreview: preview })
                .where(eq(chatThreads.id, legacyId));
            }
          }
        }),
      );
    }

    return threads.map((t) => {
      const comp = companyMap.get(t.companyId);
      const sf = seafarerMap.get(t.seafarerUserId);
      const inviteInfo = t.invitationId ? inviteMap.get(t.invitationId) : undefined;
      const jobTitle =
        (t.applicationId ? appTitleMap.get(t.applicationId) : undefined) ??
        inviteInfo?.jobTitle ??
        undefined;

      const contactRevealed =
        Boolean(t.applicationId) ||
        inviteInfo?.status === 'ACCEPTED' ||
        unlockedSet.has(t.seafarerUserId);

      const peerContactPhone =
        user.role === 'SEAFARER'
          ? (comp?.contactPhone ?? null)
          : contactRevealed
            ? (sf?.phone ?? null)
            : null;
      const peerZalo = user.role === 'SEAFARER' ? (comp?.contactZalo ?? null) : null;

      return {
        id: t.id,
        applicationId: t.applicationId ?? null,
        invitationId: t.invitationId ?? null,
        companyId: t.companyId,
        companyName: comp?.name,
        seafarerUserId: t.seafarerUserId,
        seafarerName: sf?.fullName,
        jobTitle,
        peerContactPhone,
        peerZalo,
        lastMessageAt: t.lastMessageAt ? t.lastMessageAt.toISOString() : null,
        lastMessagePreview: t.lastMessagePreview ?? legacyPreviewMap.get(t.id) ?? null,
        unreadCount: unreadCountMap.get(t.id) ?? 0,
        createdAt: t.createdAt.toISOString(),
      };
    });
  }

  async getOrCreateThread(
    user: JwtUserPayload,
    input: CreateChatThreadInput,
  ): Promise<ChatThreadDto> {
    let companyId = '';
    let seafarerUserId = '';
    let applicationId: string | null = input.applicationId ?? null;
    let invitationId: string | null = input.invitationId ?? null;

    if (applicationId) {
      const [row] = await this.db
        .select({
          app: applications,
          companyId: jobPosts.companyId,
        })
        .from(applications)
        .innerJoin(jobPosts, eq(applications.jobId, jobPosts.id))
        .where(eq(applications.id, applicationId))
        .limit(1);

      if (!row) {
        throw new NotFoundException('Không tìm thấy đơn ứng tuyển');
      }

      if (user.role === 'SEAFARER') {
        if (row.app.seafarerId !== user.sub) {
          throw new ForbiddenException('Bạn không có quyền mở hội thoại cho đơn của người khác');
        }
      } else if (user.role === 'EMPLOYER') {
        const myCompanyId = await this.resolveEmployerCompanyId(user.sub);
        if (row.companyId !== myCompanyId) {
          throw new ForbiddenException('Bạn không có quyền mở hội thoại cho đơn của công ty khác');
        }
      } else {
        throw new ForbiddenException('Vai trò không hợp lệ');
      }

      companyId = row.companyId;
      seafarerUserId = row.app.seafarerId;

      const [existingByApp] = await this.db
        .select()
        .from(chatThreads)
        .where(eq(chatThreads.applicationId, applicationId))
        .limit(1);

      if (existingByApp) {
        return this.hydrateSingleThread(user, existingByApp);
      }

      // Check if an accepted invitation already created a thread
      const [linkedInvite] = await this.db
        .select({ id: jobInvitations.id })
        .from(jobInvitations)
        .where(eq(jobInvitations.applicationId, applicationId))
        .limit(1);

      if (linkedInvite) {
        invitationId = linkedInvite.id;
        const [existingByInvite] = await this.db
          .select()
          .from(chatThreads)
          .where(eq(chatThreads.invitationId, linkedInvite.id))
          .limit(1);

        if (existingByInvite) {
          const [updated] = await this.db
            .update(chatThreads)
            .set({ applicationId })
            .where(eq(chatThreads.id, existingByInvite.id))
            .returning();
          return this.hydrateSingleThread(user, updated ?? existingByInvite);
        }
      }
    } else if (invitationId) {
      const [inv] = await this.db
        .select()
        .from(jobInvitations)
        .where(eq(jobInvitations.id, invitationId))
        .limit(1);

      if (!inv) {
        throw new NotFoundException('Không tìm thấy lời mời nhận tàu');
      }

      if (user.role === 'SEAFARER') {
        if (inv.seafarerUserId !== user.sub) {
          throw new ForbiddenException('Bạn không có quyền mở hội thoại cho lời mời của người khác');
        }
      } else if (user.role === 'EMPLOYER') {
        const myCompanyId = await this.resolveEmployerCompanyId(user.sub);
        if (inv.companyId !== myCompanyId) {
          throw new ForbiddenException('Bạn không có quyền mở hội thoại cho lời mời của công ty khác');
        }
      } else {
        throw new ForbiddenException('Vai trò không hợp lệ');
      }

      companyId = inv.companyId;
      seafarerUserId = inv.seafarerUserId;
      applicationId = inv.applicationId ?? null;

      const [existingByInvite] = await this.db
        .select()
        .from(chatThreads)
        .where(eq(chatThreads.invitationId, invitationId))
        .limit(1);

      if (existingByInvite) {
        return this.hydrateSingleThread(user, existingByInvite);
      }

      if (applicationId) {
        const [existingByApp] = await this.db
          .select()
          .from(chatThreads)
          .where(eq(chatThreads.applicationId, applicationId))
          .limit(1);
        if (existingByApp) {
          const [updated] = await this.db
            .update(chatThreads)
            .set({ invitationId })
            .where(eq(chatThreads.id, existingByApp.id))
            .returning();
          return this.hydrateSingleThread(user, updated ?? existingByApp);
        }
      }
    }

    const [created] = await this.db
      .insert(chatThreads)
      .values({
        applicationId,
        invitationId,
        companyId,
        seafarerUserId,
      })
      .returning();

    return this.hydrateSingleThread(user, created!);
  }

  async listMessages(
    user: JwtUserPayload,
    threadId: string,
  ): Promise<ChatMessageDto[]> {
    await this.assertThreadParticipant(user, threadId);

    const rows = await this.db
      .select({
        msg: chatMessages,
        senderName: users.fullName,
        senderRole: users.role,
      })
      .from(chatMessages)
      .innerJoin(users, eq(chatMessages.senderUserId, users.id))
      .where(eq(chatMessages.threadId, threadId))
      .orderBy(desc(chatMessages.createdAt), desc(chatMessages.id))
      .limit(100);

    return rows
      .reverse()
      .map((r) => this.mapMessageRowToDto(r.msg, r.senderName, r.senderRole));
  }

  async listMessagesPaginated(
    user: JwtUserPayload,
    threadId: string,
    query: { before?: string; limit?: number },
  ): Promise<PaginatedChatMessagesDto> {
    await this.assertThreadParticipant(user, threadId);

    const pageSize = Math.min(Math.max(query.limit ?? 30, 1), 100);
    const rawBefore = query.before?.trim();
    let cursorCondition: SQL | undefined;

    if (rawBefore) {
      if (rawBefore.includes('|')) {
        const pipeIdx = rawBefore.indexOf('|');
        const isoPart = rawBefore.slice(0, pipeIdx).trim();
        const idPart = rawBefore.slice(pipeIdx + 1).trim();
        const parsedDate = new Date(isoPart);
        if (Number.isNaN(parsedDate.getTime())) {
          throw new BadRequestException('Con trỏ phân trang tin nhắn (before) không hợp lệ');
        }
        cursorCondition = isValidUuid(idPart)
          ? or(
              lt(chatMessages.createdAt, parsedDate),
              and(eq(chatMessages.createdAt, parsedDate), lt(chatMessages.id, idPart)),
            )
          : lt(chatMessages.createdAt, parsedDate);
      } else if (isValidUuid(rawBefore)) {
        const [cursorMsg] = await this.db
          .select({ id: chatMessages.id, createdAt: chatMessages.createdAt })
          .from(chatMessages)
          .where(and(eq(chatMessages.threadId, threadId), eq(chatMessages.id, rawBefore)))
          .limit(1);

        if (!cursorMsg) {
          return { items: [], nextCursor: null, hasMore: false };
        }
        cursorCondition = or(
          lt(chatMessages.createdAt, cursorMsg.createdAt),
          and(
            eq(chatMessages.createdAt, cursorMsg.createdAt),
            lt(chatMessages.id, cursorMsg.id),
          ),
        );
      } else {
        const parsedDate = new Date(rawBefore);
        if (Number.isNaN(parsedDate.getTime())) {
          throw new BadRequestException('Con trỏ phân trang tin nhắn (before) không hợp lệ');
        }
        cursorCondition = lt(chatMessages.createdAt, parsedDate);
      }
    }

    const conditions: SQL[] = [eq(chatMessages.threadId, threadId)];
    if (cursorCondition) {
      conditions.push(cursorCondition);
    }

    const rows = await this.db
      .select({
        msg: chatMessages,
        senderName: users.fullName,
        senderRole: users.role,
      })
      .from(chatMessages)
      .innerJoin(users, eq(chatMessages.senderUserId, users.id))
      .where(and(...conditions))
      .orderBy(desc(chatMessages.createdAt), desc(chatMessages.id))
      .limit(pageSize + 1);

    const hasMore = rows.length > pageSize;
    const items = rows
      .slice(0, pageSize)
      .reverse()
      .map((r) => this.mapMessageRowToDto(r.msg, r.senderName, r.senderRole));

    const nextCursor =
      hasMore && items[0] ? `${items[0].createdAt}|${items[0].id}` : null;

    return {
      items,
      nextCursor,
      hasMore,
    };
  }

  async sendMessage(
    user: JwtUserPayload,
    threadId: string,
    input: SendChatMessageInput,
  ): Promise<ChatMessageDto> {
    const thread = await this.assertThreadParticipant(user, threadId);

    if (input.attachmentFileKey) {
      await this.storageService.verifyStoredObject(
        input.attachmentFileKey,
        `chat-attachments/${threadId}/`,
      );
    }

    const now = new Date();
    const previewText = (
      input.body?.trim() ||
      (input.attachmentName ? `[Tệp] ${input.attachmentName.trim()}` : '')
    ).slice(0, 240);

    const inserted = await this.db.transaction(async (tx) => {
      const [msg] = await tx
        .insert(chatMessages)
        .values({
          threadId,
          senderUserId: user.sub,
          body: input.body?.trim() || null,
          attachmentFileKey: input.attachmentFileKey?.trim() || null,
          attachmentMime: input.attachmentMime?.trim() || null,
          attachmentName: input.attachmentName?.trim() || null,
        })
        .returning();

      await tx
        .update(chatThreads)
        .set({
          lastMessageAt: now,
          lastMessagePreview: previewText || null,
        })
        .where(eq(chatThreads.id, threadId));

      return msg!;
    });

    const [sender] = await this.db
      .select({ fullName: users.fullName, role: users.role })
      .from(users)
      .where(eq(users.id, user.sub))
      .limit(1);

    const dto = this.mapMessageRowToDto(
      inserted,
      sender?.fullName,
      sender?.role ?? user.role,
    );

    const preview = dto.body?.slice(0, 120) || dto.attachmentName || 'Tệp đính kèm mới';
    if (user.role === 'EMPLOYER') {
      await this.notifications.createAndDispatch({
        userId: thread.seafarerUserId,
        type: 'CHAT_MESSAGE',
        titleVi: `Tin nhắn mới từ Nhà tuyển dụng`,
        titleEn: `New message from Employer`,
        bodyVi: preview,
        bodyEn: preview,
        dataJson: { threadId, messageId: dto.id },
      });
    } else {
      const recipients = await this.db
        .select({ userId: companyMembers.userId })
        .from(companyMembers)
        .where(
          and(
            eq(companyMembers.companyId, thread.companyId),
            inArray(companyMembers.memberRole, ['OWNER', 'RECRUITER']),
          ),
        );
      await Promise.allSettled(
        recipients.map((r) =>
          this.notifications.createAndDispatch({
            userId: r.userId,
            type: 'CHAT_MESSAGE',
            titleVi: `Tin nhắn mới từ ${sender?.fullName ?? 'Thuyền viên'}`,
            titleEn: `New message from ${sender?.fullName ?? 'Seafarer'}`,
            bodyVi: preview,
            bodyEn: preview,
            dataJson: { threadId, messageId: dto.id },
          }),
        ),
      );
    }

    return dto;
  }

  async markThreadRead(
    user: JwtUserPayload,
    threadId: string,
  ): Promise<{ readCount: number }> {
    await this.assertThreadParticipant(user, threadId);

    const updated = await this.db
      .update(chatMessages)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(chatMessages.threadId, threadId),
          ne(chatMessages.senderUserId, user.sub),
          isNull(chatMessages.readAt),
        ),
      )
      .returning({ id: chatMessages.id });

    return { readCount: updated.length };
  }

  private async resolveEmployerCompanyId(userId: string): Promise<string> {
    const [row] = await this.db
      .select({ companyId: companyMembers.companyId })
      .from(companyMembers)
      .where(eq(companyMembers.userId, userId))
      .limit(1);

    if (!row) {
      throw new ForbiddenException(
        'Tài khoản Nhà tuyển dụng chưa được gắn với doanh nghiệp hợp lệ',
      );
    }
    return row.companyId;
  }

  private async hydrateSingleThread(
    user: JwtUserPayload,
    thread: typeof chatThreads.$inferSelect,
  ): Promise<ChatThreadDto> {
    const [found] = await this.listThreads(user, thread.id);
    if (found) return found;
    return {
      id: thread.id,
      applicationId: thread.applicationId ?? null,
      invitationId: thread.invitationId ?? null,
      companyId: thread.companyId,
      seafarerUserId: thread.seafarerUserId,
      lastMessageAt: thread.lastMessageAt ? thread.lastMessageAt.toISOString() : null,
      lastMessagePreview: thread.lastMessagePreview ?? null,
      unreadCount: 0,
      createdAt: thread.createdAt.toISOString(),
    };
  }

  private mapMessageRowToDto(
    msg: typeof chatMessages.$inferSelect,
    senderName?: string,
    senderRole?: UserRole,
  ): ChatMessageDto {
    return {
      id: msg.id,
      threadId: msg.threadId,
      senderUserId: msg.senderUserId,
      ...(senderName ? { senderName } : {}),
      ...(senderRole ? { senderRole } : {}),
      body: msg.body ?? null,
      attachmentFileKey: msg.attachmentFileKey ?? null,
      attachmentMime: msg.attachmentMime ?? null,
      attachmentName: msg.attachmentName ?? null,
      readAt: msg.readAt ? msg.readAt.toISOString() : null,
      createdAt: msg.createdAt.toISOString(),
    };
  }
}
