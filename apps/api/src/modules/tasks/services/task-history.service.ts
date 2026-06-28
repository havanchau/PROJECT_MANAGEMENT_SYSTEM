import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

import { Epic } from '@modules/epics/entities/epic.entity';
import { Sprint } from '@modules/sprints/entities/sprint.entity';
import { User } from '@modules/users/entities/user.entity';

import { UpdateTaskDto } from '../dto/update-task.dto';
import { Task, TaskStatus } from '../entities/task.entity';
import { TaskHistory } from '../entities/task-history.entity';

type TrackedField = keyof Pick<
  Task,
  | 'status'
  | 'priority'
  | 'assigneeId'
  | 'sprintId'
  | 'epicId'
  | 'title'
  | 'description'
  | 'startDate'
  | 'dueDate'
>;

@Injectable()
export class TaskHistoryService {
  private readonly trackedFields: TrackedField[] = [
    'status',
    'priority',
    'assigneeId',
    'sprintId',
    'epicId',
    'title',
    'description',
    'startDate',
    'dueDate',
  ];

  constructor(
    @InjectRepository(TaskHistory)
    private readonly historyRepository: Repository<TaskHistory>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Sprint)
    private readonly sprintsRepository: Repository<Sprint>,
    @InjectRepository(Epic)
    private readonly epicsRepository: Repository<Epic>,
  ) {}

  async logChanges(
    task: Task,
    dto: UpdateTaskDto,
    updatedById: string,
    manager: EntityManager,
  ): Promise<void> {
    const entries: TaskHistory[] = [];

    for (const field of this.trackedFields) {
      if (!(field in dto)) {
        continue;
      }

      const nextValue = dto[field as keyof UpdateTaskDto] as string | TaskStatus | null | undefined;
      const currentValue = task[field] as string | TaskStatus | null | undefined;

      if ((nextValue ?? null) === (currentValue ?? null)) {
        continue;
      }

      entries.push(
        manager.getRepository(TaskHistory).create({
          taskId: task.id,
          fieldName: this.toStoredFieldName(field),
          oldValue: await this.formatValue(field, currentValue ?? null),
          newValue: await this.formatValue(field, nextValue ?? null),
          updatedById,
        }),
      );
    }

    if (entries.length > 0) {
      await manager.getRepository(TaskHistory).save(entries);
    }
  }

  async list(taskId: string, page = 1, limit = 50) {
    const [rows, total] = await this.historyRepository.findAndCount({
      where: { taskId },
      relations: { updatedBy: true },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      data: rows.map((history) => ({
        id: history.id,
        fieldName: history.fieldName,
        oldValue: history.oldValue,
        newValue: history.newValue,
        updatedBy: {
          id: history.updatedBy.id,
          name: history.updatedBy.name,
          avatar: history.updatedBy.avatar ?? null,
        },
        createdAt: history.createdAt.toISOString(),
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  private toStoredFieldName(field: TrackedField): string {
    return field
      .replace(/[A-Z]/g, (match) => `_${match.toLowerCase()}`)
      .replace(/^_/, '');
  }

  private async formatValue(field: TrackedField, value: string | TaskStatus | null): Promise<string | null> {
    if (value === null || value === undefined || value === '') {
      return null;
    }

    if (field === 'assigneeId') {
      const user = await this.usersRepository.findOne({ where: { id: value } });
      return user?.name ?? value;
    }

    if (field === 'sprintId') {
      const sprint = await this.sprintsRepository.findOne({ where: { id: value } });
      return sprint?.name ?? value;
    }

    if (field === 'epicId') {
      const epic = await this.epicsRepository.findOne({ where: { id: value } });
      return epic?.title ?? value;
    }

    return String(value);
  }
}
