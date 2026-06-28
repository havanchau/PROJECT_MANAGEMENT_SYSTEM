import { MailOutlined, UserAddOutlined } from '@ant-design/icons';
import { Avatar, Button, Card, Col, Empty, Flex, Progress, Row, Select, Skeleton, Space, Tag, Typography } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import { projectService } from '@features/projects/services/project.service';
import { taskService } from '@features/tasks/services/task.service';

const { Title, Text } = Typography;

export const TeamPage = () => {
  const navigate = useNavigate();
  const [selectedProjectId, setSelectedProjectId] = useState<string>();

  const projectsQuery = useQuery({
    queryKey: ['team-projects'],
    queryFn: () => projectService.getProjects({ page: 1, limit: 50 }),
  });

  const projects = projectsQuery.data?.data ?? [];

  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0]?.id);
    }
  }, [projects, selectedProjectId]);

  const membersQuery = useQuery({
    queryKey: ['projects', selectedProjectId, 'members'],
    queryFn: () => projectService.getMembers(selectedProjectId as string),
    enabled: Boolean(selectedProjectId),
  });

  const dashboardQuery = useQuery({
    queryKey: ['dashboard', selectedProjectId],
    queryFn: () => taskService.getDashboard(selectedProjectId as string),
    enabled: Boolean(selectedProjectId),
  });

  const workloadByUser = useMemo(
    () =>
      new Map(
        (dashboardQuery.data?.teamWorkload ?? []).map((row) => [
          row.userId,
          {
            assignedTasks: row.assignedTasks,
            completedTasks: row.completedTasks,
            load: Math.min(100, row.assignedTasks * 10),
          },
        ]),
      ),
    [dashboardQuery.data?.teamWorkload],
  );

  if (projectsQuery.isLoading) {
    return <Skeleton active paragraph={{ rows: 8 }} />;
  }

  if (projects.length === 0) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Create a project to manage a team." />;
  }

  return (
    <Flex vertical gap={24}>
      <Flex justify="space-between" align="flex-start" gap={16} wrap="wrap">
        <div>
          <Text className="eyebrow">Team</Text>
          <Title level={2} style={{ marginTop: 8, marginBottom: 8 }}>
            Capacity and collaboration
          </Title>
          <Text type="secondary">Project members and live assigned-task load.</Text>
        </div>
        <Space wrap>
          <Select
            value={selectedProjectId}
            onChange={setSelectedProjectId}
            style={{ width: 280 }}
            options={projects.map((project) => ({
              value: project.id,
              label: `${project.key} · ${project.name}`,
            }))}
          />
          <Button
            icon={<MailOutlined />}
            disabled={!selectedProjectId}
            onClick={() => navigate(`/projects/${selectedProjectId}/settings`)}
          >
            Invite by email
          </Button>
          <Button
            type="primary"
            icon={<UserAddOutlined />}
            disabled={!selectedProjectId}
            onClick={() => navigate(`/projects/${selectedProjectId}/settings`)}
          >
            Add member
          </Button>
        </Space>
      </Flex>

      <Row gutter={[16, 16]}>
        {(membersQuery.data ?? []).map((member) => {
          const workload = workloadByUser.get(member.user.id) ?? {
            assignedTasks: 0,
            completedTasks: 0,
            load: 0,
          };
          const isBusy = workload.load >= 80;

          return (
            <Col xs={24} md={12} xl={6} key={member.id}>
              <Card loading={membersQuery.isLoading || dashboardQuery.isLoading}>
                <Flex vertical gap={16}>
                  <Flex align="center" gap={12}>
                    <Avatar size={48} src={member.user.avatar}>
                      {member.user.name.slice(0, 1).toUpperCase()}
                    </Avatar>
                    <div>
                      <Text strong>{member.user.name}</Text>
                      <br />
                      <Text type="secondary">{member.user.email}</Text>
                    </div>
                  </Flex>
                  <Flex justify="space-between" align="center">
                    <Tag color={member.role === 'pm' ? 'blue' : 'default'}>{member.role}</Tag>
                    <Text type="secondary">
                      {workload.completedTasks}/{workload.assignedTasks} done
                    </Text>
                  </Flex>
                  <div>
                    <Flex justify="space-between" align="center" style={{ marginBottom: 8 }}>
                      <Text type="secondary">Assigned load</Text>
                      <Tag color={isBusy ? 'gold' : 'green'}>{isBusy ? 'Busy' : 'Available'}</Tag>
                    </Flex>
                    <Progress percent={workload.load} strokeColor={isBusy ? '#faad14' : '#4f8cff'} />
                  </div>
                </Flex>
              </Card>
            </Col>
          );
        })}
      </Row>
    </Flex>
  );
};
