import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ProjectsModule } from '@modules/projects/projects.module';
import { Task } from '@modules/tasks/entities/task.entity';

import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';
import { TaskComment } from './entities/task-comment.entity';

@Module({
  imports: [TypeOrmModule.forFeature([TaskComment, Task]), ProjectsModule],
  controllers: [CommentsController],
  providers: [CommentsService],
  exports: [TypeOrmModule, CommentsService],
})
export class CommentsModule {}
