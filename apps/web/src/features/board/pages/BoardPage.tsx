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
  Row,
  Select,
  Skeleton,
  Space,
  Tag,
  Typography,
} from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import type { BoardTask, TaskPriority, TaskStatus } from '@pms/contracts';

import { projectService } from '@features/projects/services/project.service';
import { taskService } from '@features/tasks/services/task.service';

const { Title, Text, Paragraph } = Typography;

const TASK_STATUSES: TaskStatus[] = ['backlog', 'todo', 'in_progress', 'review', 'done'];
const TASK_PRIORITIES: TaskPriority[] = ['lowest', 'low', 'medium', 'high', 'highest'];

const statusMeta: Record<TaskStatus, { title: string; color: string }> = {
  backlog: { title: 'Backlog', color: 'default' },
  todo: { title: 'To Do', color: 'blue' },
  in_progress: { title: 'In Progress', color: 'gold' },
  review: { title: 'Review', color: 'purple' },
  done: { title: 'Done', color: 'green' },
};

const priorityColor: Record<TaskPriority, string> = {
  lowest: 'default',
  low: 'cyan',
  medium: 'blue',
  high: 'orange',
  highest: 'red',
};

type TaskFormValues = {
  title: string;
  priority: TaskPriority;
  description?: string;
};

export const BoardPage = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { message } = App.useApp();
  const [form] = Form.useForm<TaskFormValues>();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  const projectsQuery = useQuery({
    queryKey: ['board-projects'],
    queryFn: () => projectService.getProjects({ page: 1, limit: 50 }),
    enabled: !projectId,
  });

  useEffect(() => {
    if (!projectId && projectsQuery.data?.data.length) {
      navigate(`/projects/${projectsQuery.data.data[0]?.id}/board`, { replace: true });
    }
  }, [navigate, projectId, projectsQuery.data?.data]);

  const boardQuery = useQuery({
    queryKey: ['board', projectId, search],
    queryFn: () => taskService.getBoard(projectId as string, { search: search || undefined }),
    enabled: Boolean(projectId),
  });

  const createMutation = useMutation({
    mutationFn: (values: TaskFormValues) =>
      taskService.createTask(projectId as string, {
        title: values.title.trim(),
        priority: values.priority,
        description: values.description?.trim() || null,
      }),
    onSuccess: () => {
      message.success('Task created successfully');
      setIsCreateOpen(false);
      form.resetFields();
      void queryClient.invalidateQueries({ queryKey: ['board', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: () => message.error('Unable to create task'),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: TaskStatus }) =>
      taskService.updateTask(taskId, { status }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['board', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: () => message.error('Unable to move task'),
  });

  const columns = boardQuery.data?.columns;

  const totalTasks = useMemo(() => boardQuery.data?.totalTasks ?? 0, [boardQuery.data?.totalTasks]);

  const handleDrop = (status: TaskStatus) => {
    if (draggedTaskId) {
      updateStatusMutation.mutate({ taskId: draggedTaskId, status });
      setDraggedTaskId(null);
    }
  };

  const renderTaskCard = (task: BoardTask) => (
    <Card
      key={task.id}
      size="small"
      className="board-task-card"
      draggable
      onDragStart={() => setDraggedTaskId(task.id)}
      onDragEnd={() => setDraggedTaskId(null)}
    >
      <Flex vertical gap={10}>
        <Flex justify="space-between" align="center" gap={8}>
          <Tag>{task.key}</Tag>
          <Tag color={priorityColor[task.priority]}>{task.priority}</Tag>
        </Flex>
        <Text strong>{task.title}</Text>
        {task.labels.length ? (
          <Space size={[4, 4]} wrap>
            {task.labels.map((label) => (
              <Tag key={label.id} color={label.color}>
                {label.name}
              </Tag>
            ))}
          </Space>
        ) : null}
        <Flex justify="space-between" align="center" gap={8}>
          {task.assignee ? (
            <Space size={6}>
              <Avatar size="small" src={task.assignee.avatar}>
                {task.assignee.name.charAt(0).toUpperCase()}
              </Avatar>
              <Text type="secondary">{task.assignee.name}</Text>
            </Space>
          ) : (
            <Text type="secondary">Unassigned</Text>
          )}
          {task.dueDate ? (
            <Text type={task.isOverdue ? 'danger' : 'secondary'}>
              {new Date(task.dueDate).toLocaleDateString()}
            </Text>
          ) : null}
        </Flex>
      </Flex>
    </Card>
  );

  if (!projectId && projectsQuery.isLoading) {
    return <Skeleton active paragraph={{ rows: 8 }} />;
  }

  return (
    <Flex vertical gap={24}>
      <Flex justify="space-between" align="flex-start" gap={16} wrap="wrap">
        <div>
          <Text className="eyebrow">Board</Text>
          <Title level={2} style={{ marginTop: 8, marginBottom: 8 }}>
            Workflow board
          </Title>
          <Text type="secondary">Live Kanban data grouped by project workflow status.</Text>
        </div>
        <Space wrap>
          <Input.Search
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Search tasks"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            onSearch={(value) => setSearch(value.trim())}
            style={{ width: 260 }}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsCreateOpen(true)}>
            Create Task
          </Button>
        </Space>
      </Flex>

      <Text type="secondary">{totalTasks} tasks on this board</Text>

      {boardQuery.isLoading ? (
        <Skeleton active paragraph={{ rows: 10 }} />
      ) : (
        <Row gutter={[16, 16]} className="board-columns">
          {TASK_STATUSES.map((status) => (
            <Col xs={24} md={12} xl={8} xxl={4} key={status}>
              <Card
                title={
                  <Flex justify="space-between" align="center">
                    <span>{statusMeta[status].title}</span>
                    <Tag color={statusMeta[status].color}>{columns?.[status]?.count ?? 0}</Tag>
                  </Flex>
                }
                className="board-column"
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => handleDrop(status)}
              >
                <Flex vertical gap={12}>
                  {columns?.[status]?.tasks.length ? (
                    columns[status].tasks.map(renderTaskCard)
                  ) : (
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No tasks" />
                  )}
                </Flex>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <Modal
        title="Create Task"
        open={isCreateOpen}
        onCancel={() => setIsCreateOpen(false)}
        onOk={() => void form.validateFields().then((values) => createMutation.mutate(values))}
        okText="Create"
        confirmLoading={createMutation.isPending}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ priority: 'medium' }}
          requiredMark={false}
        >
          <Form.Item label="Title" name="title" rules={[{ required: true, min: 2 }]}>
            <Input placeholder="What needs to be done?" autoFocus />
          </Form.Item>
          <Form.Item label="Priority" name="priority" rules={[{ required: true }]}>
            <Select
              options={TASK_PRIORITIES.map((priority) => ({
                value: priority,
                label: priority,
              }))}
            />
          </Form.Item>
          <Form.Item label="Description" name="description">
            <Input.TextArea rows={4} maxLength={5000} />
          </Form.Item>
          <Paragraph type="secondary">
            New tasks start in Backlog and receive the next project task key automatically.
          </Paragraph>
        </Form>
      </Modal>
    </Flex>
  );
};
