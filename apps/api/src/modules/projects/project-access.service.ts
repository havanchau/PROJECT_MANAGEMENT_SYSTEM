import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';
import { SystemRole } from '@modules/users/entities/user.entity';

import { ProjectMember, ProjectRole } from './entities/project-member.entity';
import { Project } from './entities/project.entity';

export type EffectiveProjectRole = ProjectRole | 'admin';

@Injectable()
export class ProjectAccessService {
  constructor(
    @InjectRepository(Project)
    private readonly projectsRepository: Repository<Project>,
    @InjectRepository(ProjectMember)
    private readonly projectMembersRepository: Repository<ProjectMember>,
  ) {}

  async ensureProjectExists(projectId: string): Promise<Project> {
    const project = await this.projectsRepository.findOne({ where: { id: projectId } });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return project;
  }

  async getRole(projectId: string, user: JwtPayload): Promise<EffectiveProjectRole> {
    await this.ensureProjectExists(projectId);

    if (user.role === SystemRole.ADMIN) {
      return 'admin';
    }

    const membership = await this.projectMembersRepository.findOne({
      where: { projectId, userId: user.sub },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this project');
    }

    return membership.role;
  }

  async ensureCanManage(projectId: string, user: JwtPayload): Promise<EffectiveProjectRole> {
    const role = await this.getRole(projectId, user);

    if (role === 'admin' || role === ProjectRole.PM) {
      return role;
    }

    throw new ForbiddenException('Only admins and project PMs can manage this resource');
  }

  async ensureCanContribute(projectId: string, user: JwtPayload): Promise<EffectiveProjectRole> {
    const role = await this.getRole(projectId, user);

    if (role === ProjectRole.VIEWER) {
      throw new ForbiddenException('Viewers cannot modify this resource');
    }

    return role;
  }

  async ensureUserIsMember(projectId: string, userId: string): Promise<void> {
    const membership = await this.projectMembersRepository.findOne({
      where: { projectId, userId },
    });

    if (!membership) {
      throw new ForbiddenException('Assignee must be a member of this project');
    }
  }
}
