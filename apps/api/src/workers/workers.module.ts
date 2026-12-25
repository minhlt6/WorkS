import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { WorkersService } from './workers.service';

@Module({
  imports: [NotificationsModule],
  providers: [WorkersService],
  exports: [WorkersService],
})
export class WorkersModule {}
