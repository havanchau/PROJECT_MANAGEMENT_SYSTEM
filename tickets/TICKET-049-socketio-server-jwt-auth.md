# TICKET-049: Setup Socket.IO Server with JWT Authentication

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-049                                 |
| **Phase**          | Phase 4 - Collaboration & Realtime         |
| **Module**         | WebSocket / Socket.IO                      |
| **Priority**       | Critical                                   |
| **Estimated Effort** | 5 Story Points                           |
| **Dependencies**   | TICKET-013 (JWT Authentication)            |

---

## Description

Set up a Socket.IO server that integrates with NestJS, including JWT authentication during the handshake. This is the foundation for all realtime features of the system (board updates, notifications, comments).

### Main mission:
1. Install necessary packages: `@nestjs/websockets`, `@nestjs/platform-socket.io`, `socket.io`
2. Create `SocketGateway` - The main WebSocket gateway that handles connections
3. Implement JWT authentication middleware for Socket.IO handshake:
- Extract token from handshake query: `?token=<access_token>`
- Verify JWT with `JwtService` and attach user info to the socket object
- Reject connection if token is invalid or expired
4. Configure the Redis adapter for Socket.IO to support horizontal scaling
5. Create `SocketModule` and register it to `AppModule`

---

## Acceptance Criteria

- [ ] Socket.IO server operates and listens for connections on the same port as the HTTP server
- [ ] Clients can connect by passing the JWT token via query parameter `?token=<access_token>`
- [ ] Connection is rejected with a clear error message if the token is invalid or expired
- [ ] User information (id, email, role) is attached to `socket.data.user` after successful authentication
- [ ] Redis adapter is configured and working (multi-instance supported)
- [ ] Socket server has CORS configuration consistent with frontend origin
- [ ] Logs record connection/disconnection events with user info
- [ ] Unit tests for authentication middleware (valid token, invalid token, expired token, missing token)

---

## Technical Notes

### Packages to install:
```bash
# Backend
npm install @nestjs/websockets @nestjs/platform-socket.io socket.io
npm install @socket.io/redis-adapter redis
```

### Socket Gateway structure:
```typescript
@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL,
    credentials: true,
  },
  namespace: '/',
})
export class SocketGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  async handleConnection(client: Socket) {
    // Extract and verify JWT from handshake query
    const token = client.handshake.query.token as string;
    // Verify token, attach user, or disconnect
  }

  handleDisconnect(client: Socket) {
    // Cleanup logic
  }
}
```

### Redis Adapter Setup:
```typescript
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
```

### Patterns:
- Use `afterInit` lifecycle hook to setup Redis adapter
- Create custom `WsJwtGuard` to reuse for event handlers
- Store connected sockets mapping: `Map<userId, Set<socketId>>`

---

## API Endpoints

There are no REST API endpoints - this is a WebSocket setup.

### WebSocket Events:
| Event Direction | Event Name | Payload |
|----------------|------------|---------|
| Client -> Server | `connection` | `{ query: { token: string } }` |

---

## Database Changes

There are no database changes.

---

## Files to Create/Modify

### Create new:
- `backend/src/socket/socket.module.ts` - SocketModule
- `backend/src/socket/socket.gateway.ts` - main SocketGateway
- `backend/src/socket/ws-jwt.guard.ts` - JWT guard for WebSocket
- `backend/src/socket/socket.gateway.spec.ts` - Unit tests

### Edit:
- `backend/src/app.module.ts` - Import SocketModule
- `backend/package.json` - Add dependencies

---

## Testing Requirements

### Unit Tests:
- [ ] Test handleConnection with valid JWT token -> connection accepted
- [ ] Test handleConnection with invalid JWT token -> connection rejected
- [ ] Test handleConnection with expired JWT token -> connection rejected
- [ ] Test handleConnection without token -> connection rejected
- [ ] Test handleDisconnect cleanup logic
- [ ] Test Redis adapter initialization

### Integration Tests:
- [ ] Test full connection flow: client connect -> authenticate -> receive acknowledgment
- [ ] Test multiple clients connecting simultaneously
- [ ] Test reconnection after token refresh
