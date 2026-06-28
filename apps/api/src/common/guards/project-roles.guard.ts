import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { PROJECT_ROLES_KEY } from '@common/constants/project-roles.constant';
import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';
import { ProjectMember, ProjectRole } from '@modules/projects/entities/project-member.entity';
import { Project } from '@modules/projects/entities/project.entity';
import { SystemRole } from '@modules/users/entities/user.entity';

@Injectable()
export class ProjectRolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectRepository(Project)
    private readonly projectsRepository: Repository<Project>,
    @InjectRepository(ProjectMember)
    private readonly projectMembersRepository: Repository<ProjectMember>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<ProjectRole[]>(PROJECT_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      params: Record<string, string | undefined>;
      user?: JwtPayload;
      projectMembership?: ProjectMember;
    }>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication is required');
    }

    const projectId = request.params.id ?? request.params.projectId;

    if (!projectId) {
      throw new BadRequestException('Project ID is required');
    }

    const projectExists = await this.projectsRepository.exists({ where: { id: projectId } });

    if (!projectExists) {
      throw new NotFoundException('Project not found');
    }

    if (user.role === SystemRole.ADMIN) {
      return true;
    }

    const membership = await this.projectMembersRepository.findOne({
      where: { projectId, userId: user.sub },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this project');
    }

    request.projectMembership = membership;

    if (requiredRoles.length === 0 || requiredRoles.includes(membership.role)) {
      return true;
    }

    throw new ForbiddenException('Insufficient project permissions');
  }
}
