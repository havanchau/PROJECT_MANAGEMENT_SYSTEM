import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { PaginationDto } from '@common/dto/pagination.dto';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';

import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';

@ApiTags('Comments')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard)
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Post('tasks/:taskId/comments')
  async create(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Comment created successfully',
      data: await this.commentsService.create(taskId, dto, user),
    };
  }

  @Get('tasks/:taskId/comments')
  async list(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Query() query: PaginationDto,
    @CurrentUser() user: JwtPayload,
  ) {
    const result = await this.commentsService.list(taskId, query.page, query.limit, user);
    return {
      message: 'Comments fetched successfully',
      data: result.data,
      meta: result.meta,
    };
  }

  @Patch('comments/:id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCommentDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Comment updated successfully',
      data: await this.commentsService.update(id, dto, user),
    };
  }

  @Delete('comments/:id')
  @HttpCode(HttpStatus.OK)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtPayload) {
    return {
      message: 'Comment deleted successfully',
      data: await this.commentsService.remove(id, user),
    };
  }
}
