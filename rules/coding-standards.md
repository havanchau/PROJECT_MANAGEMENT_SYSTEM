# Coding Standards - Project Management System

> Coding standard documents for the entire project. All members **REQUIRED** to comply before creating a PR.

---

## 1. TypeScript General Rules

### 1.1. Strict Mode

```jsonc
// tsconfig.json - Strict mode is REQUIRED
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true,
    "strictPropertyInitialization": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedIndexedAccess": true
  }
}
```

### 1.2. Use of `any` is prohibited

- [no] **NEVER** use `any`. Use `unknown` if the type is unknown, then narrow type.
- If really needed (e.g. third-party lib), make an explanatory comment and use `// eslint-disable-next-line @typescript-eslint/no-explicit-any`.

```typescript
// [no] WRONG
function parseData(data: any): string {
  return data.name;
}

// [yes] CORRECT
function parseData(data: unknown): string {
  if (typeof data === 'object' && data !== null && 'name' in data) {
    return (data as { name: string }).name;
  }
  throw new Error('Invalid data format');
}
```

### 1.3. Prefer `interface` for object types, `type` for unions/intersections

```typescript
// [yes] Use interface for object shapes
interface User {
  id: string;
  name: string;
  email: string;
}

// [yes] Use type for union, intersection, mapped types
type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'review' | 'done';
type WithTimestamps<T> = T & { createdAt: Date; updatedAt: Date };
```

### 1.4. Enum Rules

- Use `const enum` or union type instead of `enum` when possible (to avoid runtime overhead).
- If using `enum`, the value must be declared clearly.

```typescript
// [yes] Prefer union type
type Priority = 'lowest' | 'low' | 'medium' | 'high' | 'highest';

// [yes] If enum is needed, declare explicit values
export enum TaskPriority {
  LOWEST = 'lowest',
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  HIGHEST = 'highest',
}
```

---

## 2. Naming Conventions

| Type | Conventions | Example |
|---|---|---|
| **Files/Folders** | `kebab-case` | `task-detail.tsx`, `create-task.dto.ts` |
| **Components** | `PascalCase` | `TaskCard`, `KanbanBoard` |
| **Component Files** | `PascalCase.tsx` | `TaskCard.tsx`, `KanbanBoard.tsx` |
| **Hooks** | `camelCase` with prefix `use` | `useTaskList`, `useDragAndDrop` |
| **Hook Files** | `camelCase.ts` | `useTaskList.ts` |
| **Classes** | `PascalCase` | `TaskService`, `AuthController` |
| **Interfaces** | `PascalCase` (prefix `I` for DTOs) | `ICreateTaskDto`, `User` |
| **Functions** | `camelCase` | `getTaskById`, `validateWorkflow` |
| **Variables** | `camelCase` | `taskList`, `currentUser` |
| **Constants** | `UPPER_SNAKE_CASE` | `MAX_FILE_SIZE`, `DEFAULT_PAGE_LIMIT` |
| **Enum** | `PascalCase` (key: `UPPER_SNAKE_CASE`) | `TaskStatus.IN_PROGRESS` |
| **Database Entities** | `PascalCase` (class), `snake_case` (table) | Class: `TaskComment`, Table: `task_comments` |
| **CSS Modules** | `camelCase` | `styles.taskCard`, `styles.boardColumn` |

### 2.1. File Naming Patterns

```
Frontend:
├── TaskCard.tsx                 # Component
├── TaskCard.module.css          # Component styles (CSS Modules)
├── TaskCard.test.tsx            # Component test
├── useTaskList.ts               # Custom hook
├── useTaskList.test.ts          # Hook test
├── task.types.ts                # Type definitions
├── task.constants.ts            # Constants
└── task.utils.ts                # Utility functions

Backend:
├── task.controller.ts           # Controller
├── task.service.ts              # Service
├── task.repository.ts           # Custom repository
├── task.module.ts               # NestJS module
├── task.entity.ts               # TypeORM entity
├── create-task.dto.ts           # DTO
├── task-response.dto.ts         # Response DTO
├── task.guard.ts                # Guard
├── task.decorator.ts            # Custom decorator
├── task.service.spec.ts         # Unit test
└── task.controller.e2e-spec.ts  # E2E test
```

---

## 3. Frontend Rules (React + TypeScript)

### 3.1. Component Structure

- **ONLY use Functional Components**. Do not use Class Components.
- Separate logic into custom hooks when component > 50 lines or logic is reused.

```tsx
// [yes] CORRECT - Clean component structure
import React from 'react';
import { Card, Tag } from 'antd';
import { useTaskDetail } from './useTaskDetail';
import { TaskPriority } from '@/types/task.types';
import styles from './TaskCard.module.css';

interface TaskCardProps {
  taskId: string;
  onEdit: (id: string) => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({ taskId, onEdit }) => {
  const { task, isLoading } = useTaskDetail(taskId);

  if (isLoading) return <Card loading />;

  return (
    <Card
      className={styles.taskCard}
      onClick={() => onEdit(taskId)}
    >
      <h4>{task.title}</h4>
      <Tag color={getPriorityColor(task.priority)}>{task.priority}</Tag>
    </Card>
  );
};
```

### 3.2. Custom Hooks

```typescript
// [yes] Hook contains logic, component only renders
export const useTaskDetail = (taskId: string) => {
  const { data, isLoading, error } = useQuery({
    queryKey: ['task', taskId],
    queryFn: () => taskApi.getById(taskId),
  });

  const updateMutation = useMutation({
    mutationFn: taskApi.update,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    },
  });

  return {
    task: data,
    isLoading,
    error,
    updateTask: updateMutation.mutate,
    isUpdating: updateMutation.isPending,
  };
};
```

### 3.3. State Management Rules

| Type State | Tools | Example |
|---|---|---|
| **Server State** (API data) | React Query | Tasks list, user profile, project data |
| **UI State** (local) | Zustand | Modal open/close, sidebar collapse, drag state |
| **Form State** | Ant Design Form / React Hook Form | Create task form, edit project form |
| **URL State** | React Router `useSearchParams` | Filters, pagination, active tab |

```typescript
// [no] WRONG - Use Zustand for server data
const useTaskStore = create((set) => ({
  tasks: [],
  fetchTasks: async () => {
    const tasks = await api.getTasks();
set({ tasks }); // [no] No cache, no refetch, no optimistic update
  },
}));

// [yes] CORRECT - React Query for server state
const useTaskList = (projectId: string, filters: TaskFilters) => {
  return useQuery({
    queryKey: ['tasks', projectId, filters],
    queryFn: () => taskApi.getList(projectId, filters),
    staleTime: 30_000,
  });
};

// [yes] CORRECT - Zustand ONLY for UI state
interface UIStore {
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
  activeModal: string | null;
  openModal: (modal: string) => void;
  closeModal: () => void;
}
```

### 3.4. Import Ordering

Import order **REQUIRED** in groups, separated by blank lines:

```typescript
// 1. React & React-related
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

// 2. Third-party libraries
import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, Button, Modal, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';

// 3. Internal modules (absolute imports with @/ alias)
import { useAuth } from '@/hooks/useAuth';
import { TaskCard } from '@/components/TaskCard';
import { taskApi } from '@/api/task.api';
import { Task, TaskStatus } from '@/types/task.types';
import { TASK_STATUS_LABELS } from '@/constants/task.constants';

// 4. Relative imports (same module)
import { useKanbanBoard } from './useKanbanBoard';
import { BoardColumn } from './BoardColumn';

// 5. Styles (always at the end)
import styles from './KanbanBoard.module.css';
```

### 3.5. Ant Design Usage Guidelines

- **Use Ant Design components** instead of building your own (Button, Table, Form, Modal, Notification, ...).
- **DO NOT override Ant Design styles directly**. Use CSS Modules or Ant Design `ConfigProvider` theme.
- **Use Ant Design Icons** consistently, do not mix icon libraries.
- **Form validation** uses Ant Design Form rules.

```tsx
// [yes] CORRECT - Use Ant Design Form
<Form
  form={form}
  layout="vertical"
  onFinish={handleSubmit}
>
  <Form.Item
    name="title"
    label="Task Title"
    rules={[
{ required: true, message: 'Please enter a title' },
{ max: 500, message: 'Max 500 characters' },
    ]}
  >
<Input placeholder="Enter task title" />
  </Form.Item>
</Form>

// [no] FALSE - Self-build validation logic
<input
  value={title}
  onChange={(e) => {
    if (e.target.value.length > 500) return;
    setTitle(e.target.value);
  }}
/>
{!title && <span className="error">Required</span>}
```

### 3.6. Error Handling (Frontend)

```typescript
// [yes] React Query error handling - global
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      onError: (error: ApiError) => {
message.error(error.message || 'An error occurred');
      },
    },
  },
});

// [yes] Component-level error handling
const { mutate: createTask } = useMutation({
  mutationFn: taskApi.create,
  onSuccess: () => {
message.success('Task created successfully');
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
  },
  onError: (error: ApiError) => {
    if (error.statusCode === 403) {
message.error('You do not have permission to perform this operation');
    }
  },
});
```

---

## 4. Backend Rules (NestJS + TypeScript)

### 4.1. Module Structure

Each module **REQUIRED** follows the structure:

```
Controller -> Service -> Repository -> Database
     ↓           ↓
   DTO      Entity/Type
```

- **Controller**: Only handles HTTP request/response, validation, routing. **Does NOT contain business logic**.
- **Service**: Contains all business logic. Can inject other services.
- **Repository**: Handles database queries. Use TypeORM Repository or Custom Repository.

```typescript
// [yes] Controller - only routing and response
@Controller('projects/:projectId/tasks')
@UseGuards(JwtAuthGuard, ProjectMemberGuard)
export class TaskController {
  constructor(private readonly taskService: TaskService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateTaskDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ApiResponse<TaskResponseDto>> {
    const task = await this.taskService.create(projectId, dto, user);
    return ApiResponse.created(task, 'Task created successfully');
  }
}

// [yes] Service - business logic
@Injectable()
export class TaskService {
  constructor(
    private readonly taskRepository: TaskRepository,
    private readonly projectService: ProjectService,
    private readonly notificationService: NotificationService,
  ) {}

  async create(
    projectId: string,
    dto: CreateTaskDto,
    user: AuthUser,
  ): Promise<TaskResponseDto> {
    const project = await this.projectService.findByIdOrFail(projectId);
    const taskKey = await this.generateTaskKey(project);

    const task = this.taskRepository.create({
      ...dto,
      key: taskKey,
      projectId,
      reporterId: user.id,
      status: TaskStatus.BACKLOG,
    });

    const savedTask = await this.taskRepository.save(task);
    await this.notificationService.notifyTaskCreated(savedTask);

    return TaskResponseDto.fromEntity(savedTask);
  }
}
```

### 4.2. DTO Validation

- **REQUIRED** use `class-validator` decorators for all DTOs.
- **REQUIRED** enable `ValidationPipe` globally.
- Response DTOs should use `class-transformer` `@Exclude()` / `@Expose()`.

```typescript
// [yes] Request DTO with validation
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsEnum,
  MaxLength,
  IsDateString,
} from 'class-validator';

export class CreateTaskDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(TaskPriority)
  @IsOptional()
  priority?: TaskPriority = TaskPriority.MEDIUM;

  @IsUUID()
  @IsOptional()
  assigneeId?: string;

  @IsUUID()
  @IsOptional()
  sprintId?: string;

  @IsUUID()
  @IsOptional()
  epicId?: string;

  @IsDateString()
  @IsOptional()
  startDate?: string;

  @IsDateString()
  @IsOptional()
  dueDate?: string;
}

// [yes] Response DTO - controls the returned data
export class TaskResponseDto {
  id: string;
  key: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee?: UserBriefDto;
  reporter: UserBriefDto;
  createdAt: Date;
  updatedAt: Date;

  static fromEntity(entity: Task): TaskResponseDto {
    const dto = new TaskResponseDto();
    dto.id = entity.id;
    dto.key = entity.key;
    dto.title = entity.title;
    dto.status = entity.status;
    dto.priority = entity.priority;
    dto.assignee = entity.assignee
      ? UserBriefDto.fromEntity(entity.assignee)
      : undefined;
    dto.reporter = UserBriefDto.fromEntity(entity.reporter);
    dto.createdAt = entity.createdAt;
    dto.updatedAt = entity.updatedAt;
    return dto;
  }
}
```

### 4.3. Error Handling (Backend)

- Use **Custom Exception Filters** for consistent error response.
- **DO NOT throw generic Error**, use NestJS HttpExceptions or Custom Exceptions.

```typescript
// [yes] Custom exceptions
export class TaskNotFoundException extends NotFoundException {
  constructor(taskId: string) {
    super(`Task with ID "${taskId}" not found`);
  }
}

export class WorkflowViolationException extends BadRequestException {
  constructor(from: TaskStatus, to: TaskStatus) {
    super(`Cannot transition task from "${from}" to "${to}"`);
  }
}

// [yes] Global exception filter
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let error = 'InternalServerError';
    let details: Record<string, unknown> | undefined;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const exResponse = exception.getResponse();
      if (typeof exResponse === 'object') {
        message = (exResponse as Record<string, string>).message || message;
        error = (exResponse as Record<string, string>).error || error;
      }
    }

    response.status(statusCode).json({
      statusCode,
      message,
      error,
      details,
      timestamp: new Date().toISOString(),
    });
  }
}
```

### 4.4. Database Queries

```typescript
// [yes] Simple queries - using Repository methods
const task = await this.taskRepository.findOne({
  where: { id: taskId, projectId },
  relations: ['assignee', 'reporter'],
});

// [yes] Complex queries - use QueryBuilder
const tasks = await this.taskRepository
  .createQueryBuilder('task')
  .leftJoinAndSelect('task.assignee', 'assignee')
  .leftJoinAndSelect('task.labels', 'labels')
  .where('task.projectId = :projectId', { projectId })
  .andWhere('task.status IN (:...statuses)', { statuses })
  .andWhere(assigneeId ? 'task.assigneeId = :assigneeId' : '1=1', { assigneeId })
  .orderBy('task.updatedAt', 'DESC')
  .skip(offset)
  .take(limit)
  .getManyAndCount();

// [no] WRONG - raw SQL
const tasks = await this.dataSource.query(
  `SELECT * FROM tasks WHERE project_id = '${projectId}'` // SQL Injection risk!
);
```

### 4.5. API Response Format Standard

All API responses **MANDATORY** follow the format:

```typescript
// Success Response
interface ApiResponse<T> {
  statusCode: number;
  message: string;
  data: T;
  meta?: PaginationMeta;
}

// Pagination Response
interface PaginatedResponse<T> {
  statusCode: number;
  message: string;
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Error Response
interface ErrorResponse {
  statusCode: number;
  message: string;
  error: string;
  details?: Record<string, unknown>;
  timestamp: string;
}
```

---

## 5. Code Quality Rules

### 5.1. ESLint + Prettier

```jsonc
// .eslintrc.js - Main rule
{
  "extends": [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "plugin:@typescript-eslint/recommended-requiring-type-checking",
    "prettier"
  ],
  "rules": {
    "@typescript-eslint/no-explicit-any": "error",
    "@typescript-eslint/no-unused-vars": ["error", { "argsIgnorePattern": "^_" }],
    "@typescript-eslint/explicit-function-return-type": ["warn", {
      "allowExpressions": true
    }],
    "no-console": ["warn", { "allow": ["warn", "error"] }],
    "no-debugger": "error",
    "prefer-const": "error",
    "no-var": "error",
    "eqeqeq": ["error", "always"],
    "curly": ["error", "all"],
    "max-lines-per-function": ["warn", { "max": 30, "skipBlankLines": true, "skipComments": true }],
    "max-lines": ["warn", { "max": 300, "skipBlankLines": true, "skipComments": true }],
    "complexity": ["warn", 10]
  }
}
```

```jsonc
// .prettierrc
{
  "semi": true,
  "trailingComma": "all",
  "singleQuote": true,
  "printWidth": 100,
  "tabWidth": 2,
  "endOfLine": "lf",
  "arrowParens": "always",
  "bracketSpacing": true
}
```

### 5.2. No Magic Numbers / Strings

```typescript
// [no] WRONG - magic numbers
if (password.length < 8) { ... }
const token = jwt.sign(payload, secret, { expiresIn: 900 });
if (files.length > 10) { ... }

// [yes] CORRECT - named constants
const MIN_PASSWORD_LENGTH = 8;
const ACCESS_TOKEN_EXPIRY_SECONDS = 900; // 15 minutes
const MAX_ATTACHMENTS_PER_TASK = 10;

if (password.length < MIN_PASSWORD_LENGTH) { ... }
const token = jwt.sign(payload, secret, { expiresIn: ACCESS_TOKEN_EXPIRY_SECONDS });
if (files.length > MAX_ATTACHMENTS_PER_TASK) { ... }
```

### 5.3. Function & File Length Limits

| Rule | Limit | Action |
|---|---|---|
| Max function/method length | **30 lines** (excluding blanks & comments) | Split into helper functions |
| Max file length | **300 lines** (excluding blanks & comments) | Split into separate modules |
| Max function parameters | **4 parameters** | Use object parameter |
| Cyclomatic complexity | **10** | Separate logic, use strategy pattern |

```typescript
// [no] WRONG - too many parameters
function createTask(
  title: string,
  description: string,
  priority: string,
  assigneeId: string,
  sprintId: string,
  epicId: string,
  startDate: Date,
  dueDate: Date,
) { ... }

// [yes] CORRECT - use object parameter
function createTask(params: CreateTaskParams): Promise<Task> { ... }
```

### 5.4. Mandatory Error Handling

- **Every async function MUST have error handling** or error propagation clearly.
- **Never swallow errors silently** (catch empty).
- Use `try-catch` in boundary layers (controller, API call).

```typescript
// [no] WRONG - swallow error
try {
  await sendEmail(user.email);
} catch (e) {
  // do nothing
}

// [yes] CORRECT - log or handle error
try {
  await sendEmail(user.email);
} catch (error) {
  this.logger.error(`Failed to send email to ${user.email}`, error);
// Decide: throw back, retry, or graceful degradation
}
```

### 5.5. Comments & Documentation

- **DO NOT comment obvious code**. Code must be self-documenting.
- **Comment WHY, don't comment WHAT**. Explain why, not what the code does.
- **JSDoc for public APIs** (services, utilities).
- **TODO format**: `// TODO(username): description - TICKET-ID`

```typescript
// [no] WRONG - obvious comment
// Get user by id
const user = await this.userService.findById(userId);

// [yes] CORRECT - comment explaining WHY
// We check project membership before task access to ensure
// users can only see tasks in projects they belong to
const isMember = await this.projectService.isMember(projectId, userId);

/**
 * Generates the next sequential task key for a project.
 * Format: PROJECT_KEY-SEQUENCE (e.g., PROJ-42)
 *
 * Uses database-level locking to prevent race conditions
 * when multiple tasks are created simultaneously.
 */
async generateTaskKey(project: Project): Promise<string> { ... }
```

---

## 6. General Best Practices

### 6.1. Immutability

- Prefer `const` over `let`. Do not use `var`.
- Prefer spread operator or `Object.freeze` for immutable objects.
- Do not mutate function parameters.

### 6.2. Early Return Pattern

```typescript
// [no] WRONG - deeply nested
async function processTask(taskId: string): Promise<void> {
  const task = await this.findById(taskId);
  if (task) {
    if (task.status !== TaskStatus.DONE) {
      if (task.assigneeId) {
        await this.notify(task.assigneeId);
      }
    }
  }
}

// [yes] CORRECT - early return
async function processTask(taskId: string): Promise<void> {
  const task = await this.findById(taskId);
  if (!task) return;
  if (task.status === TaskStatus.DONE) return;
  if (!task.assigneeId) return;

  await this.notify(task.assigneeId);
}
```

### 6.3. Async/Await

- **Always use `async/await`**, not `.then()/.catch()` chains.
- Use `Promise.all()` for parallel operations.
- **DO NOT use `await` in loop** when parallelizing is possible.

```typescript
// [no] WRONG - sequential in loop
for (const userId of userIds) {
  await this.notificationService.send(userId, notification);
}

// [yes] CORRECT - parallel
await Promise.all(
  userIds.map((userId) => this.notificationService.send(userId, notification)),
);
```
