import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { RegisterPushTokenInput, RegisterPushTokenSchema } from '@crewlink/shared-types';
import { CurrentUser, JwtUserPayload } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  listNotifications(
    @CurrentUser() user: JwtUserPayload,
    @Query('unreadOnly') unreadOnly?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedLimit = limit ? Number(limit) : undefined;
    return this.notificationsService.listNotifications(user.sub, {
      unreadOnly: unreadOnly === 'true',
      limit: parsedLimit && Number.isFinite(parsedLimit) ? parsedLimit : undefined,
    });
  }

  @Patch(':id/read')
  markAsRead(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
  ) {
    return this.notificationsService.markAsRead(user.sub, id);
  }

  @Post('read-all')
  @HttpCode(200)
  markAllAsRead(@CurrentUser() user: JwtUserPayload) {
    return this.notificationsService.markAllAsRead(user.sub);
  }

  @Post('push-token')
  @HttpCode(200)
  registerPushToken(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(RegisterPushTokenSchema)) body: RegisterPushTokenInput,
  ) {
    return this.notificationsService.registerPushToken(user.sub, body);
  }

  @Delete('push-token')
  removePushToken(
    @CurrentUser() user: JwtUserPayload,
    @Query('token') token?: string,
    @Body() body?: { expoPushToken?: string },
  ) {
    return this.notificationsService.removePushToken(
      user.sub,
      token ?? body?.expoPushToken,
    );
  }
}
