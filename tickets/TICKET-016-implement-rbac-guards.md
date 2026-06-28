# TICKET-016: Implement RBAC Guards

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-016 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Authentication / Authorization |
| **Priority** | High |
| **Estimated Effort** | 3 story points |
| **Dependencies** | TICKET-013 |

---

## Description

Implement Role-Based Access Control (RBAC) for system-level roles. The system has 2 system-level roles:
- **admin**: Full access, manages users, system settings
- **user**: Normal user, create projects, join projects

Create:
1. `RolesGuard` - checks if the user has an authorized role or not
2. `@Roles()` decorator - decorator to declare necessary roles on the route
3. `@CurrentUser()` decorator - decorator to get user object from request (attached by JwtStrategy)

---

## Acceptance Criteria

- [x] `RolesGuard` checks user roles from the JWT payload against required roles on the route
- [x] `@Roles('admin')` decorator restrict route to admin only
- [x] `@Roles('admin', 'user')` decorator allows both roles
- [x] Route does not have `@Roles()` decorator -> allows all authenticated users
- [x] `@CurrentUser()` decorator returns user object from `request.user`
- [x] User does not have sufficient permissions returns `403 Forbidden`
- [x] RolesGuard works in conjunction with JwtAuthGuard (must authenticate first)
- [x] Guards can be applied at both controller level and method level

---

## Technical Notes

### Roles Decorator
```typescript
// src/common/decorators/roles.decorator.ts
import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
```

### CurrentUser Decorator
```typescript
// src/common/decorators/current-user.decorator.ts
import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const CurrentUser = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user;
    return data ? user?.[data] : user;
  },
);
```

### Roles Guard
```typescript
// src/common/guards/roles.guard.ts
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles) return true; // No roles required

    const { user } = context.switchToHttp().getRequest();
    return requiredRoles.includes(user.role);
  }
}
```

### Usage Example
```typescript
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AdminController {
  @Get('users')
  @Roles('admin')
  getAllUsers() { ... }

  @Get('me')
  getMe(@CurrentUser() user: JwtPayload) {
    return user;
  }

  @Get('my-id')
  getMyId(@CurrentUser('id') userId: string) {
    return { userId };
  }
}
```

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `backend/src/common/decorators/roles.decorator.ts` |
| Create | `backend/src/common/decorators/current-user.decorator.ts` |
| Create | `backend/src/common/guards/roles.guard.ts` |
| Create | `backend/src/common/constants/roles.constant.ts` |

---

## Testing Requirements

- [ ] Unit test `RolesGuard`: user with required role -> return true
- [ ] Unit test `RolesGuard`: user without required role -> return false (403)
- [ ] Unit test `RolesGuard`: no roles defined on route -> return true (allow all)
- [ ] Unit test `RolesGuard`: multiple roles allowed -> user has one of them -> true
- [ ] Unit test `CurrentUser`: returns full user object
- [ ] Unit test `CurrentUser('id')`: returns specific field
- [ ] E2E test: admin route with admin user -> 200
- [x] E2E test: admin route with normal user -> 403
