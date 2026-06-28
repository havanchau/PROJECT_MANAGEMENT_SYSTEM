import { useMemo, useState } from 'react';
import {
  App,
  Avatar,
  Button,
  Card,
  Col,
  Empty,
  Flex,
  Form,
  Input,
  Modal,
  Pagination,
  Row,
  Segmented,
  Skeleton,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { AppstoreOutlined, PlusOutlined, SearchOutlined, TableOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { useNavigate } from 'react-router-dom';
import type { CreateProjectRequest, ProjectSummary } from '@pms/contracts';

import { projectService } from '../services/project.service';

const { Title, Text, Paragraph } = Typography;

const PAGE_SIZE = 12;

type ProjectFormValues = CreateProjectRequest;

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

export const ProjectsPage = () => {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form] = Form.useForm<ProjectFormValues>();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const projectsQuery = useQuery({
    queryKey: ['projects', { page, search }],
    queryFn: () =>
      projectService.getProjects({
        page,
        limit: PAGE_SIZE,
        search: search || undefined,
      }),
  });

  const createMutation = useMutation({
    mutationFn: projectService.createProject,
    onSuccess: (project) => {
      message.success('Project created successfully');
      setIsModalOpen(false);
      form.resetFields();
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      navigate(`/projects/${project.id}/board`);
    },
    onError: (error) => {
      message.error(getApiErrorMessage(error));
    },
  });

  const projects = projectsQuery.data?.data ?? [];
  const meta = projectsQuery.data?.meta;

  const columns = useMemo<ColumnsType<ProjectSummary>>(
    () => [
      {
        title: 'Project',
        dataIndex: 'name',
        render: (_, project) => (
          <Space direction="vertical" size={0}>
            <Space wrap>
              <Tag color="blue">{project.key}</Tag>
              <Text strong>{project.name}</Text>
            </Space>
            <Text type="secondary">{project.description || 'No description'}</Text>
          </Space>
        ),
      },
      {
        title: 'Owner',
        dataIndex: ['owner', 'name'],
        render: (_, project) => (
          <Space>
            <Avatar src={project.owner.avatar}>{project.owner.name.charAt(0).toUpperCase()}</Avatar>
            <Text>{project.owner.name}</Text>
          </Space>
        ),
      },
      {
        title: 'Members',
        dataIndex: 'memberCount',
        width: 110,
        render: (memberCount: number) => <Text>{memberCount}</Text>,
      },
      {
        title: 'Created',
        dataIndex: 'createdAt',
        width: 140,
        render: (createdAt: string) => <Text type="secondary">{formatDate(createdAt)}</Text>,
      },
    ],
    [],
  );

  const submitSearch = () => {
    setPage(1);
    setSearch(searchInput.trim());
  };

  const openCreateModal = () => {
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleCreate = async () => {
    const values = await form.validateFields();
    createMutation.mutate({
      name: values.name.trim(),
      key: values.key?.trim() || undefined,
      description: values.description?.trim() || undefined,
    });
  };

  const renderProjectCards = () => {
    if (projectsQuery.isLoading) {
      return (
        <Row gutter={[16, 16]}>
          {Array.from({ length: 6 }).map((_, index) => (
            <Col key={index} xs={24} md={12} xl={8}>
              <Card className="project-card">
                <Skeleton active avatar paragraph={{ rows: 3 }} />
              </Card>
            </Col>
          ))}
        </Row>
      );
    }

    if (projects.length === 0) {
      return (
        <Empty
          className="projects-empty"
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            search ? 'No projects match your search.' : 'No projects have been created yet.'
          }
        >
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
            Create Project
          </Button>
        </Empty>
      );
    }

    return (
      <Row gutter={[16, 16]}>
        {projects.map((project) => (
          <Col key={project.id} xs={24} md={12} xl={8}>
            <Card
              hoverable
              className="project-card"
              onClick={() => navigate(`/projects/${project.id}/board`)}
            >
              <Flex vertical gap={16}>
                <Flex justify="space-between" align="flex-start" gap={12}>
                  <Space direction="vertical" size={8}>
                    <Tag color="blue">{project.key}</Tag>
                    <Title level={4} className="project-card-title">
                      {project.name}
                    </Title>
                  </Space>
                  <Avatar src={project.owner.avatar}>
                    {project.owner.name.charAt(0).toUpperCase()}
                  </Avatar>
                </Flex>

                <Paragraph ellipsis={{ rows: 2 }} className="project-card-description">
                  {project.description || 'No description'}
                </Paragraph>

                <Flex justify="space-between" align="center" gap={12} wrap="wrap">
                  <Text type="secondary">{project.memberCount} members</Text>
                  <Text type="secondary">{formatDate(project.createdAt)}</Text>
                </Flex>
              </Flex>
            </Card>
          </Col>
        ))}
      </Row>
    );
  };

  return (
    <Flex vertical gap={24}>
      <Flex justify="space-between" align="flex-start" gap={16} wrap="wrap">
        <div>
          <Text className="eyebrow">Projects</Text>
          <Title level={2} style={{ marginTop: 8, marginBottom: 8 }}>
            Project directory
          </Title>
          <Text type="secondary">
            Create workspaces, find active projects, and open their boards.
          </Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
          Create Project
        </Button>
      </Flex>

      <Flex justify="space-between" align="center" gap={16} wrap="wrap" className="projects-toolbar">
        <Input.Search
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Search by project name or key"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          onSearch={submitSearch}
          style={{ maxWidth: 420 }}
        />
        <Segmented
          value={viewMode}
          onChange={(value) => setViewMode(value as 'cards' | 'table')}
          options={[
            { label: 'Cards', value: 'cards', icon: <AppstoreOutlined /> },
            { label: 'Table', value: 'table', icon: <TableOutlined /> },
          ]}
        />
      </Flex>

      {viewMode === 'cards' ? (
        renderProjectCards()
      ) : (
        <Table
          rowKey="id"
          columns={columns}
          dataSource={projects}
          loading={projectsQuery.isLoading}
          pagination={false}
          onRow={(project) => ({
            onClick: () => navigate(`/projects/${project.id}/board`),
          })}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  search ? 'No projects match your search.' : 'No projects have been created yet.'
                }
              >
                <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
                  Create Project
                </Button>
              </Empty>
            ),
          }}
        />
      )}

      {meta && meta.totalPages > 1 ? (
        <Flex justify="flex-end">
          <Pagination
            current={meta.page}
            pageSize={meta.limit}
            total={meta.total}
            showSizeChanger={false}
            onChange={setPage}
          />
        </Flex>
      ) : null}

      <Modal
        title="Create Project"
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={handleCreate}
        okText="Create"
        confirmLoading={createMutation.isPending}
        destroyOnClose
      >
        <Form form={form} layout="vertical" requiredMark={false}>
          <Form.Item
            label="Name"
            name="name"
            rules={[
              { required: true, message: 'Project name is required' },
              { min: 2, message: 'Project name must be at least 2 characters' },
            ]}
          >
            <Input placeholder="Project Management System" />
          </Form.Item>

          <Form.Item
            label="Key"
            name="key"
            rules={[
              {
                pattern: /^[A-Z0-9]{2,10}$/,
                message: 'Use 2-10 uppercase letters or numbers',
              },
            ]}
          >
            <Input placeholder="PMS" maxLength={10} />
          </Form.Item>

          <Form.Item label="Description" name="description">
            <Input.TextArea rows={4} maxLength={2000} placeholder="What this project is for" />
          </Form.Item>
        </Form>
      </Modal>
    </Flex>
  );
};
