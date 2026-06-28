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
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '@common/decorators/current-user.decorator';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';

import { CreateEpicDto } from './dto/create-epic.dto';
import { UpdateEpicDto } from './dto/update-epic.dto';
import { EpicsService } from './epics.service';

@ApiTags('Epics')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard)
export class EpicsController {
  constructor(private readonly epicsService: EpicsService) {}

  @Post('projects/:projectId/epics')
  async create(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateEpicDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Epic created successfully',
      data: await this.epicsService.create(projectId, dto, user),
    };
  }

  @Get('projects/:projectId/epics')
  async list(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Epics fetched successfully',
      data: await this.epicsService.findByProject(projectId, user),
    };
  }

  @Patch('epics/:id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEpicDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Epic updated successfully',
      data: await this.epicsService.update(id, dto, user),
    };
  }

  @Delete('epics/:id')
  @HttpCode(HttpStatus.OK)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtPayload) {
    return {
      message: 'Epic deleted successfully',
      data: await this.epicsService.remove(id, user),
    };
  }
}
