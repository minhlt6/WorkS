import { PGlite } from '@electric-sql/pglite';
import { Global, Inject, Logger, Module, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { drizzle, PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as fs from 'fs';
import * as path from 'path';
import postgres from 'postgres';
import { ensureEmbeddedSchema } from './embedded-ddl';
import * as schema from './schema';
import { seedDatabase } from './seed';

export const DRIZZLE_DB = Symbol('DRIZZLE_DB');
export const DB_CONNECTION_HANDLE = Symbol('DB_CONNECTION_HANDLE');
export type DrizzleDatabase = PostgresJsDatabase<typeof schema>;

export interface DbConnectionHandle {
  db: DrizzleDatabase;
  mode: 'postgres' | 'pglite';
  close: () => Promise<void>;
}

function resolveEmbeddedPgDataDir(): string {
  const cwd = process.cwd();
  const cwdPkg = path.join(cwd, 'package.json');
  if (fs.existsSync(cwdPkg)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(cwdPkg, 'utf8')) as { name?: string };
      if (pkg.name === '@crewlink/api') {
        return path.join(cwd, '.pgdata');
      }
    } catch {
      // Ignore parse errors and check monorepo path below
    }
  }
  const monorepoApiDir = path.join(cwd, 'apps', 'api');
  if (fs.existsSync(monorepoApiDir)) {
    return path.join(monorepoApiDir, '.pgdata');
  }
  return path.join(cwd, '.pgdata');
}

async function initEmbeddedPglite(
  logger: Logger,
  inMemoryOnly = false,
): Promise<DbConnectionHandle> {
  let client: PGlite;

  if (inMemoryOnly) {
    client = new PGlite();
    await client.waitReady;
    logger.log('Đang dùng @electric-sql/pglite in-memory cho môi trường test.');
  } else {
    const pgDataDir = resolveEmbeddedPgDataDir();
    try {
      fs.mkdirSync(pgDataDir, { recursive: true });
      client = new PGlite(pgDataDir);
      await client.waitReady;
      logger.warn(`Đang dùng @electric-sql/pglite nhúng tại ${pgDataDir} (dev fallback).`);
    } catch (err) {
      logger.warn(
        `Không thể mở PGlite tại ${pgDataDir} (${err instanceof Error ? err.message : String(err)}); chuyển sang PGlite in-memory.`,
      );
      client = new PGlite();
      await client.waitReady;
    }
  }

  await ensureEmbeddedSchema(client);
  const db = drizzlePglite(client, { schema }) as unknown as DrizzleDatabase;
  await seedDatabase(db);

  return {
    db,
    mode: 'pglite',
    close: async () => {
      await client.close();
    },
  };
}

@Global()
@Module({
  providers: [
    {
      provide: DB_CONNECTION_HANDLE,
      inject: [ConfigService],
      useFactory: async (config: ConfigService): Promise<DbConnectionHandle> => {
        const logger = new Logger('DatabaseModule');
        const nodeEnv = config.get<string>('NODE_ENV') ?? 'development';
        const isProd = nodeEnv === 'production';
        const isTest = nodeEnv === 'test';
        const useEmbedded =
          (config.get<string>('USE_EMBEDDED_PG') ?? '').toLowerCase() === 'true';
        const inMemoryOnly =
          isTest && (config.get<string>('PGLITE_PERSIST') ?? '').toLowerCase() !== 'true';

        if ((useEmbedded || isTest) && !isProd) {
          return initEmbeddedPglite(logger, inMemoryOnly);
        }

        const url =
          config.get<string>('DATABASE_URL') ??
          'postgresql://crewlink:crewlink_dev_password@127.0.0.1:5432/crewlink_db';

        const sqlClient = postgres(url, {
          max: 15,
          connect_timeout: 2,
          idle_timeout: 20,
          max_lifetime: 1800,
          onnotice: () => undefined,
        });

        try {
          await Promise.race([
            sqlClient`SELECT 1`,
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('PostgreSQL probe timeout (2.5s)')), 2500),
            ),
          ]);
          logger.log('Đã kết nối PostgreSQL chính thức.');
          return {
            db: drizzle(sqlClient, { schema }),
            mode: 'postgres',
            close: async () => {
              await sqlClient.end({ timeout: 3 });
            },
          };
        } catch (err) {
          await sqlClient.end({ timeout: 1 }).catch(() => undefined);
          if (isProd) {
            throw err;
          }
          logger.warn(
            `PostgreSQL chưa sẵn sàng (${err instanceof Error ? err.message : String(err)}); tự động khởi tạo PGlite dev fallback.`,
          );
          return initEmbeddedPglite(logger, inMemoryOnly);
        }
      },
    },
    {
      provide: DRIZZLE_DB,
      inject: [DB_CONNECTION_HANDLE],
      useFactory: (handle: DbConnectionHandle): DrizzleDatabase => handle.db,
    },
  ],
  exports: [DRIZZLE_DB, DB_CONNECTION_HANDLE],
})
export class DatabaseModule implements OnModuleDestroy {
  constructor(
    @Inject(DB_CONNECTION_HANDLE) private readonly handle: DbConnectionHandle,
  ) {}

  async onModuleDestroy() {
    await this.handle.close();
  }
}
