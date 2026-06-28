# TICKET-027: Implement Project-Level Permission Guard

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-027 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Project Management / Authorization |
| **Priority** | High |
| **Estimated Effort** | 3 story points |
| **Dependencies** | TICKET-023, TICKET-016 |

---

## Description

Implement project-level permission guard to check user permissions in a specific project. Different from system-level RBAC (TICKET-016), this guard checks the user's role in the project context (pm, member, viewer).

According to permission matrix in spec:
- **PM**: Full control in project (create/edit/delete tasks, manage members, manage sprints)
- **Member**: Create tasks, edit tasks created/assigned by yourself, comment
- **Viewer**: View only (read-only)
- **Admin** (system): Bypass all project-level permissions

---

## Acceptance Criteria

- [x] `ProjectRolesGuard` checks user's roles in a specific project
- [x] `@ProjectRoles('pm')` decorator restrict route for PMs in that project
- [x] `@ProjectRoles('pm', 'member')` allows PM and Member
- [x] System Admin bypasses all project role checks
- [x] User is not a member of the project -> `403 Forbidden`
- [x] Project does not exist -> `404 Not Found`
- [x] Guard automatically extracts `projectId` from route params (`:id` or `:projectId`)
- [x] Guard can be combined with JwtAuthGuard (must be authenticated first)
- [x] Attach project member info to the request object for use in the controller

---

## Technical Notes

### ProjectRoles Decorator
```typescript
// src/common/decorators/project-roles.decorator.ts
export const PROJECT_ROLES_KEY = 'projectRoles';
export const ProjectRoles = (...roles: ProjectRole[]) => 
  SetMetadata(PROJECT_ROLES_KEY, roles);
```

### ProjectRolesGuard
```typescript
@Injectable()
export class ProjectRolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private projectMembersRepository: Repository<ProjectMember>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<ProjectRole[]>(
      PROJECT_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // System admin bypasses project-level checks
    if (user.role === SystemRole.ADMIN) return true;

    // Extract projectId from route params
    const projectId = request.params.id || request.params.projectId;
    if (!projectId) throw new BadRequestException('Project ID is required');

    // Find user's membership in this project
    const membership = await this.projectMembersRepository.findOne({
      where: { projectId, userId: user.id },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this project');
    }

    // Attach membership to request for downstream use
    request.projectMembership = membership;

    return requiredRoles.includes(membership.role);
  }
}
```

### Usage Example
```typescript
@Controller('projects/:id')
@UseGuards(JwtAuthGuard, ProjectRolesGuard)
export class ProjectTasksController {
  @Get('tasks')
  @ProjectRoles('pm', 'member', 'viewer') // All members can view
  getTasks() { ... }

  @Post('tasks')
  @ProjectRoles('pm', 'member') // Only PM and Member can create
  createTask() { ... }

  @Delete('tasks/:taskId')
  @ProjectRoles('pm') // Only PM can delete
  deleteTask() { ... }
}
```

### ProjectMembership Decorator (optional)
```typescript
// Get project membership from request (set by guard)
export const ProjectMembership = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.projectMembership;
  },
);
```

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `backend/src/common/decorators/project-roles.decorator.ts` |
| Create | `backend/src/common/guards/project-roles.guard.ts` |
| Create | `backend/src/common/decorators/project-membership.decorator.ts` |
| Modify | `backend/src/common/guards/project-roles.guard.ts` (register as provider) |

---

## Testing Requirements

- [ ] Unit test: user with required project role -> return true
- [ ] Unit test: user without required project role -> return false (403)
- [ ] Unit test: user not member of project -> ForbiddenException
- [ ] Unit test: system admin -> bypass check -> return true
- [ ] Unit test: no project roles defined -> allow all members
- [ ] Unit test: projectId extracted from `params.id` correctly
- [ ] Unit test: projectId extracted from `params.projectId` correctly
- [ ] Unit test: membership info attached to request
- [x] E2E test: PM access PM-only route -> 200
- [ ] E2E test: Viewer access PM-only route -> 403
- [ ] E2E test: Non-member access project route -> 403
