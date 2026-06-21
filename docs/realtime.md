# Realtime Features - Project Management System (Jira Clone)

> The document describes the realtime architecture using Socket.IO, including authentication, room strategy, events, and frontend integration instructions.

---

## 1. Architectural Overview

### Socket.IO Architecture

The system uses **Socket.IO** with **Redis Adapter** to support realtime communication between server and client, while allowing horizontal scaling.

```mermaid
graph TB
    subgraph Clients["🖥️ Clients"]
        C1["Client 1<br/>(Project A member)"]
        C2["Client 2<br/>(Project A member)"]
        C3["Client 3<br/>(Project B member)"]
    end

    subgraph Server["⚙️ Backend Cluster"]
        subgraph Instance1["NestJS Instance 1"]
            GW1["Socket.IO Gateway"]
        end
        subgraph Instance2["NestJS Instance 2"]
            GW2["Socket.IO Gateway"]
        end
    end

    subgraph DataLayer["💾 Data Layer"]
        Redis["Redis<br/>(Pub/Sub Adapter)"]
    end

    C1 <-->|WebSocket| GW1
    C2 <-->|WebSocket| GW2
    C3 <-->|WebSocket| GW1

    GW1 <-->|Pub/Sub| Redis
    GW2 <-->|Pub/Sub| Redis
```

### Why use Redis Adapter?

| Problem | Solution |
|---|---|
| Multiple NestJS instances -> client connects to different instances | Redis Adapter broadcast events via Pub/Sub to all instances |
| Complex session stickiness | No sticky sessions required when using Redis Adapter |
| Horizontal scaling | Add instances without changing code |

---

## 2. JWT Authentication in Handshake

### Flow Authentication

```mermaid
sequenceDiagram
    participant C as Client (React)
    participant SIO as Socket.IO Server
    participant JWT as JWT Service
    participant Redis as Redis

    C->>SIO: connect({ query: { token: accessToken } })
    SIO->>SIO: Middleware: extractToken(handshake)
    SIO->>JWT: verify(token)

    alt Token valid
        JWT-->>SIO: Decoded payload { userId, email, role }
        SIO->>SIO: Attach user to socket.data
        SIO-->>C: Connection established [yes]
        SIO->>Redis: Track connected user
    end

    alt Token invalid / expired
        JWT-->>SIO: TokenExpiredError
        SIO-->>C: Connection rejected [no] (error: 'Unauthorized')
        Note over C: Client refreshes token,<br/>then reconnects
    end
```

### Backend Implementation

```typescript
// src/gateway/events.gateway.ts
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { Logger } from '@nestjs/common';

@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  },
  namespace: '/',
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(EventsGateway.name);

  constructor(private readonly jwtService: JwtService) {}

  async handleConnection(socket: Socket) {
    try {
      const token = socket.handshake.query.token as string;

      if (!token) {
        throw new Error('No token provided');
      }

      const payload = this.jwtService.verify(token);
      socket.data.user = payload; // { userId, email, role }

      this.logger.log(`Client connected: ${payload.userId}`);
    } catch (error) {
      this.logger.warn(`Connection rejected: ${error.message}`);
      socket.emit('error', { message: 'Unauthorized' });
      socket.disconnect();
    }
  }

  handleDisconnect(socket: Socket) {
    const userId = socket.data.user?.userId;
    this.logger.log(`Client disconnected: ${userId}`);
  }
}
```

### Socket.IO Module Setup

```typescript
// src/gateway/gateway.module.ts
import { Module } from '@nestjs/common';
import { EventsGateway } from './events.gateway';
import { JwtModule } from '@nestjs/jwt';
import { RedisIoAdapter } from './redis-io.adapter';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET,
    }),
  ],
  providers: [EventsGateway],
  exports: [EventsGateway],
})
export class GatewayModule {}
```

### Redis Adapter Setup

```typescript
// src/gateway/redis-io.adapter.ts
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import { INestApplicationContext } from '@nestjs/common';

export class RedisIoAdapter extends IoAdapter {
  private adapterConstructor: ReturnType<typeof createAdapter>;

  constructor(app: INestApplicationContext) {
    super(app);
  }

  async connectToRedis(): Promise<void> {
    const pubClient = createClient({
      url: process.env.REDIS_URL || 'redis://localhost:6379',
    });
    const subClient = pubClient.duplicate();

    await Promise.all([pubClient.connect(), subClient.connect()]);

    this.adapterConstructor = createAdapter(pubClient, subClient);
  }

  createIOServer(port: number, options?: any) {
    const server = super.createIOServer(port, options);
    server.adapter(this.adapterConstructor);
    return server;
  }
}
```

### Enable in `main.ts`

```typescript
// src/main.ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { RedisIoAdapter } from './gateway/redis-io.adapter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Setup Redis adapter for Socket.IO
  const redisIoAdapter = new RedisIoAdapter(app);
  await redisIoAdapter.connectToRedis();
  app.useWebSocketAdapter(redisIoAdapter);

  await app.listen(3001);
}
bootstrap();
```

---

## 3. Room Strategy

### Room Design

The system uses **project-based rooms** to broadcast events only to members of the relevant project.

```mermaid
graph LR
    subgraph RoomA["Room: project:uuid-project-a"]
        U1["User 1 (PM)"]
        U2["User 2 (Dev)"]
        U3["User 3 (Tester)"]
    end

    subgraph RoomB["Room: project:uuid-project-b"]
        U1b["User 1 (Member)"]
        U4["User 4 (PM)"]
    end

    subgraph Personal["Personal Rooms"]
        P1["Room: user:uuid-user-1"]
        P2["Room: user:uuid-user-2"]
    end

Note1["User 1 can be in multiple rooms<br/>at the same time"]
```

### Room Naming Convention

| Room | Format | Purpose |
|---|---|---|
| Project room | `project:{projectId}` | Broadcast task/comment/attachment events |
| User room | `user:{userId}` | Push personal notifications |

### Subscribe / Unsubscribe Events

```typescript
// Backend: Handle room subscription
@SubscribeMessage('board:subscribe')
async handleBoardSubscribe(
  @ConnectedSocket() socket: Socket,
  @MessageBody() data: { projectId: string },
) {
  const userId = socket.data.user.userId;

  // Verify user is member of project
  const isMember = await this.projectMembersService.isMember(
    data.projectId,
    userId,
  );

  if (!isMember) {
    socket.emit('error', { message: 'Not a project member' });
    return;
  }

  // Join project room
  const roomName = `project:${data.projectId}`;
  socket.join(roomName);

  // Also join personal notification room
  socket.join(`user:${userId}`);

  this.logger.log(`User ${userId} joined room ${roomName}`);
}

@SubscribeMessage('board:unsubscribe')
async handleBoardUnsubscribe(
  @ConnectedSocket() socket: Socket,
  @MessageBody() data: { projectId: string },
) {
  const roomName = `project:${data.projectId}`;
  socket.leave(roomName);
  this.logger.log(`User ${socket.data.user.userId} left room ${roomName}`);
}
```

---

## 4. Events Reference

### 4.1 Server -> Client Events

#### `task:created`

Plays when a new task is created in the project.

```typescript
// Payload
{
  event: 'task:created',
  room: 'project:{projectId}',
  payload: {
    id: 'uuid',
    key: 'PROJ-5',
    title: 'Implement login page',
    status: 'backlog',
    priority: 'high',
    assignee: {
      id: 'uuid',
      name: 'Jane Dev',
      avatar: 'https://...'
    },
    reporter: {
      id: 'uuid',
      name: 'John PM',
      avatar: 'https://...'
    },
    labels: [
      { id: 'uuid', name: 'Feature', color: '#00FF00' }
    ],
    createdAt: '2024-01-15T10:30:00Z'
  }
}
```

#### `task:updated`

Plays when the task is updated (title, description, priority, assignee, etc.).

```typescript
// Payload
{
  event: 'task:updated',
  room: 'project:{projectId}',
  payload: {
    taskId: 'uuid',
    changes: {
title: 'Updated title', // Only send fields that have changed
      priority: 'highest',
      assigneeId: 'uuid-new-assignee'
    },
    updatedBy: {
      id: 'uuid',
      name: 'John PM'
    },
    updatedAt: '2024-01-15T11:00:00Z'
  }
}
```

#### `task:deleted`

Plays when the task is deleted.

```typescript
// Payload
{
  event: 'task:deleted',
  room: 'project:{projectId}',
  payload: {
    taskId: 'uuid',
    deletedBy: {
      id: 'uuid',
      name: 'John PM'
    }
  }
}
```

#### `task:statusChanged`

Plays when a task changes status (most important for Kanban boards).

```typescript
// Payload
{
  event: 'task:statusChanged',
  room: 'project:{projectId}',
  payload: {
    taskId: 'uuid',
    taskKey: 'PROJ-5',
    oldStatus: 'in_progress',
    newStatus: 'review',
    updatedBy: {
      id: 'uuid',
      name: 'Jane Dev'
    },
    updatedAt: '2024-01-15T14:30:00Z'
  }
}
```

#### `comment:created`

Broadcast when there is a new comment on the task.

```typescript
// Payload
{
  event: 'comment:created',
  room: 'project:{projectId}',
  payload: {
    id: 'uuid',
    taskId: 'uuid',
parentId: null, // or 'uuid' if reply
    content: 'Looks good, moving to review.',
    user: {
      id: 'uuid',
      name: 'Jane Dev',
      avatar: 'https://...'
    },
    mentions: ['uuid-user-1', 'uuid-user-2'],
    createdAt: '2024-01-15T15:00:00Z'
  }
}
```

#### `comment:updated`

```typescript
// Payload
{
  event: 'comment:updated',
  room: 'project:{projectId}',
  payload: {
    id: 'uuid',
    taskId: 'uuid',
    content: 'Updated comment content.',
    updatedAt: '2024-01-15T15:05:00Z'
  }
}
```

#### `comment:deleted`

```typescript
// Payload
{
  event: 'comment:deleted',
  room: 'project:{projectId}',
  payload: {
    commentId: 'uuid',
    taskId: 'uuid'
  }
}
```

#### `attachment:created`

Plays when the file upload is complete (after the client confirms).

```typescript
// Payload
{
  event: 'attachment:created',
  room: 'project:{projectId}',
  payload: {
    id: 'uuid',
    taskId: 'uuid',
    fileName: 'screenshot.png',
    fileUrl: 'https://s3.../screenshot.png',
    fileSize: 1048576,
    mimeType: 'image/png',
    uploadedBy: {
      id: 'uuid',
      name: 'Jane Dev'
    },
    createdAt: '2024-01-15T15:30:00Z'
  }
}
```

#### `notification:new`

Broadcast to the user's **personal room** (not the project room).

```typescript
// Payload
{
  event: 'notification:new',
  room: 'user:{userId}',    // Personal room
  payload: {
    id: 'uuid',
    type: 'assignment',     // assignment | comment | mention | deadline
    actor: {
      id: 'uuid',
      name: 'John PM',
      avatar: 'https://...'
    },
    entityType: 'task',
    entityId: 'uuid',
    message: 'John PM assigned you to PROJ-5',
    createdAt: '2024-01-15T10:31:00Z'
  }
}
```

### 4.2 Client -> Server Events

#### `board:subscribe`

Client sends when opening Board page to receive realtime updates.

```typescript
// Payload
{
  event: 'board:subscribe',
  payload: {
    projectId: 'uuid-project-id'
  }
}
```

**Server behavior:**
1. Verify user is a member of the project
2. Join socket into room `project:{projectId}`
3. Join socket into room `user:{userId}` (for notifications)

#### `board:unsubscribe`

Client sends when leaving Board page.

```typescript
// Payload
{
  event: 'board:unsubscribe',
  payload: {
    projectId: 'uuid-project-id'
  }
}
```

**Server behavior:**
1. Leave room `project:{projectId}`

### 4.3 Events Summary Table

| Event | Direction | Room | Trigger |
|---|---|---|---|
| `task:created` | Server -> Client | `project:{id}` | POST /tasks |
| `task:updated` | Server -> Client | `project:{id}` | PATCH /tasks/:id |
| `task:deleted` | Server -> Client | `project:{id}` | DELETE /tasks/:id |
| `task:statusChanged` | Server -> Client | `project:{id}` | PATCH /tasks/:id (status) |
| `comment:created` | Server -> Client | `project:{id}` | POST /tasks/:id/comments |
| `comment:updated` | Server -> Client | `project:{id}` | PATCH /comments/:id |
| `comment:deleted` | Server -> Client | `project:{id}` | DELETE /comments/:id |
| `attachment:created` | Server -> Client | `project:{id}` | POST /tasks/:id/attachments |
| `notification:new` | Server -> Client | `user:{id}` | Various triggers |
| `board:subscribe` | Client -> Server | - | User opens board |
| `board:unsubscribe` | Client -> Server | - | User leaves board |

---

## 5. Reconnection Handling

### Client-side Reconnection Strategy

```mermaid
statechart-v2
```

```mermaid
graph TD
    A["Connected [yes]"] -->|"Network loss / Server restart"| B["Disconnected [no]"]
    B -->|"Auto-reconnect (exponential backoff)"| C{"Token valid?"}
    C -->|Yes| D["Reconnected [yes]"]
    C -->|No / Expired| E["Refresh Token"]
    E -->|Success| F["Reconnect with new token"]
    F --> D
    E -->|Failed| G["Redirect to Login"]
    D -->|"Re-subscribe rooms"| H["board:subscribe"]
    H -->|"Refetch latest data"| I["React Query invalidate"]
    I --> A
```

### Reconnection Configuration

```typescript
// Frontend: Socket.IO client config
const socket = io(SOCKET_URL, {
  // Authentication
  query: {
    token: getAccessToken(),
  },

  // Reconnection settings
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,        // Start at 1s
  reconnectionDelayMax: 30000,    // Max 30s
  randomizationFactor: 0.5,      // Jitter

  // Transport
  transports: ['websocket', 'polling'], // WebSocket first, fallback to polling
  timeout: 10000,
});
```

### Reconnection Event Handlers

```typescript
// Frontend: Handle reconnection
socket.on('connect', () => {
  console.log('[yes] Socket connected');

  // Re-subscribe to current project room
  if (currentProjectId) {
    socket.emit('board:subscribe', { projectId: currentProjectId });
  }

  // Invalidate React Query cache to get fresh data
  queryClient.invalidateQueries({ queryKey: ['tasks'] });
  queryClient.invalidateQueries({ queryKey: ['notifications'] });
});

socket.on('disconnect', (reason) => {
  console.warn('[no] Socket disconnected:', reason);

  if (reason === 'io server disconnect') {
    // Server disconnected us - might be token expired
    // Try refreshing token before reconnecting
    refreshToken().then((newToken) => {
      socket.io.opts.query = { token: newToken };
      socket.connect();
    });
  }
  // Otherwise, Socket.IO auto-reconnects
});

socket.on('connect_error', (error) => {
  console.error('Socket connection error:', error.message);

  if (error.message === 'Unauthorized') {
    // Token expired - refresh and retry
    refreshToken()
      .then((newToken) => {
        socket.io.opts.query = { token: newToken };
        socket.connect();
      })
      .catch(() => {
        // Refresh failed - redirect to login
        window.location.href = '/login';
      });
  }
});
```

---

## 6. Frontend Integration Guide

### 6.1 `useSocket` Hook

```typescript
// src/hooks/useSocket.ts
import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../store/useAuthStore';
import { useQueryClient } from '@tanstack/react-query';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';

export function useSocket() {
  const socketRef = useRef<Socket | null>(null);
  const { accessToken, refreshAccessToken } = useAuthStore();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!accessToken) return;

    const socket = io(SOCKET_URL, {
      query: { token: accessToken },
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 30000,
      transports: ['websocket', 'polling'],
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('🔌 Socket connected');
    });

    socket.on('disconnect', (reason) => {
      console.warn('🔌 Socket disconnected:', reason);
    });

    socket.on('connect_error', async (error) => {
      if (error.message === 'Unauthorized') {
        try {
          const newToken = await refreshAccessToken();
          socket.io.opts.query = { token: newToken };
          socket.connect();
        } catch {
          window.location.href = '/login';
        }
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [accessToken]);

  const subscribe = useCallback((projectId: string) => {
    socketRef.current?.emit('board:subscribe', { projectId });
  }, []);

  const unsubscribe = useCallback((projectId: string) => {
    socketRef.current?.emit('board:unsubscribe', { projectId });
  }, []);

  const on = useCallback((event: string, handler: (data: any) => void) => {
    socketRef.current?.on(event, handler);
    return () => {
      socketRef.current?.off(event, handler);
    };
  }, []);

  return {
    socket: socketRef.current,
    subscribe,
    unsubscribe,
    on,
    isConnected: socketRef.current?.connected ?? false,
  };
}
```

### 6.2 Board Page Integration

```typescript
// src/pages/board/BoardPage.tsx
import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useSocket } from '../../hooks/useSocket';
import { KanbanBoard } from '../../components/board/KanbanBoard';
import { notification } from 'antd';

export function BoardPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { subscribe, unsubscribe, on } = useSocket();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!projectId) return;

    // Subscribe to project room
    subscribe(projectId);

    // Listen for realtime events
    const cleanups = [
      // Task events -> invalidate task queries
      on('task:created', (data) => {
        queryClient.invalidateQueries({
          queryKey: ['tasks', projectId],
        });
        notification.info({
          message: `New task: ${data.key}`,
          description: data.title,
        });
      }),

      on('task:statusChanged', (data) => {
        // Optimistic update: move card in cache
        queryClient.setQueryData(
          ['tasks', projectId],
          (oldTasks: any[]) => {
            if (!oldTasks) return oldTasks;
            return oldTasks.map((task) =>
              task.id === data.taskId
                ? { ...task, status: data.newStatus }
                : task,
            );
          },
        );
      }),

      on('task:updated', (data) => {
        queryClient.invalidateQueries({
          queryKey: ['tasks', projectId],
        });
      }),

      on('task:deleted', (data) => {
        queryClient.invalidateQueries({
          queryKey: ['tasks', projectId],
        });
      }),

      // Comment events
      on('comment:created', (data) => {
        queryClient.invalidateQueries({
          queryKey: ['comments', data.taskId],
        });
      }),

      // Attachment events
      on('attachment:created', (data) => {
        queryClient.invalidateQueries({
          queryKey: ['attachments', data.taskId],
        });
      }),
    ];

    return () => {
      unsubscribe(projectId);
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [projectId]);

  return <KanbanBoard projectId={projectId!} />;
}
```

### 6.3 Notification Integration

```typescript
// src/hooks/useNotifications.ts
import { useEffect, useState } from 'react';
import { useSocket } from './useSocket';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationService } from '../services/notificationService';

export function useNotifications() {
  const { on } = useSocket();
  const queryClient = useQueryClient();
  const [unreadCount, setUnreadCount] = useState(0);

  // Fetch notifications
  const { data: notifications } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationService.getAll(),
  });

  // Listen for new notifications in realtime
  useEffect(() => {
    const cleanup = on('notification:new', (data) => {
      // Add to cache immediately
      queryClient.setQueryData(
        ['notifications'],
        (old: any) => ({
          ...old,
          data: [data, ...(old?.data || [])],
          total: (old?.total || 0) + 1,
        }),
      );

      // Increment unread count
      setUnreadCount((prev) => prev + 1);

      // Show browser notification (if permitted)
      if (Notification.permission === 'granted') {
        new Notification('Project Management', {
          body: data.message,
          icon: '/favicon.ico',
        });
      }
    });

    return cleanup;
  }, [on, queryClient]);

  return {
    notifications: notifications?.data || [],
    unreadCount,
    total: notifications?.total || 0,
  };
}
```

---

## 7. Backend: Emitting Events

### Service-Level Event Emission

```typescript
// src/modules/tasks/tasks.service.ts
import { Injectable } from '@nestjs/common';
import { EventsGateway } from '../../gateway/events.gateway';

@Injectable()
export class TasksService {
  constructor(
    private readonly eventsGateway: EventsGateway,
    // ... other dependencies
  ) {}

  async createTask(dto: CreateTaskDto, currentUser: User) {
    // 1. Create task in DB
    const task = await this.taskRepository.save({
      ...dto,
      reporterId: currentUser.id,
      key: await this.generateTaskKey(dto.projectId),
    });

    // 2. Load relations for response
    const taskWithRelations = await this.taskRepository.findOne({
      where: { id: task.id },
      relations: ['assignee', 'reporter', 'labels'],
    });

    // 3. Emit realtime event to project room
    this.eventsGateway.server
      .to(`project:${dto.projectId}`)
      .emit('task:created', taskWithRelations);

    // 4. Create notification if assignee is set
    if (dto.assigneeId) {
      await this.notificationsService.create({
        userId: dto.assigneeId,
        actorId: currentUser.id,
        type: 'assignment',
        entityType: 'task',
        entityId: task.id,
      });

      // Emit notification to assignee's personal room
      this.eventsGateway.server
        .to(`user:${dto.assigneeId}`)
        .emit('notification:new', {
          type: 'assignment',
          message: `${currentUser.name} assigned you to ${task.key}`,
          // ...
        });
    }

    return taskWithRelations;
  }

  async updateTaskStatus(taskId: string, newStatus: TaskStatus, currentUser: User) {
    const task = await this.taskRepository.findOne({
      where: { id: taskId },
    });

    const oldStatus = task.status;

    // Validate workflow transition
    this.validateStatusTransition(oldStatus, newStatus, currentUser);

    // Update
    task.status = newStatus;
    await this.taskRepository.save(task);

    // Log history
    await this.taskHistoryRepository.save({
      taskId,
      fieldName: 'status',
      oldValue: oldStatus,
      newValue: newStatus,
      updatedBy: currentUser.id,
    });

    // Emit to project room
    this.eventsGateway.server
      .to(`project:${task.projectId}`)
      .emit('task:statusChanged', {
        taskId: task.id,
        taskKey: task.key,
        oldStatus,
        newStatus,
        updatedBy: {
          id: currentUser.id,
          name: currentUser.name,
        },
        updatedAt: new Date().toISOString(),
      });

    return task;
  }
}
```

---

## 8. Testing Realtime Features

### Manual Testing

```bash
# Install Socket.IO client CLI tool
npm install -g socket.io-client-tool

# Connect and test
sio http://localhost:3001 \
  --query "token=<your_jwt_token>" \
  --emit "board:subscribe" '{"projectId":"uuid"}'
```

### Integration Test Example

```typescript
// test/e2e/socket.e2e-spec.ts
import { io, Socket } from 'socket.io-client';

describe('Socket.IO Events (e2e)', () => {
  let socket: Socket;

  beforeAll((done) => {
    socket = io('http://localhost:3001', {
      query: { token: testJwtToken },
    });
    socket.on('connect', done);
  });

  afterAll(() => {
    socket.disconnect();
  });

  it('should receive task:created event after subscribing', (done) => {
    // Subscribe to project
    socket.emit('board:subscribe', { projectId: testProjectId });

    // Listen for event
    socket.on('task:created', (data) => {
      expect(data).toHaveProperty('id');
      expect(data).toHaveProperty('key');
      expect(data).toHaveProperty('title');
      done();
    });

    // Trigger task creation via API
    createTaskViaApi(testProjectId);
  });
});
```

---

## 9. Performance & Best Practices

### Do's [yes]

| Practice | Description |
|---|---|
| Only emit necessary data | Do not send the entire entity - only send the fields needed for UI update |
| Verify membership before joining room | Avoid unauthorized access |
| Use Redis Adapter | Required for multi-instance deployment |
| Client-side React Query invalidation | Combine cache invalidation with realtime events |
| Reconnect + re-subscribe | Always re-subscribe rooms after reconnecting |

### Don'ts [no]

| Anti-pattern | Reason |
|---|---|
| Sending sensitive data via socket | Access tokens, passwords - NEVER |
| Broadcast to all connected clients | Just emit to relevant rooms |
| Use socket instead of API for mutations | Socket is only used for notifications, mutations are still via REST API |
| Store business state in socket | Socket is stateless - state belongs to DB/Redis |
