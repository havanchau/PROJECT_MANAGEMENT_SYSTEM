import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, DataSource, In, Repository } from 'typeorm';

import { PaginatedResult } from '@common/interfaces/paginated-result.interface';
import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';
import { Epic } from '@modules/epics/entities/epic.entity';
import { Label } from '@modules/labels/entities/label.entity';
import { ProjectRole } from '@modules/projects/entities/project-member.entity';
import { EffectiveProjectRole, ProjectAccessService } from '@modules/projects/project-access.service';
import { Sprint } from '@modules/sprints/entities/sprint.entity';
import { User } from '@modules/users/entities/user.entity';

import { CreateTaskDto } from './dto/create-task.dto';
import { QueryTaskDto } from './dto/query-task.dto';
import { TaskResponseDto, TaskUserResponse } from './dto/task-response.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { Task, TaskPriority, TaskStatus } from './entities/task.entity';
import { TaskHistory } from './entities/task-history.entity';
import { TaskHistoryService } from './services/task-history.service';
import { TaskKeyService } from './services/task-key.service';
import { WorkflowService } from './services/workflow.service';

type TaskWithRelations = Task & {
  commentsCount?: number;
  attachmentsCount?: number;
};

@Injectable()
export class TasksService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly projectAccessService: ProjectAccessService,
    private readonly taskKeyService: TaskKeyService,
    private readonly workflowService: WorkflowService,
    private readonly taskHistoryService: TaskHistoryService,
    @InjectRepository(Task)
    private readonly tasksRepository: Repository<Task>,
    @InjectRepository(Label)
    private readonly labelsRepository: Repository<Label>,
    @InjectRepository(Sprint)
    private readonly sprintsRepository: Repository<Sprint>,
    @InjectRepository(Epic)
    private readonly epicsRepository: Repository<Epic>,
    @InjectRepository(TaskHistory)
    private readonly historiesRepository: Repository<TaskHistory>,
  ) {}

  async create(projectId: string, dto: CreateTaskDto, user: JwtPayload): Promise<TaskResponseDto> {
    await this.projectAccessService.ensureCanContribute(projectId, user);
    await this.validateReferences(projectId, dto);

    const task = await this.dataSource.transaction(async (manager) => {
      const key = await this.taskKeyService.generateTaskKey(projectId, manager);
      const labels = dto.labelIds?.length
        ? await manager.getRepository(Label).findBy({ id: In(dto.labelIds), projectId })
        : [];

      const created = manager.getRepository(Task).create({
        projectId,
        key,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        status: dto.status ?? TaskStatus.BACKLOG,
        priority: dto.priority ?? TaskPriority.MEDIUM,
        assigneeId: dto.assigneeId ?? null,
        reporterId: user.sub,
        sprintId: dto.sprintId ?? null,
        epicId: dto.epicId ?? null,
        startDate: dto.startDate ?? null,
        dueDate: dto.dueDate ?? null,
        labels,
      });

      return manager.getRepository(Task).save(created);
    });

    return this.findOne(task.id, user);
  }

  async findByProject(
    projectId: string,
    query: QueryTaskDto,
    user: JwtPayload,
  ): Promise<PaginatedResult<TaskResponseDto>> {
    await this.projectAccessService.getRole(projectId, user);

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const sortColumn = this.resolveSortColumn(query.sortBy);
    const sortOrder = query.sortOrder ?? 'DESC';

    const queryBuilder = this.tasksRepository
      .createQueryBuilder('task')
      .leftJoinAndSelect('task.assignee', 'assignee')
      .leftJoinAndSelect('task.reporter', 'reporter')
      .leftJoinAndSelect('task.labels', 'labels')
      .where('task.projectId = :projectId', { projectId })
      .andWhere('task.deletedAt IS NULL')
      .skip((page - 1) * limit)
      .take(limit)
      .orderBy(sortColumn, sortOrder);

    this.applyTaskFilters(queryBuilder, query);

    const [tasks, total] = await queryBuilder.getManyAndCount();

    return {
      data: tasks.map((task) => this.toResponse(task)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string, user: JwtPayload): Promise<TaskResponseDto> {
    const task = await this.findTaskOrFail(id);
    const role = await this.projectAccessService.getRole(task.projectId, user);
    const [commentsCount, attachmentsCount] = await Promise.all([
      this.dataSource.getRepository('task_comments').count({ where: { taskId: task.id } }),
      this.dataSource.getRepository('task_attachments').count({ where: { taskId: task.id } }),
    ]);

    return this.toResponse({
      ...task,
      commentsCount,
      attachmentsCount,
    } as TaskWithRelations, role);
  }

  async update(id: string, dto: UpdateTaskDto, user: JwtPayload): Promise<TaskResponseDto> {
    const task = await this.findTaskOrFail(id);
    const role = await this.projectAccessService.getRole(task.projectId, user);

    this.ensureCanEditTask(task, role, user);

    if (dto.status !== undefined) {
      this.workflowService.validateTransition(task.status, dto.status, role);
    }

    await this.validateReferences(task.projectId, dto);

    await this.dataSource.transaction(async (manager) => {
      await this.taskHistoryService.logChanges(task, dto, user.sub, manager);

      if (dto.title !== undefined) {
        task.title = dto.title.trim();
      }

      if (dto.description !== undefined) {
        task.description = dto.description?.trim() || null;
      }

      if (dto.status !== undefined) {
        task.status = dto.status;
      }

      if (dto.priority !== undefined) {
        task.priority = dto.priority;
      }

      if ('assigneeId' in dto) {
        task.assigneeId = dto.assigneeId ?? null;
      }

      if ('sprintId' in dto) {
        task.sprintId = dto.sprintId ?? null;
      }

      if ('epicId' in dto) {
        task.epicId = dto.epicId ?? null;
      }

      if ('startDate' in dto) {
        task.startDate = dto.startDate ?? null;
      }

      if ('dueDate' in dto) {
        task.dueDate = dto.dueDate ?? null;
      }

      if (dto.labelIds !== undefined) {
        task.labels = dto.labelIds.length
          ? await manager.getRepository(Label).findBy({ id: In(dto.labelIds), projectId: task.projectId })
          : [];
      }

      await manager.getRepository(Task).save(task);
    });

    return this.findOne(id, user);
  }

  async softDelete(id: string, user: JwtPayload): Promise<{ deletedAt: string }> {
    const task = await this.findTaskOrFail(id);
    const role = await this.projectAccessService.getRole(task.projectId, user);

    if (role !== 'admin' && role !== ProjectRole.PM) {
      throw new ForbiddenException('Only admins and project PMs can delete tasks');
    }

    await this.tasksRepository.softDelete(id);

    return { deletedAt: new Date().toISOString() };
  }

  async listHistory(id: string, query: QueryTaskDto, user: JwtPayload) {
    const task = await this.findTaskOrFail(id);
    await this.projectAccessService.getRole(task.projectId, user);
    return this.taskHistoryService.list(id, query.page ?? 1, query.limit ?? 50);
  }

  async getProjectIdForTask(taskId: string): Promise<string> {
    const task = await this.tasksRepository.findOne({
      where: { id: taskId },
      withDeleted: false,
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return task.projectId;
  }

  private async findTaskOrFail(id: string): Promise<Task> {
    const task = await this.tasksRepository
      .createQueryBuilder('task')
      .leftJoinAndSelect('task.assignee', 'assignee')
      .leftJoinAndSelect('task.reporter', 'reporter')
      .leftJoinAndSelect('task.labels', 'labels')
      .leftJoinAndSelect('task.sprint', 'sprint')
      .leftJoinAndSelect('task.epic', 'epic')
      .where('task.id = :id', { id })
      .andWhere('task.deletedAt IS NULL')
      .getOne();

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return task;
  }

  private applyTaskFilters(
    queryBuilder: ReturnType<Repository<Task>['createQueryBuilder']>,
    query: QueryTaskDto,
  ): void {
    if (query.status) {
      queryBuilder.andWhere('task.status = :status', { status: query.status });
    }

    if (query.priority) {
      queryBuilder.andWhere('task.priority = :priority', { priority: query.priority });
    }

    if (query.assigneeId) {
      queryBuilder.andWhere('task.assigneeId = :assigneeId', { assigneeId: query.assigneeId });
    }

    if (query.sprintId) {
      queryBuilder.andWhere('task.sprintId = :sprintId', { sprintId: query.sprintId });
    }

    if (query.epicId) {
      queryBuilder.andWhere('task.epicId = :epicId', { epicId: query.epicId });
    }

    if (query.labelId) {
      queryBuilder.andWhere('labels.id = :labelId', { labelId: query.labelId });
    }

    if (query.search?.trim()) {
      const search = `%${query.search.trim()}%`;
      queryBuilder.andWhere(
        new Brackets((builder) => {
          builder.where('task.title ILIKE :search', { search }).orWhere('task.key ILIKE :search', {
            search,
          });
        }),
      );
    }
  }

  private resolveSortColumn(sortBy?: QueryTaskDto['sortBy']): string {
    if (sortBy === 'priority') {
      return 'task.priority';
    }

    if (sortBy === 'dueDate') {
      return 'task.dueDate';
    }

    return 'task.createdAt';
  }

  private ensureCanEditTask(task: Task, role: EffectiveProjectRole, user: JwtPayload): void {
    if (role === 'admin' || role === ProjectRole.PM) {
      return;
    }

    if (role === ProjectRole.VIEWER) {
      throw new ForbiddenException('Viewers cannot edit tasks');
    }

    if (task.reporterId === user.sub || task.assigneeId === user.sub) {
      return;
    }

    throw new ForbiddenException('Members can only edit tasks they reported or are assigned to');
  }

  private async validateReferences(
    projectId: string,
    dto: CreateTaskDto | UpdateTaskDto,
  ): Promise<void> {
    if (dto.assigneeId) {
      await this.projectAccessService.ensureUserIsMember(projectId, dto.assigneeId);
    }

    if (dto.sprintId) {
      const sprintExists = await this.sprintsRepository.exists({
        where: { id: dto.sprintId, projectId },
      });

      if (!sprintExists) {
        throw new BadRequestException('Sprint must belong to this project');
      }
    }

    if (dto.epicId) {
      const epicExists = await this.epicsRepository.exists({
        where: { id: dto.epicId, projectId },
      });

      if (!epicExists) {
        throw new BadRequestException('Epic must belong to this project');
      }
    }

    if (dto.labelIds?.length) {
      const uniqueLabelIds = [...new Set(dto.labelIds)];
      const count = await this.labelsRepository.count({
        where: { id: In(uniqueLabelIds), projectId },
      });

      if (count !== uniqueLabelIds.length) {
        throw new BadRequestException('All labels must belong to this project');
      }
    }
  }

  private toResponse(task: TaskWithRelations, role?: EffectiveProjectRole): TaskResponseDto {
    return {
      id: task.id,
      projectId: task.projectId,
      sprintId: task.sprintId,
      epicId: task.epicId,
      key: task.key,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      assignee: task.assignee ? this.toUser(task.assignee) : null,
      reporter: this.toUser(task.reporter),
      labels: (task.labels ?? []).map((label) => ({
        id: label.id,
        name: label.name,
        color: label.color,
      })),
      startDate: task.startDate,
      dueDate: task.dueDate,
      allowedTransitions: role ? this.workflowService.getAllowedTransitions(task.status, role) : undefined,
      commentsCount: task.commentsCount,
      attachmentsCount: task.attachmentsCount,
      createdAt: task.createdAt.toISOString(),
      updatedAt: task.updatedAt.toISOString(),
    };
  }

  private toUser(user: User): TaskUserResponse {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      avatar: user.avatar ?? null,
    };
  }
}
