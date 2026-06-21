# TICKET-042: Frontend - Comment Component

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-042 |
| **Title** | Frontend - Comment Component |
| **Phase** | Phase 2 - Core Task Features |
| **Module** | Comment System / Frontend |
| **Priority** | High |
| **Estimated Effort** | 5 Story Points |
| **Dependencies** | TICKET-036 (Comment CRUD APIs), TICKET-037 (Mention Parsing), TICKET-040 (Task Detail Modal) |

---

## Description

Build Comment component to integrate into Task Detail view. Supports threaded comments (1 level), @mention autocomplete, edit/delete own comments, and relative timestamp formatting.

This component is an important part for collaboration between team members on each task.

---

## Acceptance Criteria

### Comment List
- [ ] Displays a list of comments in chronological order (oldest first)
- [ ] Threaded view: replies identified under parent comment
- [ ] Each comment displays: avatar, user name, content, timestamp, action buttons
- [ ] Timestamp format relative: "just now", "5 minutes ago", "2 hours ago", "yesterday", "Jan 15, 2024"
- [ ] Display "(edited)" indicator if comment has been edited (updatedAt > createdAt)
- [ ] Load more / pagination for comments (if > 20 parent comments)
- [ ] Empty state: "No comments yet. Be the first to comment!"

### Add Comment Form
- [ ] Textarea input with placeholder "Write a comment..."
- [ ] **@mention autocomplete**:
- When typing `@`, display dropdown list of project members
- Filter when continuing to type (fuzzy search)
- Click or Enter to select user
- Display selected mention as highlight text
- [ ] Submit button + Ctrl+Enter keyboard shortcut
- [ ] Disable submit when content is empty
- [ ] Clear form after submit

### Reply
- [ ] "Reply" button on each parent comment
- [ ] Click Reply -> focus on the inline reply textarea (under that comment)
- [ ] Reply textarea prefill `@username ` (mention of the person being replied to)
- [ ] Cancel reply button
- [ ] Submit reply -> display indented under parent

### Edit/Delete
- [ ] Dropdown menu (3-dot icon) on own comments (or all if Admin/PM)
- [ ] **Edit**: Convert comment content to editable textarea
  - Save / Cancel buttons
- Preserve original content if cancelled
- [ ] **Delete**: Confirmation popover "Delete this comment?"
- Delete parent -> delete replies (with warning)
- [ ] Hide edit/delete for other people's comments (except Admin/PM)

### Loading States
- [ ] Loading skeleton for comment list
- [ ] Loading spinner on submit button when posting
- [ ] Optimistic add: comment appears immediately, rollback if error

---

## Technical Notes

### @Mention Autocomplete

```typescript
// Approach: Custom textarea with mention detection
// Library option: @mention/react or custom implementation

const CommentInput: React.FC<Props> = ({ taskId, onSubmit }) => {
  const [content, setContent] = useState('');
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionPosition, setMentionPosition] = useState({ top: 0, left: 0 });
  const { data: members } = useProjectMembers(projectId);

  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setContent(value);
    
    // Detect @mention trigger
    const cursorPos = e.target.selectionStart;
    const textBeforeCursor = value.substring(0, cursorPos);
    const mentionMatch = textBeforeCursor.match(/@(\w*)$/);
    
    if (mentionMatch) {
      setMentionQuery(mentionMatch[1]);
      // Calculate dropdown position
    } else {
      setMentionQuery(null);
    }
  };

  const handleSelectMention = (username: string) => {
    // Replace @query with @username
    const newContent = content.replace(/@\w*$/, `@${username} `);
    setContent(newContent);
    setMentionQuery(null);
  };
};
```

### Alternative: Use Library
- `react-mentions` - mature library for mention functionality
- Provides `<MentionsInput>` component with built-in mention detection and dropdown

### Relative Time
```typescript
// Use dayjs with relativeTime plugin
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
dayjs.extend(relativeTime);

const formatTime = (date: string) => dayjs(date).fromNow(); // "2 hours ago"
```

### React Query

```typescript
export function useComments(taskId: string) {
  return useQuery({
    queryKey: ['comments', taskId],
    queryFn: () => commentApi.getList(taskId),
  });
}

export function useCreateComment(taskId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateCommentDto) => commentApi.create(taskId, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['comments', taskId]);
      queryClient.invalidateQueries(['task', taskId]); // update comment count
    },
  });
}
```

---

## Files to Create/Modify

### Create:
- `frontend/src/components/comments/CommentSection.tsx`
- `frontend/src/components/comments/CommentList.tsx`
- `frontend/src/components/comments/CommentItem.tsx`
- `frontend/src/components/comments/CommentInput.tsx`
- `frontend/src/components/comments/MentionDropdown.tsx`
- `frontend/src/components/comments/ReplyInput.tsx`
- `frontend/src/hooks/comments/useComments.ts`
- `frontend/src/hooks/comments/useCreateComment.ts`
- `frontend/src/hooks/comments/useUpdateComment.ts`
- `frontend/src/hooks/comments/useDeleteComment.ts`
- `frontend/src/api/comment.api.ts`
- `frontend/src/types/comment.types.ts`
- `frontend/src/utils/timeFormat.ts` (relative time formatter)

### Modify:
- `frontend/src/components/tasks/TaskDetailContent.tsx` - integrate CommentSection
- `frontend/src/components/tasks/TaskActivityTabs.tsx` - add Comments tab

---

## Testing Requirements

- [ ] Component test: CommentList renders threaded structure
- [ ] Component test: CommentItem displays user, content, timestamp
- [ ] Component test: Relative time formatting ("2 hours ago", "yesterday")
- [ ] Component test: "(edited)" indicator when updatedAt > createdAt
- [ ] Component test: Reply indentation
- [ ] Component test: @mention dropdown appears on @ input
- [ ] Component test: @mention selection inserts username
- [ ] Component test: Edit mode toggle (view -> edit -> save/cancel)
- [ ] Component test: Delete confirmation popover
- [ ] Component test: Empty state
- [ ] Component test: Hide edit/delete for others' comments
- [ ] Hook test: useComments fetches data
- [ ] Hook test: useCreateComment posts and invalidates cache
