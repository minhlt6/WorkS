import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import express from 'express';
import helmet from 'helmet';
import { Logger as PinoLogger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { ErrorTrackerExceptionFilter } from './common/filters/error-tracker.filter';
import { ErrorTrackerService } from './common/services/error-tracker.service';

function buildCorsOriginOption(rawOrigins: string, isProd: boolean): boolean | string[] {
  const entries = rawOrigins
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (entries.includes('*')) {
    return true;
  }

  const originSet = new Set<string>(entries);

  if (!isProd) {
    for (const devOrigin of [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://localhost:8081',
      'http://127.0.0.1:8081',
    ]) {
      originSet.add(devOrigin);
    }

    for (const origin of [...originSet]) {
      if (origin.includes('://localhost')) {
        originSet.add(origin.replace('://localhost', '://127.0.0.1'));
      } else if (origin.includes('://127.0.0.1')) {
        originSet.add(origin.replace('://127.0.0.1', '://localhost'));
      }
    }
  }

  return Array.from(originSet);
}

async function bootstrap() {
  const logger = new Logger('CrewLinkAPI');
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    bodyParser: false,
  });

  app.useLogger(app.get(PinoLogger));

  const config = app.get(ConfigService);
  const errorTracker = app.get(ErrorTrackerService);

  const apiPrefix = config.get<string>('API_PREFIX') ?? 'api/v1';
  const port = Number(config.get<string>('API_PORT') ?? 4000);
  const isProd = (config.get<string>('NODE_ENV') ?? 'development') === 'production';
  const rawCorsOrigins =
    config.get<string>('CORS_ORIGINS') ??
    'http://localhost:3000,http://127.0.0.1:3000,http://localhost:8081,http://127.0.0.1:8081';

  app.use(helmet());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.useGlobalFilters(new ErrorTrackerExceptionFilter(errorTracker));

  app.setGlobalPrefix(apiPrefix);
  app.enableCors({
    origin: buildCorsOriginOption(rawCorsOrigins, isProd),
    credentials: true,
  });

  // Bind dual-stack (::) so localhost (::1) & 127.0.0.1 respond immediately on Windows
  await app.listen(port);
  logger.log(`Backend API đang chạy tại: http://localhost:${port}/${apiPrefix}`);
}

void bootstrap();
