# TICKET-024: Implement Project CRUD APIs

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-024 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Project Management |
| **Priority** | Critical |
| **Estimated Effort** | 5 story points |
| **Dependencies** | TICKET-023, TICKET-016, TICKET-025 |

---

## Description

Implement CRUD APIs for Project management. This is the core module that allows users to create, manage, and organize projects.

Key features:
- Create project with auto-generated key (using logic from TICKET-025)
- List projects - only displays projects of which the user is a member
- Update project - PM or Admin only
- Soft delete project - Admin only
- When creating a project, automatically add creator as PM in project_members

---

## Acceptance Criteria

- [x] `POST /api/v1/projects` - create new project
- [x] Auto-generate project key from name (or accept custom key)
  - [x] Validate key uniqueness
- [x] Automatically add creator as PM in project_members
- [x] `GET /api/v1/projects` - list of projects of which the current user is a member
- [x] Support pagination
  - [x] Include member count in response
- [x] `GET /api/v1/projects/:id` - get project detail
  - [x] Include owner info, member count
- [x] User must be a member of the project (or admin)
- [x] `PATCH /api/v1/projects/:id` - update project (name, description)
- [x] Only PM or Admin
- [x] `DELETE /api/v1/projects/:id` - soft delete project
- [x] Admin only
- [x] Soft delete: add `deleted_at` column (or `is_deleted` flag)
- [x] ProjectModule, ProjectController, ProjectService are created with correct patterns

---

## Technical Notes

### Create Project DTO
```typescript
export class CreateProjectDto {
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  name: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Z0-9]{2,10}$/, { message: 'Key must be 2-10 uppercase letters/numbers' })
  key?: string; // Optional - auto-generate if not provided

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}
```

### Project Service (create)
```typescript
async create(dto: CreateProjectDto, userId: string): Promise<Project> {
  // 1. Generate or validate key
  const key = dto.key || await this.generateProjectKey(dto.name);
  
  // 2. Check key uniqueness
  const existing = await this.projectsRepository.findOne({ where: { key } });
  if (existing) throw new ConflictException(`Project key "${key}" already exists`);

  // 3. Create project
  const project = this.projectsRepository.create({
    ...dto,
    key,
    ownerId: userId,
  });
  const savedProject = await this.projectsRepository.save(project);

  // 4. Add creator as PM
  const member = this.projectMembersRepository.create({
    projectId: savedProject.id,
    userId,
    role: ProjectRole.PM,
  });
  await this.projectMembersRepository.save(member);

  return savedProject;
}
```

### List Projects (only user's projects)
```typescript
async findAllForUser(userId: string, query: PaginationQueryDto) {
  const queryBuilder = this.projectsRepository
    .createQueryBuilder('project')
    .innerJoin('project.members', 'member', 'member.userId = :userId', { userId })
    .loadRelationCountAndMap('project.memberCount', 'project.members')
    .leftJoinAndSelect('project.owner', 'owner')
    .select(['project', 'owner.id', 'owner.name', 'owner.email', 'owner.avatar']);

  // ... pagination logic
}
```

### Soft Delete
Add `@DeleteDateColumn()` to the Project entity:
```typescript
@DeleteDateColumn({ type: 'timestamp', nullable: true })
deletedAt: Date;
```
Use `this.projectsRepository.softDelete(id)` for soft delete.

---

## API Endpoints

| Method | Endpoint | Description | Auth | Permission |
|--------|----------|-------------|------|------------|
| POST | `/api/v1/projects` | Create project | Yes | Any authenticated |
| GET | `/api/v1/projects` | List user's projects | Yes | Any authenticated |
| GET | `/api/v1/projects/:id` | Get project detail | Yes | Project member or Admin |
| PATCH | `/api/v1/projects/:id` | Update project | Yes | PM or Admin |
| DELETE | `/api/v1/projects/:id` | Soft delete project | Yes | Admin only |

---

## Database Changes

| Table | Column | Type | Change |
|-------|--------|------|--------|
| `projects` | `deleted_at` | TIMESTAMP | ADD - nullable, for soft delete |

> Create additional migration `deleted_at` column.

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `backend/src/modules/projects/projects.module.ts` |
| Create | `backend/src/modules/projects/projects.controller.ts` |
| Create | `backend/src/modules/projects/projects.service.ts` |
| Create | `backend/src/modules/projects/dto/create-project.dto.ts` |
| Create | `backend/src/modules/projects/dto/update-project.dto.ts` |
| Create | `backend/src/modules/projects/dto/query-project.dto.ts` |
| Create | `backend/src/database/migrations/XXXXXX-AddSoftDeleteToProjects.ts` |
| Modify | `backend/src/modules/projects/entities/project.entity.ts` (add deletedAt) |
| Modify | `backend/src/app.module.ts` (import ProjectsModule) |

---

## Testing Requirements

- [ ] Unit test: create project -> auto-add creator as PM
- [ ] Unit test: create project with custom key -> save successfully
- [ ] Unit test: create project with duplicate key -> ConflictException
- [ ] Unit test: list projects -> only returns user's projects
- [ ] Unit test: get project detail -> user not member -> ForbiddenException
- [ ] Unit test: update project by PM -> success
- [ ] Unit test: update project by member -> ForbiddenException
- [ ] Unit test: delete project by admin -> soft delete
- [ ] Unit test: delete project by non-admin -> ForbiddenException
- [ ] E2E test: full CRUD flow
