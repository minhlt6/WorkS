import {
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
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import {
  ApplyToJobSchema,
  CompanyProfileUpdateSchema,
  ConfirmInterviewSchema,
  CreateFleetVesselSchema,
  CreateInterviewSchema,
  CreateJobInvitationSchema,
  CreateOfferSchema,
  InviteCompanyMemberSchema,
  PublishJobWizardSchema,
  RespondInvitationSchema,
  RespondOfferSchema,
  SaveSeafarerCvSchema,
  UpdateApplicationSchema,
  UpdateApplicationStageSchema,
  UpdateCompanyMemberSchema,
  UpdateFleetVesselSchema,
  UpdateJobPostSchema,
  UpdateJobStatusSchema,
  UpdateSeafarerProfileSchema,
  UpsertTalentProfileSchema,
} from '@crewlink/shared-types';
import type {
  ApplyToJobInput,
  CompanyProfileUpdateInput,
  ConfirmInterviewInput,
  CreateFleetVesselInput,
  CreateInterviewInput,
  CreateJobInvitationInput,
  CreateOfferInput,
  InviteCompanyMemberInput,
  PublishJobWizardInput,
  RespondInvitationInput,
  RespondOfferInput,
  SaveSeafarerCvInput,
  UpdateApplicationInput,
  UpdateApplicationStageInput,
  UpdateCompanyMemberInput,
  UpdateFleetVesselInput,
  UpdateJobPostInput,
  UpdateJobStatusInput,
  UpdateSeafarerProfileInput,
  UpsertTalentProfileInput,
} from '@crewlink/shared-types';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard';
import { CurrentUser, JwtUserPayload } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { MarketplaceService } from './marketplace.service';

@Controller()
export class MarketplaceController {
  constructor(private readonly marketplace: MarketplaceService) {}

  // =========================================================================
  // 1. Public & Guest Job Search
  // =========================================================================

  @Get('jobs')
  searchJobs(
    @Query('q') q?: string,
    @Query('department') department?: string,
    @Query('rankCode') rankCode?: string,
    @Query('vesselTypeCode') vesselTypeCode?: string,
    @Query('routeScope') routeScope?: string,
    @Query('workRegion') workRegion?: string,
    @Query('workCountry') workCountry?: string,
    @Query('joiningPortCode') joiningPortCode?: string,
    @Query('locationQuery') locationQuery?: string,
    @Query('crewNationalityMode') crewNationalityMode?: string,
    @Query('urgentOnly') urgentOnly?: string,
    @Query('acceptsNewOnly') acceptsNewOnly?: string,
    @Query('acceptsCadetOnly') acceptsCadetOnly?: string,
    @Query('acceptsFirstInRankOnly') acceptsFirstInRankOnly?: string,
    @Query('dwtBand') dwtBand?: string,
    @Query('sortBy') sortBy?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('ids') ids?: string | string[],
  ) {
    const parsedPage = page ? Number(page) : undefined;
    const parsedLimit = limit ? Number(limit) : undefined;
    const rawIds = Array.isArray(ids) ? ids.join(',') : ids;
    const parsedIds = rawIds
      ? rawIds
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : undefined;

    return this.marketplace.searchJobs({
      q,
      department,
      rankCode,
      vesselTypeCode,
      routeScope,
      workRegion,
      workCountry,
      joiningPortCode,
      locationQuery,
      crewNationalityMode,
      urgentOnly: urgentOnly === 'true',
      acceptsNewOnly: acceptsNewOnly === 'true',
      acceptsCadetOnly: acceptsCadetOnly === 'true',
      acceptsFirstInRankOnly: acceptsFirstInRankOnly === 'true',
      dwtBand,
      sortBy,
      page: parsedPage && Number.isFinite(parsedPage) ? parsedPage : undefined,
      limit: parsedLimit && Number.isFinite(parsedLimit) ? parsedLimit : undefined,
      ids: parsedIds,
    });
  }

  @Get('jobs/:id')
  @UseGuards(OptionalJwtAuthGuard)
  getJobDetail(
    @Param('id') id: string,
    @CurrentUser() user?: JwtUserPayload,
    @Req() req?: Request,
  ) {
    return this.marketplace.getJobDetail(id, user, {
      viewerUserId: user?.sub ?? null,
      ipAddress: req?.ip ?? null,
    });
  }

  @Get('companies/:id')
  @UseGuards(OptionalJwtAuthGuard)
  getPublicCompany(@Param('id') id: string, @CurrentUser() user?: JwtUserPayload) {
    return this.marketplace.getPublicCompanyProfile(id, user);
  }

  // =========================================================================
  // 2. Employer Jobs, Company Profile/KYC, Fleet, Members & Quota
  // =========================================================================

  @Post('jobs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  publishJob(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(PublishJobWizardSchema)) body: PublishJobWizardInput,
  ) {
    return this.marketplace.publishJob(user, body);
  }

  @Get('employer/company')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  getEmployerCompany(@CurrentUser() user: JwtUserPayload) {
    return this.marketplace.getEmployerCompany(user);
  }

  @Put('employer/company')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  updateEmployerCompany(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(CompanyProfileUpdateSchema)) body: CompanyProfileUpdateInput,
  ) {
    return this.marketplace.updateEmployerCompany(user, body);
  }

  @Get('employer/jobs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  listEmployerJobs(@CurrentUser() user: JwtUserPayload) {
    return this.marketplace.listEmployerJobs(user);
  }

  @Patch('employer/jobs/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  updateEmployerJob(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateJobPostSchema)) body: UpdateJobPostInput,
  ) {
    return this.marketplace.updateEmployerJob(user, id, body);
  }

  @Patch('employer/jobs/:id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  updateEmployerJobStatus(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateJobStatusSchema)) body: UpdateJobStatusInput,
  ) {
    return this.marketplace.updateEmployerJobStatus(user, id, body);
  }

  @Post('employer/jobs/:id/confirm-hiring')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  confirmEmployerJobHiring(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
  ) {
    return this.marketplace.confirmEmployerJobHiring(user, id);
  }

  @Post('employer/jobs/:id/duplicate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  duplicateEmployerJob(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
  ) {
    return this.marketplace.duplicateEmployerJob(user, id);
  }

  @Get('employer/fleet')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  listFleet(
    @CurrentUser() user: JwtUserPayload,
    @Query('companyId') companyId?: string,
  ) {
    return this.marketplace.listFleet(user, companyId);
  }

  @Post('employer/fleet')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  addFleetVessel(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(CreateFleetVesselSchema)) body: CreateFleetVesselInput,
  ) {
    return this.marketplace.addFleetVessel(user, body);
  }

  @Patch('employer/fleet/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  updateFleetVessel(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateFleetVesselSchema)) body: UpdateFleetVesselInput,
  ) {
    return this.marketplace.updateFleetVessel(user, id, body);
  }

  @Delete('employer/fleet/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  deleteFleetVessel(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
  ) {
    return this.marketplace.deleteFleetVessel(user, id);
  }

  @Get('employer/members')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  listCompanyMembers(@CurrentUser() user: JwtUserPayload) {
    return this.marketplace.listCompanyMembers(user);
  }

  @Post('employer/members/invite')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  inviteCompanyMember(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(InviteCompanyMemberSchema)) body: InviteCompanyMemberInput,
  ) {
    return this.marketplace.inviteCompanyMember(user, body);
  }

  @Patch('employer/members/:memberId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  updateCompanyMemberRole(
    @CurrentUser() user: JwtUserPayload,
    @Param('memberId') memberId: string,
    @Body(new ZodValidationPipe(UpdateCompanyMemberSchema)) body: UpdateCompanyMemberInput,
  ) {
    return this.marketplace.updateCompanyMemberRole(user, memberId, body.memberRole);
  }

  @Delete('employer/members/:memberId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  removeCompanyMember(
    @CurrentUser() user: JwtUserPayload,
    @Param('memberId') memberId: string,
  ) {
    return this.marketplace.removeCompanyMember(user, memberId);
  }

  @Get('employer/quota')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  getEmployerQuota(@CurrentUser() user: JwtUserPayload) {
    return this.marketplace.getEmployerQuota(user);
  }

  @Get('employer/analytics')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  getEmployerAnalytics(@CurrentUser() user: JwtUserPayload) {
    return this.marketplace.getEmployerAnalytics(user);
  }

  @Get('admin/analytics')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  getAdminAnalytics() {
    return this.marketplace.getPlatformAnalytics();
  }

  // =========================================================================
  // 3. Applications, Interviews & Offers
  // =========================================================================

  @Post('jobs/:id/apply')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  applyToJob(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(ApplyToJobSchema)) body: ApplyToJobInput,
  ) {
    return this.marketplace.applyToJob(user, id, body);
  }

  @Get('applications')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER', 'EMPLOYER')
  listApplications(
    @CurrentUser() user: JwtUserPayload,
    @Query('jobId') jobId?: string,
  ) {
    return this.marketplace.listApplications(user, { jobId });
  }

  @Get('applications/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER', 'EMPLOYER')
  getApplicationDetail(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
  ) {
    return this.marketplace.getApplicationDetail(user, id);
  }

  @Put('applications/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER')
  updateApplication(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateApplicationSchema)) body: UpdateApplicationInput,
  ) {
    return this.marketplace.updateApplication(user, id, body);
  }

  @Post('applications/:id/withdraw')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER')
  withdrawApplication(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
  ) {
    return this.marketplace.withdrawApplication(user, id);
  }

  @Patch('applications/:id/stage')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  updateApplicationStage(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateApplicationStageSchema)) body: UpdateApplicationStageInput,
  ) {
    return this.marketplace.updateApplicationStage(user, id, body.stage);
  }

  @Post('applications/:id/interview')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  scheduleInterview(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(CreateInterviewSchema)) body: CreateInterviewInput,
  ) {
    return this.marketplace.scheduleInterview(user, id, body);
  }

  @Patch('interviews/:id/confirm')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER')
  confirmInterview(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(ConfirmInterviewSchema)) body: ConfirmInterviewInput,
  ) {
    return this.marketplace.confirmInterview(user, id, body);
  }

  @Post('applications/:id/offer')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  createOffer(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(CreateOfferSchema)) body: CreateOfferInput,
  ) {
    return this.marketplace.createOffer(user, id, body);
  }

  @Patch('offers/:id/respond')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER')
  respondToOffer(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(RespondOfferSchema)) body: RespondOfferInput,
  ) {
    return this.marketplace.respondToOffer(user, id, body);
  }

  // =========================================================================
  // 4. Seafarer Basic Profile & CV Management
  // =========================================================================

  @Get('seafarer/profile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER')
  getSeafarerProfile(
    @CurrentUser() user: JwtUserPayload,
    @Query('email') email?: string,
  ) {
    return this.marketplace.getSeafarerBasicProfile(user, email);
  }

  @Put('seafarer/profile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER')
  updateSeafarerProfile(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(UpdateSeafarerProfileSchema)) body: UpdateSeafarerProfileInput,
  ) {
    return this.marketplace.upsertSeafarerBasicProfile(user, body);
  }

  @Get('seafarer/cvs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER')
  listSeafarerCvs(
    @CurrentUser() user: JwtUserPayload,
    @Query('email') email?: string,
  ) {
    return this.marketplace.listSeafarerCvs(user, email);
  }

  @Post('seafarer/cvs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER')
  createOrSaveSeafarerCv(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(SaveSeafarerCvSchema)) body: SaveSeafarerCvInput,
  ) {
    return this.marketplace.saveSeafarerCv(user, body);
  }

  @Put('seafarer/cvs/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER')
  updateSeafarerCv(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(SaveSeafarerCvSchema)) body: SaveSeafarerCvInput,
  ) {
    return this.marketplace.saveSeafarerCv(user, body, id);
  }

  @Delete('seafarer/cvs/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER')
  deleteSeafarerCv(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Query('email') email?: string,
  ) {
    return this.marketplace.deleteSeafarerCv(user, id, email);
  }

  // =========================================================================
  // 5. Talents Pool, Job Invitations & CV Unlock
  // =========================================================================

  @Get('talents')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER', 'ADMIN')
  listTalents(
    @CurrentUser() user: JwtUserPayload,
    @Query('department') department?: string,
    @Query('rankCode') rankCode?: string,
    @Query('q') q?: string,
    @Query('country') country?: string,
  ) {
    return this.marketplace.listTalents(user, { department, rankCode, q, country });
  }

  @Post('talents')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER')
  upsertTalentProfile(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(UpsertTalentProfileSchema)) body: UpsertTalentProfileInput,
  ) {
    return this.marketplace.upsertTalentProfile(user, body);
  }

  @Post('talents/:id/invite')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  inviteTalent(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(CreateJobInvitationSchema)) body: CreateJobInvitationInput,
  ) {
    return this.marketplace.inviteTalentToJob(user, id, body);
  }

  @Post('talents/:id/unlock')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  unlockTalent(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
  ) {
    return this.marketplace.unlockTalentProfile(user, id);
  }

  @Get('seafarer/invitations')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER')
  listSeafarerInvitations(@CurrentUser() user: JwtUserPayload) {
    return this.marketplace.listSeafarerInvitations(user);
  }

  @Post('invitations/:id/respond')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SEAFARER')
  respondToInvitation(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(RespondInvitationSchema)) body: RespondInvitationInput,
  ) {
    return this.marketplace.respondToInvitation(user, id, body);
  }
}
