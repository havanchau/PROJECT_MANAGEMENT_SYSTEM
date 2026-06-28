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
import { ProjectRoles } from '@common/decorators/project-roles.decorator';
import { ProjectRolesGuard } from '@common/guards/project-roles.guard';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';

import { CreateProjectDto } from './dto/create-project.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { QueryProjectDto } from './dto/query-project.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectRole } from './entities/project-member.entity';
import { ProjectsService } from './projects.service';

@ApiTags('Projects')
@ApiBearerAuth('access-token')
@Controller('projects')
@UseGuards(JwtAuthGuard)
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  async createProject(@Body() dto: CreateProjectDto, @CurrentUser() user: JwtPayload) {
    return {
      message: 'Project created successfully',
      data: await this.projectsService.create(dto, user),
    };
  }

  @Get()
  async listProjects(@Query() query: QueryProjectDto, @CurrentUser() user: JwtPayload) {
    const result = await this.projectsService.findAll(query, user);

    return {
      message: 'Projects fetched successfully',
      data: result.data,
      meta: result.meta,
    };
  }

  @Get(':id')
  async getProject(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Project fetched successfully',
      data: await this.projectsService.findOne(id, user),
    };
  }

  @Patch(':id')
  @UseGuards(ProjectRolesGuard)
  @ProjectRoles(ProjectRole.PM)
  async updateProject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Project updated successfully',
      data: await this.projectsService.update(id, dto, user),
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async deleteProject(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Project deleted successfully',
      data: await this.projectsService.softDelete(id, user),
    };
  }

  @Get(':id/members')
  async listMembers(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Project members fetched successfully',
      data: await this.projectsService.findMembers(id, user),
    };
  }

  @Post(':id/members')
  @UseGuards(ProjectRolesGuard)
  @ProjectRoles(ProjectRole.PM)
  async inviteMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InviteMemberDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Project member invited successfully',
      data: await this.projectsService.inviteMember(id, dto, user),
    };
  }

  @Patch(':id/members/:userId')
  @UseGuards(ProjectRolesGuard)
  @ProjectRoles(ProjectRole.PM)
  async updateMemberRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: UpdateMemberRoleDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Project member role updated successfully',
      data: await this.projectsService.updateMemberRole(id, userId, dto, user),
    };
  }

  @Delete(':id/members/:userId')
  @UseGuards(ProjectRolesGuard)
  @ProjectRoles(ProjectRole.PM)
  @HttpCode(HttpStatus.OK)
  async removeMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Project member removed successfully',
      data: await this.projectsService.removeMember(id, userId, user),
    };
  }
}
