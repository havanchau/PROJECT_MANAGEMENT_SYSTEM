# TICKET-053: Frontend - Socket.IO Client Integration

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-053                                 |
| **Phase**          | Phase 4 - Collaboration & Realtime         |
| **Module**         | Frontend / WebSocket                       |
| **Priority**       | Critical                                   |
| **Estimated Effort** | 5 Story Points                           |
| **Dependencies**   | TICKET-049 (Socket.IO Server Setup)        |

---

## Description

Build Socket.IO client integration for React frontend, including custom hook `useSocket`, `SocketProvider` context, and connection status indicator. This is the foundation for all realtime features on the frontend.

### Main mission:
1. Install `socket.io-client`
2. Create `SocketProvider` (React Context) - manages the socket connection lifecycle
3. Create `useSocket` custom hook:
- Connect with JWT token in query parameter
- Auto-reconnect when disconnected (with new token if needed)
   - Subscribe/unsubscribe to project rooms
   - Expose methods: `subscribe(projectId)`, `unsubscribe(projectId)`, `on(event, handler)`, `off(event, handler)`
4. Handle connection status: connected / disconnected / reconnecting
5. Create connection status indicator component (displayed on UI)

---

## Acceptance Criteria

- [ ] `SocketProvider` wraps the app and manages the socket connection lifecycle
- [ ] Socket automatically connects when user is authenticated (has JWT token)
- [ ] Socket automatically disconnects when user logs out
- [ ] `useSocket` hooks provide: `socket`, `isConnected`, `subscribe()`, `unsubscribe()`, `on()`, `off()`
- [ ] Auto-reconnect works when connection is lost (max 5 retries with exponential backoff)
- [ ] When the token refreshes, the socket reconnects with the new token
- [ ] Connection status indicator displays the status: 🟢 Connected, 🔴 Disconnected, 🟡 Reconnecting
- [ ] Do not create multiple socket connections (singleton pattern)
- [ ] Cleanup properly when component unmount (remove listeners, unsubscribe rooms)
- [ ] TypeScript types for all events and payloads

---

## Technical Notes

### Package installation:
```bash
# Frontend
npm install socket.io-client
```

### SocketProvider structure:
```typescript
interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
  connectionStatus: 'connected' | 'disconnected' | 'reconnecting';
  subscribe: (projectId: string) => void;
  unsubscribe: (projectId: string) => void;
}

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { accessToken } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!accessToken) return;

    const newSocket = io(SOCKET_URL, {
      query: { token: accessToken },
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    newSocket.on('connect', () => setIsConnected(true));
    newSocket.on('disconnect', () => setIsConnected(false));

    setSocket(newSocket);
    return () => { newSocket.close(); };
  }, [accessToken]);

  // ...
};
```

### useSocket hook:
```typescript
export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) throw new Error('useSocket must be used within SocketProvider');
  return context;
};

// Usage-specific hooks
export const useProjectSocket = (projectId: string) => {
  const { subscribe, unsubscribe, socket } = useSocket();
  
  useEffect(() => {
    subscribe(projectId);
    return () => unsubscribe(projectId);
  }, [projectId]);

  return socket;
};
```

### Connection Status Component:
- Use Ant Design `Badge` or `Tag` component
- Location: navbar or footer
- Only displayed when disconnected/reconnecting (hide when normally connected)

### Note:
- Token refresh flow: when receiving `disconnect` event due to token expiration, get new token from refresh endpoint then reconnect
- Use `useRef` for socket instances to avoid unnecessary re-rendering
- Event listeners should be cleaned up in useEffect return

---

## API Endpoints

No REST API endpoints - WebSocket client integration only.

---

## Database Changes

There are no database changes.

---

## Files to Create/Modify

### Create new:
- `frontend/src/providers/SocketProvider.tsx` - Socket context provider
- `frontend/src/hooks/useSocket.ts` - useSocket custom hook
- `frontend/src/hooks/useProjectSocket.ts` - Project-specific socket hook
- `frontend/src/components/common/ConnectionStatus.tsx` - Status indicator component
- `frontend/src/types/socket-events.ts` - TypeScript types for socket events
- `frontend/src/config/socket.ts` - Socket configuration constants

### Edit:
- `frontend/src/App.tsx` - Wrap with SocketProvider
- `frontend/src/components/layout/Navbar.tsx` - Add ConnectionStatus
- `frontend/package.json` - Add socket.io-client dependency

---

## Testing Requirements

### Unit Tests:
- [ ] Test SocketProvider renders children
- [ ] Test socket connects when accessToken is available
- [ ] Test socket disconnects when accessToken is removed
- [ ] Test useSocket hook returns correct context
- [ ] Test subscribe/unsubscribe methods
- [ ] Test connection status updates

### Integration Tests:
- [ ] Test full connection flow with mock socket server
- [ ] Test reconnection behavior
- [ ] Test cleanup on unmount
