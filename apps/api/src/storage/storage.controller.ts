import { Body, Controller, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import {
  PresignUploadInput,
  PresignUploadSchema,
  PresignViewInput,
  PresignViewSchema,
  VerifyStorageObjectInput,
  VerifyStorageObjectSchema,
} from '@crewlink/shared-types';
import type { Request } from 'express';
import { CurrentUser, JwtUserPayload } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { StorageService } from './storage.service';

@Controller('storage')
@UseGuards(JwtAuthGuard, RolesGuard)
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Post('presign-upload')
  @HttpCode(200)
  @Roles('SEAFARER', 'EMPLOYER', 'ADMIN')
  presignUpload(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(PresignUploadSchema)) body: PresignUploadInput,
  ) {
    return this.storageService.presignUpload(user, body);
  }

  @Post('verify-object')
  @HttpCode(200)
  @Roles('SEAFARER', 'EMPLOYER', 'ADMIN')
  verifyObject(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(VerifyStorageObjectSchema)) body: VerifyStorageObjectInput,
  ) {
    return this.storageService.verifyObject(user, body);
  }

  @Post('presign-view')
  @HttpCode(200)
  @Roles('SEAFARER', 'EMPLOYER', 'ADMIN')
  presignView(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(PresignViewSchema)) body: PresignViewInput,
    @Req() req: Request,
  ) {
    const forwarded = req.headers['x-forwarded-for'];
    const forwardedIp =
      typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : undefined;
    const ipAddress = forwardedIp || req.ip || undefined;
    return this.storageService.presignView(user, body, ipAddress);
  }
}
