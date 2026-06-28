export const REALTIME_EVENTS = {
  workspaceJoin: 'workspace:join',
  workspaceLeave: 'workspace:leave',
  taskCreated: 'task:created',
  taskUpdated: 'task:updated',
  notificationNew: 'notification:new',
} as const;

export interface TaskUpdatedEvent {
  taskId: string;
  projectId: string;
  changes: Record<string, unknown>;
}
