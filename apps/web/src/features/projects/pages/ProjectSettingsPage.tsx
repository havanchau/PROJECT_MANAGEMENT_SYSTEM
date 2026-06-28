import { useEffect, useMemo, useState } from 'react';
import {
  App,
  AutoComplete,
  Avatar,
  Button,
  Card,
  Flex,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { DeleteOutlined, PlusOutlined, SaveOutlined, SearchOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { useNavigate, useParams } from 'react-router-dom';
import type { AuthUser, ProjectMember, ProjectRole } from '@pms/contracts';

import { useAuth } from '@features/auth/hooks/useAuth';
import { userService } from '@features/users/services/user.service';

import { projectService } from '../services/project.service';

const { Title, Text, Paragraph } = Typography;

const PROJECT_ROLE = {
  PM: 'pm',
  MEMBER: 'member',
  VIEWER: 'viewer',
} as const satisfies Record<string, ProjectRole>;

type GeneralFormValues = {
  name: string;
  description?: string;
};

type InviteFormValues = {
  userId: string;
  role: ProjectRole;
};

const roleOptions = [
  { label: 'PM', value: PROJECT_ROLE.PM },
  { label: 'Member', value: PROJECT_ROLE.MEMBER },
  { label: 'Viewer', value: PROJECT_ROLE.VIEWER },
];

const formatDate = (value: string) =>
  new Intl.DateTimeFormat('en', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(new Date(value));

const getApiErrorMessage = (error: unknown): string => {
  if (error instanceof AxiosError) {
    const responseData = error.response?.data as { message?: string | string[] } | undefined;
    const message = responseData?.message;

    if (Array.isArray(message)) {
      return message.join(', ');
    }

    return message ?? 'Request failed. Please try again.';
  }

  return 'Request failed. Please try again.';
};

export const ProjectSettingsPage = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { message } = App.useApp();
  const { user } = useAuth();
  const [generalForm] = Form.useForm<GeneralFormValues>();
  const [inviteForm] = Form.useForm<InviteFormValues>();
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const projectQuery = useQuery({
    queryKey: ['projects', projectId],
    queryFn: () => projectService.getProject(projectId as string),
    enabled: Boolean(projectId),
  });

  const membersQuery = useQuery({
    queryKey: ['projects', projectId, 'members'],
    queryFn: () => projectService.getMembers(projectId as string),
    enabled: Boolean(projectId),
  });

  const usersQuery = useQuery({
    queryKey: ['users', 'search', userSearch],
    queryFn: () => userService.searchUsers(userSearch),
    enabled: userSearch.trim().length >= 2,
  });

  const project = projectQuery.data;
  const members = membersQuery.data ?? [];
  const currentMembership = members.find((member) => member.user.id === user?.id);
  const canManage = user?.role === 'admin' || currentMembership?.role === PROJECT_ROLE.PM;
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (project) {
      generalForm.setFieldsValue({
        name: project.name,
        description: project.description ?? '',
      });
    }
  }, [generalForm, project]);

  const updateProjectMutation = useMutation({
    mutationFn: (values: GeneralFormValues) =>
      projectService.updateProject(projectId as string, {
        name: values.name.trim(),
        description: values.description?.trim() || null,
      }),
    onSuccess: () => {
      message.success('Project updated successfully');
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['projects', projectId] });
    },
    onError: (error) => message.error(getApiErrorMessage(error)),
  });

  const inviteMutation = useMutation({
    mutationFn: (values: InviteFormValues) =>
      projectService.inviteMember(projectId as string, {
        userId: values.userId,
        role: values.role,
      }),
    onSuccess: () => {
      message.success('Member invited successfully');
      setIsInviteOpen(false);
      inviteForm.resetFields();
      setUserSearch('');
      void queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'members'] });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (error) => message.error(getApiErrorMessage(error)),
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ member, role }: { member: ProjectMember; role: ProjectRole }) =>
      projectService.updateMemberRole(projectId as string, member.user.id, { role }),
    onSuccess: () => {
      message.success('Member role updated successfully');
      void queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'members'] });
    },
    onError: (error) => message.error(getApiErrorMessage(error)),
  });

  const removeMutation = useMutation({
    mutationFn: (member: ProjectMember) =>
      projectService.removeMember(projectId as string, member.user.id),
    onSuccess: () => {
      message.success('Member removed successfully');
      void queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'members'] });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (error) => message.error(getApiErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => projectService.deleteProject(projectId as string),
    onSuccess: () => {
      message.success('Project deleted successfully');
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      navigate('/projects', { replace: true });
    },
    onError: (error) => message.error(getApiErrorMessage(error)),
  });

  const userOptions = useMemo(
    () =>
      (usersQuery.data ?? []).map((searchResult: AuthUser) => ({
        value: searchResult.id,
        label: `${searchResult.name} <${searchResult.email}>`,
      })),
    [usersQuery.data],
  );

  const columns: ColumnsType<ProjectMember> = [
    {
      title: 'Member',
      dataIndex: ['user', 'name'],
      render: (_, member) => (
        <Space>
          <Avatar src={member.user.avatar}>{member.user.name.charAt(0).toUpperCase()}</Avatar>
          <Space direction="vertical" size={0}>
            <Space>
              <Text strong>{member.user.name}</Text>
              {member.user.id === project?.owner.id ? <Tag color="gold">Owner</Tag> : null}
            </Space>
            <Text type="secondary">{member.user.email}</Text>
          </Space>
        </Space>
      ),
    },
    {
      title: 'Role',
      dataIndex: 'role',
      width: 180,
      render: (_, member) =>
        canManage && member.user.id !== project?.owner.id ? (
          <Select
            value={member.role}
            options={roleOptions}
            style={{ width: 140 }}
            onChange={(role) => updateRoleMutation.mutate({ member, role })}
            disabled={updateRoleMutation.isPending}
          />
        ) : (
          <Tag color={member.role === PROJECT_ROLE.PM ? 'blue' : 'default'}>{member.role}</Tag>
        ),
    },
    {
      title: 'Joined',
      dataIndex: 'createdAt',
      width: 140,
      render: (createdAt: string) => <Text type="secondary">{formatDate(createdAt)}</Text>,
    },
    {
      title: '',
      key: 'actions',
      width: 120,
      render: (_, member) =>
        canManage && member.user.id !== project?.owner.id ? (
          <Popconfirm
            title="Remove member?"
            description={`Remove ${member.user.name} from this project?`}
            okButtonProps={{ danger: true }}
            onConfirm={() => removeMutation.mutate(member)}
          >
            <Button danger icon={<DeleteOutlined />} disabled={removeMutation.isPending}>
              Remove
            </Button>
          </Popconfirm>
        ) : null,
    },
  ];

  if (!projectId) {
    return null;
  }

  return (
    <Flex vertical gap={24}>
      <div>
        <Text className="eyebrow">Project settings</Text>
        <Title level={2} style={{ marginTop: 8, marginBottom: 8 }}>
          {project?.name ?? 'Project settings'}
        </Title>
        <Text type="secondary">Manage project details, access, and deletion controls.</Text>
      </div>

      <Tabs
        items={[
          {
            key: 'general',
            label: 'General',
            children: (
              <Card title="General">
                <Form
                  form={generalForm}
                  layout="vertical"
                  onFinish={(values) => updateProjectMutation.mutate(values)}
                  disabled={!canManage}
                >
                  <Form.Item label="Project key">
                    <Input value={project?.key} readOnly />
                  </Form.Item>
                  <Form.Item
                    label="Name"
                    name="name"
                    rules={[
                      { required: true, message: 'Project name is required' },
                      { min: 2, message: 'Project name must be at least 2 characters' },
                    ]}
                  >
                    <Input />
                  </Form.Item>
                  <Form.Item label="Description" name="description">
                    <Input.TextArea rows={5} maxLength={2000} />
                  </Form.Item>
                  <Button
                    type="primary"
                    htmlType="submit"
                    icon={<SaveOutlined />}
                    loading={updateProjectMutation.isPending}
                    disabled={!canManage}
                  >
                    Save
                  </Button>
                </Form>
              </Card>
            ),
          },
          {
            key: 'members',
            label: 'Members',
            children: (
              <Card
                title="Members"
                extra={
                  canManage ? (
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => setIsInviteOpen(true)}
                    >
                      Invite Member
                    </Button>
                  ) : null
                }
              >
                <Table
                  rowKey="id"
                  columns={columns}
                  dataSource={members}
                  loading={membersQuery.isLoading}
                  pagination={false}
                />
              </Card>
            ),
          },
          {
            key: 'danger',
            label: 'Danger Zone',
            children: isAdmin ? (
              <Card className="danger-card" title="Danger Zone">
                <Flex vertical gap={16} align="flex-start">
                  <Paragraph type="danger" style={{ margin: 0 }}>
                    Deleting a project removes it from active project lists. This action should only
                    be used when the workspace is no longer needed.
                  </Paragraph>
                  <Button danger type="primary" onClick={() => setIsDeleteOpen(true)}>
                    Delete Project
                  </Button>
                </Flex>
              </Card>
            ) : (
              <Card>
                <Text type="secondary">Only admins can delete projects.</Text>
              </Card>
            ),
          },
        ]}
      />

      <Modal
        title="Invite Member"
        open={isInviteOpen}
        onCancel={() => setIsInviteOpen(false)}
        onOk={() => void inviteForm.validateFields().then((values) => inviteMutation.mutate(values))}
        okText="Invite"
        confirmLoading={inviteMutation.isPending}
        destroyOnClose
      >
        <Form
          form={inviteForm}
          layout="vertical"
          initialValues={{ role: PROJECT_ROLE.MEMBER }}
          requiredMark={false}
        >
          <Form.Item
            label="User"
            name="userId"
            rules={[{ required: true, message: 'Select a user to invite' }]}
          >
            <AutoComplete
              options={userOptions}
              onSearch={setUserSearch}
              placeholder="Search user by name or email"
              notFoundContent={userSearch.length >= 2 ? 'No users found' : null}
            >
              <Input prefix={<SearchOutlined />} />
            </AutoComplete>
          </Form.Item>
          <Form.Item label="Role" name="role" rules={[{ required: true }]}>
            <Select options={roleOptions} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Delete Project"
        open={isDeleteOpen}
        onCancel={() => {
          setIsDeleteOpen(false);
          setDeleteConfirm('');
        }}
        okText="Delete"
        okButtonProps={{
          danger: true,
          disabled: deleteConfirm !== project?.name,
        }}
        confirmLoading={deleteMutation.isPending}
        onOk={() => deleteMutation.mutate()}
      >
        <Flex vertical gap={12}>
          <Text type="danger">Type the project name to confirm deletion.</Text>
          <Input
            placeholder={project?.name}
            value={deleteConfirm}
            onChange={(event) => setDeleteConfirm(event.target.value)}
          />
        </Flex>
      </Modal>
    </Flex>
  );
};
