import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import {
  CreateMlcReportInput,
  CreateMlcReportSchema,
  CreateReviewInput,
  CreateReviewSchema,
  EndorseSeaServiceInput,
  EndorseSeaServiceSchema,
} from '@crewlink/shared-types';
import { CurrentUser, JwtUserPayload } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { ReviewsService } from './reviews.service';

@Controller()
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post('applications/:id/reviews')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER', 'EMPLOYER')
  createReview(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(CreateReviewSchema)) body: CreateReviewInput,
  ) {
    return this.reviewsService.createReview(user, id, body);
  }

  @Get('applications/:id/reviews')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER', 'EMPLOYER', 'ADMIN')
  getApplicationReviews(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
  ) {
    return this.reviewsService.getApplicationReviews(user, id);
  }

  @Get('companies/:id/reviews')
  getCompanyReviews(@Param('id') id: string) {
    return this.reviewsService.getCompanyReviews(id);
  }

  @Get('talents/:id/reviews')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER', 'ADMIN', 'SEAFARER')
  getTalentReviews(@Param('id') id: string) {
    return this.reviewsService.getTalentReviews(id);
  }

  @Post('employer/sea-services/:id/endorse')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  endorseSeaService(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(EndorseSeaServiceSchema)) body: EndorseSeaServiceInput,
  ) {
    return this.reviewsService.endorseSeaService(user, id, body);
  }

  @Post('reports')
  @UseGuards(JwtAuthGuard)
  createReport(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(CreateMlcReportSchema)) body: CreateMlcReportInput,
  ) {
    return this.reviewsService.createMlcReport(user, body);
  }
}
