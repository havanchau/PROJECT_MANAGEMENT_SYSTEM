import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ProjectsModule } from '@modules/projects/projects.module';
import { Task } from '@modules/tasks/entities/task.entity';

import { Epic } from './entities/epic.entity';
import { EpicsController } from './epics.controller';
import { EpicsService } from './epics.service';

@Module({
  imports: [TypeOrmModule.forFeature([Epic, Task]), ProjectsModule],
  controllers: [EpicsController],
  providers: [EpicsService],
  exports: [TypeOrmModule, EpicsService],
})
export class EpicsModule {}
