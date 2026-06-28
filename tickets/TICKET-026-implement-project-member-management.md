# TICKET-026: Implement Project Member Management APIs

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-026 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Project Management |
| **Priority** | High |
| **Estimated Effort** | 5 story points |
| **Dependencies** | TICKET-024, TICKET-027 |

---

## Description

Implement APIs to manage members in the project. Allows:
- View the list of members of the project
- Invite new member (by email or user ID)
- Change member's role
- Remove member from project

Only Admin (system-level) or PM (project-level) has the right to manage members.

---

## Acceptance Criteria

- [x] `GET /api/v1/projects/:id/members` - list members with user info and roles
- [x] `POST /api/v1/projects/:id/members` - invite member
- [x] Invite by email or user ID
  - [x] Default role: `member`
- [x] Cannot invite user who is already a member -> 409 Conflict
  - [x] Cannot invite non-existent user -> 404 Not Found
- [x] `PATCH /api/v1/projects/:id/members/:userId` - change member role
- [x] Cannot change own role (except admin)
  - [x] Cannot change project owner's role
- [x] `DELETE /api/v1/projects/:id/members/:userId` - remove member
  - [x] Cannot remove project owner
- [x] Cannot remove self if it is the only PM
- [x] Permission: only Admin or PM can perform all the above operations
- [x] Viewer and Member can only view the members list

---

## Technical Notes

### Invite Member DTO
```typescript
export class InviteMemberDto {
  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsEnum(ProjectRole)
  role?: ProjectRole = ProjectRole.MEMBER;

  @ValidateIf(o => !o.userId && !o.email)
  @IsNotEmpty({ message: 'Either userId or email must be provided' })
  _validate?: never; // Custom validation: at least one of userId/email
}
```

### Service Methods
```typescript
async inviteMember(projectId: string, dto: InviteMemberDto): Promise<ProjectMember> {
  // 1. Find user by ID or email
  let user: User;
  if (dto.userId) {
    user = await this.usersService.findOne(dto.userId);
  } else {
    user = await this.usersService.findByEmail(dto.email);
  }
  if (!user) throw new NotFoundException('User not found');

  // 2. Check if already member
  const existing = await this.projectMembersRepository.findOne({
    where: { projectId, userId: user.id },
  });
  if (existing) throw new ConflictException('User is already a member of this project');

  // 3. Add member
  const member = this.projectMembersRepository.create({
    projectId,
    userId: user.id,
    role: dto.role || ProjectRole.MEMBER,
  });
  return this.projectMembersRepository.save(member);
}

async removeMember(projectId: string, userId: string): Promise<void> {
  const project = await this.projectsRepository.findOne({ where: { id: projectId } });
  
  // Cannot remove project owner
  if (project.ownerId === userId) {
    throw new BadRequestException('Cannot remove project owner');
  }

  const result = await this.projectMembersRepository.delete({ projectId, userId });
  if (result.affected === 0) throw new NotFoundException('Member not found');
}
```

---

## API Endpoints

| Method | Endpoint | Description | Auth | Permission |
|--------|----------|-------------|------|------------|
| GET | `/api/v1/projects/:id/members` | List project members | Yes | Project member |
| POST | `/api/v1/projects/:id/members` | Invite member | Yes | Admin or PM |
| PATCH | `/api/v1/projects/:id/members/:userId` | Change member role | Yes | Admin or PM |
| DELETE | `/api/v1/projects/:id/members/:userId` | Remove member | Yes | Admin or PM |

### POST Request Body
```json
{
  "email": "jane@example.com",
  "role": "member"
}
```

### GET Response
```json
{
  "statusCode": 200,
  "data": [
    {
      "id": "member-uuid",
      "role": "pm",
      "createdAt": "2026-06-21T08:00:00Z",
      "user": {
        "id": "user-uuid",
        "name": "John Doe",
        "email": "john@example.com",
        "avatar": null
      }
    }
  ]
}
```

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `backend/src/modules/projects/dto/invite-member.dto.ts` |
| Create | `backend/src/modules/projects/dto/update-member-role.dto.ts` |
| Modify | `backend/src/modules/projects/projects.controller.ts` (add member endpoints) |
| Modify | `backend/src/modules/projects/projects.service.ts` (add member methods) |

---

## Testing Requirements

- [ ] Unit test: invite member by email -> success
- [ ] Unit test: invite member by userId -> success
- [ ] Unit test: invite already existing member -> ConflictException
- [ ] Unit test: invite non-existent user -> NotFoundException
- [ ] Unit test: change member role -> success
- [ ] Unit test: change own role (non-admin) -> ForbiddenException
- [ ] Unit test: remove member -> success
- [ ] Unit test: remove project owner -> BadRequestException
- [ ] Unit test: member (non-PM) tries to invite -> ForbiddenException
- [ ] E2E test: full member management flow
