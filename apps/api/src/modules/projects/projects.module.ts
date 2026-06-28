import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ProjectRolesGuard } from '@common/guards/project-roles.guard';
import { UsersModule } from '@modules/users/users.module';

import { ProjectMember } from './entities/project-member.entity';
import { Project } from './entities/project.entity';
import { ProjectAccessService } from './project-access.service';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  imports: [TypeOrmModule.forFeature([Project, ProjectMember]), UsersModule],
  controllers: [ProjectsController],
  providers: [ProjectsService, ProjectAccessService, ProjectRolesGuard],
  exports: [TypeOrmModule, ProjectsService, ProjectAccessService],
})
export class ProjectsModule {}
