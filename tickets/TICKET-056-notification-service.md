# TICKET-056: Implement Notification Service

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-056                                 |
| **Phase**          | Phase 4 - Collaboration & Realtime         |
| **Module**         | Backend / Notifications                    |
| **Priority**       | High                                       |
| **Estimated Effort** | 5 Story Points                           |
| **Dependencies**   | TICKET-055 (Notifications Table Migration) |

---

## Description

Build NotificationModule and NotificationService - core business logic for notification system. The service handles creating notifications when there are events: assignment changes, new comments, mentions in comments, and upcoming deadlines.

### Main mission:
1. Create `NotificationModule` and `NotificationService`
2. Implement methods:
- `createNotification(data)` - create a new notification
- `getUserNotifications(userId, options)` - get list of notifications (paginated)
- `markAsRead(notificationId, userId)` - mark as read
- `markAllAsRead(userId)` - mark all as read
- `getUnreadCount(userId)` - count unread notifications
3. Integrate notification creation when:
- **assignment**: task assignee changes -> notify new assignee
- **comment**: new comment on task -> notify assignee and reporter (except actor)
   - **mention**: @mentioned in comment -> notify mentioned user
- **deadline**: (processed by TICKET-060 cron job)
4. Rule: Do not notify the actor (the person performing the action)

---

## Acceptance Criteria

- [ ] `createNotification()` creates record in DB and returns notification object
- [ ] `getUserNotifications()` returns paginated list, sorted by `created_at` DESC
- [ ] `markAsRead()` updates `is_read = true` so that the notification belongs to the correct user
- [ ] `markAllAsRead()` updates all unread notifications of the user
- [ ] `getUnreadCount()` returns the correct count
- [ ] Assignment notification: when assignee_id changes -> create notification for new assignee
- [ ] Comment notification: when there is a new comment -> notify assignee + reporter (except commenter)
- [ ] Mention notification: when there is @username in the comment -> notify mentioned user
- [ ] Actor DOES NOT receive notifications for his own actions
- [ ] Do not create duplicate notifications for the same event
- [ ] Service is exported and can be injected from other modules

---

## Technical Notes

### NotificationService methods:
```typescript
@Injectable()
export class NotificationService {
  constructor(
    @InjectRepository(Notification)
    private notificationRepo: Repository<Notification>,
  ) {}

  async createNotification(data: CreateNotificationDto): Promise<Notification> {
    // Don't notify the actor
    if (data.userId === data.actorId) return null;
    
    const notification = this.notificationRepo.create({
      user_id: data.userId,
      actor_id: data.actorId,
      type: data.type,
      entity_type: data.entityType,
      entity_id: data.entityId,
    });
    
    return this.notificationRepo.save(notification);
  }

  async getUserNotifications(
    userId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ notifications: Notification[]; total: number; unreadCount: number }> {
    // Paginated query with relations (actor)
    // Include unread count
  }

  async markAsRead(notificationId: string, userId: string): Promise<void> {
    await this.notificationRepo.update(
      { id: notificationId, user_id: userId },
      { is_read: true },
    );
  }

  async markAllAsRead(userId: string): Promise<void> {
    await this.notificationRepo.update(
      { user_id: userId, is_read: false },
      { is_read: true },
    );
  }
}
```

### Event Listener Integration:
```typescript
// Listen for task events to create notifications
@OnEvent('task.updated')
async handleTaskUpdated(payload: TaskUpdatedEvent) {
  if (payload.changes.assignee_id) {
    await this.notificationService.createNotification({
      userId: payload.changes.assignee_id, // new assignee
      actorId: payload.triggeredBy.id,
      type: NotificationType.ASSIGNMENT,
      entityType: 'task',
      entityId: payload.taskId,
    });
  }
}

@OnEvent('comment.created')
async handleCommentCreated(payload: CommentCreatedEvent) {
  const task = await this.taskService.findById(payload.comment.taskId);
  const notifyUsers = new Set([task.assignee_id, task.reporter_id]);
  notifyUsers.delete(payload.triggeredBy.id); // exclude actor
  
  for (const userId of notifyUsers) {
    if (userId) {
      await this.notificationService.createNotification({
        userId,
        actorId: payload.triggeredBy.id,
        type: NotificationType.COMMENT,
        entityType: 'comment',
        entityId: payload.comment.id,
      });
    }
  }
}
```

### Mention Parsing:
```typescript
// Parse @mentions from comment content
const parseMentions = (content: string): string[] => {
  const mentionRegex = /@(\w+)/g;
  const matches = content.matchAll(mentionRegex);
  return [...matches].map(m => m[1]);
};
```

---

## API Endpoints

There are no direct API endpoints - API endpoints are at TICKET-057.

---

## Database Changes

No new changes (use table from TICKET-055).

---

## Files to Create/Modify

### Create new:
- `backend/src/notifications/notifications.module.ts` - NotificationModule
- `backend/src/notifications/notifications.service.ts` - NotificationService
- `backend/src/notifications/dto/create-notification.dto.ts` - CreateNotificationDto
- `backend/src/notifications/listeners/task-notification.listener.ts` - Task event listener
- `backend/src/notifications/listeners/comment-notification.listener.ts` - Comment event listener
- `backend/src/notifications/notifications.service.spec.ts` - Unit tests
- `backend/src/utils/mention-parser.ts` - @mention parsing utility

### Edit:
- `backend/src/app.module.ts` - Import NotificationModule

---

## Testing Requirements

### Unit Tests:
- [ ] Test createNotification successfully created record
- [ ] Test createNotification is NOT created when userId === actorId
- [ ] Test getUserNotifications pagination
- [ ] Test getUserNotifications sorted by created_at DESC
- [ ] Test markAsRead updates the correct record
- [ ] Test markAsRead indicates that the affect notification belongs to the correct user
- [ ] Test markAllAsRead updates all unreads
- [ ] Test getUnreadCount returns the correct count
- [ ] Test assignment notification trigger
- [ ] Test comment notification trigger for assignee and reporter
- [ ] Test mention notification trigger
- [ ] Test mention parsing utility
- [ ] Test does not create duplicate notifications
