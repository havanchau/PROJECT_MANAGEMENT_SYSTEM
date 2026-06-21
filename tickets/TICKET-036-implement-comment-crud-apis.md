# TICKET-036: Implement Comment CRUD APIs

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-036 |
| **Title** | Implement Comment CRUD APIs |
| **Phase** | Phase 2 - Core Task Features |
| **Module** | Comment System / Backend |
| **Priority** | High |
| **Estimated Effort** | 5 Story Points |
| **Dependencies** | TICKET-031 (Tasks Table Migration), TICKET-032 (Task CRUD APIs) |

---

## Description

Full implementation of CRUD APIs for Comment System. Comments allow team members to discuss each specific task. The system supports reply (simple thread, only 1 level - no nested replies) and @mention user.

Need to create separate NestJS modules: CommentModule, CommentController, CommentService.

---

## Acceptance Criteria

### POST /tasks/:id/comments - Create Comment
- [ ] Create a new comment on the task
- [ ] `user_id` automatically set = current user
- [ ] Support `parent_id` for reply (single level)
- [ ] Validate `parent_id` (if any) must be a comment belonging to the same task
- [ ] Validate `parent_id` is not a reply (no reply of reply)
- [ ] Parse @mentions from content (delegate for TICKET-037)
- [ ] Returns the created comment with user info
- [ ] Permission: Admin, PM, Member (Viewers cannot comment)

### GET /tasks/:id/comments - List Comments (Threaded)
- [ ] Returns a list of task comments
- [ ] Format threaded: parent comments have nested `replies` array
- [ ] Sort parent comments by `created_at` ASC (oldest first)
- [ ] Sort replies by `created_at` ASC
- [ ] Include user info for each comment (id, name, avatar)
- [ ] Pagination for parent comments (replies load with parent)
- [ ] Returns the total comment count (including replies)

### PATCH /comments/:id - Edit Comment
- [ ] Only update `content` field
- [ ] Permission: comment owner (user_id = current user), Admin, or PM
- [ ] Record `updated_at` timestamp when editing
- [ ] Returns the updated comment
- [ ] 403 if edit permission is not available
- [ ] Re-parse @mentions after editing

### DELETE /comments/:id - Delete Comment
- [ ] Delete comment (hard delete or soft delete)
- [ ] If you delete the parent comment, you will also delete all replies
- [ ] Permission: comment owner, Admin, or PM
- [ ] 403 if deletion permission is not available
- [ ] Returns success message

---

## Technical Notes

### Threaded Comments Query

```typescript
async getCommentsByTask(taskId: string, page: number, limit: number) {
  // Get parent comments with pagination
  const [parents, total] = await this.commentRepo.findAndCount({
    where: { taskId, parentId: IsNull() },
    relations: ['user'],
    order: { createdAt: 'ASC' },
    skip: (page - 1) * limit,
    take: limit,
  });

  // Get all replies for these parents in one query
  const parentIds = parents.map(p => p.id);
  const replies = await this.commentRepo.find({
    where: { parentId: In(parentIds) },
    relations: ['user'],
    order: { createdAt: 'ASC' },
  });

  // Group replies by parent
  const replyMap = new Map<string, Comment[]>();
  replies.forEach(r => {
    const arr = replyMap.get(r.parentId) || [];
    arr.push(r);
    replyMap.set(r.parentId, arr);
  });

  return parents.map(p => ({
    ...p,
    replies: replyMap.get(p.id) || [],
  }));
}
```

- **1-level threading**: Validate parent_id is not a reply -> `WHERE id = :parentId AND parent_id IS NULL`
- **Permission**: Need to know project role -> lookup task -> project -> project_members
- **Performance**: 2 queries instead of N+1 (1 for parents, 1 for all replies)
- **Mention Parsing**: Integrates with TICKET-037 but implements basic comment CRUD first

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/tasks/:id/comments` | Create comment/reply |
| GET | `/tasks/:id/comments` | List of comments (threaded) |
| PATCH | `/comments/:id` | Edit comment |
| DELETE | `/comments/:id` | Delete comments |

### Request/Response Examples

**POST /tasks/:id/comments**
```json
// Request
{
  "content": "Hey @john, can you review this? The implementation looks good.",
"parent_id": null // or UUID for reply
}

// Response
{
  "id": "uuid",
  "content": "Hey @john, can you review this? The implementation looks good.",
  "user": { "id": "uuid", "name": "Jane Doe", "avatar": "..." },
  "parentId": null,
  "mentions": ["john"],
  "createdAt": "2024-01-15T10:30:00Z",
  "updatedAt": "2024-01-15T10:30:00Z"
}
```

---

## Files to Create/Modify

### Create:
- `backend/src/modules/comments/comment.module.ts`
- `backend/src/modules/comments/comment.controller.ts`
- `backend/src/modules/comments/comment.service.ts`
- `backend/src/modules/comments/dto/create-comment.dto.ts`
- `backend/src/modules/comments/dto/update-comment.dto.ts`
- `backend/src/modules/comments/dto/comment-response.dto.ts`

### Modify:
- `backend/src/app.module.ts` - import CommentModule

---

## Testing Requirements

- [ ] Unit test: created comment successfully
- [ ] Unit test: created reply (1 level) successfully
- [ ] Unit test: reply of rejected reply (enforce 1 level)
- [ ] Unit test: reply with parent_id of another task is rejected
- [ ] Unit test: threaded comment response format is correct
- [ ] Unit test: permission check (own comment, Admin/PM, other Member)
- [ ] E2E test: full CRUD flow
- [ ] E2E test: delete parent -> replies are also deleted
- [ ] E2E test: pagination for comments
- [ ] E2E test: 403 when editing/delete another person's comment (with Member role)
