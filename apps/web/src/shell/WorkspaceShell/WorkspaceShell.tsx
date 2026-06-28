import {
  AppstoreOutlined,
  BellOutlined,
  DashboardOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  ProjectOutlined,
  SettingOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Avatar, Badge, Breadcrumb, Button, Dropdown, Flex, Layout, Menu, Space, Typography } from 'antd';
import type { MenuProps } from 'antd';
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';

import { useAuth } from '@features/auth/hooks/useAuth';
import { projectService } from '@features/projects/services/project.service';
import { useUiStore } from '@shared/stores/ui.store';

const { Header, Content, Sider } = Layout;
const { Text } = Typography;

export const WorkspaceShell = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const sidebarCollapsed = useUiStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const setSidebarCollapsed = useUiStore((state) => state.setSidebarCollapsed);

  const projectsQuery = useQuery({
    queryKey: ['shell-projects'],
    queryFn: () => projectService.getProjects({ page: 1, limit: 30 }),
  });

  const projects = projectsQuery.data?.data ?? [];
  const currentProjectId = location.pathname.match(/^\/projects\/([^/]+)/)?.[1];
  const currentProject = projects.find((project) => project.id === currentProjectId);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const menuItems = useMemo<MenuProps['items']>(() => {
    const projectChildren = projects.map((project) => ({
      key: `/projects/${project.id}/board`,
      label: (
        <Flex justify="space-between" align="center" gap={8}>
          <span>{project.name}</span>
          <Text type="secondary">{project.key}</Text>
        </Flex>
      ),
    }));

    const items: MenuProps['items'] = [
      { key: '/dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },
      {
        key: '/projects',
        icon: <ProjectOutlined />,
        label: 'Projects',
        children: [
          { key: '/projects', label: 'Project directory' },
          ...projectChildren,
        ],
      },
      { key: '/team', icon: <TeamOutlined />, label: 'Team' },
    ];

    if (currentProjectId) {
      items.push({
        key: 'project-navigation',
        type: 'group',
        label: currentProject?.key ?? 'Project',
        children: [
          {
            key: `/projects/${currentProjectId}/board`,
            icon: <AppstoreOutlined />,
            label: 'Board',
          },
          {
            key: `/projects/${currentProjectId}/settings`,
            icon: <SettingOutlined />,
            label: 'Settings',
          },
        ],
      });
    }

    return items;
  }, [currentProject?.key, currentProjectId, projects]);

  const breadcrumbItems = useMemo(() => {
    if (location.pathname === '/dashboard') {
      return [{ title: 'Dashboard' }];
    }

    if (location.pathname === '/projects') {
      return [{ title: 'Projects' }];
    }

    if (currentProjectId) {
      return [
        { title: 'Projects' },
        { title: currentProject?.name ?? 'Project' },
        { title: location.pathname.endsWith('/settings') ? 'Settings' : 'Board' },
      ];
    }

    if (location.pathname === '/team') {
      return [{ title: 'Team' }];
    }

    if (location.pathname === '/profile') {
      return [{ title: 'Profile' }];
    }

    return [{ title: 'Workspace' }];
  }, [currentProject?.name, currentProjectId, location.pathname]);

  return (
    <Layout className="workspace-layout">
      <Sider
        width={260}
        className="workspace-sider"
        theme="dark"
        collapsed={sidebarCollapsed}
        onCollapse={setSidebarCollapsed}
        breakpoint="md"
        collapsedWidth={72}
      >
        <div className="workspace-brand">
          <Text className="eyebrow">Workspace</Text>
          {!sidebarCollapsed ? (
            <Typography.Title level={4} style={{ color: '#fff', margin: 0 }}>
              Project Management
            </Typography.Title>
          ) : null}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          onClick={({ key }) => navigate(key)}
          items={menuItems}
        />
      </Sider>
      <Layout>
        <Header className="workspace-header">
          <Flex align="center" justify="space-between" gap={16}>
            <Space size={16} align="center">
              <Button
                type="text"
                icon={sidebarCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                onClick={toggleSidebar}
              />
              <Breadcrumb items={breadcrumbItems} />
            </Space>
            <Dropdown
              trigger={['click']}
              menu={{
                items: [
                  {
                    key: 'profile',
                    icon: <UserOutlined />,
                    label: 'Profile',
                    onClick: () => navigate('/profile'),
                  },
                  {
                    key: 'logout',
                    icon: <LogoutOutlined />,
                    label: 'Log out',
                    danger: true,
                    onClick: () => void handleLogout(),
                  },
                ],
              }}
            >
              <Space>
                <Badge count={0} size="small">
                  <Button type="text" icon={<BellOutlined />} />
                </Badge>
                <Button type="text" className="workspace-user-button">
                  <Flex align="center" gap={12}>
                    <Avatar src={user?.avatar}>{user?.name?.slice(0, 1) ?? 'U'}</Avatar>
                    <div className="workspace-user-meta">
                      <Text style={{ color: 'inherit' }}>{user?.name ?? 'User'}</Text>
                      <Text type="secondary">{user?.email ?? ''}</Text>
                    </div>
                  </Flex>
                </Button>
              </Space>
            </Dropdown>
          </Flex>
        </Header>
        <Content className="workspace-content">
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};
