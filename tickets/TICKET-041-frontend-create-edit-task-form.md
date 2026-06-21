# TICKET-041: Frontend - Create/Edit Task Form

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-041 |
| **Title** | Frontend - Create/Edit Task Form |
| **Phase** | Phase 2 - Core Task Features |
| **Module** | Task Management / Frontend |
| **Priority** | High |
| **Estimated Effort** | 5 Story Points |
| **Dependencies** | TICKET-032 (Task CRUD APIs), TICKET-039 (Task List View) |

---

## Description

Build modal forms for creating new tasks and editing existing tasks. The form needs to support all task fields, client-side validation, and UX states (loading, success, error).

The task creation form is the main entry point for adding tasks to the project, so it is necessary to design a simple and fast UX - users can create tasks with just the title (other fields are optional).

---

## Acceptance Criteria

### Create Task Modal
- [ ] Modal opens from the "Create Task" button (on task list page, board page)
- [ ] Required field: **Title** (with validation min 1 char, max 500 chars)
- [ ] Optional fields:
- **Description**: Textarea (or markdown editor)
  - **Status**: Dropdown (default: Backlog)
  - **Priority**: Dropdown (default: Medium)
- **Assignee**: User select (project members only, searchable)
  - **Sprint**: Select dropdown (sprints in project)
  - **Epic**: Select dropdown (epics in project)
- **Labels**: Multi-select (labels in project, with color dots)
  - **Start Date**: Date picker
  - **Due Date**: Date picker (validate >= start date)
- [ ] Submit -> call POST API -> close modal -> refresh task list
- [ ] Task key automatically generated (displayed in success message)
- [ ] Keyboard shortcut: Ctrl+Enter to submit

### Edit Task Modal (optional - can be reused from detail view)
- [ ] Pre-fill all fields with current values
- [ ] Only send changed fields to the API (diff)
- [ ] Same validation rules as create

### Form Validation
- [ ] Title: required, max 500 characters
- [ ] Due Date: must >= Start Date (if both are set)
- [ ] Real-time validation feedback (inline error messages)
- [ ] Disable submit button when form invalid

### UX States
- [ ] **Loading**: Submit button shows spinner, disable form
- [ ] **Success**: Close modal + show success notification "Task PROJ-42 created successfully"
- [ ] **Error**: Show error message in modal (not close)
- [ ] **Unsaved changes**: Confirm dialog when closing the modal if there are changes

### Quick Create
- [ ] Support quick create mode: only display Title field, click "More options" to expand full form
- [ ] After quick create, keep the modal open for the user to continue creating (option "Create another")

---

## Technical Notes

### Ant Design Form

```typescript
const CreateTaskModal: React.FC<Props> = ({ projectId, visible, onClose }) => {
  const [form] = Form.useForm<CreateTaskFormValues>();
  const createTask = useCreateTask(projectId);
  const { data: members } = useProjectMembers(projectId);
  const { data: sprints } = useProjectSprints(projectId);
  const { data: epics } = useProjectEpics(projectId);
  const { data: labels } = useProjectLabels(projectId);

  const handleSubmit = async (values: CreateTaskFormValues) => {
    try {
      const task = await createTask.mutateAsync(values);
      message.success(`Task ${task.key} created successfully`);
      form.resetFields();
      onClose();
    } catch (error) {
      // Error handled by mutation
    }
  };

  return (
    <Modal
      title="Create Task"
      open={visible}
      onCancel={onClose}
      footer={null}
      width={640}
    >
      <Form form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item name="title" label="Title" rules={[{ required: true, max: 500 }]}>
          <Input placeholder="What needs to be done?" autoFocus />
        </Form.Item>
        {/* ... other fields */}
        <Form.Item>
          <Space>
            <Button type="primary" htmlType="submit" loading={createTask.isLoading}>
              Create Task
            </Button>
            <Button onClick={onClose}>Cancel</Button>
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
};
```

### React Query Mutation

```typescript
export function useCreateTask(projectId: string) {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: CreateTaskDto) => taskApi.create(projectId, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['tasks', projectId]);
    },
  });
}
```

### Zustand (Optional)
- Use Zustand store for modal state (open/close) if the modal needs to be opened from multiple places
- `useTaskFormStore` - `{ isOpen, openCreate, openEdit, close }`

---

## Files to Create/Modify

### Create:
- `frontend/src/components/tasks/CreateTaskModal.tsx`
- `frontend/src/components/tasks/TaskForm.tsx` (shared form fields component)
- `frontend/src/hooks/tasks/useCreateTask.ts`
- `frontend/src/stores/taskFormStore.ts` (Zustand store for modal state)
- `frontend/src/types/task-form.types.ts`

### Modify:
- `frontend/src/pages/tasks/TaskListPage.tsx` - add "Create Task" button + modal integration
- `frontend/src/api/task.api.ts` - add create method

---

## Testing Requirements

- [ ] Component test: form renders all fields
- [ ] Component test: required validation for Title
- [ ] Component test: date validation (due_date >= start_date)
- [ ] Component test: submit button disabled when form invalid
- [ ] Component test: loading state when submitting
- [ ] Component test: success -> close modal + show notification
- [ ] Component test: error -> keep modal open + show error
- [ ] Component test: cancel -> confirm if unsaved changes
- [ ] Component test: quick create mode toggle
- [ ] Hook test: useCreateTask calls API + invalidates queries
