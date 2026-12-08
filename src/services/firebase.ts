/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  collection,
  onSnapshot,
  setDoc,
  deleteDoc,
  getDocs,
  enableIndexedDbPersistence,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { Workspace, DocumentItem, CalendarEvent, WorkflowRule, WorkspaceActivity, SROOverrideEvent, SROQuickNote } from '../types';

// Initialize singleton app
export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// CRITICAL: Must use firestoreDatabaseId from configuration
export const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId);
export const auth = getAuth(app);

// Enable offline IndexedDb persistence so users can view and edit document structures offline
export let isIndexedDbPersistenceActive = false;

if (typeof window !== 'undefined') {
  enableIndexedDbPersistence(db)
    .then(() => {
      isIndexedDbPersistenceActive = true;
      console.log('Firestore IndexedDB persistence enabled: Offline view and edit support active.');
    })
    .catch((err) => {
      if (err.code === 'failed-precondition') {
        // Multiple tabs open, persistence can only be enabled in one tab at a time.
        console.warn('Firestore IndexedDB persistence notice: Multiple tabs open. Active in primary tab.');
      } else if (err.code === 'unimplemented') {
        // Browser lacks IndexedDB support
        console.warn('Firestore IndexedDB persistence not supported in this browser environment.');
      } else {
        console.warn('Firestore IndexedDB persistence error:', err);
      }
    });
}

// Operation types for mandatory error reporting
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Test connection on boot
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    console.log('Firestore connection verified successfully.');
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore offline or unreachable, please check Firebase network status.');
    }
    return false;
  }
}

// Run test connection silently on load
testConnection().catch(() => {});

// Firestore persistence functions with proper error handling

// 1. Workspaces
export function subscribeWorkspaces(
  onUpdate: (workspaces: Workspace[]) => void,
  onError?: (error: Error) => void
): () => void {
  const colPath = 'workspaces';
  return onSnapshot(
    collection(db, colPath),
    (snapshot) => {
      if (!snapshot.empty) {
        const list: Workspace[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as Workspace);
        });
        onUpdate(list);
      }
    },
    (error) => {
      onError?.(error as Error);
      handleFirestoreError(error, OperationType.GET, colPath);
    }
  );
}

export async function saveWorkspaceToFirestore(ws: Workspace): Promise<void> {
  const path = `workspaces/${ws.id}`;
  try {
    await setDoc(doc(db, 'workspaces', ws.id), ws);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// 2. Documents
export function subscribeDocuments(
  onUpdate: (docs: DocumentItem[]) => void,
  onError?: (error: Error) => void
): () => void {
  const colPath = 'documents';
  return onSnapshot(
    collection(db, colPath),
    (snapshot) => {
      if (!snapshot.empty) {
        const list: DocumentItem[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as DocumentItem);
        });
        onUpdate(list);
      }
    },
    (error) => {
      onError?.(error as Error);
      handleFirestoreError(error, OperationType.GET, colPath);
    }
  );
}

export async function saveDocumentToFirestore(docItem: DocumentItem): Promise<void> {
  const path = `documents/${docItem.id}`;
  try {
    await setDoc(doc(db, 'documents', docItem.id), docItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteDocumentFromFirestore(id: string): Promise<void> {
  const path = `documents/${id}`;
  try {
    await deleteDoc(doc(db, 'documents', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// 3. Calendar Events
export function subscribeCalendarEvents(
  onUpdate: (events: CalendarEvent[]) => void,
  onError?: (error: Error) => void
): () => void {
  const colPath = 'events';
  return onSnapshot(
    collection(db, colPath),
    (snapshot) => {
      if (!snapshot.empty) {
        const list: CalendarEvent[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as CalendarEvent);
        });
        onUpdate(list);
      }
    },
    (error) => {
      onError?.(error as Error);
      handleFirestoreError(error, OperationType.GET, colPath);
    }
  );
}

export async function saveCalendarEventToFirestore(event: CalendarEvent): Promise<void> {
  const path = `events/${event.id}`;
  try {
    await setDoc(doc(db, 'events', event.id), event);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCalendarEventFromFirestore(id: string): Promise<void> {
  const path = `events/${id}`;
  try {
    await deleteDoc(doc(db, 'events', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// 4. Real-time Workspace Activity Log
export const INITIAL_ACTIVITIES: WorkspaceActivity[] = [
  {
    id: 'act-1',
    type: 'document_change',
    title: 'Updated SOC2 Encryption Standard',
    description: 'Modified section 4.2 in Security Whitepaper',
    timestamp: new Date(Date.now() - 3 * 60 * 1000).toISOString(),
    workspaceName: 'Global Cloud Architecture',
    actorName: 'Sarah Jenkins',
    severity: 'info',
  },
  {
    id: 'act-2',
    type: 'member_join',
    title: 'Elena Rostova joined the workspace',
    description: 'Assigned role: Lead Security & Compliance Auditor',
    timestamp: new Date(Date.now() - 14 * 60 * 1000).toISOString(),
    workspaceName: 'Core Platform Engineering',
    actorName: 'Elena Rostova',
    severity: 'success',
  },
  {
    id: 'act-3',
    type: 'workflow_trigger',
    title: 'Hourly Multi-Region Replication triggered',
    description: 'Auto-sync between us-west1 and europe-west1 completed in 420ms',
    timestamp: new Date(Date.now() - 28 * 60 * 1000).toISOString(),
    workspaceName: 'European Operations Hub',
    actorName: 'Automation Engine',
    severity: 'info',
  },
  {
    id: 'act-4',
    type: 'document_change',
    title: 'Created Database Disaster Recovery Plan',
    description: 'New document added to Infrastructure Runbooks folder',
    timestamp: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    workspaceName: 'Global Cloud Architecture',
    actorName: 'Alex Chen',
    severity: 'info',
  },
  {
    id: 'act-5',
    type: 'workflow_trigger',
    title: 'Compliance Alert Webhook executed',
    description: 'Security audit checklist synced to Google Sheets log',
    timestamp: new Date(Date.now() - 72 * 60 * 1000).toISOString(),
    workspaceName: 'Executive Operations',
    actorName: 'Nexus Automator',
    severity: 'warning',
  },
];

export function subscribeActivities(
  onUpdate: (activities: WorkspaceActivity[]) => void,
  onError?: (error: Error) => void
): () => void {
  const colPath = 'activities';
  return onSnapshot(
    collection(db, colPath),
    (snapshot) => {
      if (!snapshot.empty) {
        const list: WorkspaceActivity[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as WorkspaceActivity);
        });
        list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        onUpdate(list);
      } else {
        INITIAL_ACTIVITIES.forEach((act) => {
          setDoc(doc(db, colPath, act.id), act).catch(() => {});
        });
        onUpdate(INITIAL_ACTIVITIES);
      }
    },
    (error) => {
      onError?.(error as Error);
      handleFirestoreError(error, OperationType.GET, colPath);
    }
  );
}

export async function logWorkspaceActivity(
  act: Omit<WorkspaceActivity, 'id' | 'timestamp'> & { id?: string; timestamp?: string }
): Promise<void> {
  const id = act.id || `act-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const activityItem: WorkspaceActivity = {
    ...act,
    id,
    timestamp: act.timestamp || new Date().toISOString(),
  };
  const path = `activities/${id}`;
  try {
    await setDoc(doc(db, 'activities', id), activityItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// 7. SRO Override Activity Log (10 CFR 50 Appendix B Immutable Audit Trail)
export const INITIAL_SRO_OVERRIDES: SROOverrideEvent[] = [
  {
    id: 'sro-ovr-101',
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    badgeId: 'SRO-8842',
    operatorName: 'Alex Vance (Lead SRO)',
    plantState: 'WARNING',
    previousPlantState: 'NOMINAL',
    stateTransition: 'NOMINAL ➔ WARNING',
    action: 'OVERRIDE_ENGAGED',
    justification: 'Radial heat-pipe temperature variance exceeded 12°C in Sector B. Authorized bypass to access auxiliary decay heat conduction runbooks and calibrate secondary cooling trim louvers.',
    sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    workspaceName: 'Aurora-01 Commercial Powerhouse',
    complianceStatus: 'AUDIT_VERIFIED',
    workOrderRef: 'WO-2026-NUC-0891',
    durationMinutes: 48,
    quickNotes: [
      {
        id: 'qn-101',
        timestamp: new Date(Date.now() - 95 * 60 * 1000).toISOString(),
        authorName: 'Alex Vance (Lead SRO)',
        badgeId: 'SRO-8842',
        noteText: 'Ultrasonic flowmeter cross-checked against TC-204B thermowell. Flow delta verified within allowable 1.2% margin. Sector B louvers calibrated.',
        referenceTag: 'Physics Observation',
      },
      {
        id: 'qn-102',
        timestamp: new Date(Date.now() - 80 * 60 * 1000).toISOString(),
        authorName: 'Elena Rostova (Senior Safety Auditor)',
        badgeId: 'SRO-4209',
        noteText: 'Completed 10 CFR 50.59 audit screening. Confirmed passive safety boundary was preserved during bypass window.',
        referenceTag: '10 CFR 50.59 Audit',
      },
    ],
  },
  {
    id: 'sro-ovr-102',
    timestamp: new Date(Date.now() - 72 * 60 * 1000).toISOString(),
    badgeId: 'SRO-8842',
    operatorName: 'Alex Vance (Lead SRO)',
    plantState: 'NOMINAL',
    previousPlantState: 'WARNING',
    stateTransition: 'WARNING ➔ NOMINAL',
    action: 'OVERRIDE_DEACTIVATED',
    justification: 'Heat-pipe Sector B thermal equilibrium restored to nominal 652°C. Trim louvers confirmed steady-state. Focus lock re-engaged.',
    sha256Hash: '7f83b1657ff1fc53b92dc18148a1d65dfc2d4b1fa3d677284addd200126d9069',
    workspaceName: 'Aurora-01 Commercial Powerhouse',
    complianceStatus: 'SUPERVISOR_SEALED',
    workOrderRef: 'WO-2026-NUC-0891',
    durationMinutes: 0,
    quickNotes: [
      {
        id: 'qn-103',
        timestamp: new Date(Date.now() - 65 * 60 * 1000).toISOString(),
        authorName: 'Alex Vance (Lead SRO)',
        badgeId: 'SRO-8842',
        noteText: 'Handed off shift with nominal lock active. PPA contract delivery stable at 100 MW to Helios datacenter.',
        referenceTag: 'Shift Turnover',
      },
    ],
  },
  {
    id: 'sro-ovr-103',
    timestamp: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(),
    badgeId: 'SRO-4209',
    operatorName: 'Elena Rostova (Senior Safety Auditor)',
    plantState: 'ADVISORY',
    previousPlantState: 'NOMINAL',
    stateTransition: 'NOMINAL ➔ ADVISORY',
    action: 'OVERRIDE_ENGAGED',
    justification: 'Routine Balance-of-Plant turbine synchronization check. Bypassed document restrictions to verify 100 MW PPA interconnection telemetry with Helios AI Compute switchyard.',
    sha256Hash: 'cb230751b94e22c544d93ee4deea62125f17d7e35b71db414ef7ee1a9665bc75',
    workspaceName: 'Core Platform Engineering',
    complianceStatus: 'AUDIT_VERIFIED',
    workOrderRef: 'WO-2026-PPA-4412',
    durationMinutes: 35,
  },
  {
    id: 'sro-ovr-104',
    timestamp: new Date(Date.now() - 74 * 60 * 60 * 1000).toISOString(),
    badgeId: 'SRO-3118',
    operatorName: 'Marcus Sterling (Operations Manager)',
    plantState: 'PASSIVE_SCRAM',
    previousPlantState: 'WARNING',
    stateTransition: 'WARNING ➔ PASSIVE_SCRAM',
    action: 'OVERRIDE_ENGAGED',
    justification: 'Quarterly NUREG-0700 automated shutdown simulation drill. Bypassed UI restriction to verify natural convection air-cooling damper release and inspect Doppler reactivity curves.',
    sha256Hash: '38b4d82eb7d8c471d4ddb51f044bb77576a9117cf4876b3cf35a907293a38ca8',
    workspaceName: 'European Operations Hub',
    complianceStatus: 'SUPERVISOR_SEALED',
    workOrderRef: 'DRILL-Q4-SIM-09',
    durationMinutes: 62,
    quickNotes: [
      {
        id: 'qn-104',
        timestamp: new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString(),
        authorName: 'Marcus Sterling (Operations Manager)',
        badgeId: 'SRO-3118',
        noteText: 'Doppler negative reactivity coefficient validated at -3.4 pcm/°C against NRC approved benchmark.',
        referenceTag: 'NRC Notice 2026-04',
      },
    ],
  },
  {
    id: 'sro-ovr-105',
    timestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    badgeId: 'SRO-4209',
    operatorName: 'Elena Rostova (Senior Safety Auditor)',
    plantState: 'WARNING',
    previousPlantState: 'ADVISORY',
    stateTransition: 'ADVISORY ➔ WARNING',
    action: 'OVERRIDE_ENGAGED',
    justification: 'Secondary sodium loop flow transient during off-peak PPA ramp down. Authorized diagnostic override to evaluate heat pipe ultrasonic flowmeters.',
    sha256Hash: '9a13b0c8410f92271df29609a391ec2df894efb9a6742a781b092147ffcd3681',
    workspaceName: 'Core Platform Engineering',
    complianceStatus: 'AUDIT_VERIFIED',
    workOrderRef: 'WO-2026-NUC-0744',
    durationMinutes: 50,
  },
  {
    id: 'sro-ovr-106',
    timestamp: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    badgeId: 'SRO-8842',
    operatorName: 'Alex Vance (Lead SRO)',
    plantState: 'NOMINAL',
    previousPlantState: 'PASSIVE_SCRAM',
    stateTransition: 'PASSIVE_SCRAM ➔ NOMINAL',
    action: 'OVERRIDE_DEACTIVATED',
    justification: 'Post-inspection core restart authorization following scheduled maintenance scram. Neutron flux profile verified symmetric across all sodium heat pipes.',
    sha256Hash: '42b9c31fa78120e8b15a6b0c2a8190fe37b124ac89e02319fca9104b2091c784',
    workspaceName: 'Aurora-01 Commercial Powerhouse',
    complianceStatus: 'SUPERVISOR_SEALED',
    workOrderRef: 'WO-2026-RESTART-002',
    durationMinutes: 0,
  },
  {
    id: 'sro-ovr-107',
    timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    badgeId: 'SRO-4209',
    operatorName: 'Elena Rostova (Senior Safety Auditor)',
    plantState: 'ADVISORY',
    previousPlantState: 'NOMINAL',
    stateTransition: 'NOMINAL ➔ ADVISORY',
    action: 'PARAM_SAFETY_BYPASS',
    justification: 'Balance-of-Plant turbine generator frequency calibration with regional transmission operator (RTO) grid code standard.',
    sha256Hash: '5e82b17a109ecf8876a30141b712399214b6791e84efb9a6742a781b092147fd',
    workspaceName: 'Aurora-01 Commercial Powerhouse',
    complianceStatus: 'AUDIT_VERIFIED',
    workOrderRef: 'WO-2026-GRID-512',
    durationMinutes: 40,
  },
  {
    id: 'sro-ovr-108',
    timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000 + 4 * 3600 * 1000).toISOString(),
    badgeId: 'SRO-8842',
    operatorName: 'Alex Vance (Lead SRO)',
    plantState: 'WARNING',
    previousPlantState: 'ADVISORY',
    stateTransition: 'ADVISORY ➔ WARNING',
    action: 'OVERRIDE_ENGAGED',
    justification: 'Intermediate heat exchanger delta-T threshold testing under simulated peak load conditions for AI cluster baseload delivery.',
    sha256Hash: '8a12c41890feb72a9117cf4876b3cf35a907293a38ca8e3b0c44298fc1c149af',
    workspaceName: 'Core Platform Engineering',
    complianceStatus: 'AUDIT_VERIFIED',
    workOrderRef: 'WO-2026-HX-9901',
    durationMinutes: 55,
  },
  {
    id: 'sro-ovr-109',
    timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000 + 5 * 3600 * 1000).toISOString(),
    badgeId: 'SRO-8842',
    operatorName: 'Alex Vance (Lead SRO)',
    plantState: 'NOMINAL',
    previousPlantState: 'WARNING',
    stateTransition: 'WARNING ➔ NOMINAL',
    action: 'OVERRIDE_DEACTIVATED',
    justification: 'Delta-T testing concluded within safe margins. Thermal dissipation confirmed stable at 650°C. Standard safety lock re-engaged.',
    sha256Hash: 'b45c9284109ecf8876a30141b712399214b6791e84efb9a6742a781b092147cc',
    workspaceName: 'Core Platform Engineering',
    complianceStatus: 'SUPERVISOR_SEALED',
    workOrderRef: 'WO-2026-HX-9901',
    durationMinutes: 0,
  },
  {
    id: 'sro-ovr-110',
    timestamp: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    badgeId: 'SRO-3118',
    operatorName: 'Marcus Sterling (Operations Manager)',
    plantState: 'PASSIVE_SCRAM',
    previousPlantState: 'NOMINAL',
    stateTransition: 'NOMINAL ➔ PASSIVE_SCRAM',
    action: 'SCRAM_MANUAL_TRIP',
    justification: 'Pre-scheduled NRC annual operator licensing exam scenario: simulated seismically induced loss of off-site power (LOOP) and verification of passive gravity reflector drop.',
    sha256Hash: 'cf90a12e84efb9a6742a781b092147fd5e82b17a109ecf8876a30141b7123992',
    workspaceName: 'Aurora-01 Commercial Powerhouse',
    complianceStatus: 'SUPERVISOR_SEALED',
    workOrderRef: 'EXAM-NRC-2026-03',
    durationMinutes: 75,
  },
  {
    id: 'sro-ovr-111',
    timestamp: new Date(Date.now() - 9 * 24 * 60 * 60 * 1000).toISOString(),
    badgeId: 'SRO-8842',
    operatorName: 'Alex Vance (Lead SRO)',
    plantState: 'WARNING',
    previousPlantState: 'NOMINAL',
    stateTransition: 'NOMINAL ➔ WARNING',
    action: 'OVERRIDE_ENGAGED',
    justification: 'Electromagnetic sodium flow sensor drift calibration in coolant loop Alpha. Manual verification of redundant channel measurements.',
    sha256Hash: '72a9117cf4876b3cf35a907293a38ca8e3b0c44298fc1c149afbf4c8996fb924',
    workspaceName: 'Aurora-01 Commercial Powerhouse',
    complianceStatus: 'AUDIT_VERIFIED',
    workOrderRef: 'WO-2026-SENS-102',
    durationMinutes: 30,
  },
  {
    id: 'sro-ovr-112',
    timestamp: new Date(Date.now() - 9 * 24 * 60 * 60 * 1000 + 40 * 60 * 1000).toISOString(),
    badgeId: 'SRO-8842',
    operatorName: 'Alex Vance (Lead SRO)',
    plantState: 'NOMINAL',
    previousPlantState: 'WARNING',
    stateTransition: 'WARNING ➔ NOMINAL',
    action: 'OVERRIDE_DEACTIVATED',
    justification: 'Sensor drift corrected via secondary calibration curve. Dual redundancy restored. Lock re-engaged.',
    sha256Hash: '93a38ca8e3b0c44298fc1c149afbf4c8996fb92472a9117cf4876b3cf35a9072',
    workspaceName: 'Aurora-01 Commercial Powerhouse',
    complianceStatus: 'SUPERVISOR_SEALED',
    workOrderRef: 'WO-2026-SENS-102',
    durationMinutes: 0,
  },
];

export function subscribeSROOverrides(
  onUpdate: (events: SROOverrideEvent[]) => void,
  onError?: (error: Error) => void
): () => void {
  const colPath = 'sro_overrides';
  return onSnapshot(
    collection(db, colPath),
    (snapshot) => {
      if (!snapshot.empty) {
        const list: SROOverrideEvent[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as SROOverrideEvent);
        });
        list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        onUpdate(list);
      } else {
        INITIAL_SRO_OVERRIDES.forEach((ev) => {
          setDoc(doc(db, colPath, ev.id), ev).catch(() => {});
        });
        onUpdate(INITIAL_SRO_OVERRIDES);
      }
    },
    (error) => {
      onError?.(error as Error);
      handleFirestoreError(error, OperationType.GET, colPath);
    }
  );
}

export async function logSROOverride(
  ev: Omit<SROOverrideEvent, 'id'> & { id?: string }
): Promise<void> {
  const id = ev.id || `sro-ovr-${Date.now()}`;
  const record: SROOverrideEvent = {
    ...ev,
    id,
  };
  const path = `sro_overrides/${id}`;
  try {
    await setDoc(doc(db, 'sro_overrides', id), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addQuickNoteToSROOverride(
  eventId: string,
  quickNotes: SROQuickNote[]
): Promise<void> {
  const path = `sro_overrides/${eventId}`;
  try {
    await setDoc(doc(db, 'sro_overrides', eventId), { quickNotes }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}


