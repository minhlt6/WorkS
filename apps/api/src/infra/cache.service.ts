import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

interface MemoryEntry {
  value: string;
  expiresAt: number | null;
}

export interface RedisPingResult {
  status: 'up' | 'down' | 'disabled';
  latencyMs: number;
}

const MAX_MEMORY_CACHE_ENTRIES = 500;

@Injectable()
export class CacheService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);
  private readonly memoryFallback = new Map<string, MemoryEntry>();
  private client: Redis | null = null;
  private redisReady = false;
  private readonly isProd: boolean;
  private readonly isTest: boolean;
  private readonly redisDisabled: boolean;

  constructor(private readonly config: ConfigService) {
    const nodeEnv = this.config.get<string>('NODE_ENV') ?? 'development';
    this.isProd = nodeEnv === 'production';
    this.isTest = nodeEnv === 'test';
    this.redisDisabled =
      (this.config.get<string>('REDIS_DISABLED') ?? '').toLowerCase() === 'true';
  }

  async onModuleInit(): Promise<void> {
    if (this.redisDisabled) {
      this.logger.log('Redis bị tắt qua REDIS_DISABLED=true; sử dụng bộ nhớ đệm nội bộ.');
      return;
    }

    const redisUrl = this.config.get<string>('REDIS_URL');
    const host = this.config.get<string>('REDIS_HOST') ?? '127.0.0.1';
    const port = Number(this.config.get<string>('REDIS_PORT') ?? 6379);
    const password = this.config.get<string>('REDIS_PASSWORD');

    const baseOptions = {
      lazyConnect: true,
      connectTimeout: 1500,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      retryStrategy: (times: number) => {
        if (!this.isProd) {
          return null;
        }
        return Math.min(times * 500, 5000);
      },
    };

    const client = redisUrl
      ? new Redis(redisUrl, baseOptions)
      : new Redis({
          host,
          port,
          password: password || undefined,
          ...baseOptions,
        });

    client.on('error', (err) => {
      if (this.redisReady) {
        this.logger.warn(`Kết nối Redis gián đoạn: ${err.message}`);
      }
      this.redisReady = false;
    });

    client.on('ready', () => {
      this.redisReady = true;
    });

    client.on('close', () => {
      this.redisReady = false;
    });

    this.client = client;

    try {
      await Promise.race([
        (async () => {
          await client.connect();
          await client.ping();
        })(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Redis startup probe timeout (1.5s)')), 1500),
        ),
      ]);
      this.redisReady = true;
      this.logger.log(`Đã kết nối Redis (${redisUrl ?? `${host}:${port}`}).`);
    } catch (err) {
      this.redisReady = false;
      const msg = err instanceof Error ? err.message : String(err);
      if (this.isProd) {
        this.logger.error(`Redis chưa sẵn sàng trong production: ${msg}`);
      } else {
        this.logger.warn(
          `Redis chưa sẵn sàng (${msg}); tự động dùng in-memory cache fallback.`,
        );
        client.disconnect();
        this.client = null;
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      const c = this.client;
      this.client = null;
      this.redisReady = false;
      try {
        await Promise.race([
          c.quit(),
          new Promise<void>((resolve) => setTimeout(resolve, 1000)),
        ]);
      } catch {
        c.disconnect();
      }
    }
    this.memoryFallback.clear();
  }

  isRedisReady(): boolean {
    return this.redisReady && this.client !== null;
  }

  /**
   * Bật bộ đệm truy vấn cho cả Redis lẫn chế độ In-Memory Fallback (development/production).
   * Trong môi trường test không có Redis, tắt cache truy vấn để các bài test chèn thẳng SQL vào DB luôn đọc dữ liệu tức thì.
   */
  isQueryCacheEnabled(): boolean {
    return this.isRedisReady() || !this.isTest;
  }

  getRedisClient(): Redis | null {
    return this.isRedisReady() ? this.client : null;
  }

  async ping(): Promise<RedisPingResult> {
    if (this.redisDisabled) {
      return { status: 'disabled', latencyMs: 0 };
    }
    if (!this.client || !this.redisReady) {
      return { status: 'down', latencyMs: 0 };
    }

    const startedAt = Date.now();
    try {
      const res = await Promise.race([
        this.client.ping(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Redis ping timeout')), 1500),
        ),
      ]);
      const latencyMs = Date.now() - startedAt;
      if (res === 'PONG') {
        return { status: 'up', latencyMs };
      }
      return { status: 'down', latencyMs };
    } catch {
      this.redisReady = false;
      return { status: 'down', latencyMs: Date.now() - startedAt };
    }
  }

  async get(key: string): Promise<string | null> {
    if (this.client && this.redisReady) {
      try {
        return await this.client.get(key);
      } catch (err) {
        this.logger.warn(
          `Redis GET lỗi cho key="${key}": ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
    return this.getFromMemory(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (this.client && this.redisReady) {
      try {
        if (ttlSeconds && ttlSeconds > 0) {
          await this.client.set(key, value, 'EX', Math.ceil(ttlSeconds));
        } else {
          await this.client.set(key, value);
        }
        return;
      } catch (err) {
        this.logger.warn(
          `Redis SET lỗi cho key="${key}": ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
    this.setInMemory(key, value, ttlSeconds);
  }

  async del(key: string): Promise<void> {
    if (this.client && this.redisReady) {
      try {
        await this.client.del(key);
      } catch (err) {
        this.logger.warn(
          `Redis DEL lỗi cho key="${key}": ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
    this.memoryFallback.delete(key);
  }

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async setJson<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    await this.set(key, JSON.stringify(value), ttlSeconds);
  }

  async incr(key: string): Promise<number> {
    if (this.client && this.redisReady) {
      try {
        return await this.client.incr(key);
      } catch (err) {
        this.logger.warn(
          `Redis INCR lỗi cho key="${key}": ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
    const existing = this.getFromMemory(key);
    const next = (existing ? parseInt(existing, 10) || 0 : 0) + 1;
    this.setInMemory(key, String(next));
    return next;
  }

  private getFromMemory(key: string): string | null {
    const entry = this.memoryFallback.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.memoryFallback.delete(key);
      return null;
    }
    // LRU touch: đưa key vừa truy cập về cuối Map để ưu tiên giữ lại
    this.memoryFallback.delete(key);
    this.memoryFallback.set(key, entry);
    return entry.value;
  }

  private setInMemory(key: string, value: string, ttlSeconds?: number): void {
    const now = Date.now();
    const expiresAt = ttlSeconds && ttlSeconds > 0 ? now + ttlSeconds * 1000 : null;
    if (this.memoryFallback.has(key)) {
      this.memoryFallback.delete(key);
    } else if (this.memoryFallback.size >= MAX_MEMORY_CACHE_ENTRIES) {
      for (const [k, v] of this.memoryFallback) {
        if (v.expiresAt !== null && v.expiresAt <= now) {
          this.memoryFallback.delete(k);
        }
      }
      if (this.memoryFallback.size >= MAX_MEMORY_CACHE_ENTRIES) {
        const oldestKey = this.memoryFallback.keys().next().value;
        if (oldestKey !== undefined) {
          this.memoryFallback.delete(oldestKey);
        }
      }
    }
    this.memoryFallback.set(key, { value, expiresAt });
  }
}
