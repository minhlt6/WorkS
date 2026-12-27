import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  NotificationDto,
  NotificationType,
  RegisterPushTokenInput,
} from '@crewlink/shared-types';
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
} from 'drizzle-orm';
import * as nodemailer from 'nodemailer';
import { DRIZZLE_DB, DrizzleDatabase } from '../database/database.module';
import { notifications, pushDeliveries, pushTokens } from '../database/schema';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EXPO_PUSH_SEND_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_PUSH_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';
const EXPO_PUSH_BATCH_SIZE = 100;
const MAX_PUSH_ATTEMPTS = 4;
const PUSH_RETRY_BASE_DELAY_MS = 60_000;

interface PushBatchItem {
  delivery: typeof pushDeliveries.$inferSelect;
  notificationId: string;
  type: string;
  title: string;
  body: string;
  dataJson: Record<string, unknown> | null;
}

interface ExpoPushTicketItem {
  status?: string;
  id?: string;
  message?: string;
  details?: { error?: string };
}

interface ExpoPushTicketsResponse {
  data?: ExpoPushTicketItem[];
}

interface ExpoPushReceiptItem {
  status?: string;
  message?: string;
  details?: { error?: string };
}

interface ExpoPushReceiptsResponse {
  data?: Record<string, ExpoPushReceiptItem>;
}

export interface CreateNotificationParams {
  userId: string;
  type: NotificationType;
  titleVi: string;
  titleEn: string;
  bodyVi: string;
  bodyEn: string;
  dataJson?: Record<string, unknown> | null;
  email?: string | null;
  phone?: string | null;
  sendEmail?: boolean;
  sendZns?: boolean;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @Inject(DRIZZLE_DB) private readonly db: DrizzleDatabase,
    @Optional() private readonly config?: ConfigService,
  ) {}

  async createAndDispatch(params: CreateNotificationParams): Promise<NotificationDto> {
    const [inserted] = await this.db
      .insert(notifications)
      .values({
        userId: params.userId,
        type: params.type,
        titleVi: params.titleVi.slice(0, 200),
        titleEn: params.titleEn.slice(0, 200),
        bodyVi: params.bodyVi,
        bodyEn: params.bodyEn,
        dataJson: params.dataJson ?? null,
        isRead: false,
      })
      .returning();

    const dto = this.mapRowToDto(inserted!);

    await Promise.allSettled([
      this.dispatchExpoPush(params.userId, dto),
      params.sendEmail && params.email
        ? this.dispatchEmail(params.email, params.titleVi, params.bodyVi)
        : Promise.resolve(),
      params.sendZns && params.phone
        ? this.dispatchZnsOrSms(params.phone, params.titleVi, params.bodyVi)
        : Promise.resolve(),
    ]);

    return dto;
  }

  async listNotifications(
    userId: string,
    opts?: { unreadOnly?: boolean; limit?: number },
  ): Promise<{ items: NotificationDto[]; unreadCount: number }> {
    const limit = Math.min(Math.max(opts?.limit ?? 50, 1), 100);
    const conditions = [eq(notifications.userId, userId)];
    if (opts?.unreadOnly) {
      conditions.push(eq(notifications.isRead, false));
    }

    const [rows, unreadRows] = await Promise.all([
      this.db
        .select()
        .from(notifications)
        .where(and(...conditions))
        .orderBy(desc(notifications.createdAt))
        .limit(limit),
      this.db
        .select({ total: count() })
        .from(notifications)
        .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false))),
    ]);

    return {
      items: rows.map((r) => this.mapRowToDto(r)),
      unreadCount: Number(unreadRows[0]?.total ?? 0),
    };
  }

  async markAsRead(userId: string, notificationId: string): Promise<NotificationDto> {
    if (!UUID_REGEX.test(notificationId)) {
      throw new NotFoundException('Không tìm thấy thông báo này');
    }

    const [existing] = await this.db
      .select()
      .from(notifications)
      .where(eq(notifications.id, notificationId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy thông báo này');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenException('Bạn không có quyền thao tác thông báo của người khác');
    }

    if (existing.isRead) {
      return this.mapRowToDto(existing);
    }

    const [updated] = await this.db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(eq(notifications.id, notificationId))
      .returning();

    return this.mapRowToDto(updated ?? existing);
  }

  async markAllAsRead(userId: string): Promise<{ updated: number }> {
    const updatedRows = await this.db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)))
      .returning({ id: notifications.id });

    return { updated: updatedRows.length };
  }

  async registerPushToken(
    userId: string,
    input: RegisterPushTokenInput,
  ): Promise<{ id: string; expoPushToken: string; platform: string }> {
    const token = input.expoPushToken.trim();
    const now = new Date();

    const [row] = await this.db
      .insert(pushTokens)
      .values({
        userId,
        expoPushToken: token,
        platform: input.platform,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: pushTokens.expoPushToken,
        set: {
          userId,
          platform: input.platform,
          updatedAt: now,
        },
      })
      .returning();

    return {
      id: row!.id,
      expoPushToken: row!.expoPushToken,
      platform: row!.platform,
    };
  }

  async removePushToken(
    userId: string,
    expoPushToken?: string,
  ): Promise<{ removed: number }> {
    if (expoPushToken?.trim()) {
      const removed = await this.db
        .delete(pushTokens)
        .where(
          and(
            eq(pushTokens.userId, userId),
            eq(pushTokens.expoPushToken, expoPushToken.trim()),
          ),
        )
        .returning({ id: pushTokens.id });
      return { removed: removed.length };
    }

    const removed = await this.db
      .delete(pushTokens)
      .where(eq(pushTokens.userId, userId))
      .returning({ id: pushTokens.id });
    return { removed: removed.length };
  }

  private async dispatchExpoPush(userId: string, dto: NotificationDto): Promise<void> {
    const tokens = await this.db
      .select({
        id: pushTokens.id,
        expoPushToken: pushTokens.expoPushToken,
      })
      .from(pushTokens)
      .where(eq(pushTokens.userId, userId));

    if (tokens.length === 0) return;

    const deliveries = await this.db
      .insert(pushDeliveries)
      .values(
        tokens.map((t) => ({
          notificationId: dto.id,
          userId,
          expoPushToken: t.expoPushToken,
          status: 'PENDING',
          attemptCount: 0,
        })),
      )
      .returning();

    const nodeEnv = this.getEnv('NODE_ENV') ?? 'development';
    const isProd = nodeEnv === 'production';
    const expoAccessToken = this.getEnv('EXPO_PUSH_ACCESS_TOKEN');
    const expoEnabled = (this.getEnv('EXPO_PUSH_ENABLED') ?? '').toLowerCase() === 'true';

    if (!isProd && !expoEnabled && !expoAccessToken) {
      const now = new Date();
      await this.db
        .update(pushDeliveries)
        .set({
          status: 'SKIPPED_DEV',
          updatedAt: now,
        })
        .where(
          inArray(
            pushDeliveries.id,
            deliveries.map((d) => d.id),
          ),
        );

      this.logger.log({
        event: 'expo_push_fallback_dispatch',
        userId,
        type: dto.type,
        tokenCount: tokens.length,
        title: dto.titleVi,
      });
      return;
    }

    const batchItems: PushBatchItem[] = deliveries.map((d) => ({
      delivery: d,
      notificationId: dto.id,
      type: dto.type,
      title: dto.titleVi,
      body: dto.bodyVi,
      dataJson: dto.dataJson ?? null,
    }));

    await this.sendExpoPushBatch(batchItems, new Date());
  }

  async processPendingPushRetries(
    now: Date = new Date(),
  ): Promise<{ processed: number; succeeded: number; failedPermanent: number }> {
    const rows = await this.db
      .select({
        delivery: pushDeliveries,
        notif: notifications,
      })
      .from(pushDeliveries)
      .innerJoin(notifications, eq(pushDeliveries.notificationId, notifications.id))
      .where(
        and(
          eq(pushDeliveries.status, 'RETRY_SCHEDULED'),
          or(
            isNull(pushDeliveries.nextRetryAt),
            lte(pushDeliveries.nextRetryAt, now),
          ),
        ),
      )
      .orderBy(asc(pushDeliveries.nextRetryAt), asc(pushDeliveries.createdAt))
      .limit(300);

    if (rows.length === 0) {
      return { processed: 0, succeeded: 0, failedPermanent: 0 };
    }

    const items: PushBatchItem[] = rows.map((r) => ({
      delivery: r.delivery,
      notificationId: r.notif.id,
      type: r.notif.type,
      title: r.notif.titleVi,
      body: r.notif.bodyVi,
      dataJson: r.notif.dataJson ?? null,
    }));

    const { succeeded, failedPermanent } = await this.sendExpoPushBatch(items, now);
    return {
      processed: rows.length,
      succeeded,
      failedPermanent,
    };
  }

  async pollExpoPushReceipts(): Promise<{
    checked: number;
    delivered: number;
    prunedTokens: number;
  }> {
    const pendingReceipts = await this.db
      .select()
      .from(pushDeliveries)
      .where(
        and(
          eq(pushDeliveries.status, 'TICKET_RECEIVED'),
          isNotNull(pushDeliveries.expoTicketId),
        ),
      )
      .orderBy(asc(pushDeliveries.createdAt))
      .limit(300);

    if (pendingReceipts.length === 0) {
      return { checked: 0, delivered: 0, prunedTokens: 0 };
    }

    const expoAccessToken = this.getEnv('EXPO_PUSH_ACCESS_TOKEN');
    let checked = 0;
    let delivered = 0;
    let prunedTokens = 0;

    for (let offset = 0; offset < pendingReceipts.length; offset += EXPO_PUSH_BATCH_SIZE) {
      const chunk = pendingReceipts.slice(offset, offset + EXPO_PUSH_BATCH_SIZE);
      const ids = Array.from(
        new Set(
          chunk
            .map((d) => d.expoTicketId)
            .filter((id): id is string => Boolean(id)),
        ),
      );
      if (ids.length === 0) continue;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);

      try {
        const res = await fetch(EXPO_PUSH_RECEIPTS_URL, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            ...(expoAccessToken ? { Authorization: `Bearer ${expoAccessToken}` } : {}),
          },
          body: JSON.stringify({ ids }),
          signal: controller.signal,
        });

        const rawText =
          typeof res.text === 'function' ? await res.text().catch(() => '') : '';
        let parsed: ExpoPushReceiptsResponse | null = null;
        if (rawText) {
          try {
            parsed = JSON.parse(rawText) as ExpoPushReceiptsResponse;
          } catch {
            parsed = null;
          }
        } else if (typeof (res as Response).json === 'function') {
          parsed = (await (res as Response).json().catch(() => null)) as ExpoPushReceiptsResponse | null;
        }

        if (!res.ok) {
          this.logger.warn(
            `Expo Push getReceipts returned ${res.status}: ${rawText.slice(0, 200)}`,
          );
          continue;
        }

        if (!parsed?.data || typeof parsed.data !== 'object') {
          continue;
        }

        const now = new Date();
        const deliveredIds: string[] = [];
        const tokensToPrune = new Set<string>();

        for (const delivery of chunk) {
          checked += 1;
          const ticketId = delivery.expoTicketId;
          if (!ticketId) continue;

          const receipt = parsed.data[ticketId];
          if (!receipt) continue;

          if (receipt.status === 'ok') {
            deliveredIds.push(delivery.id);
            delivered += 1;
          } else if (receipt.status === 'error') {
            const errCode = receipt.details?.error ?? 'ExpoReceiptError';
            const errMsg = receipt.message ?? errCode;

            await this.db
              .update(pushDeliveries)
              .set({
                status: 'FAILED_PERMANENT',
                nextRetryAt: null,
                errorCode: errCode,
                lastError: errMsg,
                updatedAt: now,
              })
              .where(eq(pushDeliveries.id, delivery.id));

            if (errCode === 'DeviceNotRegistered') {
              tokensToPrune.add(delivery.expoPushToken);
            }
          }
        }

        if (deliveredIds.length > 0) {
          await this.db
            .update(pushDeliveries)
            .set({
              status: 'DELIVERED',
              deliveredAt: now,
              errorCode: null,
              lastError: null,
              updatedAt: now,
            })
            .where(inArray(pushDeliveries.id, deliveredIds));
        }

        if (tokensToPrune.size > 0) {
          const deleted = await this.db
            .delete(pushTokens)
            .where(inArray(pushTokens.expoPushToken, Array.from(tokensToPrune)))
            .returning({ id: pushTokens.id });
          prunedTokens += deleted.length;
        }
      } catch (err) {
        this.logger.warn(
          `Expo Push receipt polling error: ${err instanceof Error ? err.message : String(err)}`,
        );
      } finally {
        clearTimeout(timer);
      }
    }

    return { checked, delivered, prunedTokens };
  }

  private async sendExpoPushBatch(
    items: PushBatchItem[],
    referenceNow: Date,
  ): Promise<{ succeeded: number; failedPermanent: number }> {
    const expoAccessToken = this.getEnv('EXPO_PUSH_ACCESS_TOKEN');
    let succeeded = 0;
    let failedPermanent = 0;

    for (let offset = 0; offset < items.length; offset += EXPO_PUSH_BATCH_SIZE) {
      const chunk = items.slice(offset, offset + EXPO_PUSH_BATCH_SIZE);
      const messages = chunk.map((item) => ({
        to: item.delivery.expoPushToken,
        sound: 'default',
        title: item.title,
        body: item.body,
        data: {
          notificationId: item.notificationId,
          type: item.type,
          ...(item.dataJson ?? {}),
        },
      }));

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);

      try {
        const res = await fetch(EXPO_PUSH_SEND_URL, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            ...(expoAccessToken ? { Authorization: `Bearer ${expoAccessToken}` } : {}),
          },
          body: JSON.stringify(messages),
          signal: controller.signal,
        });

        const rawText =
          typeof res.text === 'function' ? await res.text().catch(() => '') : '';
        let parsed: ExpoPushTicketsResponse | null = null;
        if (rawText) {
          try {
            parsed = JSON.parse(rawText) as ExpoPushTicketsResponse;
          } catch {
            parsed = null;
          }
        } else if (typeof (res as Response).json === 'function') {
          parsed = (await (res as Response).json().catch(() => null)) as ExpoPushTicketsResponse | null;
        }

        if (res.ok) {
          if (!parsed?.data || !Array.isArray(parsed.data)) {
            await this.db
              .update(pushDeliveries)
              .set({
                status: 'TICKET_RECEIVED',
                attemptCount: sql`${pushDeliveries.attemptCount} + 1`,
                nextRetryAt: null,
                errorCode: null,
                lastError: null,
                updatedAt: referenceNow,
              })
              .where(
                inArray(
                  pushDeliveries.id,
                  chunk.map((item) => item.delivery.id),
                ),
              );
            succeeded += chunk.length;
          } else {
            for (let idx = 0; idx < chunk.length; idx += 1) {
              const item = chunk[idx]!;
              const ticket = parsed.data[idx];
              const nextAttempt = item.delivery.attemptCount + 1;

              if (!ticket || ticket.status === 'ok') {
                await this.db
                  .update(pushDeliveries)
                  .set({
                    status: 'TICKET_RECEIVED',
                    expoTicketId: ticket?.id ?? null,
                    attemptCount: nextAttempt,
                    nextRetryAt: null,
                    errorCode: null,
                    lastError: null,
                    updatedAt: referenceNow,
                  })
                  .where(eq(pushDeliveries.id, item.delivery.id));
                succeeded += 1;
              } else if (ticket.details?.error === 'DeviceNotRegistered') {
                await this.db
                  .update(pushDeliveries)
                  .set({
                    status: 'FAILED_PERMANENT',
                    attemptCount: nextAttempt,
                    nextRetryAt: null,
                    errorCode: 'DeviceNotRegistered',
                    lastError: ticket.message ?? 'DeviceNotRegistered',
                    updatedAt: referenceNow,
                  })
                  .where(eq(pushDeliveries.id, item.delivery.id));

                await this.db
                  .delete(pushTokens)
                  .where(eq(pushTokens.expoPushToken, item.delivery.expoPushToken));

                failedPermanent += 1;
              } else {
                const errCode = ticket.details?.error ?? 'ExpoTicketError';
                const errMsg = ticket.message ?? errCode;
                const scheduled = await this.scheduleRetryOrFailPermanent(
                  item.delivery,
                  errCode,
                  errMsg,
                  referenceNow,
                );
                if (scheduled === 'FAILED_PERMANENT') {
                  failedPermanent += 1;
                }
              }
            }
          }
        } else {
          this.logger.warn(
            `Expo Push API returned ${res.status}: ${rawText.slice(0, 200)}`,
          );
          const errCode = `HTTP_${res.status}`;
          const errMsg = rawText
            ? `HTTP ${res.status}: ${rawText.slice(0, 200)}`
            : `HTTP ${res.status}`;
          for (const item of chunk) {
            const scheduled = await this.scheduleRetryOrFailPermanent(
              item.delivery,
              errCode,
              errMsg,
              referenceNow,
            );
            if (scheduled === 'FAILED_PERMANENT') {
              failedPermanent += 1;
            }
          }
        }
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        this.logger.warn(`Expo Push dispatch error: ${errMsg}`);
        for (const item of chunk) {
          const scheduled = await this.scheduleRetryOrFailPermanent(
            item.delivery,
            'NETWORK_ERROR',
            errMsg,
            referenceNow,
          );
          if (scheduled === 'FAILED_PERMANENT') {
            failedPermanent += 1;
          }
        }
      } finally {
        clearTimeout(timer);
      }
    }

    return { succeeded, failedPermanent };
  }

  private async scheduleRetryOrFailPermanent(
    delivery: typeof pushDeliveries.$inferSelect,
    errorCode: string,
    lastError: string,
    referenceNow: Date,
  ): Promise<'RETRY_SCHEDULED' | 'FAILED_PERMANENT'> {
    const nextAttempt = delivery.attemptCount + 1;
    if (nextAttempt < MAX_PUSH_ATTEMPTS) {
      const backoffMs = PUSH_RETRY_BASE_DELAY_MS * Math.pow(2, delivery.attemptCount);
      await this.db
        .update(pushDeliveries)
        .set({
          status: 'RETRY_SCHEDULED',
          attemptCount: nextAttempt,
          nextRetryAt: new Date(referenceNow.getTime() + backoffMs),
          errorCode,
          lastError,
          updatedAt: referenceNow,
        })
        .where(eq(pushDeliveries.id, delivery.id));
      return 'RETRY_SCHEDULED';
    }

    await this.db
      .update(pushDeliveries)
      .set({
        status: 'FAILED_PERMANENT',
        attemptCount: nextAttempt,
        nextRetryAt: null,
        errorCode,
        lastError,
        updatedAt: referenceNow,
      })
      .where(eq(pushDeliveries.id, delivery.id));
    return 'FAILED_PERMANENT';
  }

  private async dispatchEmail(toEmail: string, subject: string, body: string): Promise<void> {
    const resendKey = this.getEnv('RESEND_API_KEY');
    const from =
      this.getEnv('EMAIL_FROM') ??
      this.getEnv('SMTP_FROM') ??
      'CrewLink VN <no-reply@crewlink.vn>';

    if (resendKey) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from,
            to: [toEmail],
            subject: `[CrewLink VN] ${subject}`,
            text: body,
          }),
        });
        if (res.ok) return;
      } catch (err) {
        this.logger.warn(
          `Resend notification email failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    const smtpHost = this.getEnv('SMTP_HOST');
    if (smtpHost) {
      try {
        const port = Number(this.getEnv('SMTP_PORT') ?? 587);
        const user = this.getEnv('SMTP_USER');
        const pass = this.getEnv('SMTP_PASS');
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port,
          secure: port === 465,
          auth: user && pass ? { user, pass } : undefined,
        });
        await transporter.sendMail({
          from,
          to: toEmail,
          subject: `[CrewLink VN] ${subject}`,
          text: body,
        });
        return;
      } catch (err) {
        this.logger.warn(
          `SMTP notification email failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    this.logger.log({
      event: 'notification_email_fallback',
      toEmail,
      subject,
    });
  }

  private async dispatchZnsOrSms(phone: string, title: string, body: string): Promise<void> {
    const znsToken = this.getEnv('ZALO_ZNS_ACCESS_TOKEN');
    if (znsToken) {
      const endpoint =
        this.getEnv('ZALO_ZNS_ENDPOINT') ??
        'https://business.openapi.zalo.me/message/template';
      const templateId =
        this.getEnv('ZALO_ZNS_NOTIFY_TEMPLATE_ID') ??
        this.getEnv('ZALO_ZNS_TEMPLATE_ID') ??
        'crewlink_notify';
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            access_token: znsToken,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            phone: phone.startsWith('0') ? `84${phone.slice(1)}` : phone,
            template_id: templateId,
            template_data: { title, body: body.slice(0, 200) },
          }),
        });
        if (res.ok) return;
      } catch (err) {
        this.logger.warn(
          `Zalo ZNS notification failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    this.logger.log({
      event: 'notification_zns_fallback',
      phone,
      title,
    });
  }

  private getEnv(key: string): string | undefined {
    const val = this.config?.get<string>(key) ?? process.env[key];
    return val && val !== '' ? val : undefined;
  }

  private mapRowToDto(row: typeof notifications.$inferSelect): NotificationDto {
    return {
      id: row.id,
      userId: row.userId,
      type: row.type as NotificationType,
      titleVi: row.titleVi,
      titleEn: row.titleEn,
      bodyVi: row.bodyVi,
      bodyEn: row.bodyEn,
      dataJson: row.dataJson ?? null,
      isRead: row.isRead,
      readAt: row.readAt ? row.readAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
