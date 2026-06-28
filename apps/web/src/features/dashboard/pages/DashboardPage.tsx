import { Card, Col, Empty, Flex, Progress, Row, Select, Skeleton, Statistic, Table, Tag, Typography } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ColumnsType } from 'antd/es/table';
import type { DashboardData } from '@pms/contracts';

import { projectService } from '@features/projects/services/project.service';
import { taskService } from '@features/tasks/services/task.service';

const { Title, Text } = Typography;

const workloadColumns: ColumnsType<DashboardData['teamWorkload'][number]> = [
  { title: 'Member', dataIndex: 'userName', key: 'userName' },
  { title: 'Assigned', dataIndex: 'assignedTasks', key: 'assignedTasks', width: 110 },
  { title: 'Done', dataIndex: 'completedTasks', key: 'completedTasks', width: 90 },
  {
    title: 'Load',
    key: 'load',
    width: 140,
    render: (_, row) => {
      const percent = Math.min(100, row.assignedTasks * 10);
      return <Progress percent={percent} size="small" showInfo={false} />;
    },
  },
];

const humanStatus = (value: string) =>
  value
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

export const DashboardPage = () => {
  const [selectedProjectId, setSelectedProjectId] = useState<string>();

  const projectsQuery = useQuery({
    queryKey: ['dashboard-projects'],
    queryFn: () => projectService.getProjects({ page: 1, limit: 50 }),
  });

  const projects = projectsQuery.data?.data ?? [];

  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0]?.id);
    }
  }, [projects, selectedProjectId]);

  const dashboardQuery = useQuery({
    queryKey: ['dashboard', selectedProjectId],
    queryFn: () => taskService.getDashboard(selectedProjectId as string),
    enabled: Boolean(selectedProjectId),
  });

  const dashboard = dashboardQuery.data;

  const sprintPercent = useMemo(() => {
    if (!dashboard?.activeSprintProgress || dashboard.activeSprintProgress.totalTasks === 0) {
      return 0;
    }

    return Math.round(
      (dashboard.activeSprintProgress.completedTasks / dashboard.activeSprintProgress.totalTasks) * 100,
    );
  }, [dashboard?.activeSprintProgress]);

  if (projectsQuery.isLoading) {
    return <Skeleton active paragraph={{ rows: 8 }} />;
  }

  if (projects.length === 0) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Create a project to see dashboard data." />;
  }

  return (
    <Flex vertical gap={24}>
      <Flex justify="space-between" align="flex-start" gap={16} wrap="wrap">
        <div>
          <Text className="eyebrow">Overview</Text>
          <Title level={2} style={{ marginTop: 8, marginBottom: 8 }}>
            Delivery pulse
          </Title>
          <Text type="secondary">Live project metrics from tasks, sprints, and activity history.</Text>
        </div>
        <Select
          value={selectedProjectId}
          onChange={setSelectedProjectId}
          style={{ width: 280 }}
          options={projects.map((project) => ({
            value: project.id,
            label: `${project.key} · ${project.name}`,
          }))}
        />
      </Flex>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card loading={dashboardQuery.isLoading}>
            <Statistic title="Open tasks" value={(dashboard?.totalTasks ?? 0) - (dashboard?.completedTasks ?? 0)} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card loading={dashboardQuery.isLoading}>
            <Statistic title="Completed" value={dashboard?.completedTasks ?? 0} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card loading={dashboardQuery.isLoading}>
            <Statistic title="Overdue" value={dashboard?.overdueTasks ?? 0} valueStyle={{ color: '#ff7875' }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card loading={dashboardQuery.isLoading}>
            <Statistic title="Team members" value={dashboard?.teamWorkload.length ?? 0} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card title="Team workload" loading={dashboardQuery.isLoading}>
            <Table
              rowKey="userId"
              dataSource={dashboard?.teamWorkload ?? []}
              pagination={false}
              columns={workloadColumns}
            />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title="Sprint progress" loading={dashboardQuery.isLoading}>
            {dashboard?.activeSprintProgress ? (
              <Flex vertical gap={18}>
                <div>
                  <Flex justify="space-between">
                    <Text>{dashboard.activeSprintProgress.name}</Text>
                    <Text type="secondary">{dashboard.activeSprintProgress.daysRemaining} days left</Text>
                  </Flex>
                  <Progress percent={sprintPercent} strokeColor="#4f8cff" />
                </div>
                <Text type="secondary">
                  {dashboard.activeSprintProgress.completedTasks} of{' '}
                  {dashboard.activeSprintProgress.totalTasks} tasks completed.
                </Text>
              </Flex>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No active sprint." />
            )}
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <Card title="Tasks by status" loading={dashboardQuery.isLoading}>
            <Flex wrap="wrap" gap={8}>
              {Object.entries(dashboard?.tasksByStatus ?? {}).map(([status, count]) => (
                <Tag key={status} color={status === 'done' ? 'green' : 'blue'}>
                  {humanStatus(status)}: {count}
                </Tag>
              ))}
            </Flex>
          </Card>
        </Col>
        <Col xs={24} lg={14}>
          <Card title="Recent activity" loading={dashboardQuery.isLoading}>
            {dashboard?.recentActivity.length ? (
              <Flex vertical gap={12}>
                {dashboard.recentActivity.map((activity) => (
                  <Flex key={activity.id} justify="space-between" gap={16} wrap="wrap">
                    <Text>
                      <Tag>{activity.taskKey}</Tag>
                      {activity.updatedBy.name} changed {humanStatus(activity.fieldName)}
                    </Text>
                    <Text type="secondary">{new Date(activity.createdAt).toLocaleString()}</Text>
                  </Flex>
                ))}
              </Flex>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No task activity yet." />
            )}
          </Card>
        </Col>
      </Row>
    </Flex>
  );
};
