import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { S3Module } from '@common/s3/s3.module';
import { ProjectsModule } from '@modules/projects/projects.module';
import { Task } from '@modules/tasks/entities/task.entity';

import { AttachmentsController } from './attachments.controller';
import { AttachmentsService } from './attachments.service';
import { TaskAttachment } from './entities/task-attachment.entity';

@Module({
  imports: [TypeOrmModule.forFeature([TaskAttachment, Task]), ProjectsModule, S3Module],
  controllers: [AttachmentsController],
  providers: [AttachmentsService],
  exports: [TypeOrmModule, AttachmentsService],
})
export class AttachmentsModule {}
