# TICKET-030: Frontend - App Layout & Navigation

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-030 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Frontend / Layout |
| **Priority** | Critical |
| **Estimated Effort** | 5 story points |
| **Dependencies** | TICKET-003, TICKET-019 |

---

## Description

Create the main layout of the application including sidebar navigation, top navbar, and breadcrumb. This is the "shell" that covers all pages after the user has logged in.

Layout includes 3 main parts:
1. **Sidebar (left)**: Main navigation - project list, project-specific navigation
2. **Top Navbar**: User avatar, notifications bell, search
3. **Content Area**: Render page content

---

## Acceptance Criteria

### Sidebar
- [ ] Logo/app name at the top of the sidebar
- [ ] Section "Projects": list of projects with icons, click to enter the project
- [ ] Project-specific navigation (displayed while in the project):
  - Board
  - Backlog
  - Settings
- [ ] Sidebar collapsible (toggle button)
- [ ] Sidebar collapsed on mobile (< 768px) by default
- [ ] Active route highlighted in sidebar

### Top Navbar
- [ ] User avatar + dropdown menu (Profile, Logout)
- [ ] Notifications bell icon (with badge count - placeholder for Phase 4)
- [ ] Breadcrumb navigation (dynamic based on current route)
- [ ] Hamburger menu on mobile (toggle sidebar)

### Layout
- [ ] Using Ant Design `Layout` component (Sider + Header + Content)
- [ ] Content area has proper padding and max-width
- [ ] Smooth transition when sidebar collapse/expand
- [ ] Persist sidebar collapsed state (localStorage or Zustand)

---

## Technical Notes

### Component Structure
```
src/layouts/
├── MainLayout.tsx
├── components/
│   ├── Sidebar.tsx
│   ├── TopNavbar.tsx
│   ├── UserMenu.tsx
│   ├── Breadcrumbs.tsx
│   └── ProjectSideNav.tsx
```

### Main Layout
```typescript
const MainLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useUIStore(state => [state.sidebarCollapsed, state.toggleSidebar]);
  
  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Layout.Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        breakpoint="lg"
        collapsedWidth={80}
        width={250}
      >
        <Sidebar />
      </Layout.Sider>
      <Layout>
        <Layout.Header style={{ padding: 0, background: '#fff' }}>
          <TopNavbar />
        </Layout.Header>
        <Layout.Content style={{ margin: '24px 16px', padding: 24 }}>
          <Breadcrumbs />
          <Outlet />
        </Layout.Content>
      </Layout>
    </Layout>
  );
};
```

### Sidebar Navigation
```typescript
const menuItems: MenuProps['items'] = [
  {
    key: 'projects',
    icon: <ProjectOutlined />,
    label: 'Projects',
    children: projects?.map(p => ({
      key: p.id,
      icon: <span style={{ fontWeight: 'bold' }}>{p.key}</span>,
      label: p.name,
    })),
  },
];

// When inside a project, show sub-navigation
const projectMenuItems = [
  { key: 'board', icon: <AppstoreOutlined />, label: 'Board' },
  { key: 'backlog', icon: <UnorderedListOutlined />, label: 'Backlog' },
  { key: 'settings', icon: <SettingOutlined />, label: 'Settings' },
];
```

### Zustand UI Store
```typescript
// src/store/ui.store.ts
interface UIState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
    }),
    { name: 'ui-store' }
  )
);
```

### Breadcrumb Configuration
```typescript
// Define breadcrumb mapping
const breadcrumbMap: Record<string, string> = {
  '/projects': 'Projects',
  '/projects/:id': ':projectName',
  '/projects/:id/board': 'Board',
  '/projects/:id/backlog': 'Backlog',
  '/projects/:id/settings': 'Settings',
  '/profile': 'Profile',
};
```

### User Menu
```typescript
const UserMenu: React.FC = () => {
  const { user, logout } = useAuth();

  const menuItems = [
    { key: 'profile', icon: <UserOutlined />, label: 'Profile' },
    { type: 'divider' },
    { key: 'logout', icon: <LogoutOutlined />, label: 'Logout', danger: true },
  ];

  return (
    <Dropdown menu={{ items: menuItems, onClick: handleMenuClick }}>
      <Space>
        <Avatar src={user?.avatar} icon={<UserOutlined />} />
        <span>{user?.name}</span>
      </Space>
    </Dropdown>
  );
};
```

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `frontend/src/layouts/MainLayout.tsx` |
| Create | `frontend/src/layouts/components/Sidebar.tsx` |
| Create | `frontend/src/layouts/components/TopNavbar.tsx` |
| Create | `frontend/src/layouts/components/UserMenu.tsx` |
| Create | `frontend/src/layouts/components/Breadcrumbs.tsx` |
| Create | `frontend/src/layouts/components/ProjectSideNav.tsx` |
| Modify | `frontend/src/store/ui.store.ts` (add sidebar state) |
| Modify | `frontend/src/routes/index.tsx` (wrap routes with MainLayout) |

---

## Testing Requirements

- [ ] Layout renders sidebar, navbar, and content area
- [ ] Sidebar: project list renders from API data
- [ ] Sidebar: click project -> navigate to project board
- [ ] Sidebar: collapse/expand toggle works
- [ ] Sidebar: collapsed state persists across page refresh
- [ ] Navbar: user avatar and name displayed
- [ ] Navbar: dropdown menu shows Profile and Logout
- [ ] Navbar: Logout -> clear tokens -> redirect to login
- [ ] Breadcrumbs: display correct path based on current route
- [ ] Responsive: sidebar auto-collapses on mobile
- [ ] Responsive: hamburger menu toggles sidebar on mobile
- [ ] Project-specific sub-nav appears when inside a project
