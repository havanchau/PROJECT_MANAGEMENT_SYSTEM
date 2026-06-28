import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';

import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';
import { ProjectAccessService } from '@modules/projects/project-access.service';
import { Task, TaskStatus } from '@modules/tasks/entities/task.entity';

import { CompleteSprintDto } from './dto/complete-sprint.dto';
import { CreateSprintDto } from './dto/create-sprint.dto';
import { UpdateSprintDto } from './dto/update-sprint.dto';
import { Sprint, SprintStatus } from './entities/sprint.entity';

const statusOrder: Record<SprintStatus, number> = {
  [SprintStatus.ACTIVE]: 0,
  [SprintStatus.PLANNING]: 1,
  [SprintStatus.COMPLETED]: 2,
};

@Injectable()
export class SprintsService {
  constructor(
    private readonly projectAccessService: ProjectAccessService,
    @InjectRepository(Sprint)
    private readonly sprintsRepository: Repository<Sprint>,
    @InjectRepository(Task)
    private readonly tasksRepository: Repository<Task>,
  ) {}

  async create(projectId: string, dto: CreateSprintDto, user: JwtPayload) {
    await this.projectAccessService.ensureCanManage(projectId, user);
    this.validateDateRange(dto.startDate, dto.endDate);

    const sprint = await this.sprintsRepository.save(
      this.sprintsRepository.create({
        projectId,
        name: dto.name.trim(),
        goal: dto.goal?.trim() || null,
        startDate: dto.startDate,
        endDate: dto.endDate,
        status: SprintStatus.PLANNING,
      }),
    );

    return this.toResponse(sprint, 0, 0);
  }

  async findByProject(projectId: string, user: JwtPayload) {
    await this.projectAccessService.getRole(projectId, user);

    const sprints = await this.sprintsRepository.find({ where: { projectId } });
    const responses = await Promise.all(sprints.map((sprint) => this.withCounts(sprint)));

    return responses.sort((a, b) => {
      const statusDiff = statusOrder[a.status] - statusOrder[b.status];
      if (statusDiff !== 0) {
        return statusDiff;
      }
      return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
    });
  }

  async update(id: string, dto: UpdateSprintDto, user: JwtPayload) {
    const sprint = await this.findSprintOrFail(id);
    await this.projectAccessService.ensureCanManage(sprint.projectId, user);

    const nextStartDate = dto.startDate ?? sprint.startDate;
    const nextEndDate = dto.endDate ?? sprint.endDate;

    if (dto.startDate !== undefined || dto.endDate !== undefined) {
      if (sprint.status !== SprintStatus.PLANNING) {
        throw new BadRequestException('Only planning sprints can have dates changed');
      }

      this.validateDateRange(nextStartDate, nextEndDate);
      sprint.startDate = nextStartDate;
      sprint.endDate = nextEndDate;
    }

    if (dto.name !== undefined) {
      sprint.name = dto.name.trim();
    }

    if (dto.goal !== undefined) {
      sprint.goal = dto.goal?.trim() || null;
    }

    return this.withCounts(await this.sprintsRepository.save(sprint));
  }

  async start(id: string, user: JwtPayload) {
    const sprint = await this.findSprintOrFail(id);
    await this.projectAccessService.ensureCanManage(sprint.projectId, user);

    if (sprint.status !== SprintStatus.PLANNING) {
      throw new BadRequestException('Only planning sprints can be started');
    }

    const activeSprint = await this.sprintsRepository.findOne({
      where: { projectId: sprint.projectId, status: SprintStatus.ACTIVE },
    });

    if (activeSprint) {
      throw new BadRequestException(`Sprint "${activeSprint.name}" is already active`);
    }

    const taskCount = await this.tasksRepository.count({ where: { sprintId: id } });
    if (taskCount === 0) {
      throw new BadRequestException('Sprint must have at least one task to start');
    }

    sprint.status = SprintStatus.ACTIVE;
    return this.withCounts(await this.sprintsRepository.save(sprint));
  }

  async complete(id: string, dto: CompleteSprintDto, user: JwtPayload) {
    const sprint = await this.findSprintOrFail(id);
    await this.projectAccessService.ensureCanManage(sprint.projectId, user);

    if (sprint.status !== SprintStatus.ACTIVE) {
      throw new BadRequestException('Only active sprints can be completed');
    }

    const [completedTasks, incompleteTasks] = await Promise.all([
      this.tasksRepository.count({ where: { sprintId: id, status: TaskStatus.DONE } }),
      this.tasksRepository.count({ where: { sprintId: id, status: Not(TaskStatus.DONE) } }),
    ]);

    let movedTo = 'Backlog';
    if (dto.moveIncompleteTo === 'backlog') {
      await this.tasksRepository.update({ sprintId: id, status: Not(TaskStatus.DONE) }, { sprintId: null });
    } else {
      if (!dto.targetSprintId) {
        throw new BadRequestException('targetSprintId is required when moving incomplete tasks to a sprint');
      }

      const targetSprint = await this.sprintsRepository.findOne({
        where: { id: dto.targetSprintId, projectId: sprint.projectId, status: SprintStatus.PLANNING },
      });

      if (!targetSprint) {
        throw new BadRequestException('Target sprint must be a planning sprint in the same project');
      }

      await this.tasksRepository.update(
        { sprintId: id, status: Not(TaskStatus.DONE) },
        { sprintId: dto.targetSprintId },
      );
      movedTo = `Sprint: ${targetSprint.name}`;
    }

    sprint.status = SprintStatus.COMPLETED;
    await this.sprintsRepository.save(sprint);

    return { completedTasks, incompleteTasks, movedTo };
  }

  private async findSprintOrFail(id: string): Promise<Sprint> {
    const sprint = await this.sprintsRepository.findOne({ where: { id } });

    if (!sprint) {
      throw new NotFoundException('Sprint not found');
    }

    return sprint;
  }

  private validateDateRange(startDate: string, endDate: string): void {
    if (new Date(endDate).getTime() <= new Date(startDate).getTime()) {
      throw new BadRequestException('endDate must be greater than startDate');
    }
  }

  private async withCounts(sprint: Sprint) {
    const [taskCount, completedTaskCount] = await Promise.all([
      this.tasksRepository.count({ where: { sprintId: sprint.id } }),
      this.tasksRepository.count({ where: { sprintId: sprint.id, status: TaskStatus.DONE } }),
    ]);

    return this.toResponse(sprint, taskCount, completedTaskCount);
  }

  private toResponse(sprint: Sprint, taskCount: number, completedTaskCount: number) {
    return {
      id: sprint.id,
      projectId: sprint.projectId,
      name: sprint.name,
      goal: sprint.goal,
      status: sprint.status,
      startDate: sprint.startDate,
      endDate: sprint.endDate,
      taskCount,
      completedTaskCount,
      createdAt: sprint.createdAt.toISOString(),
      updatedAt: sprint.updatedAt.toISOString(),
    };
  }
}
