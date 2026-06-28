import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '@common/decorators/current-user.decorator';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';

import { AttachmentsService } from './attachments.service';
import { ConfirmAttachmentDto } from './dto/confirm-attachment.dto';
import { PresignAttachmentDto } from './dto/presign-attachment.dto';

@ApiTags('Attachments')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard)
export class AttachmentsController {
  constructor(private readonly attachmentsService: AttachmentsService) {}

  @Post('tasks/:taskId/attachments/presign')
  async presign(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: PresignAttachmentDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Attachment upload URL generated successfully',
      data: await this.attachmentsService.presign(taskId, dto, user),
    };
  }

  @Post('tasks/:taskId/attachments')
  async confirm(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: ConfirmAttachmentDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Attachment confirmed successfully',
      data: await this.attachmentsService.confirm(taskId, dto, user),
    };
  }

  @Get('tasks/:taskId/attachments')
  async list(@Param('taskId', ParseUUIDPipe) taskId: string, @CurrentUser() user: JwtPayload) {
    return {
      message: 'Attachments fetched successfully',
      data: await this.attachmentsService.list(taskId, user),
    };
  }

  @Delete('attachments/:id')
  @HttpCode(HttpStatus.OK)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtPayload) {
    return {
      message: 'Attachment deleted successfully',
      data: await this.attachmentsService.remove(id, user),
    };
  }
}
