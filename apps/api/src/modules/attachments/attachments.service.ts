import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { S3Service } from '@common/s3/s3.service';
import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';
import { ProjectRole } from '@modules/projects/entities/project-member.entity';
import { ProjectAccessService } from '@modules/projects/project-access.service';
import { Task } from '@modules/tasks/entities/task.entity';
import { User } from '@modules/users/entities/user.entity';

import { ConfirmAttachmentDto } from './dto/confirm-attachment.dto';
import { PresignAttachmentDto } from './dto/presign-attachment.dto';
import { TaskAttachment } from './entities/task-attachment.entity';

@Injectable()
export class AttachmentsService {
  constructor(
    private readonly s3Service: S3Service,
    private readonly projectAccessService: ProjectAccessService,
    @InjectRepository(TaskAttachment)
    private readonly attachmentsRepository: Repository<TaskAttachment>,
    @InjectRepository(Task)
    private readonly tasksRepository: Repository<Task>,
  ) {}

  async presign(taskId: string, dto: PresignAttachmentDto, user: JwtPayload) {
    const task = await this.findTaskOrFail(taskId);
    await this.projectAccessService.ensureCanContribute(task.projectId, user);

    const result = await this.s3Service.generateUploadUrl({
      target: 'attachment',
      contentType: dto.mimeType,
      fileName: dto.fileName,
      sizeBytes: dto.fileSize,
      fileKeyPrefix: `attachments/${task.projectId}/${task.id}`,
    });

    return {
      presignedUrl: result.uploadUrl,
      fileKey: result.fileKey,
      expiresIn: result.expiresInSeconds,
    };
  }

  async confirm(taskId: string, dto: ConfirmAttachmentDto, user: JwtPayload) {
    const task = await this.findTaskOrFail(taskId);
    await this.projectAccessService.ensureCanContribute(task.projectId, user);

    if (!dto.fileKey.startsWith(`attachments/${task.projectId}/${task.id}/`)) {
      throw new BadRequestException('Attachment file key does not belong to this task');
    }

    const exists = await this.s3Service.fileExists(dto.fileKey);
    if (!exists) {
      throw new BadRequestException('Uploaded file was not found in storage');
    }

    const fileUrl = await this.s3Service.generateDownloadUrl(dto.fileKey);
    const attachment = await this.attachmentsRepository.save(
      this.attachmentsRepository.create({
        taskId,
        fileName: dto.fileName,
        fileKey: dto.fileKey,
        fileUrl,
        fileSize: String(dto.fileSize),
        mimeType: dto.mimeType,
        uploadedById: user.sub,
      }),
    );

    return this.toResponse(await this.findAttachmentOrFail(attachment.id));
  }

  async list(taskId: string, user: JwtPayload) {
    const task = await this.findTaskOrFail(taskId);
    await this.projectAccessService.getRole(task.projectId, user);

    const attachments = await this.attachmentsRepository.find({
      where: { taskId },
      relations: { uploadedBy: true },
      order: { createdAt: 'DESC' },
    });

    return Promise.all(attachments.map((attachment) => this.toResponse(attachment, true)));
  }

  async remove(id: string, user: JwtPayload) {
    const attachment = await this.findAttachmentOrFail(id);
    const role = await this.projectAccessService.getRole(attachment.task.projectId, user);

    if (role !== 'admin' && role !== ProjectRole.PM && attachment.uploadedById !== user.sub) {
      throw new ForbiddenException('You can only delete your own attachments');
    }

    await this.s3Service.deleteFile(attachment.fileKey);
    await this.attachmentsRepository.delete(id);

    return { deletedId: id };
  }

  private async findTaskOrFail(taskId: string): Promise<Task> {
    const task = await this.tasksRepository.findOne({ where: { id: taskId } });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return task;
  }

  private async findAttachmentOrFail(
    id: string,
  ): Promise<TaskAttachment & { task: Task; uploadedBy: User }> {
    const attachment = await this.attachmentsRepository.findOne({
      where: { id },
      relations: { task: true, uploadedBy: true },
    });

    if (!attachment) {
      throw new NotFoundException('Attachment not found');
    }

    return attachment as TaskAttachment & { task: Task; uploadedBy: User };
  }

  private async toResponse(attachment: TaskAttachment & { uploadedBy?: User }, refreshUrl = false) {
    const fileUrl = refreshUrl
      ? await this.s3Service.generateDownloadUrl(attachment.fileKey)
      : attachment.fileUrl;

    return {
      id: attachment.id,
      taskId: attachment.taskId,
      fileName: attachment.fileName,
      fileKey: attachment.fileKey,
      fileUrl,
      fileSize: Number(attachment.fileSize),
      mimeType: attachment.mimeType,
      uploadedBy: attachment.uploadedBy
        ? {
            id: attachment.uploadedBy.id,
            name: attachment.uploadedBy.name,
            avatar: attachment.uploadedBy.avatar ?? null,
          }
        : null,
      createdAt: attachment.createdAt.toISOString(),
    };
  }
}
