import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected async shouldSkip(_context: ExecutionContext): Promise<boolean> {
    return (process.env.THROTTLE_DISABLED ?? '').toLowerCase() === 'true';
  }

  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    const user = req.user as { sub?: string } | undefined;
    if (user?.sub) {
      return `user:${user.sub}`;
    }

    const ips = req.ips as string[] | undefined;
    const ip =
      (Array.isArray(ips) && ips.length > 0 ? ips[0] : undefined) ??
      (typeof req.ip === 'string' ? req.ip : undefined) ??
      'unknown';

    const body = req.body as Record<string, unknown> | undefined;
    const target = body?.identifier ?? body?.email ?? body?.phone;
    if (typeof target === 'string' && target.trim().length > 0) {
      return `${ip}:${target.trim().toLowerCase()}`;
    }

    return ip;
  }
}
