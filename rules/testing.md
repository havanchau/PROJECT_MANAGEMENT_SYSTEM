# Testing Standards - Project Management System

> Testing standards for the entire project. Testing **NOT optional** - is a mandatory requirement before merging code.

---

## 1. Testing Strategy Overview

```
┌─────────────────────────────────────────────────┐
│ E2E Tests (at least) │ ← Full flow testing
│ Integration Tests (moderate) │ ← Test API endpoints
│ Unit Tests (most) │ ← Individual logic tests
└─────────────────────────────────────────────────┘
         Testing Pyramid
```

| Layers | Tools | Purpose | Coverage Target |
|---|---|---|---|
| **Unit Tests** | Jest | Test individual logic (services, utils) | **>= 60%** for services |
| **Integration Tests** | Jest + Supertest | Test API endpoints with real DB | All major endpoints |
| **E2E Tests** | Cypress / Playwright | Test full user flow | Critical paths |
| **Frontend Tests** | React Testing Library | Test component behavior | Key components |

---

## 2. Test File Naming Convention

| Test Type | Pattern | Location |
|---|---|---|
| **Unit test** (Backend) | `*.spec.ts` | Same directory as source file |
| **Unit test** (Frontend) | `*.test.tsx` / `*.test.ts` | Same directory as source file |
| **E2E test** (Backend) | `*.e2e-spec.ts` | `/backend/test/` |
| **E2E test** (Frontend) | `*.cy.ts` | `/frontend/cypress/e2e/` |

### 2.1. For example

```
backend/src/modules/task/
├── task.service.ts
├── task.service.spec.ts          # ← Unit test for service
├── task.controller.ts
└── task.controller.spec.ts       # ← Unit test for controller (optional)

backend/test/
├── task.e2e-spec.ts              # ← E2E test for task APIs
├── auth.e2e-spec.ts
└── jest-e2e.json

frontend/src/pages/board/
├── BoardPage.tsx
├── BoardPage.test.tsx            # ← Component test
├── useKanbanBoard.ts
└── useKanbanBoard.test.ts        # ← Hook test
```

---

## 3. Test Structure - AAA Pattern

**MANDATORY** use the pattern **Arrange -> Act -> Assert** for all test cases:

```typescript
describe('TaskService', () => {
  let service: TaskService;
  let taskRepository: MockType<Repository<Task>>;

  beforeEach(async () => {
// Setup - create testing module
    const module = await Test.createTestingModule({
      providers: [
        TaskService,
        {
          provide: getRepositoryToken(Task),
          useFactory: repositoryMockFactory,
        },
      ],
    }).compile();

    service = module.get(TaskService);
    taskRepository = module.get(getRepositoryToken(Task));
  });

  describe('create', () => {
    it('should create a task with auto-generated key', async () => {
// [yes] ARRANGE - Prepare data
      const projectId = 'project-uuid';
      const dto: CreateTaskDto = {
        title: 'Implement login',
        priority: TaskPriority.HIGH,
      };
      const user: AuthUser = { id: 'user-uuid', email: 'test@test.com' };
      const expectedTask = {
        id: 'task-uuid',
        key: 'PROJ-1',
        ...dto,
        projectId,
        reporterId: user.id,
        status: TaskStatus.BACKLOG,
      };

      taskRepository.create.mockReturnValue(expectedTask);
      taskRepository.save.mockResolvedValue(expectedTask);

// [yes] ACT - Perform action
      const result = await service.create(projectId, dto, user);

// [yes] ASSERT - Check the results
      expect(result).toBeDefined();
      expect(result.key).toBe('PROJ-1');
      expect(result.status).toBe(TaskStatus.BACKLOG);
      expect(result.reporterId).toBe(user.id);
      expect(taskRepository.save).toHaveBeenCalledTimes(1);
    });

    it('should throw NotFoundException when project does not exist', async () => {
      // ARRANGE
      const projectId = 'non-existent';
      const dto: CreateTaskDto = { title: 'Test' };
      const user: AuthUser = { id: 'user-uuid' };

      projectService.findByIdOrFail.mockRejectedValue(
        new NotFoundException('Project not found'),
      );

      // ACT & ASSERT
      await expect(service.create(projectId, dto, user))
        .rejects
        .toThrow(NotFoundException);
    });
  });
});
```

---

## 4. Unit Testing (Backend)

### 4.1. What to Unit Test

| [yes] REQUIRED TEST | ⚡ Should Test | [no] NO Test needed |
|---|---|---|
| Service business logic | Controller routing | Entity/DTO definitions |
| Workflow validation | Custom guards | Simple getters/setters |
| Utility functions | Custom pipes | Config files |
| Custom exceptions | Interceptors | Module imports |
| Data transformation | Middleware | Third-party library code |

### 4.2. Coverage Requirements

| Module | Minimum Coverage | Target |
|---|---|---|
| **Services** | **60%** (required) | 80% |
| **Utils/Helpers** | **80%** (required) | 90% |
| **Guards** | 50% | 70% |
| **Controllers** | Optional | 50% |
| **DTOs/Entities** | Optional | - |

### 4.3. Test Naming Convention

```typescript
describe('ClassName', () => {
  describe('methodName', () => {
    it('should [expected behavior] when [condition]', () => { ... });
  });
});
```

**For example:**

```typescript
describe('WorkflowService', () => {
  describe('validateTransition', () => {
    it('should allow transition from todo to in_progress', () => { ... });
    it('should reject transition from backlog to done', () => { ... });
    it('should allow admin to skip workflow steps', () => { ... });
    it('should throw WorkflowViolationException for invalid transition', () => { ... });
  });

  describe('getAvailableTransitions', () => {
    it('should return [todo, in_progress] for backlog status', () => { ... });
    it('should return [in_progress] when reopening done task', () => { ... });
  });
});
```

### 4.4. One Assertion Concept Per Test

```typescript
// [no] WRONG - too many unrelated assertions
it('should create task', async () => {
  const result = await service.create(dto);
  expect(result.id).toBeDefined();
  expect(result.key).toBe('PROJ-1');
  expect(result.status).toBe('backlog');
  expect(notificationService.notify).toHaveBeenCalled();
  expect(historyService.log).toHaveBeenCalledWith('created');
});

// [yes] CORRECT - separate, each test tests 1 concept
it('should create task with backlog status', async () => {
  const result = await service.create(dto);
  expect(result.status).toBe('backlog');
});

it('should generate auto-incremented task key', async () => {
  const result = await service.create(dto);
  expect(result.key).toBe('PROJ-1');
});

it('should notify assignee when task is created', async () => {
  await service.create(dto);
  expect(notificationService.notify).toHaveBeenCalledWith(
    expect.objectContaining({ type: 'assignment' }),
  );
});
```

---

## 5. Integration Testing (API)

### 5.1. Setup

```typescript
// test/task.e2e-spec.ts
describe('Task API (e2e)', () => {
  let app: INestApplication;
  let authToken: string;
  let projectId: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    // Login to get auth token
    const loginResponse = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'test@test.com', password: 'password123' });
    authToken = loginResponse.body.data.accessToken;

    // Create test project
    const projectResponse = await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Test Project', key: 'TEST' });
    projectId = projectResponse.body.data.id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/v1/projects/:projectId/tasks', () => {
    it('should create a task and return 201', async () => {
      const response = await request(app.getHttpServer())
        .post(`/api/v1/projects/${projectId}/tasks`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'E2E Test Task',
          priority: 'high',
        })
        .expect(201);

      expect(response.body.data).toMatchObject({
        title: 'E2E Test Task',
        priority: 'high',
        status: 'backlog',
        key: expect.stringMatching(/^TEST-\d+$/),
      });
    });

    it('should return 400 when title is missing', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/projects/${projectId}/tasks`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ priority: 'high' })
        .expect(400);
    });

    it('should return 401 when not authenticated', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/projects/${projectId}/tasks`)
        .send({ title: 'Task' })
        .expect(401);
    });

    it('should return 403 when user is viewer', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/projects/${projectId}/tasks`)
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({ title: 'Task' })
        .expect(403);
    });
  });
});
```

### 5.2. Integration Test Checklist

Each API endpoint **MANDATORY** tests the following cases:

- [ ] [yes] Happy path - valid request
- [ ] 🔐 Authentication - no token -> 401
- [ ] 🔒 Authorization - insufficient permissions -> 403
- [ ] [no] Validation - invalid request -> 400
- [ ] 🔍 Not Found - resource does not exist -> 404
- [ ] [warning] Edge cases - boundary values, empty data

---

## 6. Mock Strategy

### 6.1. What to Mock

| [yes] Mock | [no] NOT Mock |
|---|---|
| Database repositories | Business logic being tested |
| External API calls (S3, email) | Utility functions (unless complex) |
| Other services (when unit test) | Data transformations |
| Redis, Socket.IO | Simple calculations |
| Time/Date (when needed deterministic) | |

### 6.2. Repository Mock Factory

```typescript
// test/utils/mock-repository.factory.ts
export type MockType<T> = {
  [P in keyof T]?: jest.Mock;
};

export const repositoryMockFactory = (): MockType<Repository<unknown>> => ({
  find: jest.fn(),
  findOne: jest.fn(),
  findOneBy: jest.fn(),
  save: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  remove: jest.fn(),
  createQueryBuilder: jest.fn(() => ({
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
    getManyAndCount: jest.fn(),
    getOne: jest.fn(),
  })),
});
```

### 6.3. Service Mock

```typescript
// When test controller, mock service
const mockTaskService = {
  create: jest.fn(),
  findById: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  findAll: jest.fn(),
};

const module = await Test.createTestingModule({
  controllers: [TaskController],
  providers: [
    { provide: TaskService, useValue: mockTaskService },
  ],
}).compile();
```

### 6.4. Mock External Services

```typescript
// Mock S3
const mockS3Service = {
  generatePresignedUrl: jest.fn().mockResolvedValue({
    url: 'https://s3.example.com/presigned-url',
    key: 'uploads/file.pdf',
  }),
  deleteObject: jest.fn().mockResolvedValue(undefined),
};

// Mock Redis
const mockRedisService = {
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
};
```

---

## 7. Frontend Testing

### 7.1. React Testing Library Philosophy

> Test behavior, **NOT** implementation details.
>
> - Kent C. Dodds

```typescript
// [no] WRONG - test implementation
it('should set loading state to true', () => {
  const { result } = renderHook(() => useTaskList());
  expect(result.current.isLoading).toBe(true);
});

// [yes] CORRECT - test behavior (user sees)
it('should show loading spinner while tasks are fetching', () => {
  render(<TaskList projectId="uuid" />);
  expect(screen.getByRole('progressbar')).toBeInTheDocument();
});

it('should display task list after loading', async () => {
  render(<TaskList projectId="uuid" />);
  await waitFor(() => {
    expect(screen.getByText('PROJ-1: Implement login')).toBeInTheDocument();
  });
});
```

### 7.2. Frontend Testing Priorities

| [yes] REQUIRED TEST | ⚡ Should Test | [no] NO Test needed |
|---|---|---|
| Form validation & submission | Loading/error states | Static text/layout |
| User interactions (click, drag) | Conditional rendering | CSS styling |
| Route navigation | Custom hooks | Ant Design components |
| Permission-based UI | API integration | Third-party components |
| Error boundaries | | |

### 7.3. Component Test Example

```tsx
// TaskCard.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { TaskCard } from './TaskCard';

describe('TaskCard', () => {
  const mockTask = {
    id: 'uuid',
    key: 'PROJ-1',
    title: 'Implement login',
    status: 'in_progress',
    priority: 'high',
    assignee: { name: 'Nguyen Van A', avatar: null },
  };

  it('should display task key and title', () => {
    render(<TaskCard task={mockTask} onEdit={jest.fn()} />);

    expect(screen.getByText('PROJ-1')).toBeInTheDocument();
    expect(screen.getByText('Implement login')).toBeInTheDocument();
  });

  it('should display priority badge', () => {
    render(<TaskCard task={mockTask} onEdit={jest.fn()} />);

    expect(screen.getByText('high')).toBeInTheDocument();
  });

  it('should call onEdit with task id when clicked', () => {
    const onEdit = jest.fn();
    render(<TaskCard task={mockTask} onEdit={onEdit} />);

    fireEvent.click(screen.getByRole('article'));

    expect(onEdit).toHaveBeenCalledWith('uuid');
  });

  it('should display assignee avatar', () => {
    render(<TaskCard task={mockTask} onEdit={jest.fn()} />);

    expect(screen.getByText('N')).toBeInTheDocument(); // Avatar fallback
  });
});
```

### 7.4. Hook Test Example

```typescript
// useTaskList.test.ts
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useTaskList } from './useTaskList';

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe('useTaskList', () => {
  it('should fetch tasks for given project', async () => {
    const { result } = renderHook(
      () => useTaskList('project-uuid', {}),
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toHaveLength(5);
  });
});
```

---

## 8. Test Data Management

### 8.1. Test Fixtures

```typescript
// test/fixtures/task.fixture.ts
export const taskFixture = {
  valid: {
    title: 'Implement Kanban board',
    description: 'Add drag and drop functionality',
    priority: TaskPriority.HIGH,
  },
  minimal: {
    title: 'Minimal task',
  },
  withAllFields: {
    title: 'Full task',
    description: 'Description',
    priority: TaskPriority.MEDIUM,
    assigneeId: 'user-uuid',
    sprintId: 'sprint-uuid',
    epicId: 'epic-uuid',
    startDate: '2026-06-15',
    dueDate: '2026-06-30',
  },
};

export const createTaskEntity = (overrides?: Partial<Task>): Task => ({
  id: 'task-uuid',
  key: 'PROJ-1',
  title: 'Test task',
  status: TaskStatus.BACKLOG,
  priority: TaskPriority.MEDIUM,
  createdAt: new Date('2026-06-15'),
  updatedAt: new Date('2026-06-15'),
  ...overrides,
});
```

### 8.2. Database Seeding (E2E Tests)

```typescript
// test/utils/seed-database.ts
export async function seedTestDatabase(dataSource: DataSource): Promise<TestData> {
  // Create test user
  const user = await dataSource.getRepository(User).save({
    name: 'Test User',
    email: 'test@test.com',
    password: await bcrypt.hash('password123', 10),
    role: 'user',
  });

  // Create test project
  const project = await dataSource.getRepository(Project).save({
    name: 'Test Project',
    key: 'TEST',
    ownerId: user.id,
  });

  return { user, project };
}

export async function cleanTestDatabase(dataSource: DataSource): Promise<void> {
  const entities = dataSource.entityMetadatas;
  for (const entity of entities) {
    const repository = dataSource.getRepository(entity.name);
    await repository.query(`TRUNCATE TABLE "${entity.tableName}" CASCADE`);
  }
}
```

---

## 9. Running Tests

### 9.1. Scripts

```json
{
  "scripts": {
    "test": "jest",
    "test:watch": "jest --watch",
    "test:cov": "jest --coverage",
    "test:debug": "node --inspect-brk -r tsconfig-paths/register -r ts-node/register node_modules/.bin/jest --runInBand",
    "test:e2e": "jest --config ./test/jest-e2e.json --runInBand",
    "test:ci": "jest --coverage --ci --reporters=default --reporters=jest-junit"
  }
}
```

### 9.2. Jest Configuration

```typescript
// jest.config.ts
export default {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  collectCoverageFrom: [
    '**/*.service.ts',
    '**/*.utils.ts',
    '**/*.guard.ts',
    '!**/node_modules/**',
    '!**/dist/**',
  ],
  coverageDirectory: '../coverage',
  coverageThreshold: {
    global: {
      branches: 50,
      functions: 60,
      lines: 60,
      statements: 60,
    },
  },
  testEnvironment: 'node',
  moduleNameMapper: {
    '@common/(.*)': '<rootDir>/common/$1',
    '@modules/(.*)': '<rootDir>/modules/$1',
    '@config/(.*)': '<rootDir>/config/$1',
  },
};
```

---

## 10. Testing Anti-Patterns

### 10.1. DO NOT do it

| Anti-Pattern | Problem | Solution |
|---|---|---|
| Test implementation details | Brittle tests, break on refactor | Test behavior/output |
| Shared mutable state between tests | Flaky, order-dependent | `beforeEach` reset state |
| `await sleep(1000)` in tests | Slow, flaky | Use `waitFor`, proper mocking |
| Too many mocks | Test mocks, not test code | Only mock dependencies |
| Giant test files (> 500 lines) | Difficult to maintain | Split by feature |
| No assertions | Test always passes | There is always `expect()` |
| Test private methods | Tight coupling | Test qua public API |
| Copy-paste test code | Duplication | Extract helpers/fixtures |
