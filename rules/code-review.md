# Code Review Guidelines - Project Management System

> Code review processes and standards. Code review is **NOT to find bugs** - but to **improve code quality** and **share knowledge** within the team.

---

## 1. Purpose of Code Review

| Purpose | Details |
|---|---|
| 🐛 **Detect bugs** | Logic errors, edge cases, race conditions |
| 🔒 **Security guaranteed** | Injection, auth bypass, data exposure |
| 📏 **Ensured standards** | Coding conventions, project rules |
| 🎓 **Share knowledge** | Team members understand the codebase better |
| 🏗️ **Better design** | Architecture decisions, code organization |
| 🧪 **Guaranteed testability** | Code is easy to test, comes with tests |

---

## 2. Review Checklist

### 2.1. [yes] Code Quality

- [ ] Code complies with [coding-standards.md](./coding-standards.md)
- [ ] No code duplication (DRY)
- [ ] Functions are short, do one thing (SRP)
- [ ] Give clear, self-explanatory variable/function names
- [ ] There are no magic numbers/strings
- [ ] Full error handling, no swallow errors
- [ ] No `console.log`, `debugger`, commented-out code
- [ ] Import ordering according to standards

### 2.2. 🧠 Logic & Correctness

- [ ] Logic is correct according to requirement
- [ ] Handle edge cases (null, empty, boundary values)
- [ ] No off-by-one errors
- [ ] Async operations are handled correctly
- [ ] Race conditions are handled (if applicable)
- [ ] Data transformations are correct

### 2.3. 🔒 Security

- [ ] Full input validation (DTOs, class-validator)
- [ ] No SQL injection risk (no raw SQL)
- [ ] XSS prevention (no `dangerouslySetInnerHTML` with user input)
- [ ] Authentication/Authorization checks are correct
- [ ] Sensitive data does not appear in logs/responses
- [ ] File upload validation (type, size, extension)
- [ ] Rate limiting for sensitive endpoints
- [ ] Secrets are not committed

### 2.4. ⚡ Performance

- [ ] There are no N+1 query issues
- [ ] Database queries are optimized (indexes, pagination)
- [ ] No unnecessary re-renders (React)
- [ ] No memory leaks (event listeners, subscriptions cleaned up)
- [ ] Large lists/data is paginated
- [ ] Async operations are parallelized when possible (`Promise.all`)

### 2.5. 🧪 Testing

- [ ] There are unit tests for new business logic
- [ ] Tests cover happy path AND error cases
- [ ] Tests have clearly descriptive names
- [ ] Reasonable mocks, not too many mocks
- [ ] Coverage requirement met (>= 60% services)

### 2.6. 📝 Documentation & Maintainability

- [ ] Self-explanatory code (self-documenting)
- [ ] Complex logic has comments explaining WHY
- [ ] Public APIs have JSDoc
- [ ] README/docs updated (if needed)
- [ ] Migration files comply with standards
- [ ] API documentation (Swagger) updated

### 2.7. 🏗️ Architecture & Design

- [ ] Follows project structure ([project-structure.md](./project-structure.md))
- [ ] Module boundaries are clear
- [ ] Dependency injection properly
- [ ] Controller -> Service -> Repository pattern
- [ ] Shared code is in the right place
- [ ] Do not create tight coupling between modules

---

## 3. What to Look For - Details

### 3.1. Logic Errors

```typescript
// [no] Bug: off-by-one error
const tasks = allTasks.slice(0, page * limit);  // Wrong: get from start instead of offset

// [yes] Fix
const tasks = allTasks.slice((page - 1) * limit, page * limit);

// [no] Bug: async race condition
let count = await this.getCount();
count++;
await this.saveCount(count);  // Race condition if concurrent requests

// [yes] Fix: use database-level operation
await this.repository.increment({ id }, 'count', 1);
```

### 3.2. Security Issues

```typescript
// [no] Security: returning password in response
return this.userRepository.findOne({ where: { id } });

// [yes] Fix: exclude sensitive fields
return this.userRepository.findOne({
  where: { id },
  select: ['id', 'name', 'email', 'avatar', 'role'],
});

// [no] Security: missing authorization check
@Patch(':id')
async update(@Param('id') id: string, @Body() dto: UpdateTaskDto) {
  return this.taskService.update(id, dto);
}

// [yes] Fix: add guards
@Patch(':id')
@UseGuards(JwtAuthGuard, ProjectMemberGuard)
async update(
  @Param('id', ParseUUIDPipe) id: string,
  @Body() dto: UpdateTaskDto,
  @CurrentUser() user: AuthUser,
) {
  return this.taskService.update(id, dto, user);
}
```

### 3.3. Performance Issues

```typescript
// [no] Performance: N+1 query
const tasks = await this.taskRepository.find({ where: { projectId } });
for (const task of tasks) {
  task.assignee = await this.userRepository.findOneBy({ id: task.assigneeId });
}

// [yes] Fix: eager load
const tasks = await this.taskRepository.find({
  where: { projectId },
  relations: ['assignee'],
});

// [no] Performance: no pagination
const allTasks = await this.taskRepository.find({ where: { projectId } });

// [yes] Fix: always paginate
const [tasks, total] = await this.taskRepository.findAndCount({
  where: { projectId },
  take: limit,
  skip: (page - 1) * limit,
});
```

### 3.4. Naming Issues

```typescript
// [no] Naming: vague, unclear
const d = await this.getData();
const flag = checkStuff(item);
function proc(x: any) { ... }

// [yes] Naming: clear, descriptive
const projectMembers = await this.getProjectMembers(projectId);
const isWorkflowValid = this.validateStatusTransition(currentStatus, newStatus);
function formatTaskKey(projectKey: string, sequence: number): string { ... }
```

### 3.5. React-Specific Issues

```tsx
// [no] React: missing key prop
{tasks.map((task) => <TaskCard task={task} />)}

// [yes] Fix
{tasks.map((task) => <TaskCard key={task.id} task={task} />)}

// [no] React: unnecessary state
const [tasks, setTasks] = useState([]);
useEffect(() => {
  api.getTasks().then(setTasks);
}, []);

// [yes] Fix: use React Query
const { data: tasks } = useQuery({
  queryKey: ['tasks'],
  queryFn: api.getTasks,
});

// [no] React: inline function in render (performance)
<Button onClick={() => handleDelete(task.id)}>Delete</Button>

// [yes] Fix (when optimization is needed, example in the list)
const handleDeleteTask = useCallback((id: string) => {
  handleDelete(id);
}, [handleDelete]);
```

---

## 4. Etiquette Review - Etiquette When Reviewing

### 4.1. For Reviewer

| [yes] Should | [no] Shouldn't |
|---|---|
| Constructive comments, proposed solutions | Personal criticism, negative tone |
| "Can be improved by..." | "This code is so bad" |
| "Suggestion (non-blocking): ..." | "Must fix everything" (when minor) |
| Explain **why** the change is needed | Just say "wrong" without explaining |
| Praise good code 🎉 | Only find faults, ignore good points |
| Ask questions instead of directives | Order changes |

### 4.2. Comment Prefixes

Use prefix to classify comments:

| Prefix | Meaning | Mandatory correction? |
|---|---|---|
| `[BLOCKER]` | Serious bug, security issue | [yes] Must fix |
| `[MUST]` | Violation of standards, logic error | [yes] Must fix |
| `[SHOULD]` | Significant improvement, best practice | ⚡ Should be fixed |
| `[NIT]` | Minor style, preference | [no] Options |
| `[QUESTION]` | Ask to understand, clarify | [no] Reply |
| `[PRAISE]` | Good code, good solution | [no] Appreciation |

**For example:**

```
[BLOCKER] SQL injection risk - use parameterized query instead of string interpolation.

[MUST] Missing null check - `user.assignee` may be null, needs guard before accessing `.name`.

[SHOULD] You should extract this logic to a custom hook `useTaskFilters` to make the component cleaner.

[NIT] Prefer `const` over `let` here because the value is not reassigned.

[QUESTION] Why choose `findOne` instead of `findOneOrFail`? Is there any case that cannot be found but is still ok?

[PRAISE] 🎉 Clean implementation! Query builder is very readable.
```

### 4.3. For PR Author

| [yes] Should | [no] Shouldn't |
|---|---|
| Respond to every comment (even if it's just "Done" or 👍) | Ignore comments |
| Explain the decision when disagreeing | Edit without understanding why |
| Thank you reviewer | Defensive, controversial |
| Self-review code before requesting review | Submit draft code |
| Keep PR small and focused | Mega PR 1000+ lines |

---

## 5. Response Time Expectations

| Action | Timeline | Notes |
|---|---|---|
| **Acknowledge PR** | In **4 hours** | Comment "will review by [time]" if busy |
| **Complete first review** | During **1 working day** | Prioritize reviewing blocking PRs |
| **Re-review after editing** | In **4 hours** | PR has addressed comments -> fast re-review |
| **Author fix comments** | In **1 day** | If you need time, communicate |
| **Hotfix PRs** | **ASAP** - in **2 hours** | Production bugs priority |

### 5.1. When Reviewer is Busy

- Comment in PR: "Busy [reason], will review before [time]"
- Or assign another reviewer

### 5.2. Stale PRs

- PR has no activity > **3 days** -> ping author/reviewer
- PR without activity > **7 days** -> escalation to team lead
- PR has no activity > **14 days** -> close PR, create new one if necessary

---

## 6. When to Approve vs Request Changes

### 6.1. [yes] APPROVE when

- Correct code logic, handle edge cases
- Comply with coding standards and project rules
- Includes tests (when applicable)
- There are no security issues
- Only `[NIT]` comments (minor preferences)
- Performance acceptable
- PR description is clear

### 6.2. 🔄 REQUEST CHANGES when

- Has `[BLOCKER]` or `[MUST]` comments
- Logic errors or missing edge cases
- Security vulnerabilities
- Missing tests for critical business logic
- Serious violations of project standards
- Performance issues are clear (N+1, missing pagination)
- Breaking changes cannot be documented

### 6.3. 💬 COMMENT (don't approve, don't reject) when

- There are questions that need clarification
- Only `[SHOULD]` suggestions
- Need more context from author
- Incomplete PR (draft)

### 6.4. Decision Matrix

| Are there BLOCKERS? | Yes MUST? | Yes SHOULD? | Decision |
|---|---|---|---|
| [yes] | any | any | [no] Request Changes |
| [no] | [yes] | any | [no] Request Changes |
| [no] | [no] | [yes] (many) | 💬 Comment, waiting for author to decide |
| [no] | [no] | [yes] (little) | [yes] Approve with notes |
| [no] | [no] | [no] | [yes] Approve |

---

## 7. Special Review Scenarios

### 7.1. Database Migration Review

**Extra scrutiny needed:**
- [ ] Migration has both `up()` AND `down()` methods
- [ ] Do not modify existing migrations
- [ ] Column types are correct
- [ ] Foreign keys and indexes are correct
- [ ] Default values for new NOT NULL columns
- [ ] Data loss assessment for destructive operations
- [ ] Test on staging data before production

### 7.2. Security-Critical Code Review

**Require >= 2 reviewers for:**
- Authentication/Authorization code
- JWT token handling
- Password hashing/validation
- File upload validation
- Raw SQL (if there is an exception)
- CORS/CSP configuration changes
- Rate limiting changes

### 7.3. Config/Infrastructure Review

**Extra attention:**
- Docker configurations
- CI/CD pipeline changes
- Environment variable changes
- Package dependency updates (security advisories)
- Nginx configuration

---

## 8. Review Workflow Summary

```
Author                          Reviewer
  │                                │
  ├─── Create PR ──────────────────┤
  │    (self-review first)         │
  │                                │
  │                                ├─── Review code
  │                                │    (use checklist)
  │                                │
  │                                ├─── Leave comments
  │                                │    (with prefixes)
  │                                │
  │    ┌── Approve ◄───────────────┤
  │    │                           │
  │    │── Request Changes ◄───────┤
  │    │                           │
  ├────┘ Fix / Respond             │
  │      (address all comments)    │
  │                                │
  ├─── Push fixes ─────────────────┤
  │    (re-request review)         │
  │                                │
  │                                ├─── Re-review
  │                                │    (focus on changes)
  │                                │
  │    Approve ◄───────────────────┤
  │                                │
  ├─── Squash & Merge              │
  │                                │
  ├─── Delete branch               │
  │                                │
  Done [yes]                          Done [yes]
```

---

## 9. Quick Reference Card

### Reviewer Quick Checklist

```
□ Correct logic?
□ Edge cases handled?
□ Security ok? (auth, validation, injection)
□ Performance ok? (N+1, pagination)
□ Tests included?
□ Naming clear?
□ Standards followed?
□ No magic numbers?
□ Error handling ok?
□ No console.log/debugger?
```

### Comment Template

```
### [PREFIX] Brief title

**File:** `path/to/file.ts:L42`

**Issue:** Problem description

**Suggestion:**
\`\`\`typescript
// Suggested fix
\`\`\`

**Why:** Explain the reason
```
