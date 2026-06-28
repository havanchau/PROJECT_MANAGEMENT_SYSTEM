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

import { CreateLabelDto } from './dto/create-label.dto';
import { UpdateLabelDto } from './dto/update-label.dto';
import { LabelsService } from './labels.service';

@ApiTags('Labels')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard)
export class LabelsController {
  constructor(private readonly labelsService: LabelsService) {}

  @Post('projects/:projectId/labels')
  async create(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateLabelDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Label created successfully',
      data: await this.labelsService.create(projectId, dto, user),
    };
  }

  @Get('projects/:projectId/labels')
  async list(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Labels fetched successfully',
      data: await this.labelsService.findByProject(projectId, user),
    };
  }

  @Patch('labels/:id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLabelDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Label updated successfully',
      data: await this.labelsService.update(id, dto, user),
    };
  }

  @Delete('labels/:id')
  @HttpCode(HttpStatus.OK)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtPayload) {
    return {
      message: 'Label deleted successfully',
      data: await this.labelsService.remove(id, user),
    };
  }
}
