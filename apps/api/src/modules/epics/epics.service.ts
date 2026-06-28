import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';
import { ProjectAccessService } from '@modules/projects/project-access.service';
import { Task, TaskStatus } from '@modules/tasks/entities/task.entity';

import { CreateEpicDto } from './dto/create-epic.dto';
import { UpdateEpicDto } from './dto/update-epic.dto';
import { Epic, EpicStatus } from './entities/epic.entity';

@Injectable()
export class EpicsService {
  constructor(
    private readonly projectAccessService: ProjectAccessService,
    @InjectRepository(Epic)
    private readonly epicsRepository: Repository<Epic>,
    @InjectRepository(Task)
    private readonly tasksRepository: Repository<Task>,
  ) {}

  async create(projectId: string, dto: CreateEpicDto, user: JwtPayload) {
    await this.projectAccessService.ensureCanManage(projectId, user);

    const epic = await this.epicsRepository.save(
      this.epicsRepository.create({
        projectId,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        status: EpicStatus.OPEN,
      }),
    );

    return this.toResponse(epic, 0, 0);
  }

  async findByProject(projectId: string, user: JwtPayload) {
    await this.projectAccessService.getRole(projectId, user);
    const epics = await this.epicsRepository.find({ where: { projectId }, order: { createdAt: 'DESC' } });
    return Promise.all(epics.map((epic) => this.withProgress(epic)));
  }

  async update(id: string, dto: UpdateEpicDto, user: JwtPayload) {
    const epic = await this.findEpicOrFail(id);
    await this.projectAccessService.ensureCanManage(epic.projectId, user);

    if (dto.title !== undefined) {
      epic.title = dto.title.trim();
    }

    if (dto.description !== undefined) {
      epic.description = dto.description?.trim() || null;
    }

    if (dto.status !== undefined) {
      epic.status = dto.status;
    }

    return this.withProgress(await this.epicsRepository.save(epic));
  }

  async remove(id: string, user: JwtPayload) {
    const epic = await this.findEpicOrFail(id);
    await this.projectAccessService.ensureCanManage(epic.projectId, user);
    await this.tasksRepository.update({ epicId: id }, { epicId: null });
    await this.epicsRepository.delete(id);
    return { deletedId: id };
  }

  private async findEpicOrFail(id: string): Promise<Epic> {
    const epic = await this.epicsRepository.findOne({ where: { id } });

    if (!epic) {
      throw new NotFoundException('Epic not found');
    }

    return epic;
  }

  private async withProgress(epic: Epic) {
    const [totalTasks, completedTasks] = await Promise.all([
      this.tasksRepository.count({ where: { epicId: epic.id } }),
      this.tasksRepository.count({ where: { epicId: epic.id, status: TaskStatus.DONE } }),
    ]);

    return this.toResponse(epic, totalTasks, completedTasks);
  }

  private toResponse(epic: Epic, totalTasks: number, completedTasks: number) {
    return {
      id: epic.id,
      projectId: epic.projectId,
      title: epic.title,
      description: epic.description,
      status: epic.status,
      progress: {
        totalTasks,
        completedTasks,
        percentage: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 1000) / 10 : 0,
      },
      createdAt: epic.createdAt.toISOString(),
      updatedAt: epic.updatedAt.toISOString(),
    };
  }
}
