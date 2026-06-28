import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';
import { ProjectAccessService } from '@modules/projects/project-access.service';
import { Task, TaskStatus } from '@modules/tasks/entities/task.entity';

import { BoardFilterDto } from './dto/board-filter.dto';

@Injectable()
export class BoardService {
  constructor(
    private readonly projectAccessService: ProjectAccessService,
    @InjectRepository(Task)
    private readonly tasksRepository: Repository<Task>,
  ) {}

  async getBoardData(projectId: string, filters: BoardFilterDto, user: JwtPayload) {
    await this.projectAccessService.getRole(projectId, user);

    const queryBuilder = this.tasksRepository
      .createQueryBuilder('task')
      .leftJoinAndSelect('task.assignee', 'assignee')
      .leftJoinAndSelect('task.labels', 'labels')
      .where('task.projectId = :projectId', { projectId })
      .andWhere('task.deletedAt IS NULL')
      .orderBy('task.createdAt', 'DESC');

    if (filters.assignee?.length) {
      queryBuilder.andWhere('task.assigneeId IN (:...assignees)', {
        assignees: filters.assignee,
      });
    }

    if (filters.priority?.length) {
      queryBuilder.andWhere('task.priority IN (:...priorities)', {
        priorities: filters.priority,
      });
    }

    if (filters.label?.length) {
      queryBuilder.andWhere('labels.id IN (:...labelIds)', {
        labelIds: filters.label,
      });
    }

    if (filters.sprintId) {
      queryBuilder.andWhere('task.sprintId = :sprintId', { sprintId: filters.sprintId });
    }

    if (filters.search?.trim()) {
      queryBuilder.andWhere('task.title ILIKE :search', { search: `%${filters.search.trim()}%` });
    }

    const tasks = await queryBuilder.getMany();
    const columns = Object.values(TaskStatus).reduce(
      (accumulator, status) => {
        accumulator[status] = { count: 0, tasks: [] };
        return accumulator;
      },
      {} as Record<TaskStatus, { count: number; tasks: unknown[] }>,
    );

    for (const task of tasks) {
      columns[task.status].tasks.push({
        id: task.id,
        key: task.key,
        title: task.title,
        status: task.status,
        priority: task.priority,
        dueDate: task.dueDate,
        isOverdue: Boolean(
          task.dueDate &&
            task.status !== TaskStatus.DONE &&
            new Date(task.dueDate).getTime() < new Date().setHours(0, 0, 0, 0),
        ),
        assignee: task.assignee
          ? {
              id: task.assignee.id,
              name: task.assignee.name,
              avatar: task.assignee.avatar ?? null,
            }
          : null,
        labels: (task.labels ?? []).map((label) => ({
          id: label.id,
          name: label.name,
          color: label.color,
        })),
      });
      columns[task.status].count += 1;
    }

    return {
      projectId,
      totalTasks: tasks.length,
      columns,
    };
  }
}
