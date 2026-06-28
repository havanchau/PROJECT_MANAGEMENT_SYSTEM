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

import { CurrentUser } from '@common/decorators/current-user.decorator';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';

import { CreateTaskDto } from './dto/create-task.dto';
import { QueryTaskDto } from './dto/query-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TasksService } from './tasks.service';

@ApiTags('Tasks')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard)
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post('projects/:projectId/tasks')
  async createTask(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateTaskDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Task created successfully',
      data: await this.tasksService.create(projectId, dto, user),
    };
  }

  @Get('projects/:projectId/tasks')
  async listTasks(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Query() query: QueryTaskDto,
    @CurrentUser() user: JwtPayload,
  ) {
    const result = await this.tasksService.findByProject(projectId, query, user);
    return {
      message: 'Tasks fetched successfully',
      data: result.data,
      meta: result.meta,
    };
  }

  @Get('tasks/:id')
  async getTask(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtPayload) {
    return {
      message: 'Task fetched successfully',
      data: await this.tasksService.findOne(id, user),
    };
  }

  @Patch('tasks/:id')
  async updateTask(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTaskDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Task updated successfully',
      data: await this.tasksService.update(id, dto, user),
    };
  }

  @Delete('tasks/:id')
  @HttpCode(HttpStatus.OK)
  async deleteTask(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtPayload) {
    return {
      message: 'Task deleted successfully',
      data: await this.tasksService.softDelete(id, user),
    };
  }

  @Get('tasks/:id/history')
  async listHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: QueryTaskDto,
    @CurrentUser() user: JwtPayload,
  ) {
    const result = await this.tasksService.listHistory(id, query, user);
    return {
      message: 'Task history fetched successfully',
      data: result.data,
      meta: result.meta,
    };
  }
}
