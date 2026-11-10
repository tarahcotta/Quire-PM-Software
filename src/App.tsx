/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { ViewMode, FolderItem, DocumentItem, CalendarEvent, WorkflowRule, RoleDefinition, AutomationLog, TeamMember, Workspace, WorkspaceBridge } from './types';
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
import { Plus, X, Layers, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';

// Enterprise Workspace Naming Standard:
// - Length between 3 and 64 characters
// - Starts and ends with an alphanumeric character (letter or number)
// - Contains only letters, numbers, spaces, hyphens (-), and underscores (_)
export const WORKSPACE_NAME_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9\s\-_]{1,62}[A-Za-z0-9])$/;
export const WORKSPACE_NAME_PATTERN = "^[A-Za-z0-9](?:[A-Za-z0-9\\s\\-_]{1,62}[A-Za-z0-9])$";

export const validateWorkspaceName = (name: string): { isValid: boolean; error: string | null } => {
  const trimmed = name.trim();
  if (!trimmed) {
    return { isValid: false, error: 'Workspace name is required.' };
  }
  if (trimmed.length < 3) {
    return { isValid: false, error: 'Must be at least 3 characters.' };
  }
  if (trimmed.length > 64) {
    return { isValid: false, error: 'Cannot exceed 64 characters.' };
  }
  if (!/^[A-Za-z0-9]/.test(trimmed)) {
    return { isValid: false, error: 'Must begin with a letter or number.' };
  }
  if (!/[A-Za-z0-9]$/.test(trimmed)) {
    return { isValid: false, error: 'Must end with a letter or number (no trailing space, hyphen, or underscore).' };
  }
  if (!WORKSPACE_NAME_REGEX.test(trimmed)) {
    return { isValid: false, error: 'Only letters, numbers, spaces, hyphens (-), and underscores (_) are allowed.' };
  }
  return { isValid: true, error: null };
};

export default function App() {
  const [currentView, setCurrentView] = useState<ViewMode>('dashboard');
  const [darkMode, setDarkMode] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [aiCoPilotOpen, setAICoPilotOpen] = useState(false);
  const [createWorkspaceModalOpen, setCreateWorkspaceModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // New Workspace form state & validation
  const [newWsName, setNewWsName] = useState('');
  const [newWsDesc, setNewWsDesc] = useState('');
  const [newWsRegion, setNewWsRegion] = useState('us-east-1 (N. Virginia)');
  const [wsNameTouched, setWsNameTouched] = useState(false);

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
  const [selectedDocId, setSelectedDocId] = useState<string | null>('doc_1');

  const toggleDarkMode = () => {
    setDarkMode(!darkMode);
    if (!darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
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
        if (mobileMenuOpen) setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [createWorkspaceModalOpen, mobileMenuOpen]);

  const handleCreateWorkspace = (e: React.FormEvent) => {
    e.preventDefault();
    setWsNameTouched(true);
    const validation = validateWorkspaceName(newWsName);
    if (!validation.isValid) {
      return;
    }

    const newWs: Workspace = {
      id: `ws_${Date.now()}`,
      name: newWsName.trim(),
      description: newWsDesc.trim() || 'New enterprise workspace container.',
      region: newWsRegion,
      createdAt: new Date().toISOString(),
    };

    setWorkspaces([...workspaces, newWs]);
    setActiveWorkspace(newWs);
    setCreateWorkspaceModalOpen(false);
    setNewWsName('');
    setNewWsDesc('');
    setWsNameTouched(false);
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
    setSelectedDocId(newDoc.id);
    setCurrentView('workspace');
  };

  const handleInsertAIContent = (content: string) => {
    if (!selectedDocId) return;
    setDocuments(
      documents.map((d) =>
        d.id === selectedDocId
          ? { ...d, content: `${d.content}\n\n${content}`, updatedAt: new Date().toISOString() }
          : d
      )
    );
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

      <Navbar
        currentView={currentView}
        onSelectView={setCurrentView}
        currentUser={CURRENT_USER}
        workspaces={workspaces}
        activeWorkspace={activeWorkspace}
        onSelectWorkspace={setActiveWorkspace}
        onOpenCreateWorkspaceModal={() => setCreateWorkspaceModalOpen(true)}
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
              onUpdateDocuments={setDocuments}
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
            <CalendarView events={events} onUpdateEvents={setEvents} />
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

          {currentView === 'settings' && <SettingsView />}
        </main>
      </div>

      {/* Create Workspace Modal */}
      {createWorkspaceModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-workspace-modal-title"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0" aria-hidden="true">
                  <Layers className="w-4 h-4" />
                </div>
                <h2 id="create-workspace-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                  Create New Workspace
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCreateWorkspaceModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleCreateWorkspace}
              className="space-y-4"
              noValidate
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="ws-name-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Workspace Name <span className="text-indigo-600 dark:text-indigo-400">*</span>
                  </label>
                  <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    {newWsName.trim().length}/64 chars
                  </span>
                </div>

                <div className="relative">
                  <input
                    id="ws-name-input"
                    type="text"
                    required
                    minLength={3}
                    maxLength={64}
                    pattern={WORKSPACE_NAME_PATTERN}
                    value={newWsName}
                    onChange={(e) => {
                      setNewWsName(e.target.value);
                      if (!wsNameTouched) setWsNameTouched(true);
                    }}
                    onBlur={() => setWsNameTouched(true)}
                    placeholder="e.g. European Operations Hub"
                    aria-invalid={wsNameTouched && !validateWorkspaceName(newWsName).isValid}
                    aria-describedby="ws-name-validation-desc"
                    className={`w-full text-xs bg-slate-50 dark:bg-slate-800 border rounded-lg px-3 py-2 pr-9 text-slate-900 dark:text-white focus:outline-none transition-colors ${
                      wsNameTouched
                        ? validateWorkspaceName(newWsName).isValid
                          ? 'border-emerald-500 dark:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30'
                          : 'border-red-500 dark:border-red-500 focus:ring-2 focus:ring-red-500/30'
                        : 'border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500'
                    }`}
                  />
                  <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">
                    {wsNameTouched && validateWorkspaceName(newWsName).isValid && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    )}
                    {wsNameTouched && !validateWorkspaceName(newWsName).isValid && (
                      <AlertCircle className="w-4 h-4 text-red-500" />
                    )}
                  </div>
                </div>

                {/* Validation Error Message */}
                {wsNameTouched && !validateWorkspaceName(newWsName).isValid && validateWorkspaceName(newWsName).error && (
                  <div id="ws-name-validation-desc" className="flex items-start gap-1.5 text-[11px] text-red-600 dark:text-red-400 mt-1.5" role="alert">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{validateWorkspaceName(newWsName).error}</span>
                  </div>
                )}

                {/* Enterprise Naming Standards Checklist */}
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200/80 dark:border-slate-700/80 text-[11px] text-slate-600 dark:text-slate-400 space-y-1 mt-2">
                  <div className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 text-[11px]">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                    <span>Enterprise Naming Standards:</span>
                  </div>
                  <ul className="space-y-1 pl-1 text-[10.5px]">
                    <li className={`flex items-center gap-1.5 ${newWsName.trim().length >= 3 && newWsName.trim().length <= 64 ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-slate-500 dark:text-slate-400'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${newWsName.trim().length >= 3 && newWsName.trim().length <= 64 ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`} aria-hidden="true" />
                      <span>3 to 64 characters long</span>
                    </li>
                    <li className={`flex items-center gap-1.5 ${newWsName.trim().length > 0 && /^[A-Za-z0-9]/.test(newWsName.trim()) && /[A-Za-z0-9]$/.test(newWsName.trim()) ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-slate-500 dark:text-slate-400'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${newWsName.trim().length > 0 && /^[A-Za-z0-9]/.test(newWsName.trim()) && /[A-Za-z0-9]$/.test(newWsName.trim()) ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`} aria-hidden="true" />
                      <span>Begins and ends with an alphanumeric character (A-Z, 0-9)</span>
                    </li>
                    <li className={`flex items-center gap-1.5 ${newWsName.trim().length > 0 && /^[A-Za-z0-9\s\-_]+$/.test(newWsName.trim()) ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-slate-500 dark:text-slate-400'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${newWsName.trim().length > 0 && /^[A-Za-z0-9\s\-_]+$/.test(newWsName.trim()) ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`} aria-hidden="true" />
                      <span>Allowed characters: letters, numbers, spaces, hyphens (-), underscores (_)</span>
                    </li>
                  </ul>
                </div>
              </div>

              <div>
                <label htmlFor="ws-desc-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <input
                  id="ws-desc-input"
                  type="text"
                  value={newWsDesc}
                  onChange={(e) => setNewWsDesc(e.target.value)}
                  placeholder="Describe the purpose of this workspace container..."
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="ws-region-select" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Cloud Region Residency
                </label>
                <select
                  id="ws-region-select"
                  value={newWsRegion}
                  onChange={(e) => setNewWsRegion(e.target.value)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="us-east-1 (N. Virginia)">us-east-1 (N. Virginia)</option>
                  <option value="eu-west-1 (Ireland)">eu-west-1 (Ireland)</option>
                  <option value="ap-northeast-1 (Tokyo)">ap-northeast-1 (Tokyo)</option>
                  <option value="sa-east-1 (São Paulo)">sa-east-1 (São Paulo)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCreateWorkspaceModalOpen(false);
                    setNewWsName('');
                    setNewWsDesc('');
                    setWsNameTouched(false);
                  }}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={wsNameTouched && !validateWorkspaceName(newWsName).isValid}
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Create Workspace
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onSelectView={setCurrentView}
        documents={documents}
        onSelectDocument={setSelectedDocId}
        onCreateNewDoc={handleCreateNewDoc}
      />

      <AICoPilotModal
        isOpen={aiCoPilotOpen}
        onClose={() => setAICoPilotOpen(false)}
        onInsertContent={handleInsertAIContent}
      />
    </div>
  );
}
