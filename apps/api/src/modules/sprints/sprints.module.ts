import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ProjectsModule } from '@modules/projects/projects.module';
import { Task } from '@modules/tasks/entities/task.entity';

import { Sprint } from './entities/sprint.entity';
import { SprintsController } from './sprints.controller';
import { SprintsService } from './sprints.service';

@Module({
  imports: [TypeOrmModule.forFeature([Sprint, Task]), ProjectsModule],
  controllers: [SprintsController],
  providers: [SprintsService],
  exports: [TypeOrmModule, SprintsService],
})
export class SprintsModule {}
