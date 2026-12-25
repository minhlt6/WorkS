import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { StorageModule } from '../storage/storage.module';
import { WorkersModule } from '../workers/workers.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import {
  CERTIFICATE_OCR_PROVIDER,
  ConfigurableHttpCertificateOcrProvider,
} from './ocr.provider';

@Module({
  imports: [AuthModule, StorageModule, NotificationsModule, WorkersModule],
  controllers: [AdminController],
  providers: [
    AdminService,
    ConfigurableHttpCertificateOcrProvider,
    {
      provide: CERTIFICATE_OCR_PROVIDER,
      useExisting: ConfigurableHttpCertificateOcrProvider,
    },
  ],
  exports: [AdminService, CERTIFICATE_OCR_PROVIDER],
})
export class AdminModule {}
