# TICKET-060: Implement Deadline Notification Cron Job

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-060                                 |
| **Phase**          | Phase 4 - Collaboration & Realtime         |
| **Module**         | Backend / Notifications / Scheduler        |
| **Priority**       | Medium                                     |
| **Estimated Effort** | 3 Story Points                           |
| **Dependencies**   | TICKET-056 (Notification Service)          |

---

## Description

Setup scheduled cron job uses `@nestjs/schedule` to check daily for tasks approaching deadlines. If the task has a `due_date` of today or tomorrow, create a deadline notification for the assignee.

### Main mission:
1. Install and setup `@nestjs/schedule`
2. Create a cron job that runs every day (e.g., 8:00 AM server time)
3. Query tasks have `due_date = today` or `due_date = tomorrow`
4. Filter: only tasks have `assignee_id` and status != 'done'
5. Create deadline notification for each assignee
6. Implement duplicate check: do not send again if a notification has been sent for the same task during the day

---

## Acceptance Criteria

- [ ] `@nestjs/schedule` is installed and configured in AppModule
- [ ] Cron job runs daily at 8:00 AM
- [ ] Tasks have due_date = today -> create notification "Task {key} due today"
- [ ] Tasks have due_date = tomorrow -> create notification "Task {key} due tomorrow"
- [ ] Notify assignee only (don't notify if there is no assignee)
- [ ] Only notify for unfinished tasks (status != 'done')
- [ ] Do not send duplicate notifications (check sent for task + current date)
- [ ] Cron job has error handling and logging
- [ ] You can disable cron job via environment variable
- [ ] Unit tests for cron job logic

---

## Technical Notes

### Package installation:
```bash
npm install @nestjs/schedule
```

### Setup ScheduleModule:
```typescript
// app.module.ts
import { ScheduleModule } from '@nestjs/schedule';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    // ...
  ],
})
export class AppModule {}
```

### Cron Job Implementation:
```typescript
@Injectable()
export class DeadlineNotificationCron {
  private readonly logger = new Logger(DeadlineNotificationCron.name);

  constructor(
    @InjectRepository(Task)
    private taskRepo: Repository<Task>,
    private notificationService: NotificationService,
  ) {}

  @Cron('0 8 * * *') // Every day at 8:00 AM
  async handleDeadlineCheck() {
    this.logger.log('Running deadline notification check...');
    
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Find tasks due today or tomorrow
    const tasks = await this.taskRepo.find({
      where: [
        { due_date: today, status: Not('done'), assignee_id: Not(IsNull()) },
        { due_date: tomorrow, status: Not('done'), assignee_id: Not(IsNull()) },
      ],
      relations: ['assignee'],
    });

    for (const task of tasks) {
      // Check duplicate: has notification been sent today for this task?
      const alreadySent = await this.notificationService.hasDeadlineNotificationToday(
        task.id,
        task.assignee_id,
      );

      if (!alreadySent) {
        await this.notificationService.createNotification({
          userId: task.assignee_id,
          actorId: task.assignee_id, // system notification
          type: NotificationType.DEADLINE,
          entityType: 'task',
          entityId: task.id,
        });
      }
    }

    this.logger.log(`Deadline check complete. Processed ${tasks.length} tasks.`);
  }
}
```

### Duplicate Check:
```typescript
// In NotificationService
async hasDeadlineNotificationToday(taskId: string, userId: string): Promise<boolean> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const count = await this.notificationRepo.count({
    where: {
      entity_id: taskId,
      user_id: userId,
      type: NotificationType.DEADLINE,
      created_at: MoreThanOrEqual(today),
    },
  });
  
  return count > 0;
}
```

### Environment Variable:
```env
ENABLE_DEADLINE_CRON=true
```

---

## API Endpoints

No REST API endpoints - background cron job.

---

## Database Changes

There are no schema changes. Use existing `notifications` and `tasks` tables.

---

## Files to Create/Modify

### Create new:
- `backend/src/notifications/crons/deadline-notification.cron.ts` - Cron job class
- `backend/src/notifications/crons/deadline-notification.cron.spec.ts` - Unit tests

### Edit:
- `backend/src/app.module.ts` - Import ScheduleModule.forRoot()
- `backend/src/notifications/notifications.module.ts` - Register cron provider
- `backend/src/notifications/notifications.service.ts` - Add hasDeadlineNotificationToday method
- `backend/package.json` - Add @nestjs/schedule dependency

---

## Testing Requirements

### Unit Tests:
- [ ] Test cron job query tasks due today
- [ ] Test cron job query tasks due tomorrow
- [ ] Test only process tasks with assignee
- [ ] Test only process tasks with status != 'done'
- [ ] Test duplicate check prevents re-sending
- [ ] Test notification creation for each task
- [ ] Test error handling (individual task failure does not stop cron)
- [ ] Test hasDeadlineNotificationToday method

### Integration Tests:
- [ ] Test full flow: task with due_date today -> cron runs -> notification created -> user receives notification
