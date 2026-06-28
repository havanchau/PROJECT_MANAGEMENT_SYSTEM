import { BadRequestException, Injectable } from '@nestjs/common';

import { ProjectRole } from '@modules/projects/entities/project-member.entity';
import { EffectiveProjectRole } from '@modules/projects/project-access.service';

import { TaskStatus } from '../entities/task.entity';

@Injectable()
export class WorkflowService {
  private readonly transitions: Record<TaskStatus, TaskStatus[]> = {
    [TaskStatus.BACKLOG]: [TaskStatus.TODO],
    [TaskStatus.TODO]: [TaskStatus.IN_PROGRESS],
    [TaskStatus.IN_PROGRESS]: [TaskStatus.REVIEW],
    [TaskStatus.REVIEW]: [TaskStatus.DONE],
    [TaskStatus.DONE]: [TaskStatus.IN_PROGRESS],
  };

  validateTransition(
    currentStatus: TaskStatus,
    targetStatus: TaskStatus,
    role: EffectiveProjectRole,
  ): void {
    if (currentStatus === targetStatus || role === 'admin' || role === ProjectRole.PM) {
      return;
    }

    const allowed = this.transitions[currentStatus] ?? [];

    if (!allowed.includes(targetStatus)) {
      throw new BadRequestException({
        message: `Invalid status transition from '${currentStatus}' to '${targetStatus}'. Allowed transitions: [${allowed.join(', ')}]`,
        allowedTransitions: allowed,
      });
    }
  }

  getAllowedTransitions(status: TaskStatus, role: EffectiveProjectRole): TaskStatus[] {
    if (role === 'admin' || role === ProjectRole.PM) {
      return Object.values(TaskStatus);
    }

    return this.transitions[status] ?? [];
  }
}
