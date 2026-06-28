import { Injectable, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';

@Injectable()
export class TaskKeyService {
  async generateTaskKey(projectId: string, manager: EntityManager): Promise<string> {
    const result = (await manager.query(
      `
        UPDATE projects
        SET task_counter = task_counter + 1
        WHERE id = $1
        RETURNING key AS project_key, task_counter
      `,
      [projectId],
    )) as unknown[];

    const rows = (Array.isArray(result[0]) ? result[0] : result) as Array<{
      project_key: string;
      task_counter: number;
    }>;
    const project = rows[0];

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return `${project.project_key}-${project.task_counter}`;
  }
}
