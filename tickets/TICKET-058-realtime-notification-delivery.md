# TICKET-058: Implement Realtime Notification Delivery

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-058                                 |
| **Phase**          | Phase 4 - Collaboration & Realtime         |
| **Module**         | WebSocket / Notifications                  |
| **Priority**       | High                                       |
| **Estimated Effort** | 3 Story Points                           |
| **Dependencies**   | TICKET-049 (Socket.IO Server), TICKET-056 (Notification Service) |

---

## Description

Implement realtime delivery for notifications via Socket.IO. When the notification is created, the server will emit the `notification:new` event to the specific user through the user-specific room.

### Main mission:
1. Create user-specific room: `user:{userId}` - each user automatically joins this room when connecting
2. Auto-join user room in `handleConnection` (after authentication)
3. Emit `notification:new` event to the user room when the notification is created
4. Integrate with NotificationService - emit after successfully saving to DB

---

## Acceptance Criteria

- [ ] User automatically joins room `user:{userId}` right after the socket connects successfully
- [ ] When notification is created, event `notification:new` is emitted to the correct user room
- [ ] Event payload includes full notification data (type, message, actor info, entity info)
- [ ] User receives realtime notifications on all connected devices/tabs
- [ ] Notification is only sent to the recipient, not leaked to other users
- [ ] If the user is offline (no active socket), the notification is still saved in the DB (viewed when online)
- [ ] Unread count is included in the event payload
- [ ] Unit tests cover notification delivery flow

---

## Technical Notes

### Auto-join User Room:
```typescript
// In SocketGateway.handleConnection
async handleConnection(client: Socket) {
  // ... JWT authentication (existing code) ...
  
  const user = client.data.user;
  // Auto-join user-specific room
  client.join(`user:${user.id}`);
  
  // Track connection
  this.addUserConnection(user.id, client.id);
}
```

### Notification Delivery:
```typescript
// In notification event listener or service
@OnEvent('notification.created')
async handleNotificationCreated(payload: NotificationCreatedEvent) {
  const { notification, unreadCount } = payload;
  
  this.socketGateway.emitToUser(notification.user_id, 'notification:new', {
    notification: {
      id: notification.id,
      type: notification.type,
      entityType: notification.entity_type,
      entityId: notification.entity_id,
      message: this.getNotificationMessage(notification),
      actor: {
        id: notification.actor.id,
        name: notification.actor.name,
        avatar: notification.actor.avatar,
      },
      isRead: false,
      createdAt: notification.created_at,
    },
    unreadCount,
  });
}
```

### SocketGateway Helper:
```typescript
emitToUser(userId: string, event: string, data: any) {
  this.server.to(`user:${userId}`).emit(event, data);
}
```

### Integration Point:
- In `NotificationService.createNotification()`:
  1. Save to DB
  2. Get updated unread count
  3. Emit event via EventEmitter2
  4. SocketGateway listener broadcasts to user room

---

## API Endpoints

No REST API endpoints - WebSocket delivery only.

### WebSocket Events:
| Direction | Event Name | Target | Payload |
|-----------|------------|--------|---------|
| Server -> Client | `notification:new` | `user:{userId}` room | `{ notification, unreadCount }` |

---

## Database Changes

There are no database changes.

---

## Files to Create/Modify

### Create new:
- `backend/src/socket/events/notification-events.listener.ts` - Notification event listener

### Edit:
- `backend/src/socket/socket.gateway.ts` - Add auto-join user room and `emitToUser` method
- `backend/src/notifications/notifications.service.ts` - Emit event after creating notification
- `backend/src/socket/socket.module.ts` - Import NotificationModule if needed

---

## Testing Requirements

### Unit Tests:
- [ ] Test user auto-join `user:{userId}` room when connect
- [ ] Test notification:new event emits to the correct user room
- [ ] Test event payload format correctly
- [ ] Test unreadCount is included in the payload
- [ ] Test notification is not sent to other users

### Integration Tests:
- [ ] Test flow: user A connects -> action triggers notification -> user A receives notification:new event
- [ ] Test multiple tabs: notification received on all connected tabs of the same user
