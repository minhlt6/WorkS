import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AdminQuotaTopUpInput,
  AdminQuotaTopUpSchema,
  MobilePlatform,
  MobilePlatformSchema,
  ModerateCompanyInput,
  ModerateCompanySchema,
  ModerateJobStatusInput,
  ModerateJobStatusSchema,
  ResolveMlcReportInput,
  ResolveMlcReportSchema,
  UpdateAppVersionPolicyInput,
  UpdateAppVersionPolicySchema,
  UpdateUserStatusInput,
  UpdateUserStatusSchema,
  VerifyCertificateInput,
  VerifyCertificateSchema,
} from '@crewlink/shared-types';
import { CurrentUser, JwtUserPayload } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AdminService, type MasterDataEntity } from './admin.service';

const VALID_ENTITIES = new Set<string>(['ranks', 'vessel-types', 'cert-types', 'ports']);

function assertMasterEntity(entity: string): MasterDataEntity {
  if (!VALID_ENTITIES.has(entity)) {
    throw new BadRequestException(
      'Danh mục Master Data không hợp lệ (chấp nhận: ranks, vessel-types, cert-types, ports)',
    );
  }
  return entity as MasterDataEntity;
}

function assertPlatform(platform: string): MobilePlatform {
  const parsed = MobilePlatformSchema.safeParse(platform);
  if (!parsed.success) {
    throw new BadRequestException('Nền tảng không hợp lệ (chấp nhận: android, ios)');
  }
  return parsed.data;
}

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  getOverview() {
    return this.adminService.getOverview();
  }

  @Patch('companies/:id/verify')
  moderateCompany(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(ModerateCompanySchema)) body: ModerateCompanyInput,
  ) {
    return this.adminService.moderateCompanyKyc(id, body, user.sub);
  }

  @Patch('companies/:id/quota')
  updateCompanyQuota(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(AdminQuotaTopUpSchema)) body: AdminQuotaTopUpInput,
  ) {
    return this.adminService.updateCompanyQuota(id, body);
  }

  @Patch('jobs/:id/status')
  moderateJob(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(ModerateJobStatusSchema)) body: ModerateJobStatusInput,
  ) {
    return this.adminService.moderateJobStatus(id, body);
  }

  @Get('certificates')
  listCertificates(@Query('verifyStatus') verifyStatus?: string) {
    return this.adminService.listCertificates(verifyStatus);
  }

  @Patch('certificates/:id/verify')
  verifyCertificate(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(VerifyCertificateSchema)) body: VerifyCertificateInput,
  ) {
    return this.adminService.verifyCertificate(id, user.sub, body);
  }

  @Post('certificates/:id/ocr')
  @HttpCode(200)
  runCertificateOcr(@Param('id') id: string) {
    return this.adminService.runCertificateOcr(id);
  }

  @Get('users')
  listUsers(
    @Query('role') role?: string,
    @Query('status') status?: string,
    @Query('q') q?: string,
  ) {
    return this.adminService.listUsers({ role, status, q });
  }

  @Patch('users/:id/status')
  updateUserStatus(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateUserStatusSchema)) body: UpdateUserStatusInput,
  ) {
    return this.adminService.updateUserStatus(user.sub, id, body);
  }

  @Post('master-data/:entity')
  createMasterData(
    @Param('entity') entity: string,
    @Body() body: unknown,
  ) {
    return this.adminService.createMasterData(assertMasterEntity(entity), body);
  }

  @Patch('master-data/:entity/:code')
  updateMasterData(
    @Param('entity') entity: string,
    @Param('code') code: string,
    @Body() body: unknown,
  ) {
    return this.adminService.updateMasterData(assertMasterEntity(entity), code, body);
  }

  @Delete('master-data/:entity/:code')
  deleteMasterData(
    @Param('entity') entity: string,
    @Param('code') code: string,
  ) {
    return this.adminService.deleteMasterData(assertMasterEntity(entity), code);
  }

  @Get('audit-logs')
  listAuditLogs(@Query('limit') limit?: string) {
    const parsed = limit ? Number(limit) : undefined;
    return this.adminService.listAuditLogs(
      parsed && Number.isFinite(parsed) ? parsed : undefined,
    );
  }

  @Get('reports')
  listMlcReports() {
    return this.adminService.listMlcReports();
  }

  @Patch('reports/:id')
  resolveMlcReport(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(ResolveMlcReportSchema)) body: ResolveMlcReportInput,
  ) {
    return this.adminService.resolveMlcReport(user.sub, id, body);
  }

  @Get('app-version-policies/:platform')
  getAppVersionPolicy(@Param('platform') platform: string) {
    return this.adminService.getAppVersionPolicy(assertPlatform(platform));
  }

  @Put('app-version-policies/:platform')
  putAppVersionPolicy(
    @Param('platform') platform: string,
    @Body(new ZodValidationPipe(UpdateAppVersionPolicySchema)) body: UpdateAppVersionPolicyInput,
  ) {
    return this.adminService.updateAppVersionPolicy(assertPlatform(platform), body);
  }

  @Patch('app-version-policies/:platform')
  patchAppVersionPolicy(
    @Param('platform') platform: string,
    @Body(new ZodValidationPipe(UpdateAppVersionPolicySchema)) body: UpdateAppVersionPolicyInput,
  ) {
    return this.adminService.updateAppVersionPolicy(assertPlatform(platform), body);
  }
}
