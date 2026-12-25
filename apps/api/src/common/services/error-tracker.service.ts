import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface ErrorTrackerContext {
  requestId?: string;
  method?: string;
  path?: string;
  userId?: string;
  statusCode?: number;
}

@Injectable()
export class ErrorTrackerService {
  private readonly logger = new Logger(ErrorTrackerService.name);
  private readonly sentryDsn: string | null;
  private readonly environment: string;

  constructor(private readonly config: ConfigService) {
    const rawDsn = this.config.get<string>('SENTRY_DSN')?.trim() ?? '';
    this.sentryDsn = rawDsn.length > 0 ? rawDsn : null;
    this.environment = this.config.get<string>('NODE_ENV') ?? 'development';
  }

  isSentryConfigured(): boolean {
    return this.sentryDsn !== null;
  }

  captureException(error: unknown, context?: ErrorTrackerContext): void {
    const err = error instanceof Error ? error : new Error(String(error));
    this.logger.error(
      {
        err: {
          name: err.name,
          message: err.message,
          stack: err.stack,
        },
        ...context,
      },
      `Unhandled error on ${context?.method ?? 'UNKNOWN'} ${context?.path ?? ''}`,
    );

    if (this.sentryDsn) {
      void this.forwardToSentry(err, context);
    }
  }

  private async forwardToSentry(err: Error, context?: ErrorTrackerContext): Promise<void> {
    if (!this.sentryDsn) return;
    try {
      const parsed = new URL(this.sentryDsn);
      const publicKey = parsed.username;
      const projectId = parsed.pathname.replace(/^\/+/, '');
      if (!publicKey || !projectId) return;

      const storeUrl = `${parsed.protocol}//${parsed.host}/api/${projectId}/store/`;
      const payload = {
        event_id: crypto.randomUUID().replace(/-/g, ''),
        timestamp: new Date().toISOString(),
        platform: 'node',
        level: 'error',
        environment: this.environment,
        logger: 'crewlink-api',
        exception: {
          values: [
            {
              type: err.name,
              value: err.message,
            },
          ],
        },
        tags: {
          method: context?.method ?? 'unknown',
          path: context?.path ?? 'unknown',
          statusCode: String(context?.statusCode ?? 500),
        },
        extra: context,
      };

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2000);
      await fetch(storeUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${publicKey}, sentry_client=crewlink-api/1.0`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));
    } catch {
      // Never let telemetry forwarding throw or delay request handling
    }
  }
}
