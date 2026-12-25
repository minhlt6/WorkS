import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  CreateChatThreadInput,
  CreateChatThreadSchema,
  SendChatMessageInput,
  SendChatMessageSchema,
} from '@crewlink/shared-types';
import { CurrentUser, JwtUserPayload } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';

@Controller('chat')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SEAFARER', 'EMPLOYER')
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Get('threads')
  listThreads(@CurrentUser() user: JwtUserPayload) {
    return this.chatService.listThreads(user);
  }

  @Post('threads')
  @HttpCode(200)
  getOrCreateThread(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(CreateChatThreadSchema)) body: CreateChatThreadInput,
  ) {
    return this.chatService.getOrCreateThread(user, body);
  }

  @Get('threads/:id/messages')
  listMessages(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Query('before') before?: string,
    @Query('limit') limit?: string,
  ) {
    if (before === undefined && limit === undefined) {
      return this.chatService.listMessages(user, id);
    }

    let parsedLimit: number | undefined;
    if (limit !== undefined && limit.trim() !== '') {
      const num = Number(limit);
      if (!Number.isFinite(num) || !Number.isInteger(num) || num < 1) {
        throw new BadRequestException('Tham số limit phải là số nguyên dương');
      }
      parsedLimit = Math.min(num, 100);
    }

    return this.chatService.listMessagesPaginated(user, id, {
      before: before?.trim() || undefined,
      limit: parsedLimit,
    });
  }

  @Post('threads/:id/messages')
  async sendMessage(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(SendChatMessageSchema)) body: SendChatMessageInput,
  ) {
    const message = await this.chatService.sendMessage(user, id, body);
    this.chatGateway.emitNewMessage(id, message);
    return message;
  }

  @Patch('threads/:id/read')
  markThreadRead(
    @CurrentUser() user: JwtUserPayload,
    @Param('id') id: string,
  ) {
    return this.chatService.markThreadRead(user, id);
  }
}
