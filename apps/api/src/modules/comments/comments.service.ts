import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';
import { ProjectRole } from '@modules/projects/entities/project-member.entity';
import { ProjectAccessService } from '@modules/projects/project-access.service';
import { Task } from '@modules/tasks/entities/task.entity';
import { User } from '@modules/users/entities/user.entity';

import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { TaskComment } from './entities/task-comment.entity';

@Injectable()
export class CommentsService {
  constructor(
    private readonly projectAccessService: ProjectAccessService,
    @InjectRepository(TaskComment)
    private readonly commentsRepository: Repository<TaskComment>,
    @InjectRepository(Task)
    private readonly tasksRepository: Repository<Task>,
  ) {}

  async create(taskId: string, dto: CreateCommentDto, user: JwtPayload) {
    const task = await this.findTaskOrFail(taskId);
    await this.projectAccessService.ensureCanContribute(task.projectId, user);

    if (dto.parentId) {
      const parent = await this.commentsRepository.findOne({ where: { id: dto.parentId } });

      if (!parent || parent.taskId !== taskId) {
        throw new BadRequestException('Parent comment must belong to the same task');
      }

      if (parent.parentId) {
        throw new BadRequestException('Reply comments cannot have replies');
      }
    }

    const comment = await this.commentsRepository.save(
      this.commentsRepository.create({
        taskId,
        userId: user.sub,
        parentId: dto.parentId ?? null,
        content: dto.content.trim(),
        mentions: this.parseMentions(dto.content),
      }),
    );

    return this.toResponse(await this.findCommentOrFail(comment.id));
  }

  async list(taskId: string, page = 1, limit = 20, user: JwtPayload) {
    const task = await this.findTaskOrFail(taskId);
    await this.projectAccessService.getRole(task.projectId, user);

    const [parents, parentTotal] = await this.commentsRepository.findAndCount({
      where: { taskId, parentId: IsNull() },
      relations: { user: true },
      order: { createdAt: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const parentIds = parents.map((comment) => comment.id);
    const replies = parentIds.length
      ? await this.commentsRepository
          .createQueryBuilder('comment')
          .leftJoinAndSelect('comment.user', 'user')
          .where('comment.parentId IN (:...parentIds)', { parentIds })
          .orderBy('comment.createdAt', 'ASC')
          .getMany()
      : [];

    const total = await this.commentsRepository.count({ where: { taskId } });
    const repliesByParent = new Map<string, TaskComment[]>();

    for (const reply of replies) {
      const bucket = repliesByParent.get(reply.parentId ?? '') ?? [];
      bucket.push(reply);
      repliesByParent.set(reply.parentId ?? '', bucket);
    }

    return {
      data: parents.map((parent) => ({
        ...this.toResponse(parent),
        replies: (repliesByParent.get(parent.id) ?? []).map((reply) => this.toResponse(reply)),
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(parentTotal / limit),
      },
    };
  }

  async update(id: string, dto: UpdateCommentDto, user: JwtPayload) {
    const comment = await this.findCommentOrFail(id);
    const role = await this.projectAccessService.getRole(comment.task.projectId, user);

    if (role !== 'admin' && role !== ProjectRole.PM && comment.userId !== user.sub) {
      throw new ForbiddenException('You can only edit your own comments');
    }

    comment.content = dto.content.trim();
    comment.mentions = this.parseMentions(dto.content);
    return this.toResponse(await this.commentsRepository.save(comment));
  }

  async remove(id: string, user: JwtPayload) {
    const comment = await this.findCommentOrFail(id);
    const role = await this.projectAccessService.getRole(comment.task.projectId, user);

    if (role !== 'admin' && role !== ProjectRole.PM && comment.userId !== user.sub) {
      throw new ForbiddenException('You can only delete your own comments');
    }

    await this.commentsRepository.delete(id);
    return { deletedId: id };
  }

  private async findTaskOrFail(taskId: string): Promise<Task> {
    const task = await this.tasksRepository.findOne({ where: { id: taskId } });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return task;
  }

  private async findCommentOrFail(id: string): Promise<TaskComment & { task: Task; user: User }> {
    const comment = await this.commentsRepository.findOne({
      where: { id },
      relations: { task: true, user: true },
    });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    return comment as TaskComment & { task: Task; user: User };
  }

  private parseMentions(content: string): string[] {
    const matches = content.matchAll(/@([a-zA-Z0-9._-]{2,50})/g);
    return [
      ...new Set(
        [...matches]
          .map((match) => match[1])
          .filter((mention): mention is string => Boolean(mention)),
      ),
    ];
  }

  private toResponse(comment: TaskComment & { user?: User }) {
    return {
      id: comment.id,
      taskId: comment.taskId,
      parentId: comment.parentId,
      content: comment.content,
      mentions: comment.mentions ?? [],
      user: comment.user
        ? {
            id: comment.user.id,
            name: comment.user.name,
            avatar: comment.user.avatar ?? null,
          }
        : null,
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt.toISOString(),
    };
  }
}
