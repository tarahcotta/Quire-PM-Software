import { User, FolderItem, DocumentItem, CalendarEvent, WorkflowRule, RoleDefinition, AutomationLog, TeamMember, Workspace, WorkspaceBridge } from './types';

export const INITIAL_WORKSPACES: Workspace[] = [
  {
    id: 'ws_1',
    name: 'NexusPM Enterprise Platform',
    description: 'Core production workspace for enterprise engineering and product execution.',
    region: 'us-east-1 (N. Virginia)',
    createdAt: '2026-01-15T00:00:00Z',
  },
  {
    id: 'ws_2',
    name: 'APAC Expansion & Localization',
    description: 'Localized product specifications and compliance workflows for Tokyo/Singapore regions.',
    region: 'ap-northeast-1 (Tokyo)',
    createdAt: '2026-02-10T00:00:00Z',
  },
];

export const INITIAL_BRIDGES: WorkspaceBridge[] = [
  {
    id: 'wb_1',
    sourceWorkspaceId: 'ws_1',
    targetWorkspaceId: 'ws_2',
    bridgeType: 'document_sync',
    status: 'active',
    lastSynced: '4 minutes ago',
  },
  {
    id: 'wb_2',
    sourceWorkspaceId: 'ws_1',
    targetWorkspaceId: 'ws_2',
    bridgeType: 'team_federation',
    status: 'active',
    lastSynced: '1 hour ago',
  },
];

export const CURRENT_USER: User = {
  id: 'usr_1',
  name: 'Alex Vance',
  email: 'alex.vance@nexuspm.enterprise',
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  role: 'Platform Administrator',
  department: 'Executive Engineering',
};

export const INITIAL_FOLDERS: FolderItem[] = [
  { id: 'f_1', name: 'Q1 Product Strategy', parentId: null, color: 'text-indigo-500', expanded: true },
  { id: 'f_2', name: 'Architecture & RFCs', parentId: null, color: 'text-emerald-500', expanded: true },
  { id: 'f_3', name: 'Security & Compliance', parentId: null, color: 'text-amber-500', expanded: false },
  { id: 'f_4', name: 'Sub-Folder: Cloud Migration', parentId: 'f_2', color: 'text-blue-500', expanded: true },
];

export const INITIAL_DOCUMENTS: DocumentItem[] = [
  {
    id: 'doc_1',
    title: 'Executive Roadmap 2026',
    folderId: 'f_1',
    content: `# Executive Roadmap 2026\n\nWelcome to NexusPM Platform Architect specification. This document outlines the core deliverables for Q1 and Q2.\n\n## Key Initiatives\n- **Bi-directional Calendar Sync**: Full Google and Outlook integration with live conflict resolution.\n- **Hierarchical Document Tree**: Arbitrary nesting depth with instant tree updates.\n- **Automation Engine**: Event-driven triggers, conditions, and actions with RRULE recurrence.\n- **Granular RBAC**: Attribute-based permission inheritance across folders and documents.\n\n> "Simplicity is prerequisite for reliability." — Enterprise Architecture Principles.`,
    updatedAt: '2026-11-03T10:30:00Z',
    author: 'Alex Vance',
    tags: ['Strategy', 'Roadmap', 'Q1'],
    commentsCount: 5,
    isFavorite: true,
  },
  {
    id: 'doc_2',
    title: 'API Gateway & Event Bus Spec',
    folderId: 'f_2',
    content: `# API Gateway & Event Bus Spec\n\nThe event bus handles high-throughput asynchronous dispatches across workers.\n\n## Architecture Details\n- Event streaming via WebSocket / SSE.\n- Guaranteed at-least-once delivery semantics.\n- Dead-letter queue for failed automation rules.`,
    updatedAt: '2026-11-02T16:45:00Z',
    author: 'Sarah Chen',
    tags: ['Engineering', 'Architecture', 'API'],
    commentsCount: 2,
    isFavorite: true,
  },
  {
    id: 'doc_3',
    title: 'AWS Migration Plan & Runbook',
    folderId: 'f_4',
    content: `# AWS Migration Runbook\n\nStep-by-step migration procedures for moving legacy workloads into containerized clusters.\n\n1. Pre-flight checks on VPC peering.\n2. Database snapshot and read-replica promotion.\n3. DNS failover routing test.`,
    updatedAt: '2026-11-01T09:15:00Z',
    author: 'Marcus Brody',
    tags: ['DevOps', 'AWS', 'Migration'],
    commentsCount: 8,
    isFavorite: false,
  },
  {
    id: 'doc_4',
    title: 'SOC2 Type II Compliance Checklist',
    folderId: 'f_3',
    content: `# SOC2 Type II Compliance\n\nMandatory controls for security, availability, and confidentiality.\n\n- Access review quarterly.\n- Automated vulnerability scanning on every PR.\n- Encrypted storage at rest (AES-256).`,
    updatedAt: '2026-10-28T14:20:00Z',
    author: 'Elena Rostova',
    tags: ['Security', 'Compliance', 'SOC2'],
    commentsCount: 1,
    isFavorite: false,
  },
];

const today = new Date();
const formatDate = (daysOffset: number, hours: number, minutes: number) => {
  const d = new Date(today);
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
};

export const INITIAL_CALENDAR_EVENTS: CalendarEvent[] = [
  {
    id: 'ev_1',
    title: 'Executive Architecture Review',
    startTime: formatDate(0, 10, 0),
    endTime: formatDate(0, 11, 30),
    provider: 'google',
    attendees: ['alex.vance@nexuspm.enterprise', 'sarah.chen@nexuspm.enterprise'],
    location: 'Conference Room A / Zoom',
    conflictWarning: false,
    color: 'bg-indigo-500 text-white',
  },
  {
    id: 'ev_2',
    title: 'Sprint Planning & Backlog Grooming',
    startTime: formatDate(0, 14, 0),
    endTime: formatDate(0, 15, 0),
    provider: 'outlook',
    attendees: ['engineering-all@nexuspm.enterprise'],
    location: 'Virtual Microsoft Teams',
    conflictWarning: true, // Conflict with another meeting
    color: 'bg-emerald-600 text-white',
  },
  {
    id: 'ev_3',
    title: 'Client Sync: Acme Corp Deployment',
    startTime: formatDate(1, 11, 0),
    endTime: formatDate(1, 12, 0),
    provider: 'google',
    attendees: ['elena.rostova@nexuspm.enterprise', 'client@acme.com'],
    location: 'Google Meet',
    conflictWarning: false,
    color: 'bg-blue-600 text-white',
  },
  {
    id: 'ev_4',
    title: 'Security Vulnerability Audit',
    startTime: formatDate(2, 15, 0),
    endTime: formatDate(2, 17, 0),
    provider: 'internal',
    attendees: ['security-team@nexuspm.enterprise'],
    location: 'SecOps War Room',
    conflictWarning: false,
    color: 'bg-amber-600 text-white',
  },
];

export const INITIAL_WORKFLOWS: WorkflowRule[] = [
  {
    id: 'wf_1',
    name: 'Auto-Assign High Priority Tasks to On-Call',
    description: 'Triggers when a task or document is tagged High Priority and routes to current on-call engineer.',
    active: true,
    trigger: { type: 'task_status_change', config: 'Priority equals High' },
    condition: { field: 'tags', operator: 'contains', value: 'High' },
    action: { type: 'send_notification', config: 'Slack alert to #eng-alerts' },
    runCount: 142,
    lastRun: '12 mins ago',
  },
  {
    id: 'wf_2',
    name: 'Weekly Compliance Report Generator',
    description: 'Runs every Monday at 09:00 UTC to compile document edits and security review status.',
    active: true,
    trigger: { type: 'schedule_rrule', config: 'FREQ=WEEKLY;BYDAY=MO' },
    condition: { field: 'folderId', operator: 'equals', value: 'f_3' },
    action: { type: 'update_doc_status', config: 'Generate executive summary PDF' },
    runCount: 24,
    lastRun: '2 days ago',
  },
  {
    id: 'wf_3',
    name: 'Calendar Conflict Resolver Alert',
    description: 'Scans upcoming calendar events and alerts when back-to-back overload exceeds 4 hours.',
    active: false,
    trigger: { type: 'calendar_event_start', config: 'Overlap > 0 min' },
    condition: { field: 'provider', operator: 'equals', value: 'google' },
    action: { type: 'create_task', config: 'Block calendar focus time' },
    runCount: 9,
    lastRun: '1 week ago',
  },
];

export const INITIAL_ROLES: RoleDefinition[] = [
  {
    id: 'role_admin',
    name: 'Platform Administrator',
    description: 'Full administrative control over all workspaces, security policies, and user billing.',
    badgeColor: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
    permissions: {
      folders: { resource: 'folders', create: true, read: true, update: true, delete: true, manage: true },
      documents: { resource: 'documents', create: true, read: true, update: true, delete: true, manage: true },
      calendar: { resource: 'calendar', create: true, read: true, update: true, delete: true, manage: true },
      workflows: { resource: 'workflows', create: true, read: true, update: true, delete: true, manage: true },
      settings: { resource: 'settings', create: true, read: true, update: true, delete: true, manage: true },
    },
  },
  {
    id: 'role_manager',
    name: 'Engineering Manager',
    description: 'Can manage workspace documents, workflows, and calendar sync. Cannot alter enterprise billing.',
    badgeColor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
    permissions: {
      folders: { resource: 'folders', create: true, read: true, update: true, delete: true, manage: false },
      documents: { resource: 'documents', create: true, read: true, update: true, delete: true, manage: true },
      calendar: { resource: 'calendar', create: true, read: true, update: true, delete: true, manage: true },
      workflows: { resource: 'workflows', create: true, read: true, update: true, delete: false, manage: false },
      settings: { resource: 'settings', create: false, read: true, update: false, delete: false, manage: false },
    },
  },
  {
    id: 'role_editor',
    name: 'Workspace Editor',
    description: 'Can create and edit documents, participate in calendar events, and trigger workflows.',
    badgeColor: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
    permissions: {
      folders: { resource: 'folders', create: false, read: true, update: false, delete: false, manage: false },
      documents: { resource: 'documents', create: true, read: true, update: true, delete: false, manage: false },
      calendar: { resource: 'calendar', create: true, read: true, update: true, delete: false, manage: false },
      workflows: { resource: 'workflows', create: false, read: true, update: false, delete: false, manage: false },
      settings: { resource: 'settings', create: false, read: true, update: false, delete: false, manage: false },
    },
  },
  {
    id: 'role_viewer',
    name: 'Read-Only Viewer',
    description: 'Strictly view-only access to published workspace documents and public calendar blocks.',
    badgeColor: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    permissions: {
      folders: { resource: 'folders', create: false, read: true, update: false, delete: false, manage: false },
      documents: { resource: 'documents', create: false, read: true, update: false, delete: false, manage: false },
      calendar: { resource: 'calendar', create: false, read: true, update: false, delete: false, manage: false },
      workflows: { resource: 'workflows', create: false, read: false, update: false, delete: false, manage: false },
      settings: { resource: 'settings', create: false, read: false, update: false, delete: false, manage: false },
    },
  },
];

export const INITIAL_LOGS: AutomationLog[] = [
  {
    id: 'log_1',
    workflowId: 'wf_1',
    workflowName: 'Auto-Assign High Priority Tasks to On-Call',
    timestamp: '12 minutes ago',
    status: 'success',
    details: 'Routed task "Database shard optimization" to Sarah Chen (On-Call Engineer).',
  },
  {
    id: 'log_2',
    workflowId: 'wf_2',
    workflowName: 'Weekly Compliance Report Generator',
    timestamp: '2 days ago',
    status: 'success',
    details: 'Successfully compiled 14 audit entries into compliance vault.',
  },
  {
    id: 'log_3',
    workflowId: 'wf_3',
    workflowName: 'Calendar Conflict Resolver Alert',
    timestamp: '4 days ago',
    status: 'failed',
    details: 'Error: Google Calendar API rate limit exceeded. Retrying in 15m.',
  },
];

export const INITIAL_TEAM_MEMBERS: TeamMember[] = [
  {
    id: 'tm_1',
    name: 'Victoria Sterling',
    title: 'Chief Executive Officer',
    department: 'Executive Leadership',
    email: 'victoria.sterling@nexuspm.enterprise',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    managerId: null,
    expanded: true,
    status: 'active',
    skills: ['Strategy', 'Governance', 'Fundraising'],
    assignedRole: 'Platform Administrator',
    activeProjects: ['Executive Roadmap 2026', 'Q1 Strategy Shift'],
    maxCapacityHours: 40,
    allocatedHours: 36,
  },
  {
    id: 'tm_2',
    name: 'Alex Vance',
    title: 'VP of Platform Engineering',
    department: 'Executive Engineering',
    email: 'alex.vance@nexuspm.enterprise',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    managerId: 'tm_1',
    expanded: true,
    status: 'active',
    skills: ['TypeScript', 'Distributed Systems', 'React'],
    assignedRole: 'Engineering Manager',
    activeProjects: ['API Gateway & Event Bus Spec', 'NexusPM v3 Architecture'],
    maxCapacityHours: 40,
    allocatedHours: 32,
  },
  {
    id: 'tm_3',
    name: 'Sarah Chen',
    title: 'Principal Systems Architect',
    department: 'Core Infrastructure',
    email: 'sarah.chen@nexuspm.enterprise',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    managerId: 'tm_2',
    expanded: true,
    status: 'active',
    skills: ['Kubernetes', 'Go', 'Event Bus'],
    assignedRole: 'Workspace Editor',
    activeProjects: ['API Gateway & Event Bus Spec', 'Shard Optimization'],
    maxCapacityHours: 40,
    allocatedHours: 38,
  },
  {
    id: 'tm_4',
    name: 'Marcus Brody',
    title: 'Senior DevOps Lead',
    department: 'Cloud Infrastructure',
    email: 'marcus.brody@nexuspm.enterprise',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    managerId: 'tm_3',
    expanded: false,
    status: 'remote',
    skills: ['AWS', 'Terraform', 'CI/CD'],
    assignedRole: 'Workspace Editor',
    activeProjects: ['AWS Migration Plan & Runbook'],
    maxCapacityHours: 40,
    allocatedHours: 24,
  },
  {
    id: 'tm_5',
    name: 'Elena Rostova',
    title: 'Director of Information Security',
    department: 'Security & Compliance',
    email: 'elena.rostova@nexuspm.enterprise',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
    managerId: 'tm_1',
    expanded: false,
    status: 'active',
    skills: ['SOC2', 'Penetration Testing', 'IAM'],
    assignedRole: 'Engineering Manager',
    activeProjects: ['SOC2 Type II Compliance Checklist'],
    maxCapacityHours: 40,
    allocatedHours: 30,
  },
];
