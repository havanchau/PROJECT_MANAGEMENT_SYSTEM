# TICKET-050: Implement Room Management & Board Subscription

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-050                                 |
| **Phase**          | Phase 4 - Collaboration & Realtime         |
| **Module**         | WebSocket / Socket.IO                      |
| **Priority**       | Critical                                   |
| **Estimated Effort** | 3 Story Points                           |
| **Dependencies**   | TICKET-049 (Socket.IO Server Setup)        |

---

## Description

Implement rooms management mechanism for Socket.IO, allowing clients to subscribe/unsubscribe to project boards. Each project will have a separate room to broadcast realtime events to all users viewing the board.

### Main mission:
1. Implement client event `board:subscribe { projectId }`:
- Validate the user as a member of the project before joining the room
   - Room naming convention: `project:{projectId}`
- Emit confirmation event after joining successfully
2. Implement client event `board:unsubscribe { projectId }`:
- Leave the corresponding room
3. Track active connections per user (1 user can have many tabs/devices)
4. Handle disconnect cleanup - automatically leave all rooms when socket disconnects
5. Implement helper methods to emit events to specific rooms

---

## Acceptance Criteria

- [ ] Clients can subscribe to the project room using the event `board:subscribe` with `{ projectId }`
- [ ] Server validates user membership before joining room - returns error if user is not a member
- [ ] Client can unsubscribe with event `board:unsubscribe`
- [ ] Room naming follows the convention `project:{projectId}`
- [ ] When the user disconnects, all rooms are cleaned up automatically
- [ ] Tracking active connections: know which users are online in which projects
- [ ] Helper method `emitToProject(projectId, event, data)` works correctly
- [ ] Cannot subscribe to a project that does not exist
- [ ] Unit tests cover all scenarios

---

## Technical Notes

### Event Handlers:
```typescript
@SubscribeMessage('board:subscribe')
async handleBoardSubscribe(
  @ConnectedSocket() client: Socket,
  @MessageBody() data: { projectId: string },
) {
  const user = client.data.user;
  // 1. Validate project exists
  // 2. Validate user is member of project
  // 3. Join room 'project:{projectId}'
  // 4. Track connection
  client.join(`project:${data.projectId}`);
  return { event: 'board:subscribed', data: { projectId: data.projectId } };
}
```

### Connection Tracking:
```typescript
// Map<userId, Set<socketId>>
private userConnections = new Map<string, Set<string>>();

// Map<socketId, Set<projectId>>
private socketRooms = new Map<string, Set<string>>();
```

### Helper Methods:
```typescript
emitToProject(projectId: string, event: string, data: any) {
  this.server.to(`project:${projectId}`).emit(event, data);
}

emitToUser(userId: string, event: string, data: any) {
  this.server.to(`user:${userId}`).emit(event, data);
}
```

### Patterns:
- Inject `ProjectMemberService` or `ProjectService` to validate membership
- Use DTOs with `class-validator` for message body validation
- Log room join/leave events for debugging

---

## API Endpoints

No REST API endpoints - WebSocket events only.

### WebSocket Events:
| Event Direction | Event Name | Payload | Response |
|----------------|------------|---------|----------|
| Client -> Server | `board:subscribe` | `{ projectId: string }` | `{ event: 'board:subscribed', projectId }` |
| Client -> Server | `board:unsubscribe` | `{ projectId: string }` | `{ event: 'board:unsubscribed', projectId }` |

---

## Database Changes

There are no database changes.

---

## Files to Create/Modify

### Create new:
- `backend/src/socket/dto/board-subscribe.dto.ts` - DTO for subscribe event
- `backend/src/socket/socket.service.ts` - Service manages connections and rooms

### Edit:
- `backend/src/socket/socket.gateway.ts` - Add event handlers for subscribe/unsubscribe
- `backend/src/socket/socket.module.ts` - Import ProjectModule dependencies

---

## Testing Requirements

### Unit Tests:
- [ ] Test board:subscribe with valid projectId and authorized user -> join room successfully
- [ ] Test board:subscribe with invalid projectId -> error response
- [ ] Test board:subscribe with non-member users -> error response
- [ ] Test board:unsubscribe -> leave room successfully
- [ ] Test handleDisconnect cleanup - all rooms removed
- [ ] Test emitToProject helper method
- [ ] Test multiple connections per user tracking

### Integration Tests:
- [ ] Test full flow: connect -> subscribe -> receive events -> unsubscribe -> disconnect
- [ ] Test multiple users subscribing to same project room
