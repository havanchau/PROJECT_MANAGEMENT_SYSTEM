import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  InviteProjectMemberRequest,
  ProjectDetail,
  ProjectMember as ProjectMemberContract,
  ProjectSummary,
} from '@pms/contracts';
import { Brackets, DataSource, Repository } from 'typeorm';

import { PaginatedResult } from '@common/interfaces/paginated-result.interface';
import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';
import { SystemRole, User } from '@modules/users/entities/user.entity';
import { UsersService } from '@modules/users/users.service';

import { CreateProjectDto } from './dto/create-project.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { QueryProjectDto } from './dto/query-project.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectMember, ProjectRole } from './entities/project-member.entity';
import { Project } from './entities/project.entity';
import { generateProjectKey, isValidProjectKey } from './utils/project-key.util';

@Injectable()
export class ProjectsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly usersService: UsersService,
    @InjectRepository(Project)
    private readonly projectsRepository: Repository<Project>,
    @InjectRepository(ProjectMember)
    private readonly projectMembersRepository: Repository<ProjectMember>,
  ) {}

  async create(dto: CreateProjectDto, user: JwtPayload): Promise<ProjectDetail> {
    const key = dto.key ? await this.ensureCustomKey(dto.key) : await this.generateUniqueKey(dto.name);

    const project = await this.dataSource.transaction(async (manager) => {
      const savedProject = await manager.getRepository(Project).save(
        manager.getRepository(Project).create({
          name: dto.name.trim(),
          key,
          description: dto.description?.trim() || null,
          ownerId: user.sub,
        }),
      );

      await manager.getRepository(ProjectMember).save(
        manager.getRepository(ProjectMember).create({
          projectId: savedProject.id,
          userId: user.sub,
          role: ProjectRole.PM,
        }),
      );

      return savedProject;
    });

    return this.findOne(project.id, user);
  }

  async findAll(
    query: QueryProjectDto,
    user: JwtPayload,
  ): Promise<PaginatedResult<ProjectSummary>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const queryBuilder = this.projectsRepository
      .createQueryBuilder('project')
      .leftJoinAndSelect('project.owner', 'owner')
      .loadRelationCountAndMap('project.memberCount', 'project.members')
      .orderBy('project.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (user.role !== SystemRole.ADMIN) {
      queryBuilder.innerJoin('project.members', 'currentMember', 'currentMember.userId = :userId', {
        userId: user.sub,
      });
    }

    if (query.search?.trim()) {
      const search = `%${query.search.trim()}%`;
      queryBuilder.andWhere(
        new Brackets((builder) => {
          builder
            .where('project.name ILIKE :search', { search })
            .orWhere('project.key ILIKE :search', { search });
        }),
      );
    }

    const [projects, total] = await queryBuilder.getManyAndCount();

    return {
      data: projects.map((project) => this.toProjectSummary(project)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string, user: JwtPayload): Promise<ProjectDetail> {
    const project = await this.findProjectOrFail(id);
    await this.ensureProjectMemberOrAdmin(id, user);

    return this.toProjectDetail(project);
  }

  async update(id: string, dto: UpdateProjectDto, user: JwtPayload): Promise<ProjectDetail> {
    await this.ensureCanManageProject(id, user);
    const project = await this.findProjectOrFail(id);

    if (dto.name !== undefined) {
      project.name = dto.name.trim();
    }

    if (dto.description !== undefined) {
      project.description = dto.description?.trim() || null;
    }

    await this.projectsRepository.save(project);

    return this.findOne(id, user);
  }

  async softDelete(id: string, user: JwtPayload): Promise<{ deletedAt: string }> {
    if (user.role !== SystemRole.ADMIN) {
      throw new ForbiddenException('Only admins can delete projects');
    }

    await this.findProjectOrFail(id);
    await this.projectsRepository.softDelete(id);

    return { deletedAt: new Date().toISOString() };
  }

  async findMembers(id: string, user: JwtPayload): Promise<ProjectMemberContract[]> {
    await this.ensureProjectMemberOrAdmin(id, user);

    const members = await this.projectMembersRepository.find({
      where: { projectId: id },
      relations: { user: true },
      order: { createdAt: 'ASC' },
    });

    return members.map((member) => this.toProjectMember(member));
  }

  async inviteMember(
    id: string,
    dto: InviteMemberDto,
    user: JwtPayload,
  ): Promise<ProjectMemberContract> {
    await this.ensureCanManageMembers(id, user);

    const targetUser = await this.resolveInviteUser(dto);
    const existing = await this.projectMembersRepository.findOne({
      where: { projectId: id, userId: targetUser.id },
    });

    if (existing) {
      throw new ConflictException('User is already a member of this project');
    }

    const member = await this.projectMembersRepository.save(
      this.projectMembersRepository.create({
        projectId: id,
        userId: targetUser.id,
        role: dto.role ?? ProjectRole.MEMBER,
      }),
    );

    return this.toProjectMember({ ...member, user: targetUser });
  }

  async updateMemberRole(
    id: string,
    targetUserId: string,
    dto: UpdateMemberRoleDto,
    user: JwtPayload,
  ): Promise<ProjectMemberContract> {
    await this.ensureCanManageMembers(id, user);
    const project = await this.findProjectOrFail(id);
    const membership = await this.findMembershipOrFail(id, targetUserId);

    if (project.ownerId === targetUserId) {
      throw new BadRequestException('Cannot change project owner role');
    }

    if (user.role !== SystemRole.ADMIN && user.sub === targetUserId) {
      throw new ForbiddenException('Cannot change your own project role');
    }

    membership.role = dto.role;
    const savedMember = await this.projectMembersRepository.save(membership);
    const memberWithUser = await this.findMembershipOrFail(id, targetUserId);

    return this.toProjectMember({ ...savedMember, user: memberWithUser.user });
  }

  async removeMember(
    id: string,
    targetUserId: string,
    user: JwtPayload,
  ): Promise<{ removedUserId: string }> {
    await this.ensureCanManageMembers(id, user);
    const project = await this.findProjectOrFail(id);
    const membership = await this.findMembershipOrFail(id, targetUserId);

    if (project.ownerId === targetUserId) {
      throw new BadRequestException('Cannot remove project owner');
    }

    if (user.role !== SystemRole.ADMIN && user.sub === targetUserId) {
      const pmCount = await this.projectMembersRepository.count({
        where: { projectId: id, role: ProjectRole.PM },
      });

      if (membership.role === ProjectRole.PM && pmCount <= 1) {
        throw new BadRequestException('Cannot remove yourself as the only PM');
      }
    }

    await this.projectMembersRepository.delete({ projectId: id, userId: targetUserId });

    return { removedUserId: targetUserId };
  }

  private async ensureCustomKey(key: string): Promise<string> {
    if (!isValidProjectKey(key)) {
      throw new BadRequestException('Key must be 2-10 uppercase letters/numbers');
    }

    const existing = await this.projectsRepository.findOne({ where: { key } });

    if (existing) {
      throw new ConflictException(`Project key "${key}" already exists`);
    }

    return key;
  }

  private async generateUniqueKey(name: string): Promise<string> {
    const baseKey = generateProjectKey(name);
    let key = baseKey;

    for (let counter = 0; counter <= 99; counter += 1) {
      const existing = await this.projectsRepository.findOne({ where: { key } });

      if (!existing) {
        return key;
      }

      const suffix = String(counter + 1);
      key = `${baseKey.substring(0, 10 - suffix.length)}${suffix}`;
    }

    throw new ConflictException('Unable to generate unique project key');
  }

  private async findProjectOrFail(id: string): Promise<Project & { memberCount?: number }> {
    const project = await this.projectsRepository
      .createQueryBuilder('project')
      .leftJoinAndSelect('project.owner', 'owner')
      .loadRelationCountAndMap('project.memberCount', 'project.members')
      .where('project.id = :id', { id })
      .getOne();

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return project as Project & { memberCount?: number };
  }

  private async ensureProjectMemberOrAdmin(projectId: string, user: JwtPayload): Promise<void> {
    if (user.role === SystemRole.ADMIN) {
      return;
    }

    const membership = await this.projectMembersRepository.findOne({
      where: { projectId, userId: user.sub },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this project');
    }
  }

  private async ensureCanManageProject(projectId: string, user: JwtPayload): Promise<void> {
    if (user.role === SystemRole.ADMIN) {
      await this.findProjectOrFail(projectId);
      return;
    }

    const membership = await this.projectMembersRepository.findOne({
      where: { projectId, userId: user.sub },
    });

    if (!membership) {
      await this.findProjectOrFail(projectId);
      throw new ForbiddenException('You are not a member of this project');
    }

    if (membership.role !== ProjectRole.PM) {
      throw new ForbiddenException('Only project PMs can update this project');
    }
  }

  private async ensureCanManageMembers(projectId: string, user: JwtPayload): Promise<void> {
    await this.ensureCanManageProject(projectId, user);
  }

  private async findMembershipOrFail(
    projectId: string,
    userId: string,
  ): Promise<ProjectMember & { user: User }> {
    const membership = await this.projectMembersRepository.findOne({
      where: { projectId, userId },
      relations: { user: true },
    });

    if (!membership) {
      throw new NotFoundException('Member not found');
    }

    return membership as ProjectMember & { user: User };
  }

  private async resolveInviteUser(dto: InviteProjectMemberRequest): Promise<User> {
    const user = dto.userId
      ? await this.usersService.findById(dto.userId)
      : await this.usersService.findByEmail(dto.email ?? '');

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  private toProjectSummary(project: Project & { memberCount?: number }): ProjectSummary {
    return {
      id: project.id,
      name: project.name,
      key: project.key,
      description: project.description,
      owner: this.toProjectOwner(project.owner),
      memberCount: project.memberCount ?? 0,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
    };
  }

  private toProjectDetail(project: Project & { memberCount?: number }): ProjectDetail {
    return {
      ...this.toProjectSummary(project),
      deletedAt: project.deletedAt?.toISOString() ?? null,
    };
  }

  private toProjectMember(member: ProjectMember & { user: User }): ProjectMemberContract {
    return {
      id: member.id,
      role: member.role as ProjectMemberContract['role'],
      createdAt: member.createdAt.toISOString(),
      user: this.toProjectOwner(member.user),
    };
  }

  private toProjectOwner(user: User) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      avatar: user.avatar ?? null,
    };
  }
}
