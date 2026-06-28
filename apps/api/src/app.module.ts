import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { LoggerModule } from '@common/logger/logger.module';
import { CorrelationIdMiddleware } from '@common/middleware/correlation-id.middleware';
import { RedisModule } from '@common/redis/redis.module';
import { S3Module } from '@common/s3/s3.module';

import { AttachmentsModule } from './modules/attachments/attachments.module';
import { BoardModule } from './modules/board/board.module';
import { CommentsModule } from './modules/comments/comments.module';
import { configuration } from './config/configuration';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { envValidationSchema } from './config/env.validation';
import { EpicsModule } from './modules/epics/epics.module';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';
import { LabelsModule } from './modules/labels/labels.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { SprintsModule } from './modules/sprints/sprints.module';
import { TasksModule } from './modules/tasks/tasks.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    LoggerModule,
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validationSchema: envValidationSchema,
    }),
    DatabaseModule,
    RedisModule,
    S3Module,
    HealthModule,
    UsersModule,
    AuthModule,
    ProjectsModule,
    LabelsModule,
    EpicsModule,
    SprintsModule,
    TasksModule,
    CommentsModule,
    AttachmentsModule,
    BoardModule,
    DashboardModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationIdMiddleware).forRoutes('*');
  }
}
