import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateWorkManagementTables1718930400000 implements MigrationInterface {
  name = 'CreateWorkManagementTables1718930400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE sprint_status_enum AS ENUM ('planning', 'active', 'completed');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE epic_status_enum AS ENUM ('open', 'in_progress', 'done');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE task_status_enum AS ENUM ('backlog', 'todo', 'in_progress', 'review', 'done');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE task_priority_enum AS ENUM ('lowest', 'low', 'medium', 'high', 'highest');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    const hasTaskCounter = await queryRunner.hasColumn('projects', 'task_counter');
    if (!hasTaskCounter) {
      await queryRunner.query(
        'ALTER TABLE projects ADD COLUMN task_counter integer NOT NULL DEFAULT 0',
      );
    }

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS sprints (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        name varchar(255) NOT NULL,
        goal text,
        status sprint_status_enum NOT NULL DEFAULT 'planning',
        start_date date NOT NULL,
        end_date date NOT NULL,
        created_at timestamp NOT NULL DEFAULT now(),
        updated_at timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query('CREATE INDEX IF NOT EXISTS idx_sprints_project_id ON sprints(project_id)');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS idx_sprints_status ON sprints(status)');
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS idx_sprints_project_status ON sprints(project_id, status)',
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS epics (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        title varchar(255) NOT NULL,
        description text,
        status epic_status_enum NOT NULL DEFAULT 'open',
        created_at timestamp NOT NULL DEFAULT now(),
        updated_at timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query('CREATE INDEX IF NOT EXISTS idx_epics_project_id ON epics(project_id)');

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS labels (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        name varchar(100) NOT NULL,
        color varchar(7) NOT NULL,
        created_at timestamp NOT NULL DEFAULT now(),
        updated_at timestamp NOT NULL DEFAULT now(),
        CONSTRAINT uq_labels_project_name UNIQUE (project_id, name)
      )
    `);
    await queryRunner.query('CREATE INDEX IF NOT EXISTS idx_labels_project_id ON labels(project_id)');

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS tasks (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        sprint_id uuid REFERENCES sprints(id) ON DELETE SET NULL,
        epic_id uuid REFERENCES epics(id) ON DELETE SET NULL,
        key varchar(20) NOT NULL UNIQUE,
        title varchar(500) NOT NULL,
        description text,
        status task_status_enum NOT NULL DEFAULT 'backlog',
        priority task_priority_enum NOT NULL DEFAULT 'medium',
        assignee_id uuid REFERENCES users(id) ON DELETE SET NULL,
        reporter_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        start_date date,
        due_date date,
        deleted_at timestamp,
        created_at timestamp NOT NULL DEFAULT now(),
        updated_at timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query('CREATE INDEX IF NOT EXISTS idx_tasks_project_id ON tasks(project_id)');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS idx_tasks_assignee_id ON tasks(assignee_id)');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS idx_tasks_sprint_id ON tasks(sprint_id)');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS idx_tasks_epic_id ON tasks(epic_id)');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status)');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority)');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS idx_tasks_key ON tasks(key)');
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS idx_tasks_project_status ON tasks(project_id, status)',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS idx_tasks_project_assignee ON tasks(project_id, assignee_id)',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS idx_tasks_project_priority ON tasks(project_id, priority)',
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS task_labels (
        task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
        label_id uuid NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
        PRIMARY KEY (task_id, label_id)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS task_comments (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        parent_id uuid REFERENCES task_comments(id) ON DELETE CASCADE,
        content text NOT NULL,
        mentions text,
        created_at timestamp NOT NULL DEFAULT now(),
        updated_at timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query('CREATE INDEX IF NOT EXISTS idx_task_comments_task_id ON task_comments(task_id)');
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS idx_task_comments_parent_id ON task_comments(parent_id)',
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS task_attachments (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
        file_name varchar(255) NOT NULL,
        file_key varchar(700) NOT NULL,
        file_url varchar(1000),
        file_size bigint NOT NULL,
        mime_type varchar(100) NOT NULL,
        uploaded_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS idx_task_attachments_task_id ON task_attachments(task_id)',
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS task_histories (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
        field_name varchar(100) NOT NULL,
        old_value text,
        new_value text,
        updated_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS idx_task_histories_task_id ON task_histories(task_id)',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS task_histories');
    await queryRunner.query('DROP TABLE IF EXISTS task_attachments');
    await queryRunner.query('DROP TABLE IF EXISTS task_comments');
    await queryRunner.query('DROP TABLE IF EXISTS task_labels');
    await queryRunner.query('DROP TABLE IF EXISTS tasks');
    await queryRunner.query('DROP TABLE IF EXISTS labels');
    await queryRunner.query('DROP TABLE IF EXISTS epics');
    await queryRunner.query('DROP TABLE IF EXISTS sprints');
    await queryRunner.query('ALTER TABLE projects DROP COLUMN IF EXISTS task_counter');
    await queryRunner.query('DROP TYPE IF EXISTS task_priority_enum');
    await queryRunner.query('DROP TYPE IF EXISTS task_status_enum');
    await queryRunner.query('DROP TYPE IF EXISTS epic_status_enum');
    await queryRunner.query('DROP TYPE IF EXISTS sprint_status_enum');
  }
}
