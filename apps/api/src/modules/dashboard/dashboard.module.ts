import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ProjectMember } from '@modules/projects/entities/project-member.entity';
import { ProjectsModule } from '@modules/projects/projects.module';
import { Sprint } from '@modules/sprints/entities/sprint.entity';
import { Task } from '@modules/tasks/entities/task.entity';
import { TaskHistory } from '@modules/tasks/entities/task-history.entity';

import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [TypeOrmModule.forFeature([Task, TaskHistory, Sprint, ProjectMember]), ProjectsModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
