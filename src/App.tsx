/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { ViewMode, FolderItem, DocumentItem, CalendarEvent, WorkflowRule, RoleDefinition, AutomationLog, TeamMember, Workspace, WorkspaceBridge, WorkspaceActivity } from './types';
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
} from './services/firebase';

export { WORKSPACE_NAME_REGEX, WORKSPACE_NAME_PATTERN, validateWorkspaceName };

export default function App() {
  const [currentView, setCurrentView] = useState<ViewMode>('dashboard');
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

  // App State
  const [workspaces, setWorkspaces] = useState<Workspace[]>(INITIAL_WORKSPACES);
  const [activeWorkspace, setActiveWorkspace] = useState<Workspace>(INITIAL_WORKSPACES[0]);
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

  const toggleDarkMode = () => {
    setDarkMode(!darkMode);
    if (!darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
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
      setCurrentView('dashboard');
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
        setCurrentView('dashboard');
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
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [createWorkspaceModalOpen, workspaceFeaturesModalOpen, mobileMenuOpen]);

  // Firestore real-time synchronization
  useEffect(() => {
    const unsubWs = subscribeWorkspaces((remoteWs) => {
      if (remoteWs && remoteWs.length > 0) {
        setWorkspaces(remoteWs);
        setActiveWorkspace((prev) => {
          const matching = remoteWs.find((w) => w.id === prev.id);
          return matching || prev;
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

    return () => {
      unsubWs();
      unsubDocs();
      unsubEvents();
      unsubActivities();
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
      content: `# New Specification\n\nDrafted via NexusPM Platform Architect.`,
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
      {/* Skip to Main Content Link for Keyboard and Screen Readers */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-indigo-600 focus:text-white focus:rounded-lg focus:shadow-lg focus:outline-none"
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
        />

        <main id="main-content" className="flex-1 flex flex-col overflow-hidden focus:outline-none" tabIndex={-1}>
          {currentView === 'dashboard' && (
            <DashboardView
              documents={documents}
              events={events}
              workflows={workflows}
              onSelectView={setCurrentView}
              onSelectDocument={(id) => {
                setSelectedDocId(id);
                setCurrentView('workspace');
              }}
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
    </div>
  );
}
