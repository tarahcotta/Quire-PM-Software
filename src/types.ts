export type ViewMode = 'workspace' | 'calendar' | 'workflows' | 'rbac' | 'dashboard' | 'settings' | 'team' | 'bridges' | 'gmail' | 'drive' | 'maps' | 'sheets' | 'docs' | 'slides' | 'tasks' | 'chat' | 'forms' | 'keep' | 'meet' | 'contacts' | 'classroom' | 'sro_log';

export interface GoogleChatSpace {
  name: string;
  displayName: string;
  type: 'ROOM' | 'DM' | 'SPACE' | 'GROUP_CHAT';
  spaceType?: string;
  singleUserBotDm?: boolean;
  threaded?: boolean;
  membershipCount?: number;
}

export interface GoogleChatMessage {
  name: string;
  sender: {
    name?: string;
    displayName: string;
    avatarUrl?: string;
    type?: string;
  };
  text: string;
  createTime: string;
  threadName?: string;
}

export interface GoogleTaskList {
  id: string;
  title: string;
  updated?: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
  completed?: string;
  deleted?: boolean;
  hidden?: boolean;
  updated?: string;
  parent?: string;
  position?: string;
}

export interface GoogleSlideSummary {
  id: string;
  title: string;
  modifiedTime?: string;
  webViewLink?: string;
  thumbnailLink?: string;
}

export interface GoogleSlidePage {
  objectId: string;
  pageIndex: number;
  title: string;
  bodySnippet: string;
  elementsCount: number;
}

export interface GooglePresentationDetail {
  presentationId: string;
  title: string;
  slides: GoogleSlidePage[];
  webViewLink: string;
  revisionId?: string;
}

export interface GoogleDocSummary {
  id: string;
  title: string;
  modifiedTime?: string;
  webViewLink?: string;
  thumbnailLink?: string;
}

export interface GoogleDocDetail {
  documentId: string;
  title: string;
  bodyText: string;
  revisionId?: string;
  wordCount: number;
  characterCount: number;
  webViewLink?: string;
}

export interface GoogleSheetSummary {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface GoogleSheetTab {
  sheetId: number;
  title: string;
  index: number;
  rowCount: number;
  columnCount: number;
}

export interface GoogleSpreadsheetDetail {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: GoogleSheetTab[];
}

export interface EnterpriseHub {
  id: string;
  name: string;
  city: string;
  country: string;
  type: 'hq' | 'regional' | 'datacenter';
  position: { lat: number; lng: number };
  headcount: number;
  workspacesCount: number;
  complianceStandards: string[];
  latencyMs: number;
  leadName: string;
  leadRole: string;
  address: string;
  timezone: string;
}

export interface GoogleDriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  iconLink?: string;
  webViewLink?: string;
  webContentLink?: string;
  parents?: string[];
  starred?: boolean;
  trashed?: boolean;
}

export interface GoogleDriveAbout {
  user?: {
    displayName: string;
    emailAddress: string;
    photoLink?: string;
  };
  storageQuota?: {
    limit?: string;
    usage?: string;
    usageInDrive?: string;
    usageInDriveTrash?: string;
  };
}

export interface GmailHeader {
  name: string;
  value: string;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  snippet: string;
  internalDate: string;
  labelIds: string[];
  from: string;
  fromName: string;
  to: string;
  subject: string;
  date: string;
  isUnread: boolean;
  isStarred: boolean;
}

export interface GmailMessageDetail extends GmailMessageSummary {
  bodyText: string;
  bodyHtml?: string;
  headers: GmailHeader[];
}

export interface GmailLabel {
  id: string;
  name: string;
  type: 'system' | 'user';
  messagesTotal?: number;
  messagesUnread?: number;
}

export interface GmailUserProfile {
  emailAddress: string;
  messagesTotal: number;
  threadsTotal: number;
  historyId: string;
}

export interface Workspace {
  id: string;
  name: string;
  description: string;
  region: string;
  createdAt: string;
  enabledFeatures?: ViewMode[];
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

export type PlantOperationalState = 'NOMINAL' | 'ADVISORY' | 'WARNING' | 'PASSIVE_SCRAM';

export interface EngineeringParameter {
  id: string;
  name: string;
  symbol: string;
  value: number;
  unit: string;
  minAllowed: number;
  maxAllowed: number;
  nominalValue: number;
  regulatoryBasis: string; // e.g. "10 CFR 50 GDC 10 / NUREG-0800 §4.2"
  status: 'IN_SPEC' | 'APPROACHING_MARGIN' | 'EXCEEDED';
  calculationEngine?: 'RELAP5-3D' | 'SAS4A/SASSYS-1' | 'MCNP6' | 'OpenMC' | 'Ansys Fluent';
  calculationId?: string;
}

export interface CalculationReference {
  id: string;
  codeName: 'RELAP5-3D' | 'SAS4A/SASSYS-1' | 'MCNP6' | 'OpenMC' | 'Ansys Fluent';
  runId: string;
  converged: boolean;
  residualTolerance: string;
  qaRecordCode: string;
}

export interface DocumentVersion {
  id: string;
  timestamp: string;
  title: string;
  content: string;
  author: string;
  changeType?: 'auto_save' | 'manual_save' | 'revert' | 'initial';
  summary?: string;
  charCount?: number;
  sha256Hash?: string;
  parentHash?: string;
  verificationNonce?: string;
  qaRecordCode?: string;
  verificationStatus?: VerificationGateStatus;
}

export type VerificationGateStatus = 'DRAFT' | 'PEER_REVIEW' | 'INDEPENDENT_VERIFICATION' | 'NRC_AUDIT_READY' | 'ITAAC_CLOSED';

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
  versions?: DocumentVersion[];
  verificationStatus?: VerificationGateStatus;
  verifiedBy?: string;
  verifiedAt?: string;
  engineeringParameters?: EngineeringParameter[];
  calculationReferences?: CalculationReference[];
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

export interface GoogleFormSummary {
  id: string;
  title: string;
  modifiedTime?: string;
  webViewLink?: string;
  thumbnailLink?: string;
}

export interface GoogleFormQuestionOption {
  value: string;
}

export interface GoogleFormScaleQuestion {
  low: number;
  high: number;
  lowLabel?: string;
  highLabel?: string;
}

export interface GoogleFormChoiceQuestion {
  type: 'RADIO' | 'CHECKBOX' | 'DROP_DOWN';
  options: GoogleFormQuestionOption[];
}

export interface GoogleFormTextQuestion {
  paragraph?: boolean;
}

export interface GoogleFormQuestionDetail {
  questionId: string;
  required?: boolean;
  choiceQuestion?: GoogleFormChoiceQuestion;
  textQuestion?: GoogleFormTextQuestion;
  scaleQuestion?: GoogleFormScaleQuestion;
}

export interface GoogleFormItem {
  itemId: string;
  title: string;
  description?: string;
  questionItem?: {
    question: GoogleFormQuestionDetail;
  };
}

export interface GoogleFormDetail {
  formId: string;
  info: {
    title: string;
    description?: string;
    documentTitle?: string;
  };
  settings?: Record<string, any>;
  items: GoogleFormItem[];
  revisionId?: string;
  responderUri?: string;
}

export interface GoogleFormResponseAnswer {
  questionId: string;
  textAnswers?: {
    answers?: Array<{ value: string }>;
  };
}

export interface GoogleFormSubmission {
  responseId: string;
  createTime: string;
  lastSubmittedTime?: string;
  respondentEmail?: string;
  answers?: Record<string, GoogleFormResponseAnswer>;
}

export type KeepNoteColor = 'DEFAULT' | 'YELLOW' | 'GREEN' | 'TEAL' | 'BLUE' | 'PURPLE' | 'PINK' | 'RED';

export interface GoogleKeepListItem {
  text: {
    text: string;
  };
  checked?: boolean;
}

export interface GoogleKeepBody {
  text?: {
    text: string;
  };
  list?: {
    listItems: GoogleKeepListItem[];
  };
}

export interface GoogleKeepNote {
  name: string; // e.g. "notes/abc123"
  title: string;
  body: GoogleKeepBody;
  createTime?: string;
  updateTime?: string;
  trashTime?: string;
  trashed?: boolean;
  color?: KeepNoteColor;
  isPinned?: boolean;
  workspaceId?: string;
  workspaceName?: string;
  labels?: string[];
}

export interface GoogleMeetSpaceConfig {
  accessType?: 'ACCESS_TYPE_UNSPECIFIED' | 'OPEN' | 'TRUSTED' | 'RESTRICTED';
  entryPointAccess?: 'ENTRY_POINT_ACCESS_UNSPECIFIED' | 'ALL' | 'CREATOR_APP_ONLY';
}

export interface GoogleMeetActiveConference {
  conferenceRecord?: string;
}

export interface GoogleMeetSpace {
  name: string; // "spaces/xyz-abc-def"
  meetingUri: string; // "https://meet.google.com/xyz-abc-def"
  meetingCode: string; // "xyz-abc-def"
  config?: GoogleMeetSpaceConfig;
  activeConference?: GoogleMeetActiveConference;
  topic?: string;
  workspaceName?: string;
  createdTime?: string;
  participantsCount?: number;
}

export interface GoogleMeetConferenceRecord {
  name: string; // "conferenceRecords/abc"
  startTime: string;
  endTime?: string;
  space?: string;
}

export interface GoogleContactName {
  displayName?: string;
  familyName?: string;
  givenName?: string;
}

export interface GoogleContactEmail {
  value: string;
  type?: string;
}

export interface GoogleContactPhone {
  value: string;
  type?: string;
}

export interface GoogleContactOrg {
  name?: string;
  title?: string;
  department?: string;
}

export interface GoogleContactPhoto {
  url?: string;
  default?: boolean;
}

export interface GoogleContact {
  resourceName: string; // e.g. "people/c123456"
  etag?: string;
  names?: GoogleContactName[];
  emailAddresses?: GoogleContactEmail[];
  phoneNumbers?: GoogleContactPhone[];
  organizations?: GoogleContactOrg[];
  photos?: GoogleContactPhoto[];
  workspaceName?: string;
  jobRole?: string;
  starred?: boolean;
}

export type ActivityType = 'document_change' | 'member_join' | 'workflow_trigger' | 'workspace_create';

export interface WorkspaceActivity {
  id: string;
  type: ActivityType;
  title: string;
  description: string;
  timestamp: string;
  workspaceId?: string;
  workspaceName?: string;
  actorName: string;
  actorAvatar?: string;
  severity?: 'info' | 'success' | 'warning';
  targetResource?: string;
}

export interface GoogleClassroomCourse {
  id: string;
  name: string;
  section?: string;
  descriptionHeading?: string;
  description?: string;
  room?: string;
  ownerId?: string;
  creationTime?: string;
  updateTime?: string;
  enrollmentCode?: string;
  courseState?: 'ACTIVE' | 'ARCHIVED' | 'PROVISIONED' | 'DECLINED' | 'SUSPENDED';
  alternateLink?: string;
  teacherGroupEmail?: string;
  courseGroupEmail?: string;
  guardiansEnabled?: boolean;
  calendarId?: string;
  workspaceName?: string;
}

export interface GoogleClassroomCourseWork {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  state?: 'PUBLISHED' | 'DRAFT' | 'DELETED';
  alternateLink?: string;
  creationTime?: string;
  updateTime?: string;
  dueDate?: {
    year: number;
    month: number;
    day: number;
  };
  dueTime?: {
    hours: number;
    minutes: number;
  };
  maxPoints?: number;
  workType?: 'ASSIGNMENT' | 'SHORT_ANSWER_QUESTION' | 'MULTIPLE_CHOICE_QUESTION';
  materials?: Array<{
    driveFile?: { driveFile: { id: string; title: string; alternateLink?: string; thumbnailUrl?: string } };
    link?: { url: string; title?: string };
    youtubeVideo?: { id: string; title?: string; alternateLink?: string };
    form?: { formUrl: string; title?: string; responseUrl?: string };
  }>;
}

export interface GoogleClassroomAnnouncement {
  id: string;
  courseId: string;
  text: string;
  state?: 'PUBLISHED' | 'DRAFT' | 'DELETED';
  alternateLink?: string;
  creationTime?: string;
  updateTime?: string;
  creatorUserId?: string;
}

export interface GoogleClassroomUserProfile {
  id: string;
  name: {
    givenName?: string;
    familyName?: string;
    fullName: string;
  };
  emailAddress: string;
  photoUrl?: string;
}

export interface GoogleClassroomTeacher {
  courseId: string;
  userId: string;
  profile?: GoogleClassroomUserProfile;
}

export interface GoogleClassroomStudent {
  courseId: string;
  userId: string;
  profile?: GoogleClassroomUserProfile;
}

export type TemplateCategory =
  | 'Strategy & Proposals'
  | 'Technical Specs'
  | 'Operations & Runbooks'
  | 'Compliance & Safety'
  | 'Agile & Meetings';

export interface WorkspaceTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  description: string;
  tags: string[];
  estimatedReadTime: string;
  defaultFolderId: string;
  defaultTitle: string;
  content: string;
  sectionsCount: number;
}

export interface TemplateFolderDef {
  id: string;
  name: string;
  color?: string;
  subfolders?: { id: string; name: string }[];
}

export interface TemplateDocumentDef {
  id: string;
  title: string;
  folderId?: string;
  content: string;
  tags: string[];
}

export interface WorkspaceStructureTemplate {
  id: string;
  name: string;
  description: string;
  isCustom?: boolean;
  folders: TemplateFolderDef[];
  documents: TemplateDocumentDef[];
}

export type SROOverrideAction =
  | 'OVERRIDE_ENGAGED'
  | 'OVERRIDE_DEACTIVATED'
  | 'PARAM_SAFETY_BYPASS'
  | 'SCRAM_MANUAL_TRIP';

export interface SROQuickNote {
  id: string;
  timestamp: string;
  authorName: string;
  badgeId: string;
  noteText: string;
  referenceTag?: string; // e.g. "NRC Notice 2026-04", "Shift Turnover", "Physics Observation", "Work Order Ref"
}

export interface SROOverrideEvent {
  id: string;
  timestamp: string;
  badgeId: string;
  operatorName: string;
  plantState: PlantOperationalState;
  previousPlantState?: PlantOperationalState;
  stateTransition?: string;
  action: SROOverrideAction;
  justification: string;
  sha256Hash: string;
  workspaceName: string;
  complianceStatus: 'AUDIT_VERIFIED' | 'PENDING_NRC_REVIEW' | 'SUPERVISOR_SEALED';
  workOrderRef?: string;
  durationMinutes?: number;
  quickNotes?: SROQuickNote[];
}

export interface SROAlertNotification {
  id: string;
  event: SROOverrideEvent;
  receivedAt: string;
  acknowledged: boolean;
  isRemoteUser: boolean;
}

export interface PlantStateHistoryRecord {
  id: string;
  timestamp: string;
  endTimestamp?: string;
  fromState: PlantOperationalState;
  toState: PlantOperationalState;
  triggerReason: string;
  durationMinutes: number;
  associatedOverrideId?: string;
  coreThermalGradientC?: number;
  neutronFluxPercent?: number;
  primaryCoolantTempC?: number;
  passiveSafetyTriggered?: boolean;
}


