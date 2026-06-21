# TICKET-052: Implement Realtime Comment & Attachment Events

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-052                                 |
| **Phase**          | Phase 4 - Collaboration & Realtime         |
| **Module**         | WebSocket / Comments / Attachments         |
| **Priority**       | High                                       |
| **Estimated Effort** | 3 Story Points                           |
| **Dependencies**   | TICKET-050 (Room Management), TICKET-036 (Comment APIs), TICKET-038 (Attachment APIs) |

---

## Description

Integrate Socket.IO events into CommentService and AttachmentService to emit realtime updates when there are new comments, comments are edited/deleted, or files are attached. Helps users viewing the same task immediately see changes.

### Main mission:
1. Emit `comment:created` - when there is a new comment on the task
2. Emit `comment:updated` - when the comment is edited
3. Emit `comment:deleted` - when the comment is deleted
4. Emit `attachment:created` - when the new file is attached to the task
5. All events emit to project room
6. Integration into CommentService and AttachmentService

---

## Acceptance Criteria

- [ ] When creating a new comment, event `comment:created` is emitted with full comment data (including user info)
- [ ] When editing a comment, the `comment:updated` event is emitted with updated content
- [ ] When deleting a comment, event `comment:deleted` is emitted with `commentId` and `taskId`
- [ ] When uploading attachment successfully, event `attachment:created` is emitted
- [ ] Events emit to the correct project room based on task -> project relationship
- [ ] Reply comments (parent_id) are handled correctly in the event payload
- [ ] Events includes information about the person performing the action
- [ ] Unit tests cover all scenarios

---

## Technical Notes

### Event Payloads:
```typescript
// comment:created
{
  comment: {
    id: string,
    taskId: string,
    userId: string,
    userName: string,
    userAvatar: string,
    parentId: string | null,
    content: string,
    createdAt: Date,
  },
  triggeredBy: { id: string, name: string }
}

// comment:updated
{
  comment: {
    id: string,
    taskId: string,
    content: string,
    updatedAt: Date,
  },
  triggeredBy: { id: string, name: string }
}

// comment:deleted
{
  commentId: string,
  taskId: string,
  triggeredBy: { id: string, name: string }
}

// attachment:created
{
  attachment: {
    id: string,
    taskId: string,
    fileName: string,
    fileUrl: string,
    fileSize: number,
    mimeType: string,
    uploadedBy: { id: string, name: string },
    createdAt: Date,
  }
}
```

### Integration Pattern (similar to TICKET-051):
- Use EventEmitter2 or inject SocketGateway directly
- Need to resolve projectId from task before emitting (task -> project relationship)

```typescript
// CommentService
async createComment(dto: CreateCommentDto, user: User): Promise<Comment> {
  const comment = await this.commentRepository.save(newComment);
  const task = await this.taskRepository.findOne(dto.taskId);
  
  this.eventEmitter.emit('comment.created', {
    comment: this.mapToDto(comment),
    projectId: task.projectId,
    triggeredBy: { id: user.id, name: user.name },
  });
  
  return comment;
}
```

---

## API Endpoints

No new REST API endpoints - integration into existing Comment and Attachment APIs.

### WebSocket Events (Server -> Client):
| Event Name | Trigger | Payload |
|------------|---------|---------|
| `comment:created` | POST /tasks/:id/comments | `{ comment, triggeredBy }` |
| `comment:updated` | PATCH /comments/:id | `{ comment, triggeredBy }` |
| `comment:deleted` | DELETE /comments/:id | `{ commentId, taskId, triggeredBy }` |
| `attachment:created` | POST /tasks/:id/attachments | `{ attachment }` |

---

## Database Changes

There are no database changes.

---

## Files to Create/Modify

### Create new:
- `backend/src/socket/events/comment-events.listener.ts` - Event listener for comment events
- `backend/src/socket/events/attachment-events.listener.ts` - Event listener for attachment events

### Edit:
- `backend/src/comments/comments.service.ts` - Emit events after each operation
- `backend/src/attachments/attachments.service.ts` - Emit event after upload
- `backend/src/socket/socket.module.ts` - Import dependencies

---

## Testing Requirements

### Unit Tests:
- [ ] Test comment:created event emit when creating comment
- [ ] Test comment:updated event emit when edit comment
- [ ] Test comment:deleted event emit when deleting a comment
- [ ] Test attachment:created event emit when upload file
- [ ] Test event payloads contain correct data
- [ ] Test events emit to the correct project room
- [ ] Test reply comment event contains parent_id

### Integration Tests:
- [ ] Test flow: subscribe -> post comment -> receive comment:created event
- [ ] Test flow: subscribe -> upload attachment -> receive attachment:created event
