# TICKET-059: Frontend - Notification Bell & Dropdown

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-059                                 |
| **Phase**          | Phase 4 - Collaboration & Realtime         |
| **Module**         | Frontend / Notifications                   |
| **Priority**       | High                                       |
| **Estimated Effort** | 5 Story Points                           |
| **Dependencies**   | TICKET-057 (Notification APIs), TICKET-053 (Frontend Socket) |

---

## Description

Build UI for notification system on frontend: notification bell icon in navbar with unread count badge, dropdown panel displaying recent notifications, and realtime update when there are new notifications.

### Main mission:
1. Notification bell icon in Navbar with unread count badge
2. Dropdown panel displays a list of recent notifications
3. Each notification item includes: icon (by type), message text, timestamp, read/unread indicator
4. Click notification -> navigate to related task
5. Mark as read when clicking on notification
6. "Mark all as read" button in dropdown
7. Realtime update: listen `notification:new` event -> update count + prepend to list
8. Infinite scroll or "Load more" for old notifications

---

## Acceptance Criteria

- [ ] Bell icon displayed in navbar with badge count for unread notifications
- [ ] Badge count = 0 -> hide badge, > 99 -> display "99+"
- [ ] Click bell -> dropdown panel opens with a list of notifications
- [ ] Each notification item displays: icon (by type), message, relative timestamp, read/unread style
- [ ] Click notification -> close dropdown, navigate to task detail page, mark as read
- [ ] Unread notification has a visual indicator (different background, dots, or bold text)
- [ ] "Mark all as read" button marks all -> badge count goes to 0
- [ ] Realtime: when receiving `notification:new` -> badge count increases, new notification prepends to list
- [ ] Empty state is displayed when there are no notifications
- [ ] Loading state when fetch notifications
- [ ] Dropdown closes automatically when clicking outside
- [ ] Responsive design (mobile-friendly)

---

## Technical Notes

### React Query Integration:
```typescript
// Fetch notifications
const useNotifications = (page = 1) => {
  return useQuery(['notifications', page], () => 
    notificationApi.getNotifications({ page, limit: 20 })
  );
};

// Mark as read mutation
const useMarkAsRead = () => {
  const queryClient = useQueryClient();
  return useMutation(
    (id: string) => notificationApi.markAsRead(id),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['notifications']);
      },
    }
  );
};

// Mark all as read
const useMarkAllAsRead = () => {
  const queryClient = useQueryClient();
  return useMutation(
    () => notificationApi.markAllAsRead(),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['notifications']);
      },
    }
  );
};
```

### Realtime Hook:
```typescript
const useRealtimeNotifications = () => {
  const { socket } = useSocket();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!socket) return;

    const handleNewNotification = (data: { notification: Notification; unreadCount: number }) => {
      // Update cache: prepend notification to list
      queryClient.setQueryData(['notifications', 1], (old: any) => ({
        ...old,
        notifications: [data.notification, ...(old?.notifications || [])],
        unreadCount: data.unreadCount,
      }));

      // Show browser notification (optional)
      if (Notification.permission === 'granted') {
        new Notification(data.notification.message);
      }
    };

    socket.on('notification:new', handleNewNotification);
    return () => { socket.off('notification:new', handleNewNotification); };
  }, [socket]);
};
```

### Ant Design Components:
```typescript
// Bell with Badge
<Badge count={unreadCount} overflowCount={99}>
  <BellOutlined style={{ fontSize: 20 }} />
</Badge>

// Notification Dropdown
<Popover
  content={<NotificationList notifications={notifications} />}
  trigger="click"
  placement="bottomRight"
>
  {/* Bell icon */}
</Popover>
```

### Notification Icons by Type:
| Type | Icon | Color |
|------|------|-------|
| assignment | `UserSwitchOutlined` | Blue |
| comment | `CommentOutlined` | Green |
| mention | `AtOutlined` | Purple |
| deadline | `ClockCircleOutlined` | Orange/Red |

### Relative Timestamp:
- Use `dayjs` with `relativeTime` plugin
- "just finished", "5 minutes ago", "2 hours ago", "yesterday"

---

## API Endpoints

Use APIs from TICKET-057:
- `GET /notifications`
- `PATCH /notifications/:id/read`
- `POST /notifications/read-all`

---

## Database Changes

There are no database changes.

---

## Files to Create/Modify

### Create new:
- `frontend/src/components/notifications/NotificationBell.tsx` - Bell icon with badge
- `frontend/src/components/notifications/NotificationDropdown.tsx` - Dropdown panel
- `frontend/src/components/notifications/NotificationItem.tsx` - Single notification item
- `frontend/src/components/notifications/NotificationList.tsx` - List container
- `frontend/src/hooks/useNotifications.ts` - React Query hooks for notification APIs
- `frontend/src/hooks/useRealtimeNotifications.ts` - Realtime notification hook
- `frontend/src/services/notification.api.ts` - API service for notifications
- `frontend/src/types/notification.ts` - TypeScript types

### Edit:
- `frontend/src/components/layout/Navbar.tsx` - Add NotificationBell component

---

## Testing Requirements

### Unit Tests:
- [ ] Test NotificationBell renders badge count correctly
- [ ] Test badge hidden when count = 0
- [ ] Test badge shows "99+" when count > 99
- [ ] Test NotificationItem renders in the correct format for each type
- [ ] Test click notification calls markAsRead and navigate
- [ ] Test "Mark all as read" button
- [ ] Test empty state render
- [ ] Test loading state render

### Integration Tests:
- [ ] Test dropdown open/close behavior
- [ ] Test realtime notification prepend to list
- [ ] Test badge count update on new notification
- [ ] Test navigation to task on notification click
