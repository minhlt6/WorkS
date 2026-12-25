import { Controller, Get } from '@nestjs/common';
import { MasterDataService } from './master-data.service';

@Controller('master-data')
export class MasterDataController {
  constructor(private readonly masterDataService: MasterDataService) {}

  @Get('catalog')
  getCatalog() {
    return this.masterDataService.getMaritimeCatalog();
  }

  @Get('public-jobs')
  getPublicJobs() {
    return this.masterDataService.listPublicActiveJobs();
  }
}
