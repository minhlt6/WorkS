import { Global, Module } from '@nestjs/common';
import { ErrorTrackerService } from '../common/services/error-tracker.service';
import { CacheService } from './cache.service';

@Global()
@Module({
  providers: [CacheService, ErrorTrackerService],
  exports: [CacheService, ErrorTrackerService],
})
export class InfraModule {}
