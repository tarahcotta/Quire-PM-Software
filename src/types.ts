export type ViewMode = 'workspace' | 'calendar' | 'workflows' | 'rbac' | 'dashboard' | 'settings' | 'team' | 'bridges';

export interface Workspace {
  id: string;
  name: string;
  description: string;
  region: string;
  createdAt: string;
}

export interface WorkspaceBridge {
  id: string;
  sourceWorkspaceId: string;
  targetWorkspaceId: string;
  bridgeType: 'document_sync' | 'team_federation' | 'calendar_bridge' | 'full_relic_mesh';
  status: 'active' | 'syncing' | 'paused';
  lastSynced: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string;
  role: string;
  department: string;
}

export interface TeamMember {
  id: string;
  name: string;
  title: string;
  department: string;
  email: string;
  avatar: string;
  managerId: string | null; // null for top executive / CEO
  expanded?: boolean;
  status: 'active' | 'on-leave' | 'remote';
  skills: string[];
  assignedRole?: string;
  activeProjects?: string[];
  maxCapacityHours?: number;
  allocatedHours?: number;
}

export interface FolderItem {
  id: string;
  name: string;
  parentId: string | null; // null for root folders
  color?: string;
  expanded?: boolean;
}

export interface DocumentItem {
  id: string;
  title: string;
  folderId: string | null;
  content: string;
  updatedAt: string;
  author: string;
  tags: string[];
  commentsCount: number;
  isFavorite?: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  startTime: string; // ISO string
  endTime: string;   // ISO string
  provider: 'google' | 'outlook' | 'internal';
  attendees: string[];
  location?: string;
  conflictWarning?: boolean;
  color?: string;
}

export interface WorkflowRule {
  id: string;
  name: string;
  description: string;
  active: boolean;
  trigger: {
    type: 'task_status_change' | 'doc_created' | 'calendar_event_start' | 'schedule_rrule';
    config: string;
  };
  condition: {
    field: string;
    operator: 'equals' | 'contains' | 'gt';
    value: string;
  };
  action: {
    type: 'send_notification' | 'create_task' | 'update_doc_status' | 'trigger_webhook';
    config: string;
  };
  runCount: number;
  lastRun?: string;
}

export interface PermissionRule {
  resource: 'folders' | 'documents' | 'calendar' | 'workflows' | 'settings';
  create: boolean;
  read: boolean;
  update: boolean;
  delete: boolean;
  manage: boolean;
}

export interface RoleDefinition {
  id: string;
  name: string;
  description: string;
  badgeColor: string;
  permissions: Record<string, PermissionRule>;
}

export interface AutomationLog {
  id: string;
  workflowId: string;
  workflowName: string;
  timestamp: string;
  status: 'success' | 'failed' | 'running';
  details: string;
}
