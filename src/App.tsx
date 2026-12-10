/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { ViewMode, FolderItem, DocumentItem, CalendarEvent, WorkflowRule, RoleDefinition, AutomationLog, TeamMember, Workspace, WorkspaceBridge, WorkspaceActivity, PlantOperationalState, SROOverrideEvent, SROAlertNotification, PlantStateHistoryRecord, SROQuickNote } from './types';
import { Octagon, Lock, Unlock, ShieldAlert, CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { CURRENT_USER, INITIAL_FOLDERS, INITIAL_DOCUMENTS, INITIAL_CALENDAR_EVENTS, INITIAL_WORKFLOWS, INITIAL_ROLES, INITIAL_LOGS, INITIAL_TEAM_MEMBERS, INITIAL_WORKSPACES, INITIAL_BRIDGES } from './mockData';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { CommandPalette } from './components/CommandPalette';
import { WorkspaceView } from './components/WorkspaceView';
import { CalendarView } from './components/CalendarView';
import { WorkflowsView } from './components/WorkflowsView';
import { RBACView } from './components/RBACView';
import { TeamHierarchyView } from './components/TeamHierarchyView';
import { WorkspaceBridgeView } from './components/WorkspaceBridgeView';
import { DashboardView } from './components/DashboardView';
import { SettingsView } from './components/SettingsView';
import { SROActivityLogView } from './components/SROActivityLogView';
import { SROSystemAlertAnnunciator } from './components/SROSystemAlertAnnunciator';
import { SROCertificateModal } from './components/SROCertificateModal';
import { AICoPilotModal } from './components/AICoPilotModal';
import { GmailView } from './components/GmailView';
import { GoogleDriveView } from './components/GoogleDriveView';
import { GlobalOfficeMapView } from './components/GlobalOfficeMapView';
import { GoogleSheetsView } from './components/GoogleSheetsView';
import { GoogleDocsView } from './components/GoogleDocsView';
import { GoogleSlidesView } from './components/GoogleSlidesView';
import { GoogleTasksView } from './components/GoogleTasksView';
import { GoogleChatView } from './components/GoogleChatView';
import { GoogleFormsView } from './components/GoogleFormsView';
import { GoogleKeepView } from './components/GoogleKeepView';
import { GoogleMeetView } from './components/GoogleMeetView';
import { GoogleContactsView } from './components/GoogleContactsView';
import { GoogleClassroomView } from './components/GoogleClassroomView';
import { WorkspaceFeaturesModal } from './components/WorkspaceFeaturesModal';
import {
  CreateWorkspaceModal,
  WORKSPACE_NAME_REGEX,
  WORKSPACE_NAME_PATTERN,
  validateWorkspaceName,
} from './components/CreateWorkspaceModal';
import {
  subscribeWorkspaces,
  saveWorkspaceToFirestore,
  subscribeDocuments,
  saveDocumentToFirestore,
  subscribeCalendarEvents,
  saveCalendarEventToFirestore,
  subscribeActivities,
  logWorkspaceActivity,
  INITIAL_ACTIVITIES,
  subscribeSROOverrides,
  logSROOverride,
  addQuickNoteToSROOverride,
  INITIAL_SRO_OVERRIDES,
} from './services/firebase';
import { INITIAL_PLANT_STATE_HISTORY } from './data/plantStateHistory';
import { computeSha256 } from './lib/cryptoUtils';
import { useViewRoute } from './lib/viewRoute';

export { WORKSPACE_NAME_REGEX, WORKSPACE_NAME_PATTERN, validateWorkspaceName };

export default function App() {
  // Current view is mirrored in the URL hash (refresh, Back/Forward, deep links, tab title).
  const [currentView, setCurrentView] = useViewRoute();
  const [darkMode, setDarkMode] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [calendarOpenAddModal, setCalendarOpenAddModal] = useState(false);
  const [aiCoPilotOpen, setAICoPilotOpen] = useState(false);
  const [createWorkspaceModalOpen, setCreateWorkspaceModalOpen] = useState(false);
  const [workspaceFeaturesModalOpen, setWorkspaceFeaturesModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Google Maps Quota Defense State
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => {
      setQuotaExceeded(true);
    };
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  // App State - Quire is the software platform; workspaces represent operational facilities / engineering domains
  const sanitizeWorkspaceName = (ws: Workspace): Workspace => {
    if (ws.name === 'Quire Enterprise Platform' || ws.name === 'NexusPM Enterprise Platform' || ws.name === 'Quire') {
      return { ...ws, name: 'Core Platform Engineering' };
    }
    return ws;
  };

  const [workspaces, setWorkspaces] = useState<Workspace[]>(() => INITIAL_WORKSPACES.map(sanitizeWorkspaceName));
  const [activeWorkspace, setActiveWorkspace] = useState<Workspace>(() => sanitizeWorkspaceName(INITIAL_WORKSPACES[0]));
  const [bridges, setBridges] = useState<WorkspaceBridge[]>(INITIAL_BRIDGES);
  const [folders, setFolders] = useState<FolderItem[]>(INITIAL_FOLDERS);
  const [documents, setDocuments] = useState<DocumentItem[]>(INITIAL_DOCUMENTS);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(INITIAL_TEAM_MEMBERS);
  const [events, setEvents] = useState<CalendarEvent[]>(INITIAL_CALENDAR_EVENTS);
  const [workflows, setWorkflows] = useState<WorkflowRule[]>(INITIAL_WORKFLOWS);
  const [roles, setRoles] = useState<RoleDefinition[]>(INITIAL_ROLES);
  const [logs, setLogs] = useState<AutomationLog[]>(INITIAL_LOGS);
  const [activities, setActivities] = useState<WorkspaceActivity[]>(INITIAL_ACTIVITIES);
  const [selectedDocId, setSelectedDocId] = useState<string | null>('doc_1');

  // Fast-Fission Plant Operational State & NUREG-0700 Supervisory Focus State
  const [plantState, setPlantState] = useState<PlantOperationalState>('NOMINAL');
  const [sroOverrideActive, setSroOverrideActive] = useState<boolean>(false);
  const [sroOverrideModalOpen, setSroOverrideModalOpen] = useState<boolean>(false);
  const [sroBadgeId, setSroBadgeId] = useState<string>('SRO-8842');
  const [sroJustification, setSroJustification] = useState<string>('');
  const [dashboardTab, setDashboardTab] = useState<'overview' | 'fission_ops'>('overview');
  const [sroOverrides, setSroOverrides] = useState<SROOverrideEvent[]>(INITIAL_SRO_OVERRIDES);
  const [plantStateHistory, setPlantStateHistory] = useState<PlantStateHistoryRecord[]>(INITIAL_PLANT_STATE_HISTORY);
  const [sroNotifications, setSroNotifications] = useState<SROAlertNotification[]>([]);
  const [inspectingSROEvent, setInspectingSROEvent] = useState<SROOverrideEvent | null>(null);
  const initialSyncCompleteRef = useRef<boolean>(false);
  const knownOverrideIdsRef = useRef<Set<string>>(new Set(INITIAL_SRO_OVERRIDES.map((e) => e.id)));

  const handleJumpToReactorConsole = () => {
    setCurrentView('dashboard');
    setDashboardTab('fission_ops');
  };

  const handleCommitSROOverride = async () => {
    setSroOverrideActive(true);
    setSroOverrideModalOpen(false);
    const effectiveBadge = sroBadgeId.trim() || 'SRO-8842';
    const effectiveJustification = sroJustification.trim() || 'Emergency procedure execution and auxiliary calculations review.';
    const nowIso = new Date().toISOString();
    const hash = await computeSha256(
      `SRO_OVERRIDE_ENGAGED|BADGE:${effectiveBadge}|PLANT:${plantState}|TIME:${nowIso}|JUSTIFICATION:${effectiveJustification}`
    );

    const newEvent: SROOverrideEvent = {
      id: `sro-ovr-${Date.now()}`,
      timestamp: nowIso,
      badgeId: effectiveBadge,
      operatorName: `${CURRENT_USER.name} (SRO)`,
      plantState,
      previousPlantState: 'NOMINAL',
      stateTransition: `NOMINAL ➔ ${plantState}`,
      action: 'OVERRIDE_ENGAGED',
      justification: effectiveJustification,
      sha256Hash: hash,
      workspaceName: activeWorkspace.name,
      complianceStatus: 'AUDIT_VERIFIED',
      workOrderRef: `WO-${new Date().getFullYear()}-OPS-${Math.floor(1000 + Math.random() * 9000)}`,
      durationMinutes: 45,
    };

    setSroOverrides((prev) => [newEvent, ...prev]);
    knownOverrideIdsRef.current.add(newEvent.id);
    logSROOverride(newEvent).catch((err) => console.warn('Could not save SRO override to Firestore:', err));

    const stateRecord: PlantStateHistoryRecord = {
      id: `psh-${Date.now()}`,
      timestamp: nowIso,
      fromState: 'NOMINAL',
      toState: plantState,
      triggerReason: `Supervisory override authorized by ${effectiveBadge}. Justification: ${effectiveJustification}`,
      durationMinutes: 45,
      associatedOverrideId: newEvent.id,
      coreThermalGradientC: plantState === 'WARNING' ? 12.8 : plantState === 'PASSIVE_SCRAM' ? 18.2 : 4.5,
      neutronFluxPercent: plantState === 'PASSIVE_SCRAM' ? 0.1 : 100.0,
      primaryCoolantTempC: plantState === 'WARNING' ? 664 : plantState === 'PASSIVE_SCRAM' ? 580 : 652,
      passiveSafetyTriggered: plantState === 'PASSIVE_SCRAM',
    };
    setPlantStateHistory((prev) => [stateRecord, ...prev]);

    logWorkspaceActivity({
      type: 'workflow_trigger',
      title: `SRO Supervisory Override Engaged`,
      description: `Badge ${effectiveBadge} authorized workspace bypass during ${plantState} transient. Justification: ${effectiveJustification}`,
      workspaceName: activeWorkspace.name,
      actorName: `${CURRENT_USER.name} (${effectiveBadge})`,
      severity: 'warning',
    }).catch(() => {});
  };

  const handleDeactivateSROOverride = async () => {
    setSroOverrideActive(false);
    const effectiveBadge = sroBadgeId.trim() || 'SRO-8842';
    const nowIso = new Date().toISOString();
    const hash = await computeSha256(
      `SRO_OVERRIDE_DEACTIVATED|BADGE:${effectiveBadge}|PLANT:${plantState}|TIME:${nowIso}|REASON:Restored nominal safety focus lock`
    );

    const deactEvent: SROOverrideEvent = {
      id: `sro-ovr-${Date.now()}`,
      timestamp: nowIso,
      badgeId: effectiveBadge,
      operatorName: `${CURRENT_USER.name} (SRO)`,
      plantState: 'NOMINAL',
      previousPlantState: plantState,
      stateTransition: `${plantState} ➔ NOMINAL`,
      action: 'OVERRIDE_DEACTIVATED',
      justification: `Core equilibrium verified. Safety focus lock restored by ${CURRENT_USER.name}. Nominal workspace access rules re-engaged.`,
      sha256Hash: hash,
      workspaceName: activeWorkspace.name,
      complianceStatus: 'SUPERVISOR_SEALED',
      workOrderRef: `WO-${new Date().getFullYear()}-OPS-RESTORE`,
      durationMinutes: 0,
    };

    setSroOverrides((prev) => [deactEvent, ...prev]);
    knownOverrideIdsRef.current.add(deactEvent.id);
    logSROOverride(deactEvent).catch(() => {});

    const restoreRecord: PlantStateHistoryRecord = {
      id: `psh-restore-${Date.now()}`,
      timestamp: nowIso,
      fromState: plantState,
      toState: 'NOMINAL',
      triggerReason: `Core equilibrium verified. Safety focus lock restored by ${CURRENT_USER.name}. Nominal workspace access rules re-engaged.`,
      durationMinutes: 0,
      associatedOverrideId: deactEvent.id,
      coreThermalGradientC: 3.1,
      neutronFluxPercent: 100.0,
      primaryCoolantTempC: 652,
      passiveSafetyTriggered: false,
    };
    setPlantStateHistory((prev) => [restoreRecord, ...prev]);

    logWorkspaceActivity({
      type: 'workflow_trigger',
      title: `SRO Supervisory Focus Lock Restored`,
      description: `Safety focus lock re-engaged by ${CURRENT_USER.name}. Standard workspace rules active.`,
      workspaceName: activeWorkspace.name,
      actorName: CURRENT_USER.name,
      severity: 'info',
    }).catch(() => {});
  };

  const handleAcknowledgeNotification = (id: string) => {
    setSroNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, acknowledged: true } : n))
    );
  };

  const handleAcknowledgeAllNotifications = () => {
    setSroNotifications((prev) => prev.map((n) => ({ ...n, acknowledged: true })));
  };

  const handleSimulateRemoteOverride = async (action: 'OVERRIDE_ENGAGED' | 'OVERRIDE_DEACTIVATED') => {
    const remoteOperators = [
      { name: 'Elena Rostova (Senior Safety Auditor)', badge: 'SRO-4209' },
      { name: 'Marcus Sterling (Operations Manager)', badge: 'SRO-3118' },
      { name: 'Devon Ward (Auxiliary Shift Supervisor)', badge: 'SRO-1940' },
    ];
    const op = remoteOperators[Math.floor(Math.random() * remoteOperators.length)];
    const nowIso = new Date().toISOString();
    const targetState: PlantOperationalState = action === 'OVERRIDE_ENGAGED' ? 'WARNING' : 'NOMINAL';
    const transitionStr = action === 'OVERRIDE_ENGAGED' ? 'NOMINAL ➔ WARNING' : 'WARNING ➔ NOMINAL';

    const justification =
      action === 'OVERRIDE_ENGAGED'
        ? `Station Alpha remote thermal gradient alert. ${op.name} authorized temporary bypass to calibrate secondary cooling loop trim louvers.`
        : `Thermal equilibrium confirmed in Station Alpha (652°C nominal). ${op.name} restored safety focus lock.`;

    const hash = await computeSha256(
      `SRO_REMOTE_${action}|BADGE:${op.badge}|PLANT:${targetState}|TIME:${nowIso}|JUSTIFICATION:${justification}`
    );

    const simulatedEvent: SROOverrideEvent = {
      id: `sro-ovr-remote-${Date.now()}`,
      timestamp: nowIso,
      badgeId: op.badge,
      operatorName: op.name,
      plantState: targetState,
      previousPlantState: action === 'OVERRIDE_ENGAGED' ? 'NOMINAL' : 'WARNING',
      stateTransition: transitionStr,
      action,
      justification,
      sha256Hash: hash,
      workspaceName: 'Station Alpha Remote Powerhouse',
      complianceStatus: 'AUDIT_VERIFIED',
      workOrderRef: `WO-2026-REMOTE-${Math.floor(1000 + Math.random() * 9000)}`,
      durationMinutes: action === 'OVERRIDE_ENGAGED' ? 45 : 0,
    };

    // Save to Firestore: will broadcast to all connected clients & trigger the real-time notification
    logSROOverride(simulatedEvent).catch((err) => {
      console.warn('Could not save simulated remote override to Firestore:', err);
    });
  };

  const toggleDarkMode = () => {
    setDarkMode(!darkMode);
    if (!darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  const handleAttachQuickNote = (
    eventId: string,
    noteText: string,
    referenceTag: string = 'Observation'
  ) => {
    if (!noteText.trim()) return;
    const effectiveBadge = sroBadgeId.trim() || 'SRO-8842';
    const newNote: SROQuickNote = {
      id: `qn-${Date.now()}`,
      timestamp: new Date().toISOString(),
      authorName: `${CURRENT_USER.name} (SRO)`,
      badgeId: effectiveBadge,
      noteText: noteText.trim(),
      referenceTag,
    };

    setSroOverrides((prev) =>
      prev.map((ev) => {
        if (ev.id === eventId) {
          const updatedNotes = [...(ev.quickNotes || []), newNote];
          addQuickNoteToSROOverride(eventId, updatedNotes).catch(() => {});
          return {
            ...ev,
            quickNotes: updatedNotes,
          };
        }
        return ev;
      })
    );

    logWorkspaceActivity({
      type: 'workflow_trigger',
      title: `Quick Note Attached: ${eventId}`,
      description: `Badge ${effectiveBadge} attached post-facto observation [${referenceTag}]: "${noteText.trim().slice(0, 100)}"`,
      workspaceName: activeWorkspace.name,
      actorName: `${CURRENT_USER.name} (${effectiveBadge})`,
      severity: 'info',
    }).catch(() => {});
  };

  // Switch workspace and ensure current view is permitted in target workspace
  const handleSelectWorkspace = (ws: Workspace) => {
    setActiveWorkspace(ws);
    // If the active view is disabled in target workspace, navigate to dashboard
    if (
      ws.enabledFeatures &&
      ws.enabledFeatures.length > 0 &&
      !ws.enabledFeatures.includes(currentView) &&
      currentView !== 'settings'
    ) {
      // Redirect, not a navigation: don't leave the disabled view in history.
      setCurrentView('dashboard', { replace: true });
    }
  };

  // Update features per workspace and sync to Firestore
  const handleUpdateWorkspaceFeatures = (workspaceId: string, newFeatures: ViewMode[]) => {
    const updatedWorkspaces = workspaces.map((ws) =>
      ws.id === workspaceId ? { ...ws, enabledFeatures: newFeatures } : ws
    );
    setWorkspaces(updatedWorkspaces);

    if (activeWorkspace.id === workspaceId) {
      const updatedActive = { ...activeWorkspace, enabledFeatures: newFeatures };
      setActiveWorkspace(updatedActive);
      if (!newFeatures.includes(currentView) && currentView !== 'settings') {
        setCurrentView('dashboard', { replace: true });
      }
    }

    const targetWs = updatedWorkspaces.find((w) => w.id === workspaceId);
    if (targetWs) {
      saveWorkspaceToFirestore(targetWs).catch((err) =>
        console.warn('Could not save workspace features:', err)
      );
      logWorkspaceActivity({
        type: 'workflow_trigger',
        title: `Features Configured: ${targetWs.name}`,
        description: `Updated module profile (${newFeatures.length} active features)`,
        workspaceName: targetWs.name,
        actorName: CURRENT_USER.name,
        severity: 'info',
      }).catch(() => {});
    }
  };

  // Keyboard shortcut Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        if (createWorkspaceModalOpen) setCreateWorkspaceModalOpen(false);
        if (workspaceFeaturesModalOpen) setWorkspaceFeaturesModalOpen(false);
        if (mobileMenuOpen) setMobileMenuOpen(false);
        if (sroOverrideModalOpen) setSroOverrideModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [createWorkspaceModalOpen, workspaceFeaturesModalOpen, mobileMenuOpen, sroOverrideModalOpen]);

  // Firestore real-time synchronization
  useEffect(() => {
    const unsubWs = subscribeWorkspaces((remoteWs) => {
      if (remoteWs && remoteWs.length > 0) {
        const sanitized = remoteWs.map(sanitizeWorkspaceName);
        setWorkspaces(sanitized);
        setActiveWorkspace((prev) => {
          const matching = sanitized.find((w) => w.id === prev.id);
          return matching || sanitized[0] || prev;
        });
      }
    });
    const unsubDocs = subscribeDocuments((remoteDocs) => {
      if (remoteDocs && remoteDocs.length > 0) {
        setDocuments(remoteDocs);
      }
    });
    const unsubEvents = subscribeCalendarEvents((remoteEvents) => {
      if (remoteEvents && remoteEvents.length > 0) {
        setEvents(remoteEvents);
      }
    });
    const unsubActivities = subscribeActivities((remoteActivities) => {
      if (remoteActivities && remoteActivities.length > 0) {
        setActivities(remoteActivities);
      }
    });
    const unsubSro = subscribeSROOverrides((remoteOverrides) => {
      if (remoteOverrides && remoteOverrides.length > 0) {
        setSroOverrides(remoteOverrides);

        // Initial snapshot on page boot
        if (!initialSyncCompleteRef.current) {
          remoteOverrides.forEach((ev) => knownOverrideIdsRef.current.add(ev.id));
          initialSyncCompleteRef.current = true;
          const latest = remoteOverrides[0];
          if (latest) {
            if (latest.action === 'OVERRIDE_ENGAGED') {
              setSroOverrideActive(true);
            } else if (latest.action === 'OVERRIDE_DEACTIVATED') {
              setSroOverrideActive(false);
            }
          }
          return;
        }

        // Live real-time stream: check for newly added events from other team members / clients
        const newEvents = remoteOverrides.filter((ev) => !knownOverrideIdsRef.current.has(ev.id));

        if (newEvents.length > 0) {
          newEvents.forEach((ev) => {
            knownOverrideIdsRef.current.add(ev.id);

            // Synchronize platform lock state immediately across all components
            if (ev.action === 'OVERRIDE_ENGAGED') {
              setSroOverrideActive(true);
              if (ev.plantState && ev.plantState !== 'NOMINAL') {
                setPlantState(ev.plantState);
              }
            } else if (ev.action === 'OVERRIDE_DEACTIVATED') {
              setSroOverrideActive(false);
            } else if (ev.action === 'SCRAM_MANUAL_TRIP') {
              setPlantState('PASSIVE_SCRAM');
            }

            // Create real-time notification
            const isLocal = ev.operatorName.includes(CURRENT_USER.name);
            const newNotif: SROAlertNotification = {
              id: `notif-${ev.id}-${Date.now()}`,
              event: ev,
              receivedAt: new Date().toISOString(),
              acknowledged: false,
              isRemoteUser: !isLocal,
            };

            setSroNotifications((prev) => [newNotif, ...prev]);

            // Add real-time log to workspace activities
            logWorkspaceActivity({
              type: 'workflow_trigger',
              title: `System Alert: ${ev.action === 'OVERRIDE_ENGAGED' ? 'SRO Bypass Engaged' : 'Safety Lock Restored'}`,
              description: `${ev.operatorName} (${ev.badgeId}) performed SRO action. Mode: ${ev.plantState}. WO: ${ev.workOrderRef || 'N/A'}`,
              workspaceName: activeWorkspace.name,
              actorName: ev.operatorName,
              severity: ev.action === 'OVERRIDE_ENGAGED' ? 'warning' : 'info',
            }).catch(() => {});
          });
        }
      }
    });

    return () => {
      unsubWs();
      unsubDocs();
      unsubEvents();
      unsubActivities();
      unsubSro();
    };
  }, []);

  const handleCreateWorkspace = (
    newWs: Workspace,
    createdFolders: FolderItem[],
    createdDocuments: DocumentItem[]
  ) => {
    setWorkspaces((prev) => [...prev, newWs]);
    setActiveWorkspace(newWs);
    saveWorkspaceToFirestore(newWs).catch((err) => console.warn('Could not save workspace to Firestore:', err));

    if (createdFolders.length > 0) {
      setFolders((prev) => [...prev, ...createdFolders]);
    }

    if (createdDocuments.length > 0) {
      setDocuments((prev) => [...createdDocuments, ...prev]);
      createdDocuments.forEach((doc) => {
        saveDocumentToFirestore(doc).catch((err) => console.warn('Could not save template doc to Firestore:', err));
      });
      setSelectedDocId(createdDocuments[0].id);
      setCurrentView('workspace');
    }

    logWorkspaceActivity({
      type: 'workflow_trigger',
      title: `Workspace Created: ${newWs.name}`,
      description: `Provisioned in cloud region ${newWs.region} with ${createdFolders.length} folders and ${createdDocuments.length} starter documents`,
      workspaceName: newWs.name,
      actorName: CURRENT_USER.name,
      severity: 'success',
    }).catch(() => {});

    setCreateWorkspaceModalOpen(false);
  };

  const handleCreateNewDoc = () => {
    const newDoc: DocumentItem = {
      id: `doc_${Date.now()}`,
      title: 'New Workspace Specification',
      folderId: 'f_1',
      content: `# New Specification\n\nDrafted via Quire Platform Architect.`,
      updatedAt: new Date().toISOString(),
      author: CURRENT_USER.name,
      tags: ['Draft'],
      commentsCount: 0,
      isFavorite: false,
    };
    setDocuments([newDoc, ...documents]);
    saveDocumentToFirestore(newDoc).catch((err) => console.warn('Could not save doc to Firestore:', err));
    logWorkspaceActivity({
      type: 'document_change',
      title: `Created Document: ${newDoc.title}`,
      description: `Initial draft created in folder ${newDoc.folderId}`,
      workspaceName: activeWorkspace.name,
      actorName: CURRENT_USER.name,
      severity: 'info',
    }).catch(() => {});
    setSelectedDocId(newDoc.id);
    setCurrentView('workspace');
  };

  const handleNewCalendarEvent = () => {
    setCurrentView('calendar');
    setCalendarOpenAddModal(true);
  };

  const handleUpdateDocuments = (newDocs: DocumentItem[]) => {
    setDocuments(newDocs);
    newDocs.forEach((d) => {
      saveDocumentToFirestore(d).catch(() => {});
    });
    if (newDocs.length > 0) {
      const topDoc = newDocs[0];
      logWorkspaceActivity({
        type: 'document_change',
        title: `Updated Document: ${topDoc.title}`,
        description: `Modified specification content · ${topDoc.tags.join(', ')}`,
        workspaceName: activeWorkspace.name,
        actorName: CURRENT_USER.name,
        severity: 'info',
      }).catch(() => {});
    }
  };

  const handleUpdateEvents = (newEvents: CalendarEvent[]) => {
    setEvents(newEvents);
    newEvents.forEach((ev) => {
      saveCalendarEventToFirestore(ev).catch(() => {});
    });
  };

  const handleInsertAIContent = (content: string) => {
    if (!selectedDocId) return;
    const updated = documents.map((d) =>
      d.id === selectedDocId
        ? { ...d, content: `${d.content}\n\n${content}`, updatedAt: new Date().toISOString() }
        : d
    );
    handleUpdateDocuments(updated);
  };

  const handleImportDriveDocument = (imported: Partial<DocumentItem>) => {
    const newDoc: DocumentItem = {
      id: `doc_${Date.now()}`,
      title: imported.title || 'Imported Drive Document',
      folderId: 'f_1',
      content: imported.content || '# Imported Document\n\nContent synced from Google Drive.',
      updatedAt: new Date().toISOString(),
      author: imported.author || CURRENT_USER.name,
      tags: imported.tags || ['Google Drive'],
      commentsCount: 0,
      isFavorite: false,
    };
    handleUpdateDocuments([newDoc, ...documents]);
    logWorkspaceActivity({
      type: 'document_change',
      title: `Drive Document Synced: ${newDoc.title}`,
      description: `Imported directly from Google Drive into workspace`,
      workspaceName: activeWorkspace.name,
      actorName: CURRENT_USER.name,
      severity: 'success',
    }).catch(() => {});
    setSelectedDocId(newDoc.id);
    setCurrentView('workspace');
  };

  return (
    <div className={`min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 font-sans ${darkMode ? 'dark' : ''}`}>
      {/* Skip to Main Content Link for Keyboard and Screen Readers (WCAG 2.4.1) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:bg-indigo-600 focus:text-white focus:rounded-xl focus:shadow-2xl focus:font-bold focus:text-xs focus:ring-2 focus:ring-offset-2 focus:ring-white dark:focus:ring-indigo-400 focus:outline-none"
      >
        Skip to main content
      </a>

      {/* Google Maps Quota Defense Banner (Case A: Demo Key) */}
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* NUREG-0700 Operational Transient Supervisory Focus Banner */}
      {(plantState === 'WARNING' || plantState === 'PASSIVE_SCRAM') && (
        <div
          className={`px-4 py-2.5 text-xs text-white flex flex-wrap items-center justify-between gap-3 shadow-md z-40 transition-colors ${
            plantState === 'PASSIVE_SCRAM'
              ? 'bg-rose-950 border-b border-rose-700'
              : 'bg-orange-950 border-b border-orange-700'
          }`}
          role="alert"
          aria-live="assertive"
        >
          <div className="flex items-center gap-2.5">
            {plantState === 'PASSIVE_SCRAM' ? (
              <span className="p-1 rounded-md bg-rose-600 text-white shrink-0 animate-pulse">
                <Octagon className="w-4 h-4 fill-white text-rose-900" />
              </span>
            ) : (
              <span className="p-1 rounded-md bg-orange-600 text-white shrink-0 animate-pulse font-bold text-xs">
                ◆
              </span>
            )}
            <div>
              <span className="font-bold tracking-wide uppercase font-mono mr-2">
                {plantState === 'PASSIVE_SCRAM' ? 'EMERGENCY PASSIVE SCRAM' : 'OPERATIONAL TRANSIENT (WARNING)'}
              </span>
              <span className="text-slate-200">
                {plantState === 'PASSIVE_SCRAM'
                  ? 'Autonomous gravity reflector drop verified. Natural circulation passive decay heat active. NUREG-0700 §1.2 operational lock engaged.'
                  : 'Heat-pipe thermal gradient divergence detected. Non-safety workflows restricted to preserve supervisory bandwidth.'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleJumpToReactorConsole}
              className="px-3 py-1.5 bg-white text-slate-950 rounded-lg text-xs font-bold hover:bg-slate-100 transition-colors shadow-2xs"
            >
              Reactor Supervisory Console
            </button>
            <button
              type="button"
              onClick={() => setCurrentView('sro_log')}
              className="px-3 py-1.5 bg-black/40 hover:bg-black/60 border border-white/20 text-white rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5"
              title="Audit Log of all past SRO overrides conforming to 10 CFR 50 Appendix B"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-amber-300" />
              <span>SRO Activity Log ({sroOverrides.length})</span>
            </button>
            {sroOverrideActive ? (
              <button
                type="button"
                onClick={handleDeactivateSROOverride}
                className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5"
                title="Workspaces unlocked by SRO. Click to restore safety focus lock."
              >
                <Unlock className="w-3 h-3" />
                <span>Workspaces Unlocked</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSroOverrideModalOpen(true)}
                className="px-3 py-1.5 bg-black/40 hover:bg-black/60 border border-white/20 text-white rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5"
                title="Click to unlock secondary workspaces with SRO credentials."
              >
                <Lock className="w-3 h-3 text-amber-300" />
                <span>Unlock Workspaces (SRO)</span>
              </button>
            )}
          </div>
        </div>
      )}

      <Navbar
        currentView={currentView}
        onSelectView={setCurrentView}
        currentUser={CURRENT_USER}
        workspaces={workspaces}
        activeWorkspace={activeWorkspace}
        onSelectWorkspace={handleSelectWorkspace}
        onOpenCreateWorkspaceModal={() => setCreateWorkspaceModalOpen(true)}
        onOpenWorkspaceFeaturesModal={() => setWorkspaceFeaturesModalOpen(true)}
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onOpenAICoPilot={() => setAICoPilotOpen(true)}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
      />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          currentView={currentView}
          onSelectView={setCurrentView}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          activities={activities}
          activeWorkspace={activeWorkspace}
          onOpenCustomizeFeatures={() => setWorkspaceFeaturesModalOpen(true)}
          plantState={plantState}
          sroOverrideActive={sroOverrideActive}
        />

        <main id="main-content" className="flex-1 flex flex-col overflow-hidden focus:outline-none" tabIndex={-1}>
          {currentView === 'dashboard' && (
            <DashboardView
              documents={documents}
              events={events}
              workflows={workflows}
              activeWorkspace={activeWorkspace}
              onSelectView={setCurrentView}
              onSelectDocument={(id) => {
                setSelectedDocId(id);
                setCurrentView('workspace');
              }}
              plantState={plantState}
              onUpdatePlantState={setPlantState}
              activeTab={dashboardTab}
              onSelectTab={setDashboardTab}
              overrideEvents={sroOverrides}
              plantStateHistory={plantStateHistory}
              sroOverrideActive={sroOverrideActive}
              onOpenUnlockModal={() => setSroOverrideModalOpen(true)}
              onAttachQuickNote={handleAttachQuickNote}
            />
          )}

          {currentView === 'workspace' && (
            <WorkspaceView
              folders={folders}
              documents={documents}
              onUpdateFolders={setFolders}
              onUpdateDocuments={handleUpdateDocuments}
              selectedDocId={selectedDocId}
              onSelectDocId={setSelectedDocId}
              plantState={plantState}
              sroOverrideActive={sroOverrideActive}
            />
          )}

          {currentView === 'team' && (
            <TeamHierarchyView teamMembers={teamMembers} onUpdateTeam={setTeamMembers} />
          )}

          {currentView === 'bridges' && (
            <WorkspaceBridgeView workspaces={workspaces} bridges={bridges} onUpdateBridges={setBridges} />
          )}

          {currentView === 'calendar' && (
            <CalendarView
              events={events}
              onUpdateEvents={handleUpdateEvents}
              openAddModal={calendarOpenAddModal}
              onCloseAddModal={() => setCalendarOpenAddModal(false)}
            />
          )}

          {currentView === 'workflows' && (
            <WorkflowsView
              workflows={workflows}
              onUpdateWorkflows={setWorkflows}
              logs={logs}
              onUpdateLogs={setLogs}
            />
          )}

          {currentView === 'rbac' && (
            <RBACView roles={roles} onUpdateRoles={setRoles} />
          )}

          {currentView === 'gmail' && <GmailView />}

          {currentView === 'drive' && (
            <GoogleDriveView onImportDocument={handleImportDriveDocument} />
          )}

          {currentView === 'maps' && (
            <GlobalOfficeMapView workspaces={workspaces} darkMode={darkMode} />
          )}

          {currentView === 'sheets' && (
            <GoogleSheetsView workspaces={workspaces} documents={documents} />
          )}

          {currentView === 'docs' && (
            <GoogleDocsView documents={documents} workspaces={workspaces} />
          )}

          {currentView === 'slides' && (
            <GoogleSlidesView workspaces={workspaces} />
          )}

          {currentView === 'tasks' && (
            <GoogleTasksView workflows={workflows} />
          )}

          {currentView === 'chat' && (
            <GoogleChatView workspaces={workspaces} teamMembers={teamMembers} />
          )}

          {currentView === 'forms' && (
            <GoogleFormsView workspaces={workspaces} />
          )}

          {currentView === 'keep' && (
            <GoogleKeepView workspaces={workspaces} />
          )}

          {currentView === 'meet' && (
            <GoogleMeetView workspaces={workspaces} />
          )}

          {currentView === 'contacts' && (
            <GoogleContactsView workspaces={workspaces} teamMembers={teamMembers} onSelectView={setCurrentView} />
          )}

          {currentView === 'classroom' && (
            <GoogleClassroomView workspaces={workspaces} />
          )}

          {currentView === 'settings' && (
            <SettingsView
              workspaces={workspaces}
              activeWorkspace={activeWorkspace}
              onUpdateWorkspaceFeatures={handleUpdateWorkspaceFeatures}
              onOpenCustomizeFeatures={() => setWorkspaceFeaturesModalOpen(true)}
              onSelectWorkspace={handleSelectWorkspace}
            />
          )}

          {currentView === 'sro_log' && (
            <SROActivityLogView
              overrideEvents={sroOverrides}
              plantStateHistory={plantStateHistory}
              currentPlantState={plantState}
              sroOverrideActive={sroOverrideActive}
              onOpenUnlockModal={() => setSroOverrideModalOpen(true)}
              onToggleOverrideActive={sroOverrideActive ? handleDeactivateSROOverride : () => setSroOverrideModalOpen(true)}
              onSelectView={setCurrentView}
              onAttachQuickNote={handleAttachQuickNote}
              isEmbedded={false}
            />
          )}
        </main>
      </div>

      {/* Create Workspace Modal with Pre-built & Custom Templates */}
      <CreateWorkspaceModal
        isOpen={createWorkspaceModalOpen}
        onClose={() => setCreateWorkspaceModalOpen(false)}
        currentUser={CURRENT_USER}
        onCreateWorkspace={handleCreateWorkspace}
      />

      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onSelectView={setCurrentView}
        documents={documents}
        onSelectDocument={setSelectedDocId}
        onCreateNewDoc={handleCreateNewDoc}
        onNewCalendarEvent={handleNewCalendarEvent}
        onOpenCustomizeFeatures={() => setWorkspaceFeaturesModalOpen(true)}
        onOpenCreateWorkspace={() => setCreateWorkspaceModalOpen(true)}
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
      />

      <WorkspaceFeaturesModal
        isOpen={workspaceFeaturesModalOpen}
        onClose={() => setWorkspaceFeaturesModalOpen(false)}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspace.id}
        onUpdateWorkspaceFeatures={handleUpdateWorkspaceFeatures}
        onSelectWorkspace={handleSelectWorkspace}
      />

      <AICoPilotModal
        isOpen={aiCoPilotOpen}
        onClose={() => setAICoPilotOpen(false)}
        onInsertContent={handleInsertAIContent}
      />

      {/* Senior Reactor Operator (SRO) Operational Override Modal */}
      {sroOverrideModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in text-slate-900 dark:text-white"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sro-modal-title"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-amber-300 dark:border-amber-700/60 w-full max-w-lg p-5 sm:p-6 space-y-4 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="sro-modal-title" className="text-sm font-bold text-slate-900 dark:text-white">
                    Supervisor Workspace Unlock
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Temporarily bypass the transient safety lock to access auxiliary tools
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSroOverrideModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
                aria-label="Close unlock dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200 space-y-1">
              <span className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Safety Lock Active ({plantState} Mode)</span>
              </span>
              <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                Non-essential workspaces are paused so your team can focus on core reactor parameters. If you need secondary tools during this transient, enter your SRO license or badge ID to unlock them.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  SRO License or Badge Number <span className="text-amber-600">*</span>
                </label>
                <input
                  type="text"
                  value={sroBadgeId}
                  onChange={(e) => setSroBadgeId(e.target.value)}
                  placeholder="e.g. SRO-8842"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Reason for Access <span className="text-amber-600">*</span>
                </label>
                <textarea
                  rows={3}
                  value={sroJustification}
                  onChange={(e) => setSroJustification(e.target.value)}
                  placeholder="e.g. Accessing secondary loop calculations or client dispatch communications..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                />
              </div>

              <div className="p-2.5 bg-slate-50 dark:bg-slate-850 rounded-lg border border-slate-200 dark:border-slate-800 text-[10px] text-slate-500 font-mono">
                Audit Notice: Unlocking is recorded in the 10 CFR 50 QA log with timestamp: {new Date().toISOString()}.
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSroOverrideModalOpen(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                Cancel &amp; Keep Locked
              </button>
              <button
                type="button"
                disabled={!sroBadgeId.trim()}
                onClick={handleCommitSROOverride}
                className="px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-50 rounded-lg transition-colors shadow-xs flex items-center gap-1.5"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Unlock Workspaces</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Real-time SRO System Alert Annunciator */}
      <SROSystemAlertAnnunciator
        notifications={sroNotifications}
        onAcknowledge={handleAcknowledgeNotification}
        onAcknowledgeAll={handleAcknowledgeAllNotifications}
        onNavigateToLog={() => setCurrentView('sro_log')}
        onInspectEvent={(event) => setInspectingSROEvent(event)}
        onSimulateRemoteOverride={handleSimulateRemoteOverride}
      />

      {/* 10 CFR 50 QA Audit Certificate Inspection Dialog */}
      <SROCertificateModal
        isOpen={!!inspectingSROEvent}
        onClose={() => setInspectingSROEvent(null)}
        event={inspectingSROEvent}
      />
    </div>
  );
}
