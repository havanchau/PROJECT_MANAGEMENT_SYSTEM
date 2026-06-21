# TICKET-057: Implement Notification APIs

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-057                                 |
| **Phase**          | Phase 4 - Collaboration & Realtime         |
| **Module**         | Backend / Notifications                    |
| **Priority**       | High                                       |
| **Estimated Effort** | 3 Story Points                           |
| **Dependencies**   | TICKET-056 (Notification Service)          |

---

## Description

Create NotificationController with REST APIs for notification management: get list of notifications, mark as read, and mark all as read.

### Main mission:
1. `GET /notifications` - Get the list of notifications of the current user (paginated)
2. `PATCH /notifications/:id/read` - Mark notification as read
3. `POST /notifications/read-all` - Mark all notifications as read
4. Response includes unread count
5. Create a NotificationController with proper guards and decorators

---

## Acceptance Criteria

- [ ] `GET /notifications` returns paginated notifications sorted by `created_at` DESC
- [ ] Response includes `unreadCount` field
- [ ] Pagination works properly (query params: `page`, `limit`)
- [ ] Each notification includes actor info (name, avatar)
- [ ] `PATCH /notifications/:id/read` updates `is_read = true`
- [ ] `PATCH /notifications/:id/read` returns 404 if the notification does not belong to the current user
- [ ] `POST /notifications/read-all` marks all unread -> read for current user
- [ ] All endpoints require authentication (JWT guard)
- [ ] Swagger/OpenAPI documentation for all endpoints
- [ ] Response DTOs are defined correctly

---

## Technical Notes

### Controller Structure:
```typescript
@Controller('notifications')
@UseGuards(JwtAuthGuard)
@ApiTags('Notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  @ApiOperation({ summary: 'Get current user notifications' })
  async getNotifications(
    @CurrentUser() user: User,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 20,
  ): Promise<PaginatedNotificationResponseDto> {
    return this.notificationService.getUserNotifications(user.id, page, limit);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark notification as read' })
  async markAsRead(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.notificationService.markAsRead(id, user.id);
  }

  @Post('read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  async markAllAsRead(@CurrentUser() user: User): Promise<void> {
    return this.notificationService.markAllAsRead(user.id);
  }
}
```

### Response DTO:
```typescript
export class NotificationResponseDto {
  id: string;
  type: NotificationType;
  entityType: string;
  entityId: string;
  isRead: boolean;
  createdAt: Date;
  actor: {
    id: string;
    name: string;
    avatar: string;
  };
  // Generated message based on type
  message: string;
}

export class PaginatedNotificationResponseDto {
  notifications: NotificationResponseDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  unreadCount: number;
}
```

### Message Generation:
```typescript
// Generate human-readable message based on notification type
getNotificationMessage(notification: Notification): string {
  switch (notification.type) {
    case 'assignment':
return `${notification.actor.name} assigned task to you`;
    case 'comment':
return `${notification.actor.name} commented on your task`;
    case 'mention':
return `${notification.actor.name} mentioned you in comment`;
    case 'deadline':
return `Task is nearing deadline`;
  }
}
```

---

## API Endpoints

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/notifications` | Get notifications of current user | JWT Required |
| PATCH | `/notifications/:id/read` | Mark notification as read | JWT Required |
| POST | `/notifications/read-all` | Mark all read | JWT Required |

### Query Parameters (GET /notifications):
| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `page` | number | 1 | Page number |
| `limit` | number | 20 | Items per page |

---

## Database Changes

There are no database changes.

---

## Files to Create/Modify

### Create new:
- `backend/src/notifications/notifications.controller.ts` - NotificationController
- `backend/src/notifications/dto/notification-response.dto.ts` - Response DTOs
- `backend/src/notifications/dto/paginated-notification.dto.ts` - Paginated response DTO
- `backend/src/notifications/notifications.controller.spec.ts` - Controller tests

### Edit:
- `backend/src/notifications/notifications.module.ts` - Register controller

---

## Testing Requirements

### Unit Tests:
- [ ] Test GET /notifications returns paginated list
- [ ] Test GET /notifications with page and limit params
- [ ] Test GET /notifications includes unreadCount
- [ ] Test PATCH /notifications/:id/read successful
- [ ] Test PATCH /notifications/:id/read with id not belonging to user -> 404
- [ ] Test POST /notifications/read-all succeeded
- [ ] Test all endpoints that require authentication

### E2E Tests:
- [ ] Test full flow: create notification -> GET list -> mark as read -> verify updated
