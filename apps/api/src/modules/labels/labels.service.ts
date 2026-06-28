import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';
import { ProjectAccessService } from '@modules/projects/project-access.service';

import { CreateLabelDto } from './dto/create-label.dto';
import { UpdateLabelDto } from './dto/update-label.dto';
import { Label } from './entities/label.entity';

@Injectable()
export class LabelsService {
  constructor(
    private readonly projectAccessService: ProjectAccessService,
    @InjectRepository(Label)
    private readonly labelsRepository: Repository<Label>,
  ) {}

  async create(projectId: string, dto: CreateLabelDto, user: JwtPayload) {
    await this.projectAccessService.ensureCanManage(projectId, user);
    await this.ensureNameAvailable(projectId, dto.name);

    const label = await this.labelsRepository.save(
      this.labelsRepository.create({
        projectId,
        name: dto.name.trim(),
        color: dto.color,
      }),
    );

    return this.toResponse(label, 0);
  }

  async findByProject(projectId: string, user: JwtPayload) {
    await this.projectAccessService.getRole(projectId, user);

    const result = await this.labelsRepository
      .createQueryBuilder('label')
      .leftJoin('label.tasks', 'task', 'task.deletedAt IS NULL')
      .addSelect('COUNT(task.id)', 'taskCount')
      .where('label.projectId = :projectId', { projectId })
      .groupBy('label.id')
      .orderBy('label.name', 'ASC')
      .getRawAndEntities();

    return result.entities.map((label, index) =>
      this.toResponse(label, Number(result.raw[index]?.taskCount ?? 0)),
    );
  }

  async update(id: string, dto: UpdateLabelDto, user: JwtPayload) {
    const label = await this.findLabelOrFail(id);
    await this.projectAccessService.ensureCanManage(label.projectId, user);

    if (dto.name !== undefined && dto.name.trim() !== label.name) {
      await this.ensureNameAvailable(label.projectId, dto.name, id);
      label.name = dto.name.trim();
    }

    if (dto.color !== undefined) {
      label.color = dto.color;
    }

    const saved = await this.labelsRepository.save(label);
    return this.toResponse(saved, await this.countTasks(saved.id));
  }

  async remove(id: string, user: JwtPayload) {
    const label = await this.findLabelOrFail(id);
    await this.projectAccessService.ensureCanManage(label.projectId, user);
    await this.labelsRepository.delete(id);
    return { deletedId: id };
  }

  private async findLabelOrFail(id: string): Promise<Label> {
    const label = await this.labelsRepository.findOne({ where: { id } });

    if (!label) {
      throw new NotFoundException('Label not found');
    }

    return label;
  }

  private async ensureNameAvailable(projectId: string, name: string, currentId?: string): Promise<void> {
    const existing = await this.labelsRepository.findOne({
      where: { projectId, name: name.trim() },
    });

    if (existing && existing.id !== currentId) {
      throw new ConflictException('A label with this name already exists in the project');
    }
  }

  private async countTasks(labelId: string): Promise<number> {
    const result = await this.labelsRepository
      .createQueryBuilder('label')
      .leftJoin('label.tasks', 'task', 'task.deletedAt IS NULL')
      .select('COUNT(task.id)', 'count')
      .where('label.id = :labelId', { labelId })
      .getRawOne<{ count: string }>();

    return Number(result?.count ?? 0);
  }

  private toResponse(label: Label, taskCount: number) {
    return {
      id: label.id,
      projectId: label.projectId,
      name: label.name,
      color: label.color,
      taskCount,
      createdAt: label.createdAt.toISOString(),
      updatedAt: label.updatedAt.toISOString(),
    };
  }
}
