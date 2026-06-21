# API Reference - Project Management System (Jira Clone)

> Full API reference for all system endpoints. All endpoints return JSON and use the JWT Bearer token for authentication (except public endpoints).

---

## Conventions

### Base URL

```
Development: http://localhost:3001/api
Production:  https://your-domain.com/api
```

### Authentication Header

```
Authorization: Bearer <access_token>
```

### Pagination Format (for List endpoints)

```json
{
  "data": [ ... ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8
  }
}
```

**Query params:** `?page=1&limit=20`

### Standard Error Response

```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request",
  "details": [
    { "field": "email", "message": "email must be a valid email" }
  ]
}
```

### Common HTTP Status Codes

| Code | Meaning |
|---|---|
| `200` | OK - Request successful |
| `201` | Created - Resource created |
| `400` | Bad Request - Invalid data |
| `401` | Unauthorized - Not logged in or token expired |
| `403` | Forbidden - No permissions |
| `404` | Not Found - Resource does not exist |
| `409` | Conflict - Duplicate data |
| `500` | Internal Server Error |

---

## 1. Auth Module

### `POST /auth/register`

Register a new account.

**Authentication:** Not required (public)

**Request Body:**

| Field | Type | Required | Validation |
|---|---|---|---|
| `name` | `string` | [yes] | 2–100 characters |
| `email` | `string` | [yes] | Valid, unique email |
| `password` | `string` | [yes] | 8–128 characters |

**Example Request:**

```json
POST /auth/register
Content-Type: application/json

{
"name": "Nguyen Van A",
  "email": "user@example.com",
  "password": "MySecure@123"
}
```

**Response:** `201 Created`

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
"name": "Nguyen Van A",
    "email": "user@example.com",
    "avatar": null,
    "role": "user",
    "createdAt": "2024-01-15T10:30:00Z"
  }
}
```

**Error Responses:**

| Code | Condition |
|---|---|
| `400` | Validation failed (missing fields, weak password) |
| `409` | Email has been registered |

---

### `POST /auth/login`

Log in with email and password.

**Authentication:** Not required (public)

**Request Body:**

| Field | Type | Required |
|---|---|---|
| `email` | `string` | [yes] |
| `password` | `string` | [yes] |

**Example Request:**

```json
POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "MySecure@123"
}
```

**Response:** `200 OK`

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
"name": "Nguyen Van A",
    "email": "user@example.com",
    "avatar": "https://s3.../avatar.jpg",
    "role": "user",
    "createdAt": "2024-01-15T10:30:00Z"
  }
}
```

**Error Responses:**

| Code | Condition |
|---|---|
| `401` | Email does not exist or password is wrong |

---

### `POST /auth/refresh`

Refresh the access token using refresh token (rotation strategy).

**Authentication:** Not required (public)

**Request Body:**

| Field | Type | Required |
|---|---|---|
| `refreshToken` | `string` | [yes] |

**Example Request:**

```json
POST /auth/refresh
Content-Type: application/json

{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Response:** `200 OK`

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...(new)",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs...(new)"
}
```

**Error Responses:**

| Code | Condition |
|---|---|
| `401` | The token is expired, invalid, or has been reused |

---

### `POST /auth/logout`

Log out - revoke refresh token.

**Authentication:** [yes] Bearer Token

**Request Body:**

| Field | Type | Required |
|---|---|---|
| `refreshToken` | `string` | [yes] |

**Example Request:**

```json
POST /auth/logout
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Response:** `200 OK`

```json
{
  "message": "Logged out successfully"
}
```

---

## 2. Users Module

### `GET /users`

Get a list of users (with pagination, search).

**Authentication:** [yes] Bearer Token

**Query Parameters:**

| Param | Type | Default | Description |
|---|---|---|---|
| `page` | `number` | `1` | Current page |
| `limit` | `number` | `20` | Number of items / page (max 100) |
| `search` | `string` | - | Search by name or email |

**Example Request:**

```
GET /users?page=1&limit=10&search=john
Authorization: Bearer <accessToken>
```

**Response:** `200 OK`

```json
{
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "John PM",
      "email": "john@example.com",
      "avatar": "https://s3.../avatar.jpg",
      "role": "user",
      "createdAt": "2024-01-15T10:30:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1
  }
}
```

---

### `GET /users/:id`

Get detailed information for a user.

**Authentication:** [yes] Bearer Token

**Example Request:**

```
GET /users/550e8400-e29b-41d4-a716-446655440000
Authorization: Bearer <accessToken>
```

**Response:** `200 OK`

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "John PM",
  "email": "john@example.com",
  "avatar": "https://s3.../avatar.jpg",
  "role": "user",
  "createdAt": "2024-01-15T10:30:00Z",
  "updatedAt": "2024-01-20T15:00:00Z"
}
```

**Error Responses:**

| Code | Condition |
|---|---|
| `404` | User does not exist |

---

### `PATCH /users/:id`

Update user information (only yourself or admin).

**Authentication:** [yes] Bearer Token

**Request Body:** (all optional)

| Field | Type | Validation |
|---|---|---|
| `name` | `string` | 2–100 characters |
| `currentPassword` | `string` | Required if changing password |
| `newPassword` | `string` | 8–128 characters |

**Example Request:**

```json
PATCH /users/550e8400-e29b-41d4-a716-446655440000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "name": "John Updated"
}
```

**Response:** `200 OK`

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "John Updated",
  "email": "john@example.com",
  "avatar": "https://s3.../avatar.jpg",
  "role": "user",
  "updatedAt": "2024-01-21T10:00:00Z"
}
```

**Error Responses:**

| Code | Condition |
|---|---|
| `400` | Validation failed, current password sai |
| `403` | Update another user (not admin) |
| `404` | User does not exist |

---

### `POST /users/:id/avatar`

Upload avatar for user (presigned URL flow).

**Authentication:** [yes] Bearer Token

**Request Body:**

| Field | Type | Required | Validation |
|---|---|---|---|
| `fileName` | `string` | [yes] | Image file extension |
| `contentType` | `string` | [yes] | `image/jpeg`, `image/png`, `image/webp` |

**Response:** `200 OK`

```json
{
  "uploadUrl": "https://s3.amazonaws.com/bucket/avatars/...?X-Amz-Signature=...",
  "fileKey": "avatars/user-uuid/uuid.jpg",
  "expiresIn": 900
}
```

---

## 3. Projects Module

### `POST /projects`

Create a new project. Creator automatically becomes PM.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin or User

**Request Body:**

| Field | Type | Required | Validation |
|---|---|---|---|
| `name` | `string` | [yes] | 2–255 characters |
| `key` | `string` | [yes] | 2–10 characters, uppercase, unique |
| `description` | `string` | [no] | - |

**Example Request:**

```json
POST /projects
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "name": "E-Commerce Platform",
  "key": "ECOM",
  "description": "Online shopping platform project"
}
```

**Response:** `201 Created`

```json
{
  "id": "660e8400-e29b-41d4-a716-446655440001",
  "name": "E-Commerce Platform",
  "key": "ECOM",
  "description": "Online shopping platform project",
  "owner": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "John PM",
    "avatar": null
  },
  "createdAt": "2024-01-15T10:30:00Z",
  "updatedAt": "2024-01-15T10:30:00Z"
}
```

**Error Responses:**

| Code | Condition |
|---|---|
| `400` | Validation failed |
| `409` | Project key already exists |

---

### `GET /projects`

Get the list of projects that the user participates in.

**Authentication:** [yes] Bearer Token

**Query Parameters:**

| Param | Type | Default |
|---|---|---|
| `page` | `number` | `1` |
| `limit` | `number` | `20` |
| `search` | `string` | - |

**Response:** `200 OK`

```json
{
  "data": [
    {
      "id": "660e8400-e29b-41d4-a716-446655440001",
      "name": "E-Commerce Platform",
      "key": "ECOM",
      "description": "Online shopping platform project",
      "owner": {
        "id": "550e8400-...",
        "name": "John PM",
        "avatar": null
      },
      "memberCount": 5,
      "taskCount": 42,
      "myRole": "pm",
      "createdAt": "2024-01-15T10:30:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 3,
    "totalPages": 1
  }
}
```

---

### `GET /projects/:id`

Get project details.

**Authentication:** [yes] Bearer Token  
**Authorization:** Be a member of the project

**Response:** `200 OK`

```json
{
  "id": "660e8400-e29b-41d4-a716-446655440001",
  "name": "E-Commerce Platform",
  "key": "ECOM",
  "description": "Online shopping platform project",
  "owner": {
    "id": "550e8400-...",
    "name": "John PM",
    "email": "john@example.com",
    "avatar": null
  },
  "memberCount": 5,
  "createdAt": "2024-01-15T10:30:00Z",
  "updatedAt": "2024-01-15T10:30:00Z"
}
```

**Error Responses:**

| Code | Condition |
|---|---|
| `403` | Not a member |
| `404` | Project does not exist |

---

### `PATCH /projects/:id`

Update project information.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin or PM

**Request Body:** (all optional)

| Field | Type | Validation |
|---|---|---|
| `name` | `string` | 2–255 characters |
| `description` | `string` | - |

**Response:** `200 OK` - Project object updated

**Error Responses:**

| Code | Condition |
|---|---|
| `403` | Not Admin/PM |
| `404` | Project does not exist |

---

### `DELETE /projects/:id`

Delete the project and all related data.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin only

**Response:** `200 OK`

```json
{
  "message": "Project deleted successfully"
}
```

**Error Responses:**

| Code | Condition |
|---|---|
| `403` | Not Admin |
| `404` | Project does not exist |

---

## 4. Project Members Module

### `GET /projects/:id/members`

Get the project's member list.

**Authentication:** [yes] Bearer Token  
**Authorization:** Member of project

**Response:** `200 OK`

```json
{
  "data": [
    {
      "id": "770e8400-e29b-41d4-a716-446655440002",
      "user": {
        "id": "550e8400-...",
        "name": "John PM",
        "email": "john@example.com",
        "avatar": null
      },
      "role": "pm",
      "createdAt": "2024-01-15T10:30:00Z"
    },
    {
      "id": "770e8400-e29b-41d4-a716-446655440003",
      "user": {
        "id": "550e8401-...",
        "name": "Jane Dev",
        "email": "jane@example.com",
        "avatar": "https://s3.../jane.jpg"
      },
      "role": "member",
      "createdAt": "2024-01-16T09:00:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 50,
    "total": 2,
    "totalPages": 1
  }
}
```

---

### `POST /projects/:id/members`

Add members to the project.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin or PM

**Request Body:**

| Field | Type | Required | Validation |
|---|---|---|---|
| `userId` | `string (UUID)` | [yes] | User must exist |
| `role` | `string` | [yes] | `pm`, `member`, `viewer` |

**Example Request:**

```json
POST /projects/660e8400-.../members
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "userId": "550e8401-e29b-41d4-a716-446655440001",
  "role": "member"
}
```

**Response:** `201 Created`

```json
{
  "id": "770e8400-e29b-41d4-a716-446655440004",
  "user": {
    "id": "550e8401-...",
    "name": "Bob Tester",
    "email": "bob@example.com",
    "avatar": null
  },
  "role": "member",
  "createdAt": "2024-01-17T10:00:00Z"
}
```

**Error Responses:**

| Code | Condition |
|---|---|
| `400` | Invalid Role |
| `403` | Not Admin/PM |
| `404` | User or Project does not exist |
| `409` | User is already a member |

---

### `PATCH /projects/:id/members/:userId`

Change members' roles in the project.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin or PM

**Request Body:**

| Field | Type | Required |
|---|---|---|
| `role` | `string` | [yes] |

**Response:** `200 OK` - Updated member object

---

### `DELETE /projects/:id/members/:userId`

Remove members from the project.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin or PM

**Response:** `200 OK`

```json
{
  "message": "Member removed successfully"
}
```

---

## 5. Tasks Module

### `POST /projects/:projectId/tasks`

Create a new task in the project.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin, PM, or Member

**Request Body:**

| Field | Type | Required | Validation |
|---|---|---|---|
| `title` | `string` | [yes] | 1–500 characters |
| `description` | `string` | [no] | - |
| `status` | `string` | [no] | Default: `backlog`. Enum: `backlog`, `todo`, `in_progress`, `review`, `done` |
| `priority` | `string` | [no] | Default: `medium`. Enum: `lowest`, `low`, `medium`, `high`, `highest` |
| `assigneeId` | `string (UUID)` | [no] | Must be a member of project |
| `sprintId` | `string (UUID)` | [no] | Sprint belongs to project |
| `epicId` | `string (UUID)` | [no] | Epic belongs to project |
| `labelIds` | `string[] (UUID[])` | [no] | Labels belongs to project |
| `startDate` | `string (ISO date)` | [no] | `YYYY-MM-DD` |
| `dueDate` | `string (ISO date)` | [no] | `YYYY-MM-DD`, must be after startDate |

**Example Request:**

```json
POST /projects/660e8400-.../tasks
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "title": "Implement login page",
  "description": "Create login page with email/password form using Ant Design",
  "priority": "high",
  "assigneeId": "550e8401-e29b-41d4-a716-446655440001",
  "labelIds": ["880e8400-e29b-41d4-a716-446655440010"],
  "dueDate": "2024-02-01"
}
```

**Response:** `201 Created`

```json
{
  "id": "990e8400-e29b-41d4-a716-446655440020",
  "key": "ECOM-1",
  "title": "Implement login page",
  "description": "Create login page with email/password form using Ant Design",
  "status": "backlog",
  "priority": "high",
  "assignee": {
    "id": "550e8401-...",
    "name": "Jane Dev",
    "avatar": null
  },
  "reporter": {
    "id": "550e8400-...",
    "name": "John PM",
    "avatar": null
  },
  "sprint": null,
  "epic": null,
  "labels": [
    {
      "id": "880e8400-...",
      "name": "Feature",
      "color": "#00FF00"
    }
  ],
  "startDate": null,
  "dueDate": "2024-02-01",
  "createdAt": "2024-01-15T10:30:00Z",
  "updatedAt": "2024-01-15T10:30:00Z"
}
```

---

### `GET /projects/:projectId/tasks`

Get the list of project tasks (with filter, pagination).

**Authentication:** [yes] Bearer Token  
**Authorization:** Member of project (including Viewer)

**Query Parameters:**

| Param | Type | Default | Description |
|---|---|---|---|
| `page` | `number` | `1` | Trang |
| `limit` | `number` | `20` | Number of items / page |
| `status` | `string` | - | Filter by status (can be multiple: `status=todo&status=in_progress`) |
| `priority` | `string` | - | Filter by priority |
| `assigneeId` | `string (UUID)` | - | Filter by assignee |
| `sprintId` | `string (UUID)` | - | Filter by sprint |
| `epicId` | `string (UUID)` | - | Filter by epic |
| `labelId` | `string (UUID)` | - | Filter by label |
| `search` | `string` | - | Search by title or key |
| `sortBy` | `string` | `createdAt` | `createdAt`, `updatedAt`, `priority`, `dueDate` |
| `sortOrder` | `string` | `DESC` | `ASC`, `DESC` |

**Example Request:**

```
GET /projects/660e8400-.../tasks?status=in_progress&status=review&priority=high&assigneeId=550e8401-...&page=1&limit=10
Authorization: Bearer <accessToken>
```

**Response:** `200 OK`

```json
{
  "data": [
    {
      "id": "990e8400-...",
      "key": "ECOM-1",
      "title": "Implement login page",
      "status": "in_progress",
      "priority": "high",
      "assignee": {
        "id": "550e8401-...",
        "name": "Jane Dev",
        "avatar": null
      },
      "reporter": {
        "id": "550e8400-...",
        "name": "John PM",
        "avatar": null
      },
      "labels": [
        { "id": "...", "name": "Feature", "color": "#00FF00" }
      ],
      "commentCount": 3,
      "attachmentCount": 1,
      "dueDate": "2024-02-01",
      "createdAt": "2024-01-15T10:30:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1
  }
}
```

---

### `GET /tasks/:id`

Get task details.

**Authentication:** [yes] Bearer Token  
**Authorization:** Member of project containing task

**Response:** `200 OK`

```json
{
  "id": "990e8400-...",
  "key": "ECOM-1",
  "title": "Implement login page",
  "description": "Create login page with email/password form using Ant Design",
  "status": "in_progress",
  "priority": "high",
  "project": {
    "id": "660e8400-...",
    "name": "E-Commerce Platform",
    "key": "ECOM"
  },
  "assignee": {
    "id": "550e8401-...",
    "name": "Jane Dev",
    "email": "jane@example.com",
    "avatar": null
  },
  "reporter": {
    "id": "550e8400-...",
    "name": "John PM",
    "email": "john@example.com",
    "avatar": null
  },
  "sprint": {
    "id": "...",
    "name": "Sprint 1",
    "status": "active"
  },
  "epic": null,
  "labels": [
    { "id": "...", "name": "Feature", "color": "#00FF00" }
  ],
  "startDate": null,
  "dueDate": "2024-02-01",
  "createdAt": "2024-01-15T10:30:00Z",
  "updatedAt": "2024-01-18T14:00:00Z",
  "history": [
    {
      "id": "...",
      "fieldName": "status",
      "oldValue": "backlog",
      "newValue": "in_progress",
      "updatedBy": { "id": "...", "name": "Jane Dev" },
      "createdAt": "2024-01-17T09:00:00Z"
    }
  ]
}
```

**Error Responses:**

| Code | Condition |
|---|---|
| `403` | Not a member of project |
| `404` | Task does not exist |

---

### `PATCH /tasks/:id`

Update tasks.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin, PM, or Member (Members only edit tasks they create/are assigned)

**Request Body:** (all optional)

| Field | Type | Validation |
|---|---|---|
| `title` | `string` | 1–500 characters |
| `description` | `string` | - |
| `status` | `string` | Must follow workflow |
| `priority` | `string` | Enum values |
| `assigneeId` | `string (UUID) \| null` | Member of project |
| `sprintId` | `string (UUID) \| null` | Sprint belongs to project |
| `epicId` | `string (UUID) \| null` | Epic belongs to project |
| `labelIds` | `string[]` | Labels belongs to project |
| `startDate` | `string \| null` | `YYYY-MM-DD` |
| `dueDate` | `string \| null` | `YYYY-MM-DD` |

**Status Workflow Validation:**

```
Allowed transitions:
backlog     -> todo
todo        -> in_progress
in_progress -> review
review      -> done
done        -> in_progress  (reopen)

Admin/PM can skip steps.
```

**Response:** `200 OK` - Task object updated

**Error Responses:**

| Code | Condition |
|---|---|
| `400` | Invalid status transition, validation failed |
| `403` | No edit rights |
| `404` | Task does not exist |

---

### `DELETE /tasks/:id`

Delete tasks.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin or PM

**Response:** `200 OK`

```json
{
  "message": "Task deleted successfully"
}
```

---

## 6. Comments Module

### `POST /tasks/:id/comments`

Add comments to tasks.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin, PM, or Member

**Request Body:**

| Field | Type | Required | Description |
|---|---|---|---|
| `content` | `string` | [yes] | Comment content (may contain @mentions) |
| `parentId` | `string (UUID)` | [no] | Parent comment ID (if reply) |

**Example Request:**

```json
POST /tasks/990e8400-.../comments
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "content": "Looks good! @jane please review the CSS. @bob can you test this?",
  "parentId": null
}
```

**Response:** `201 Created`

```json
{
  "id": "aa0e8400-...",
  "content": "Looks good! @jane please review the CSS. @bob can you test this?",
  "user": {
    "id": "550e8400-...",
    "name": "John PM",
    "avatar": null
  },
  "parentId": null,
  "mentions": [
    { "id": "550e8401-...", "name": "Jane Dev" },
    { "id": "550e8402-...", "name": "Bob Tester" }
  ],
  "createdAt": "2024-01-18T15:00:00Z",
  "updatedAt": "2024-01-18T15:00:00Z"
}
```

---

### `GET /tasks/:id/comments`

Get the task's comment list.

**Authentication:** [yes] Bearer Token  
**Authorization:** Member of project

**Query Parameters:**

| Param | Type | Default |
|---|---|---|
| `page` | `number` | `1` |
| `limit` | `number` | `50` |

**Response:** `200 OK`

```json
{
  "data": [
    {
      "id": "aa0e8400-...",
      "content": "Looks good! @jane please review the CSS.",
      "user": {
        "id": "550e8400-...",
        "name": "John PM",
        "avatar": null
      },
      "parentId": null,
      "replies": [
        {
          "id": "aa0e8401-...",
          "content": "On it! Will review tonight.",
          "user": {
            "id": "550e8401-...",
            "name": "Jane Dev",
            "avatar": null
          },
          "parentId": "aa0e8400-...",
          "createdAt": "2024-01-18T16:00:00Z"
        }
      ],
      "createdAt": "2024-01-18T15:00:00Z",
      "updatedAt": "2024-01-18T15:00:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 50,
    "total": 1,
    "totalPages": 1
  }
}
```

---

### `PATCH /comments/:id`

Edit comments (authors only).

**Authentication:** [yes] Bearer Token  
**Authorization:** Only the person who wrote the comment

**Request Body:**

| Field | Type | Required |
|---|---|---|
| `content` | `string` | [yes] |

**Response:** `200 OK` - Comment object updated

---

### `DELETE /comments/:id`

Delete comments.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin/PM deletes any comments, Members only delete their own comments

**Response:** `200 OK`

```json
{
  "message": "Comment deleted successfully"
}
```

---

## 7. Attachments Module

### `POST /tasks/:id/attachments/presign`

Create presigned URL to upload files directly to S3.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin, PM, or Member

**Request Body:**

| Field | Type | Required | Validation |
|---|---|---|---|
| `fileName` | `string` | [yes] | Extension in whitelist |
| `contentType` | `string` | [yes] | Valid MIME type |
| `fileSize` | `number` | [yes] | <= 25MB (26214400 bytes) |

**Example Request:**

```json
POST /tasks/990e8400-.../attachments/presign
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "fileName": "screenshot.png",
  "contentType": "image/png",
  "fileSize": 1048576
}
```

**Response:** `200 OK`

```json
{
  "uploadUrl": "https://project-mgmt-attachments.s3.ap-southeast-1.amazonaws.com/attachments/...?X-Amz-Algorithm=AWS4-HMAC-SHA256&...",
  "fileKey": "attachments/660e8400-.../990e8400-.../a1b2c3d4.png",
  "expiresIn": 900
}
```

**Error Responses:**

| Code | Condition |
|---|---|
| `400` | File too large, invalid extension, invalid MIME type |

---

### `POST /tasks/:id/attachments`

Confirm successful upload, save metadata to database.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin, PM, or Member

**Request Body:**

| Field | Type | Required |
|---|---|---|
| `fileKey` | `string` | [yes] |
| `fileName` | `string` | [yes] |
| `fileSize` | `number` | [yes] |
| `mimeType` | `string` | [yes] |

**Response:** `201 Created`

```json
{
  "id": "bb0e8400-e29b-41d4-a716-446655440030",
  "taskId": "990e8400-...",
  "fileName": "screenshot.png",
  "fileUrl": "https://project-mgmt-attachments.s3.ap-southeast-1.amazonaws.com/attachments/.../a1b2c3d4.png",
  "fileSize": 1048576,
  "mimeType": "image/png",
  "uploadedBy": {
    "id": "550e8400-...",
    "name": "John PM"
  },
  "createdAt": "2024-01-18T16:00:00Z"
}
```

---

### `DELETE /attachments/:id`

Delete attachments (from S3 and database).

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin, PM, or uploader

**Response:** `200 OK`

```json
{
  "message": "Attachment deleted successfully"
}
```

---

## 8. Sprints Module

### `POST /projects/:id/sprints`

Create a new sprint.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin or PM

**Request Body:**

| Field | Type | Required |
|---|---|---|
| `name` | `string` | [yes] |
| `goal` | `string` | [no] |
| `startDate` | `string (ISO date)` | [no] |
| `endDate` | `string (ISO date)` | [no] |

**Response:** `201 Created`

```json
{
  "id": "cc0e8400-...",
  "name": "Sprint 1",
  "goal": "Complete authentication flow",
  "status": "planning",
  "startDate": "2024-01-22",
  "endDate": "2024-02-05",
  "createdAt": "2024-01-20T10:00:00Z"
}
```

---

### `GET /projects/:id/sprints`

Get a list of project sprints.

**Authentication:** [yes] Bearer Token  
**Authorization:** Member of project

**Response:** `200 OK`

```json
{
  "data": [
    {
      "id": "cc0e8400-...",
      "name": "Sprint 1",
      "goal": "Complete authentication flow",
      "status": "active",
      "startDate": "2024-01-22",
      "endDate": "2024-02-05",
      "taskCount": 15,
      "completedTaskCount": 8,
      "createdAt": "2024-01-20T10:00:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

---

### `PATCH /sprints/:id`

Update sprint.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin or PM

**Request Body:** (optional fields)

| Field | Type |
|---|---|
| `name` | `string` |
| `goal` | `string` |
| `startDate` | `string` |
| `endDate` | `string` |

**Response:** `200 OK` - Sprint object updated

---

### `POST /sprints/:id/start`

Start sprint. Only 1 sprint active at a time per project.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin or PM

**Response:** `200 OK`

```json
{
  "id": "cc0e8400-...",
  "name": "Sprint 1",
  "status": "active",
  "startDate": "2024-01-22",
  "endDate": "2024-02-05"
}
```

**Error Responses:**

| Code | Condition |
|---|---|
| `400` | There is already an active sprint in the project |

---

### `POST /sprints/:id/complete`

Complete the sprint. Tasks that have not been completed will be moved to the backlog.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin or PM

**Response:** `200 OK`

```json
{
  "id": "cc0e8400-...",
  "status": "completed",
  "completedTasks": 12,
  "movedToBacklog": 3
}
```

---

## 9. Epics Module

### `POST /projects/:id/epics`

Create new epic.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin or PM

**Request Body:**

| Field | Type | Required |
|---|---|---|
| `title` | `string` | [yes] |
| `description` | `string` | [no] |

**Response:** `201 Created`

```json
{
  "id": "dd0e8400-...",
  "title": "User Authentication",
  "description": "All authentication related features",
  "status": "open",
  "taskCount": 0,
  "completedTaskCount": 0,
  "progress": 0,
  "createdAt": "2024-01-20T10:00:00Z"
}
```

---

### `GET /projects/:id/epics`

Get the list of epics.

**Authentication:** [yes] Bearer Token  
**Authorization:** Member of project

**Response:** `200 OK`

```json
{
  "data": [
    {
      "id": "dd0e8400-...",
      "title": "User Authentication",
      "description": "All authentication related features",
      "status": "in_progress",
      "taskCount": 10,
      "completedTaskCount": 6,
      "progress": 60,
      "createdAt": "2024-01-20T10:00:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

---

### `PATCH /epics/:id`

Update epic.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin or PM

**Request Body:**

| Field | Type |
|---|---|
| `title` | `string` |
| `description` | `string` |
| `status` | `string` |

**Response:** `200 OK` - Epic object updated

---

### `DELETE /epics/:id`

Delete epic (tasks are not deleted, only unlinked).

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin or PM

**Response:** `200 OK`

```json
{
  "message": "Epic deleted successfully"
}
```

---

## 10. Labels Module

### `POST /projects/:id/labels`

Create a new label for the project.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin or PM

**Request Body:**

| Field | Type | Required | Validation |
|---|---|---|---|
| `name` | `string` | [yes] | 1–100 characters |
| `color` | `string` | [yes] | Hex color (e.g. `#FF5733`) |

**Response:** `201 Created`

```json
{
  "id": "ee0e8400-...",
  "name": "Bug",
  "color": "#FF0000",
  "projectId": "660e8400-..."
}
```

---

### `GET /projects/:id/labels`

Get the list of labels.

**Authentication:** [yes] Bearer Token  
**Authorization:** Member of project

**Response:** `200 OK`

```json
{
  "data": [
    { "id": "ee0e8400-...", "name": "Bug", "color": "#FF0000" },
    { "id": "ee0e8401-...", "name": "Feature", "color": "#00FF00" },
    { "id": "ee0e8402-...", "name": "Enhancement", "color": "#0000FF" }
  ]
}
```

---

### `PATCH /labels/:id`

Update labels.

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin or PM

**Request Body:**

| Field | Type |
|---|---|
| `name` | `string` |
| `color` | `string` |

**Response:** `200 OK` - Label object updated

---

### `DELETE /labels/:id`

Remove label (automatically unlink from all tasks).

**Authentication:** [yes] Bearer Token  
**Authorization:** Admin or PM

**Response:** `200 OK`

```json
{
  "message": "Label deleted successfully"
}
```

---

## 11. Notifications Module

### `GET /notifications`

Get the list of notifications of the current user.

**Authentication:** [yes] Bearer Token

**Query Parameters:**

| Param | Type | Default | Description |
|---|---|---|---|
| `page` | `number` | `1` | - |
| `limit` | `number` | `20` | - |
| `unreadOnly` | `boolean` | `false` | Just get unread |

**Response:** `200 OK`

```json
{
  "data": [
    {
      "id": "ff0e8400-...",
      "type": "assignment",
      "actor": {
        "id": "550e8400-...",
        "name": "John PM",
        "avatar": null
      },
      "entityType": "task",
      "entityId": "990e8400-...",
      "message": "John PM assigned you to ECOM-1",
      "isRead": false,
      "createdAt": "2024-01-18T10:30:00Z"
    },
    {
      "id": "ff0e8401-...",
      "type": "mention",
      "actor": {
        "id": "550e8400-...",
        "name": "John PM",
        "avatar": null
      },
      "entityType": "comment",
      "entityId": "aa0e8400-...",
      "message": "John PM mentioned you in a comment on ECOM-1",
      "isRead": true,
      "createdAt": "2024-01-18T15:00:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 2,
    "totalPages": 1
  },
  "unreadCount": 1
}
```

---

### `PATCH /notifications/:id/read`

Mark notifications as read.

**Authentication:** [yes] Bearer Token

**Response:** `200 OK`

```json
{
  "id": "ff0e8400-...",
  "isRead": true
}
```

---

### `POST /notifications/read-all`

Mark all notifications as read.

**Authentication:** [yes] Bearer Token

**Response:** `200 OK`

```json
{
  "message": "All notifications marked as read",
  "updatedCount": 5
}
```

---

## 12. Dashboard Module

### `GET /projects/:id/dashboard`

Get general statistics of the project.

**Authentication:** [yes] Bearer Token  
**Authorization:** Member of project

**Response:** `200 OK`

```json
{
  "projectId": "660e8400-...",
  "projectName": "E-Commerce Platform",
  "summary": {
    "totalTasks": 42,
    "completedTasks": 18,
    "overdueTasks": 3,
    "completionRate": 42.86
  },
  "tasksByStatus": {
    "backlog": 8,
    "todo": 6,
    "in_progress": 7,
    "review": 3,
    "done": 18
  },
  "tasksByPriority": {
    "highest": 2,
    "high": 8,
    "medium": 20,
    "low": 10,
    "lowest": 2
  },
  "activeSprint": {
    "id": "cc0e8400-...",
    "name": "Sprint 1",
    "startDate": "2024-01-22",
    "endDate": "2024-02-05",
    "totalTasks": 15,
    "completedTasks": 8,
    "progress": 53.33
  },
  "teamWorkload": [
    {
      "user": {
        "id": "550e8401-...",
        "name": "Jane Dev",
        "avatar": null
      },
      "assignedTasks": 12,
      "completedTasks": 7,
      "inProgressTasks": 3
    },
    {
      "user": {
        "id": "550e8402-...",
        "name": "Bob Tester",
        "avatar": null
      },
      "assignedTasks": 8,
      "completedTasks": 5,
      "inProgressTasks": 2
    }
  ],
  "recentActivity": [
    {
      "type": "task_status_changed",
      "task": { "id": "...", "key": "ECOM-5", "title": "..." },
      "user": { "id": "...", "name": "Jane Dev" },
      "oldValue": "review",
      "newValue": "done",
      "timestamp": "2024-01-21T14:30:00Z"
    }
  ]
}
```
