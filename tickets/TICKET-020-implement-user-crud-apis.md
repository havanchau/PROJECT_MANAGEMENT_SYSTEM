# TICKET-020: Implement User CRUD APIs

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-020 |
| **Phase** | Phase 1 - Foundation |
| **Module** | User Management |
| **Priority** | High |
| **Estimated Effort** | 3 story points |
| **Dependencies** | TICKET-011, TICKET-013, TICKET-016 |

---

## Description

Implement CRUD APIs for User management. Includes:
- List users with search and pagination
- Get user detail by ID
- Update user profile (name)
- Admin: can update user role

All endpoints require authentication. Some operations are only for admins.

---

## Acceptance Criteria

- [x] `GET /api/v1/users` - list users with pagination (page, limit)
- [x] `GET /api/v1/users` - supports search by name or email (query param `?search=`)
- [x] `GET /api/v1/users/:id` - get user detail (exclude password)
- [x] `PATCH /api/v1/users/:id` - update own profile (name only)
- [x] `PATCH /api/v1/users/:id` - admin can update other users' roles
- [x] Users can only update their own profile (except admin)
- [x] All responses exclude password field
- [x] Pagination response format: `{ data: [...], meta: { page, limit, total, totalPages } }`
- [x] UserModule, UserController, UserService are created with correct patterns

---

## Technical Notes

### Pagination DTO
```typescript
export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @IsOptional()
  @IsString()
  search?: string;
}
```

### User Service (list with search)
```typescript
async findAll(query: PaginationQueryDto): Promise<PaginatedResult<User>> {
  const { page, limit, search } = query;
  const queryBuilder = this.usersRepository.createQueryBuilder('user')
    .select(['user.id', 'user.name', 'user.email', 'user.avatar', 'user.role', 'user.createdAt']);

  if (search) {
    queryBuilder.where(
      'user.name ILIKE :search OR user.email ILIKE :search',
      { search: `%${search}%` },
    );
  }

  const [users, total] = await queryBuilder
    .skip((page - 1) * limit)
    .take(limit)
    .orderBy('user.createdAt', 'DESC')
    .getManyAndCount();

  return {
    data: users,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
```

### Update DTO
```typescript
export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;
}

// Admin-only DTO
export class AdminUpdateUserDto extends UpdateUserDto {
  @IsOptional()
  @IsEnum(SystemRole)
  role?: SystemRole;
}
```

### Authorization Logic
```typescript
@Patch(':id')
@UseGuards(JwtAuthGuard)
async updateUser(
  @Param('id', ParseUUIDPipe) id: string,
  @Body() dto: UpdateUserDto,
  @CurrentUser() currentUser: JwtPayload,
) {
  // Only self or admin can update
  if (currentUser.id !== id && currentUser.role !== 'admin') {
    throw new ForbiddenException('You can only update your own profile');
  }
  // Only admin can change role
  if (dto.role && currentUser.role !== 'admin') {
    throw new ForbiddenException('Only admin can change user role');
  }
  return this.usersService.update(id, dto);
}
```

---

## API Endpoints

| Method | Endpoint | Description | Auth | Roles |
|--------|----------|-------------|------|-------|
| GET | `/api/v1/users` | List users (search, pagination) | Yes | Any |
| GET | `/api/v1/users/:id` | Get user detail | Yes | Any |
| PATCH | `/api/v1/users/:id` | Update user profile | Yes | Self or Admin |

### Query Parameters (GET /users)
| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `page` | number | 1 | Page number |
| `limit` | number | 20 | Items per page |
| `search` | string | - | Search by name or email |

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `backend/src/modules/users/users.module.ts` |
| Create | `backend/src/modules/users/users.controller.ts` |
| Create | `backend/src/modules/users/users.service.ts` |
| Create | `backend/src/modules/users/dto/update-user.dto.ts` |
| Create | `backend/src/modules/users/dto/query-user.dto.ts` |
| Create | `backend/src/common/interfaces/paginated-result.interface.ts` |
| Modify | `backend/src/app.module.ts` (import UsersModule) |

---

## Testing Requirements

- [ ] Unit test `UsersService.findAll`: returns paginated users
- [ ] Unit test `UsersService.findAll`: search by name filters correctly
- [ ] Unit test `UsersService.findOne`: returns user without password
- [ ] Unit test `UsersService.update`: updates name successfully
- [ ] Unit test: non-admin cannot update another user's profile -> 403
- [ ] Unit test: non-admin cannot change role -> 403
- [ ] Unit test: admin can change another user's role
- [x] E2E test: `GET /users?search=john` -> filtered results
- [x] E2E test: `PATCH /users/:id` with own ID -> 200
- [x] E2E test: `PATCH /users/:id` with other ID (non-admin) -> 403
