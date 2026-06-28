import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { TaskAttachment } from '@modules/attachments/entities/task-attachment.entity';
import { TaskComment } from '@modules/comments/entities/task-comment.entity';
import { Epic } from '@modules/epics/entities/epic.entity';
import { Label } from '@modules/labels/entities/label.entity';
import { ProjectsModule } from '@modules/projects/projects.module';
import { Sprint } from '@modules/sprints/entities/sprint.entity';
import { User } from '@modules/users/entities/user.entity';

import { Task } from './entities/task.entity';
import { TaskHistory } from './entities/task-history.entity';
import { TaskHistoryService } from './services/task-history.service';
import { TaskKeyService } from './services/task-key.service';
import { WorkflowService } from './services/workflow.service';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Task,
      TaskHistory,
      TaskComment,
      TaskAttachment,
      Label,
      Sprint,
      Epic,
      User,
    ]),
    ProjectsModule,
  ],
  controllers: [TasksController],
  providers: [TasksService, TaskKeyService, WorkflowService, TaskHistoryService],
  exports: [TypeOrmModule, TasksService, WorkflowService],
})
export class TasksModule {}
