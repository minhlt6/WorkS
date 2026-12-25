import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { ChatModule } from './chat/chat.module';
import { AppThrottlerGuard } from './common/guards/app-throttler.guard';
import { DatabaseModule } from './database/database.module';
import { InfraModule } from './infra/infra.module';
import { MarketplaceModule } from './marketplace/marketplace.module';
import { MasterDataModule } from './master-data/master-data.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ReviewsModule } from './reviews/reviews.module';
import { StorageModule } from './storage/storage.module';
import { SystemModule } from './system/system.module';
import { VaultModule } from './vault/vault.module';
import { WorkersModule } from './workers/workers.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const nodeEnv = config.get<string>('NODE_ENV') ?? 'development';
        const isProd = nodeEnv === 'production';
        const isTest = nodeEnv === 'test';
        return {
          pinoHttp: {
            level: isTest ? 'silent' : isProd ? 'info' : 'debug',
            redact: {
              paths: [
                'req.headers.authorization',
                'req.headers.cookie',
                '*.password',
                '*.currentPassword',
                '*.newPassword',
                '*.refreshToken',
                '*.token',
                '*.resetToken',
                '*.code',
              ],
              censor: '[REDACTED]',
            },
            transport:
              !isProd && !isTest
                ? {
                    target: 'pino-pretty',
                    options: {
                      singleLine: true,
                      colorize: true,
                    },
                  }
                : undefined,
          },
        };
      },
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 300,
      },
    ]),
    ScheduleModule.forRoot(),
    InfraModule,
    DatabaseModule,
    StorageModule,
    AuthModule,
    MasterDataModule,
    NotificationsModule,
    WorkersModule,
    MarketplaceModule,
    VaultModule,
    ChatModule,
    ReviewsModule,
    AdminModule,
    SystemModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AppThrottlerGuard,
    },
  ],
})
export class AppModule {}
