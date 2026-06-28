import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';

import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';
import { ProjectMember } from '@modules/projects/entities/project-member.entity';
import { ProjectAccessService } from '@modules/projects/project-access.service';
import { Sprint, SprintStatus } from '@modules/sprints/entities/sprint.entity';
import { Task, TaskPriority, TaskStatus } from '@modules/tasks/entities/task.entity';
import { TaskHistory } from '@modules/tasks/entities/task-history.entity';

@Injectable()
export class DashboardService {
  constructor(
    private readonly projectAccessService: ProjectAccessService,
    @InjectRepository(Task)
    private readonly tasksRepository: Repository<Task>,
    @InjectRepository(TaskHistory)
    private readonly historiesRepository: Repository<TaskHistory>,
    @InjectRepository(Sprint)
    private readonly sprintsRepository: Repository<Sprint>,
    @InjectRepository(ProjectMember)
    private readonly projectMembersRepository: Repository<ProjectMember>,
  ) {}

  async getProjectDashboard(projectId: string, user: JwtPayload) {
    await this.projectAccessService.getRole(projectId, user);

    const [
      tasksByStatus,
      tasksByPriority,
      totalTasks,
      completedTasks,
      overdueTasks,
      activeSprintProgress,
      teamWorkload,
      recentActivity,
    ] = await Promise.all([
      this.getTasksByStatus(projectId),
      this.getTasksByPriority(projectId),
      this.tasksRepository.count({ where: { projectId } }),
      this.tasksRepository.count({ where: { projectId, status: TaskStatus.DONE } }),
      this.getOverdueTasks(projectId),
      this.getActiveSprintProgress(projectId),
      this.getTeamWorkload(projectId),
      this.getRecentActivity(projectId),
    ]);

    return {
      tasksByStatus,
      tasksByPriority,
      totalTasks,
      completedTasks,
      overdueTasks,
      activeSprintProgress,
      teamWorkload,
      recentActivity,
    };
  }

  private async getTasksByStatus(projectId: string) {
    const base = Object.values(TaskStatus).reduce(
      (accumulator, status) => ({ ...accumulator, [status]: 0 }),
      {} as Record<TaskStatus, number>,
    );
    const rows = await this.tasksRepository
      .createQueryBuilder('task')
      .select('task.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('task.projectId = :projectId', { projectId })
      .andWhere('task.deletedAt IS NULL')
      .groupBy('task.status')
      .getRawMany<{ status: TaskStatus; count: string }>();

    for (const row of rows) {
      base[row.status] = Number(row.count);
    }

    return base;
  }

  private async getTasksByPriority(projectId: string) {
    const base = Object.values(TaskPriority).reduce(
      (accumulator, priority) => ({ ...accumulator, [priority]: 0 }),
      {} as Record<TaskPriority, number>,
    );
    const rows = await this.tasksRepository
      .createQueryBuilder('task')
      .select('task.priority', 'priority')
      .addSelect('COUNT(*)', 'count')
      .where('task.projectId = :projectId', { projectId })
      .andWhere('task.deletedAt IS NULL')
      .groupBy('task.priority')
      .getRawMany<{ priority: TaskPriority; count: string }>();

    for (const row of rows) {
      base[row.priority] = Number(row.count);
    }

    return base;
  }

  private async getOverdueTasks(projectId: string): Promise<number> {
    return this.tasksRepository
      .createQueryBuilder('task')
      .where('task.projectId = :projectId', { projectId })
      .andWhere('task.deletedAt IS NULL')
      .andWhere('task.status != :done', { done: TaskStatus.DONE })
      .andWhere('task.dueDate < CURRENT_DATE')
      .getCount();
  }

  private async getActiveSprintProgress(projectId: string) {
    const sprint = await this.sprintsRepository.findOne({
      where: { projectId, status: SprintStatus.ACTIVE },
    });

    if (!sprint) {
      return null;
    }

    const [totalTasks, completedTasks] = await Promise.all([
      this.tasksRepository.count({ where: { sprintId: sprint.id } }),
      this.tasksRepository.count({ where: { sprintId: sprint.id, status: TaskStatus.DONE } }),
    ]);

    const daysRemaining = Math.max(
      0,
      Math.ceil(
        (new Date(sprint.endDate).getTime() - new Date().setHours(0, 0, 0, 0)) /
          (1000 * 60 * 60 * 24),
      ),
    );

    return {
      id: sprint.id,
      name: sprint.name,
      totalTasks,
      completedTasks,
      daysRemaining,
      startDate: sprint.startDate,
      endDate: sprint.endDate,
    };
  }

  private async getTeamWorkload(projectId: string) {
    const rows = await this.projectMembersRepository
      .createQueryBuilder('member')
      .innerJoin('member.user', 'user')
      .leftJoin(Task, 'task', 'task.assigneeId = user.id AND task.projectId = :projectId AND task.deletedAt IS NULL', {
        projectId,
      })
      .select('user.id', 'userId')
      .addSelect('user.name', 'userName')
      .addSelect('user.avatar', 'avatar')
      .addSelect('COUNT(task.id)', 'assignedTasks')
      .addSelect(`SUM(CASE WHEN task.status = '${TaskStatus.DONE}' THEN 1 ELSE 0 END)`, 'completedTasks')
      .where('member.projectId = :projectId', { projectId })
      .groupBy('user.id')
      .addGroupBy('user.name')
      .addGroupBy('user.avatar')
      .orderBy('COUNT(task.id)', 'DESC')
      .getRawMany<{
        userId: string;
        userName: string;
        avatar: string | null;
        assignedTasks: string;
        completedTasks: string | null;
      }>();

    return rows.map((row) => ({
      userId: row.userId,
      userName: row.userName,
      avatar: row.avatar,
      assignedTasks: Number(row.assignedTasks),
      completedTasks: Number(row.completedTasks ?? 0),
    }));
  }

  private async getRecentActivity(projectId: string) {
    const histories = await this.historiesRepository
      .createQueryBuilder('history')
      .innerJoinAndSelect('history.task', 'task')
      .innerJoinAndSelect('history.updatedBy', 'user')
      .where('task.projectId = :projectId', { projectId })
      .orderBy('history.createdAt', 'DESC')
      .take(10)
      .getMany();

    return histories.map((history) => ({
      id: history.id,
      taskId: history.taskId,
      taskKey: history.task.key,
      fieldName: history.fieldName,
      oldValue: history.oldValue,
      newValue: history.newValue,
      updatedBy: {
        id: history.updatedBy.id,
        name: history.updatedBy.name,
        avatar: history.updatedBy.avatar ?? null,
      },
      createdAt: history.createdAt.toISOString(),
    }));
  }
}
