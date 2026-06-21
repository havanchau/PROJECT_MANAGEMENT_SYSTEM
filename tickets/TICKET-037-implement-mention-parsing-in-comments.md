# TICKET-037: Implement @Mention Parsing in Comments

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-037 |
| **Title** | Implement @Mention Parsing in Comments |
| **Phase** | Phase 2 - Core Task Features |
| **Module** | Comment System / Backend |
| **Priority** | Medium |
| **Estimated Effort** | 3 Story Points |
| **Dependencies** | TICKET-036 (Comment CRUD APIs), TICKET-031 (Tasks Table Migration) |

---

## Description

Implement @mention parse mechanism in comment content. When a user writes `@username` in a comment, the system needs to:

1. Detect and extract all @mentions from content
2. Validate the mentioned usernames exist and are members of the project
3. Create a notification for the mentioned user
4. Returns the list of mentions in the comment response

This feature connects the Comment System with the Notification System, creating a better collaboration experience for the team.

---

## Acceptance Criteria

- [ ] Parse pattern `@username` from comment content (regex: `/@([a-zA-Z0-9_]+)/g`)
- [ ] Supports multiple mentions in the same comment
- [ ] Validate mentioned users exists in the system
- [ ] Validate mentioned users is a member of the project containing the task
- [ ] Ignore invalid mentions (user does not exist or is not a member) - does not throw error, just skip
- [ ] Create notification type `mention` for each valid mention
- [ ] Do not create duplicate notifications if the same user is mentioned multiple times in one comment
- [ ] Do not create notifications if the user mentions themselves
- [ ] Comment response contains `mentions` array with user info
- [ ] When editing comments, re-parse mentions (create notifications for new mentions, do not duplicate old mentions)

---

## Technical Notes

### MentionService Design

```typescript
@Injectable()
export class MentionService {
  private readonly mentionRegex = /@([a-zA-Z0-9_]+)/g;

  parseMentions(content: string): string[] {
    const matches = content.matchAll(this.mentionRegex);
    const usernames = [...matches].map(m => m[1]);
    return [...new Set(usernames)]; // deduplicate
  }

  async processMentions(
    content: string,
    projectId: string,
    commentId: string,
    taskId: string,
    actorId: string,
  ): Promise<MentionResult[]> {
    const usernames = this.parseMentions(content);
    if (usernames.length === 0) return [];

    // Find valid project members matching usernames
    const validMembers = await this.projectMemberRepo
      .createQueryBuilder('pm')
      .innerJoin('pm.user', 'user')
      .where('pm.project_id = :projectId', { projectId })
      .andWhere('user.name IN (:...usernames)', { usernames })
      .andWhere('user.id != :actorId', { actorId }) // exclude self-mention
      .select(['user.id', 'user.name'])
      .getMany();

    // Create notifications for valid mentions
    for (const member of validMembers) {
      await this.notificationService.create({
        userId: member.user.id,
        actorId,
        type: NotificationType.MENTION,
        entityType: 'comment',
        entityId: commentId,
      });
    }

    return validMembers.map(m => ({
      userId: m.user.id,
      username: m.user.name,
    }));
  }
}
```

- **Regex Pattern**: `/@([a-zA-Z0-9_]+)/g` - match @ followed by alphanumeric + underscore
- **Future**: You can replace username with user ID lookup (for names with spaces) or use format `@[Display Name](userId)`
- **Notification**: Integrate with NotificationService (if not available, create basic version)
- **Performance**: Batch query users instead of querying each username

---

## Files to Create/Modify

### Create:
- `backend/src/modules/comments/services/mention.service.ts`
- `backend/src/modules/comments/dto/mention-result.dto.ts`

### Modify:
- `backend/src/modules/comments/comment.service.ts` - call MentionService after creating/editing comment
- `backend/src/modules/comments/comment.module.ts` - register MentionService
- `backend/src/modules/comments/dto/comment-response.dto.ts` - add `mentions` field

---

## Testing Requirements

- [ ] Unit test: parse `"Hey @john, check this"` -> `["john"]`
- [ ] Unit test: parse `"@alice and @bob please review"` -> `["alice", "bob"]`
- [ ] Unit test: parse `"No mentions here"` -> `[]`
- [ ] Unit test: parse `"@john @john"` -> `["john"]` (deduplicate)
- [ ] Unit test: parse `"email@test.com"` - edge case, can match `test` (acceptable)
- [ ] Unit test: ignore self-mention
- [ ] Unit test: ignore non-member mentions (valid user but not project member)
- [ ] Integration test: create comment with mentions -> notifications created
- [ ] Integration test: edit comment, add new mention -> new notification created
- [ ] Integration test: edit comment, remove mention -> no undo notification (ok)
