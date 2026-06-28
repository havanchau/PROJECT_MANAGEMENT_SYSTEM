# TICKET-012: Implement User Registration (POST /auth/register)

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-012 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Authentication |
| **Priority** | Critical |
| **Estimated Effort** | 5 story points |
| **Dependencies** | TICKET-011 |

---

## Description

Implement API endpoint for new user registration. Create a full module structure for the Auth module including controller, service, and DTOs.

Registration flow:
1. Client sends `name`, `email`, `password`
2. Validate input (email format, password strength)
3. Check if the email exists
4. Hash password with bcrypt (10 rounds)
5. Create user record in database
6. Return user data (NOT including password)

---

## Acceptance Criteria

- [x] `POST /api/v1/auth/register` successfully created a new user
- [x] `RegisterDto` validation:
- [x] `name`: required, 2-100 characters
  - [x] `email`: required, valid email format
- [x] `password`: required, min 8 characters, at least 1 uppercase, 1 number
- [x] Password is hashed using bcrypt with 10 salt rounds
- [x] Duplicate email returns `409 Conflict` with clear message
- [x] Response does NOT contain a password field
- [x] Response format: `{ statusCode: 201, message: 'User registered successfully', data: { user } }`
- [x] Validation errors returns `400 Bad Request` with details of each error field
- [x] AuthModule, AuthController, AuthService are created according to NestJS patterns

---

## Technical Notes

### Auth Module Structure
```
src/modules/auth/
├── auth.module.ts
├── auth.controller.ts
├── auth.service.ts
├── dto/
│   ├── register.dto.ts
│   └── login.dto.ts (placeholder for TICKET-013)
└── strategies/ (placeholder for TICKET-013)
```

### Register DTO
```typescript
import { IsEmail, IsString, MinLength, MaxLength, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'John Doe' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'john@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Password123' })
  @IsString()
  @MinLength(8)
  @Matches(/^(?=.*[A-Z])(?=.*\d)/, {
    message: 'Password must contain at least 1 uppercase letter and 1 number',
  })
  password: string;
}
```

### Auth Service (register)
```typescript
async register(dto: RegisterDto): Promise<User> {
  // 1. Check duplicate email
  const existingUser = await this.usersRepository.findOne({ where: { email: dto.email } });
  if (existingUser) {
    throw new ConflictException('Email already exists');
  }

  // 2. Hash password
  const hashedPassword = await bcrypt.hash(dto.password, 10);

  // 3. Create user
  const user = this.usersRepository.create({
    ...dto,
    password: hashedPassword,
  });
  
  const savedUser = await this.usersRepository.save(user);
  
  // 4. Remove password from response
  const { password, ...result } = savedUser;
  return result;
}
```

### Key Libraries
```bash
npm install bcrypt
npm install -D @types/bcrypt
```

---

## API Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/v1/auth/register` | Register new user | No |

### Request Body
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "Password123"
}
```

### Success Response (201)
```json
{
  "statusCode": 201,
  "message": "User registered successfully",
  "data": {
    "id": "uuid-here",
    "name": "John Doe",
    "email": "john@example.com",
    "avatar": null,
    "role": "user",
    "createdAt": "2026-06-21T08:00:00.000Z",
    "updatedAt": "2026-06-21T08:00:00.000Z"
  }
}
```

### Error Response (409)
```json
{
  "statusCode": 409,
  "message": "Email already exists",
  "error": "Conflict"
}
```

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `backend/src/modules/auth/auth.module.ts` |
| Create | `backend/src/modules/auth/auth.controller.ts` |
| Create | `backend/src/modules/auth/auth.service.ts` |
| Create | `backend/src/modules/auth/dto/register.dto.ts` |
| Modify | `backend/src/app.module.ts` (import AuthModule) |

---

## Testing Requirements

- [ ] Unit test `AuthService.register`: successful registration
- [ ] Unit test `AuthService.register`: duplicate email -> ConflictException
- [ ] Unit test `AuthService.register`: verify password is hashed (not plaintext)
- [ ] Unit test: verify response does not contain password
- [ ] E2E test: `POST /auth/register` with valid data -> 201
- [ ] E2E test: `POST /auth/register` with invalid email -> 400
- [ ] E2E test: `POST /auth/register` with weak password -> 400
- [ ] E2E test: `POST /auth/register` with duplicate email -> 409
