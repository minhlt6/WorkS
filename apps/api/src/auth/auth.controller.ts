import { Body, Controller, Delete, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ChangePasswordInput,
  ChangePasswordSchema,
  LoginInput,
  LoginSchema,
  RefreshTokenInput,
  RefreshTokenSchema,
  RegisterInput,
  RegisterSchema,
  RequestOtpInput,
  RequestOtpSchema,
  ResetPasswordInput,
  ResetPasswordSchema,
  VerifyOtpInput,
  VerifyOtpSchema,
} from '@crewlink/shared-types';
import { CurrentUser, JwtUserPayload } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AuthService } from './auth.service';
import { OptionalJwtAuthGuard } from './optional-jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body(new ZodValidationPipe(RegisterSchema)) body: RegisterInput) {
    return this.authService.register(body);
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  login(@Body(new ZodValidationPipe(LoginSchema)) body: LoginInput) {
    return this.authService.login(body);
  }

  @Post('refresh')
  @HttpCode(200)
  refresh(@Body(new ZodValidationPipe(RefreshTokenSchema)) body: RefreshTokenInput) {
    return this.authService.refresh(body);
  }

  @Post('otp/request')
  @HttpCode(200)
  @UseGuards(OptionalJwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  requestOtp(
    @Body(new ZodValidationPipe(RequestOtpSchema)) body: RequestOtpInput,
    @CurrentUser() user?: JwtUserPayload,
  ) {
    return this.authService.requestOtp(body, user);
  }

  @Post('otp/verify')
  @HttpCode(200)
  @UseGuards(OptionalJwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  verifyOtp(
    @Body(new ZodValidationPipe(VerifyOtpSchema)) body: VerifyOtpInput,
    @CurrentUser() user?: JwtUserPayload,
  ) {
    return this.authService.verifyOtp(body, user);
  }

  @Post('reset-password')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  resetPassword(@Body(new ZodValidationPipe(ResetPasswordSchema)) body: ResetPasswordInput) {
    return this.authService.resetPassword(body);
  }

  @Post('change-password')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  changePassword(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(ChangePasswordSchema)) body: ChangePasswordInput,
  ) {
    return this.authService.changePassword(user.sub, body);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: JwtUserPayload) {
    return this.authService.getProfile(user.sub);
  }

  @Post('logout')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  logout(@CurrentUser() user: JwtUserPayload) {
    return this.authService.logoutAllUserDevices(user.sub);
  }

  @Delete('account')
  @UseGuards(JwtAuthGuard)
  deleteAccount(@CurrentUser() user: JwtUserPayload) {
    return this.authService.requestAccountDeletion(user.sub);
  }
}
