import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '@common/decorators/current-user.decorator';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';

import { CompleteSprintDto } from './dto/complete-sprint.dto';
import { CreateSprintDto } from './dto/create-sprint.dto';
import { UpdateSprintDto } from './dto/update-sprint.dto';
import { SprintsService } from './sprints.service';

@ApiTags('Sprints')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard)
export class SprintsController {
  constructor(private readonly sprintsService: SprintsService) {}

  @Post('projects/:projectId/sprints')
  async create(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateSprintDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Sprint created successfully',
      data: await this.sprintsService.create(projectId, dto, user),
    };
  }

  @Get('projects/:projectId/sprints')
  async list(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Sprints fetched successfully',
      data: await this.sprintsService.findByProject(projectId, user),
    };
  }

  @Patch('sprints/:id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSprintDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Sprint updated successfully',
      data: await this.sprintsService.update(id, dto, user),
    };
  }

  @Post('sprints/:id/start')
  async start(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtPayload) {
    return {
      message: 'Sprint started successfully',
      data: await this.sprintsService.start(id, user),
    };
  }

  @Post('sprints/:id/complete')
  async complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteSprintDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Sprint completed successfully',
      data: await this.sprintsService.complete(id, dto, user),
    };
  }
}
