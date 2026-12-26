import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  BatchCertificateOcrDraftInput,
  BatchCertificateOcrDraftSchema,
  ExtractCvDocumentInput,
  ExtractCvDocumentSchema,
  SeaServiceLogInput,
  SeaServiceLogInputSchema,
  SignOffVoyageInput,
  SignOffVoyageSchema,
  UpsertCertificateInput,
  UpsertCertificateSchema,
  VaultSyncBatchInput,
  VaultSyncBatchSchema,
} from '@crewlink/shared-types';
import { z } from 'zod';
import { CurrentUser, JwtUserPayload } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { VaultService } from './vault.service';

const SaveJobBodySchema = z.object({
  jobId: z.string().uuid('Mã tin tuyển dụng không hợp lệ'),
});

@Controller('seafarer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SEAFARER')
export class VaultController {
  constructor(private readonly vaultService: VaultService) {}

  // =========================================================================
  // Certificates & Batch OCR Draft Queue
  // =========================================================================

  @Get('certificates')
  listCertificates(@CurrentUser() user: JwtUserPayload) {
    return this.vaultService.listCertificates(user.sub);
  }

  @Post('certificates')
  createCertificate(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(UpsertCertificateSchema)) body: UpsertCertificateInput,
  ) {
    return this.vaultService.createCertificate(user.sub, body);
  }

  @Post('certificates/ocr-draft')
  @HttpCode(200)
  extractBatchCertificateDrafts(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(BatchCertificateOcrDraftSchema)) body: BatchCertificateOcrDraftInput,
  ) {
    return this.vaultService.extractBatchCertificateDrafts(user.sub, body);
  }

  @Put('certificates/:id')
  updateCertificate(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpsertCertificateSchema)) body: UpsertCertificateInput,
  ) {
    return this.vaultService.updateCertificate(user.sub, id, body);
  }

  @Delete('certificates/:id')
  deleteCertificate(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
  ) {
    return this.vaultService.deleteCertificate(user.sub, id);
  }

  // =========================================================================
  // Sea Services & Active Voyage Sign-Off
  // =========================================================================

  @Get('sea-services')
  listSeaServices(@CurrentUser() user: JwtUserPayload) {
    return this.vaultService.listSeaServices(user.sub);
  }

  @Post('sea-services')
  createSeaService(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(SeaServiceLogInputSchema)) body: SeaServiceLogInput,
  ) {
    return this.vaultService.createSeaService(user.sub, body);
  }

  @Put('sea-services/:id')
  updateSeaService(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(SeaServiceLogInputSchema)) body: SeaServiceLogInput,
  ) {
    return this.vaultService.updateSeaService(user.sub, id, body);
  }

  @Delete('sea-services/:id')
  deleteSeaService(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
  ) {
    return this.vaultService.deleteSeaService(user.sub, id);
  }

  @Post('voyages/:id/sign-off')
  @HttpCode(200)
  signOffVoyage(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(SignOffVoyageSchema)) body: SignOffVoyageInput,
  ) {
    return this.vaultService.signOffVoyage(user.sub, id, body);
  }

  // =========================================================================
  // Saved Jobs
  // =========================================================================

  @Get('saved-jobs')
  listSavedJobs(@CurrentUser() user: JwtUserPayload) {
    return this.vaultService.listSavedJobs(user.sub);
  }

  @Post('saved-jobs')
  @HttpCode(200)
  saveJobFromBody(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(SaveJobBodySchema)) body: { jobId: string },
  ) {
    return this.vaultService.saveJob(user.sub, body.jobId);
  }

  @Post('saved-jobs/:jobId')
  @HttpCode(200)
  saveJob(
    @CurrentUser() user: JwtUserPayload,
    @Param('jobId') jobId: string,
  ) {
    return this.vaultService.saveJob(user.sub, jobId);
  }

  @Delete('saved-jobs/:jobId')
  unsaveJob(
    @CurrentUser() user: JwtUserPayload,
    @Param('jobId') jobId: string,
  ) {
    return this.vaultService.unsaveJob(user.sub, jobId);
  }

  // =========================================================================
  // Two-way Cloud Vault Batch Sync
  // =========================================================================

  @Post('vault/sync')
  @HttpCode(200)
  syncVaultBatch(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(VaultSyncBatchSchema)) body: VaultSyncBatchInput,
  ) {
    return this.vaultService.syncVaultBatch(user.sub, body);
  }

  // =========================================================================
  // CV Text & Backup Extraction
  // =========================================================================

  @Post('cvs/extract-text')
  @HttpCode(200)
  extractCvDocument(
    @Body(new ZodValidationPipe(ExtractCvDocumentSchema)) body: ExtractCvDocumentInput,
  ) {
    return this.vaultService.extractCvDocument(body);
  }

  // =========================================================================
  // Document Access & Revoke
  // =========================================================================

  @Get('document-access')
  getDocumentAccess(@CurrentUser() user: JwtUserPayload) {
    return this.vaultService.getDocumentAccess(user.sub);
  }

  @Post('document-access/:grantId/revoke')
  @HttpCode(200)
  revokeDocumentAccess(
    @CurrentUser() user: JwtUserPayload,
    @Param('grantId') grantId: string,
  ) {
    return this.vaultService.revokeDocumentAccess(user.sub, grantId);
  }
}
