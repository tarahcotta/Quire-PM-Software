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
import { Workspace, DocumentItem, CalendarEvent, WorkflowRule, WorkspaceActivity } from '../types';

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

