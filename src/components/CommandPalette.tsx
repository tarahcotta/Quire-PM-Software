/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  FolderTree,
  Calendar,
  CalendarPlus,
  Workflow,
  ShieldCheck,
  ShieldAlert,
  Users,
  Mail,
  HardDrive,
  Plus,
  X,
  ArrowRight,
  ListChecks,
  StickyNote,
  Video,
  Contact,
  GraduationCap,
  Sun,
  Moon,
  FileText,
  FilePlus2,
  ListTodo,
  FileSpreadsheet,
  Presentation,
  CheckCircle2,
  CornerDownLeft,
  Sliders,
  Layers,
} from 'lucide-react';
import { ViewMode, DocumentItem } from '../types';
import { signInWithGoogle, isGoogleAuthenticated } from '../services/googleAuth';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectView: (view: ViewMode) => void;
  documents: DocumentItem[];
  onSelectDocument: (docId: string) => void;
  onCreateNewDoc: () => void;
  onNewCalendarEvent?: () => void;
  onOpenCustomizeFeatures?: () => void;
  onOpenCreateWorkspace?: () => void;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
}

interface CommandItem {
  id: string;
  title: string;
  description: string;
  category: 'Quick Actions' | 'Google Workspace' | 'Platform Tools' | 'Documents';
  icon: React.ComponentType<{ className?: string }>;
  accentColor: string;
  badge?: string;
  shortcut?: string;
  keywords: string[];
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onSelectView,
  documents,
  onSelectDocument,
  onCreateNewDoc,
  onNewCalendarEvent,
  onOpenCustomizeFeatures,
  onOpenCreateWorkspace,
  darkMode = false,
  onToggleDarkMode,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listContainerRef = useRef<HTMLDivElement | null>(null);

  // Reset query and selection on open
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  // Handle global ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Primary Quick Actions definition (rendered in top quick actions bar & command list)
  const quickActionsConfig = useMemo(() => [
    {
      id: 'quick-new-doc',
      title: 'New Document',
      description: 'Create technical specification or memo in workspace',
      icon: FilePlus2,
      accentColor: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800',
      shortcut: '⌘N',
      keywords: ['new', 'document', 'create', 'spec', 'memo', 'write', 'workspace'],
      action: () => {
        onCreateNewDoc();
        onClose();
      },
    },
    {
      id: 'quick-new-event',
      title: 'New Calendar Event',
      description: 'Schedule team sync, milestone, or review in Google Calendar',
      icon: CalendarPlus,
      accentColor: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800',
      shortcut: '⌘E',
      keywords: ['new', 'event', 'calendar', 'schedule', 'meeting', 'sync', 'call'],
      action: () => {
        if (onNewCalendarEvent) {
          onNewCalendarEvent();
        } else {
          onSelectView('calendar');
        }
        onClose();
      },
    },
    {
      id: 'quick-switch-theme',
      title: darkMode ? 'Switch to Light Theme' : 'Switch to Dark Theme',
      description: darkMode ? 'Currently dark · Switch to high-contrast daylight' : 'Currently light · Switch to low-glare darkroom',
      icon: darkMode ? Sun : Moon,
      accentColor: darkMode
        ? 'text-amber-500 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800'
        : 'text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700',
      shortcut: 'T',
      keywords: ['theme', 'dark', 'light', 'mode', 'switch', 'color', 'toggle', 'night', 'day'],
      action: () => {
        onToggleDarkMode?.();
      },
    },
    {
      id: 'quick-customize-features',
      title: 'Customize Features',
      description: 'Configure visible modules & layout for workspace',
      icon: Sliders,
      accentColor: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60 border-purple-200 dark:border-purple-800',
      shortcut: '⌘F',
      keywords: ['customize', 'features', 'modules', 'views', 'sidebar', 'workspace', 'toggle', 'profile'],
      action: () => {
        if (onOpenCustomizeFeatures) {
          onOpenCustomizeFeatures();
        }
        onClose();
      },
    },
    {
      id: 'quick-create-workspace',
      title: 'New Workspace (Templates)',
      description: 'Provision a new workspace with folder & document templates',
      icon: Layers,
      accentColor: 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800',
      shortcut: '⌘W',
      keywords: ['new', 'workspace', 'create', 'template', 'scaffold', 'provision'],
      action: () => {
        if (onOpenCreateWorkspace) {
          onOpenCreateWorkspace();
        }
        onClose();
      },
    },
    {
      id: 'quick-google-sso',
      title: 'Google Workspace SSO',
      description: isGoogleAuthenticated()
        ? 'Single Sign-On active · 11 Google APIs authorized'
        : 'Sign in to synchronize Gmail, Drive, Docs, Sheets, Tasks & Meet',
      icon: ShieldCheck,
      accentColor: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800',
      shortcut: '⌘S',
      keywords: ['google', 'sso', 'login', 'auth', 'sign in', 'account', 'workspace', 'oauth'],
      action: async () => {
        onClose();
        try {
          await signInWithGoogle();
        } catch (err) {
          console.warn('Google SSO failed from Command Palette:', err);
        }
      },
    },
    {
      id: 'quick-new-task',
      title: 'New Action Item',
      description: 'Open Google Tasks workspace to add or complete items',
      icon: ListTodo,
      accentColor: 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800',
      shortcut: '⌘K',
      keywords: ['task', 'todo', 'item', 'google tasks', 'action', 'check'],
      action: () => {
        onSelectView('tasks');
        onClose();
      },
    },
    {
      id: 'quick-start-meet',
      title: 'Start Video Conference',
      description: 'Launch Google Meet room with end-to-end security',
      icon: Video,
      accentColor: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/60 border-cyan-200 dark:border-cyan-800',
      shortcut: '⌘M',
      keywords: ['meet', 'video', 'call', 'conference', 'google meet', 'room'],
      action: () => {
        onSelectView('meet');
        onClose();
      },
    },
  ], [darkMode, onToggleDarkMode, onCreateNewDoc, onNewCalendarEvent, onOpenCustomizeFeatures, onSelectView, onClose]);

  // Full searchable command inventory
  const allCommands = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [];

    // 1. Quick Actions
    quickActionsConfig.forEach((qa) => {
      list.push({
        id: qa.id,
        title: qa.title,
        description: qa.description,
        category: 'Quick Actions',
        icon: qa.icon,
        accentColor: qa.accentColor,
        shortcut: qa.shortcut,
        keywords: qa.keywords,
        action: qa.action,
      });
    });

    // 2. Google Workspace Integrations
    const googleServices: Array<{
      id: ViewMode;
      title: string;
      description: string;
      icon: React.ComponentType<{ className?: string }>;
      accentColor: string;
      keywords: string[];
    }> = [
      { id: 'gmail', title: 'Open Gmail Workspace', description: 'Threads, drafts, triage & communications', icon: Mail, accentColor: 'text-red-500', keywords: ['email', 'mail', 'inbox', 'messages'] },
      { id: 'drive', title: 'Browse Google Drive', description: 'Enterprise cloud drive, assets & folder hierarchies', icon: HardDrive, accentColor: 'text-amber-500', keywords: ['files', 'storage', 'cloud', 'folder', 'upload'] },
      { id: 'docs', title: 'Google Docs Specifications', description: 'Technical documentation & specifications editor', icon: FileText, accentColor: 'text-blue-500', keywords: ['docs', 'editor', 'spec', 'pages'] },
      { id: 'sheets', title: 'Google Sheets Financial Models', description: 'Sprint velocity, financial tables & models', icon: FileSpreadsheet, accentColor: 'text-emerald-500', keywords: ['spreadsheet', 'sheets', 'excel', 'data', 'table'] },
      { id: 'slides', title: 'Google Slides Decks', description: 'QBR, architecture & investor presentations', icon: Presentation, accentColor: 'text-amber-600', keywords: ['slides', 'presentation', 'deck', 'powerpoint'] },
      { id: 'tasks', title: 'Google Tasks Action Items', description: 'Milestone tracking, action items & checklists', icon: ListTodo, accentColor: 'text-blue-600', keywords: ['tasks', 'todo', 'checklist', 'actions'] },
      { id: 'forms', title: 'Google Forms & Audits', description: 'Compliance questionnaires & retrospective responses', icon: ListChecks, accentColor: 'text-purple-500', keywords: ['form', 'survey', 'audit', 'quiz'] },
      { id: 'keep', title: 'Google Keep Notes', description: 'Pinned runbooks, operational notes & scratchpads', icon: StickyNote, accentColor: 'text-amber-500', keywords: ['notes', 'scratchpad', 'runbook', 'memo'] },
      { id: 'meet', title: 'Google Meet Spaces', description: 'Video rooms, enterprise calls & recordings', icon: Video, accentColor: 'text-teal-500', keywords: ['meet', 'video', 'conference', 'call'] },
      { id: 'contacts', title: 'Google Contacts Directory', description: 'Personnel directory, stakeholders & contact cards', icon: Contact, accentColor: 'text-blue-400', keywords: ['contacts', 'people', 'team', 'phone', 'directory'] },
      { id: 'classroom', title: 'Google Classroom Cohorts', description: 'Curriculum, coursework & team training courses', icon: GraduationCap, accentColor: 'text-amber-500', keywords: ['classroom', 'course', 'training', 'education', 'cohort'] },
    ];

    googleServices.forEach((srv) => {
      list.push({
        id: `srv-${srv.id}`,
        title: srv.title,
        description: srv.description,
        category: 'Google Workspace',
        icon: srv.icon,
        accentColor: srv.accentColor,
        keywords: [srv.id, ...srv.keywords],
        action: () => {
          onSelectView(srv.id);
          onClose();
        },
      });
    });

    // 3. Platform Tools
    list.push(
      {
        id: 'nav-workspace',
        title: 'Workspace File Tree',
        description: 'Navigate modular workspace hierarchy and folders',
        category: 'Platform Tools',
        icon: FolderTree,
        accentColor: 'text-emerald-600 dark:text-emerald-400',
        keywords: ['workspace', 'folders', 'tree', 'directory', 'explorer'],
        action: () => {
          onSelectView('workspace');
          onClose();
        },
      },
      {
        id: 'nav-calendar',
        title: 'Bi-directional Calendar',
        description: 'Synchronized schedule across internal and Google events',
        category: 'Platform Tools',
        icon: Calendar,
        accentColor: 'text-blue-600 dark:text-blue-400',
        keywords: ['calendar', 'events', 'schedule', 'planning', 'agenda'],
        action: () => {
          onSelectView('calendar');
          onClose();
        },
      },
      {
        id: 'nav-team',
        title: 'Team Hierarchy & Org Chart',
        description: 'Inspect executive roles, reporting lines, and staffing',
        category: 'Platform Tools',
        icon: Users,
        accentColor: 'text-purple-600 dark:text-purple-400',
        keywords: ['team', 'org', 'chart', 'hierarchy', 'members', 'staff'],
        action: () => {
          onSelectView('team');
          onClose();
        },
      },
      {
        id: 'nav-workflows',
        title: 'Automation Engine & RRULE',
        description: 'Configure event-driven triggers and recurring automations',
        category: 'Platform Tools',
        icon: Workflow,
        accentColor: 'text-amber-600 dark:text-amber-400',
        keywords: ['workflow', 'automation', 'rrule', 'trigger', 'cron'],
        action: () => {
          onSelectView('workflows');
          onClose();
        },
      },
      {
        id: 'nav-rbac',
        title: 'RBAC Permission Matrix',
        description: 'Audit role-based access control policies & entitlements',
        category: 'Platform Tools',
        icon: ShieldCheck,
        accentColor: 'text-indigo-600 dark:text-indigo-400',
        keywords: ['rbac', 'security', 'permissions', 'roles', 'access', 'audit'],
        action: () => {
          onSelectView('rbac');
          onClose();
        },
      },
      {
        id: 'nav-sro-log',
        title: 'SRO Activity Log & Audit Trail',
        description: '10 CFR 50 App B immutable record of licensed operator overrides & hashes',
        category: 'Platform Tools',
        icon: ShieldAlert,
        accentColor: 'text-amber-600 dark:text-amber-400',
        badge: '10 CFR 50',
        keywords: ['sro', 'override', 'audit', '10 cfr 50', 'nureg-0700', 'log', 'reactor', 'nuclear', 'oklo', 'sha256', 'supervisory'],
        action: () => {
          onSelectView('sro_log');
          onClose();
        },
      }
    );

    // 4. Documents
    documents.forEach((doc) => {
      list.push({
        id: `doc-${doc.id}`,
        title: doc.title,
        description: `Modified in folder ${doc.folderId} · ${doc.tags.join(', ')}`,
        category: 'Documents',
        icon: FileText,
        accentColor: 'text-slate-500 dark:text-slate-400',
        badge: doc.tags[0] || 'Doc',
        keywords: ['doc', doc.title.toLowerCase(), ...doc.tags.map((t) => t.toLowerCase())],
        action: () => {
          onSelectDocument(doc.id);
          onSelectView('workspace');
          onClose();
        },
      });
    });

    return list;
  }, [quickActionsConfig, documents, onSelectView, onSelectDocument, onClose]);

  // Filter commands by query
  const filteredCommands = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allCommands;

    return allCommands.filter((cmd) => {
      return (
        cmd.title.toLowerCase().includes(q) ||
        cmd.description.toLowerCase().includes(q) ||
        cmd.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [allCommands, query]);

  // Group commands by category
  const groupedCommands = useMemo(() => {
    const groups: Record<string, CommandItem[]> = {};
    filteredCommands.forEach((cmd) => {
      if (!groups[cmd.category]) {
        groups[cmd.category] = [];
      }
      groups[cmd.category].push(cmd);
    });
    return groups;
  }, [filteredCommands]);

  // Flattened array for keyboard index mapping
  const flatVisibleCommands = useMemo(() => {
    const list: CommandItem[] = [];
    ['Quick Actions', 'Google Workspace', 'Platform Tools', 'Documents'].forEach((cat) => {
      if (groupedCommands[cat]) {
        list.push(...groupedCommands[cat]);
      }
    });
    return list;
  }, [groupedCommands]);

  // Ensure selectedIndex is always within bounds
  useEffect(() => {
    setSelectedIndex((prev) => {
      if (flatVisibleCommands.length === 0) return 0;
      if (prev >= flatVisibleCommands.length) return flatVisibleCommands.length - 1;
      return prev;
    });
  }, [flatVisibleCommands.length]);

  // Handle keyboard navigation inside the palette
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, flatVisibleCommands.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + flatVisibleCommands.length) % Math.max(1, flatVisibleCommands.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const selected = flatVisibleCommands[selectedIndex];
      if (selected) {
        selected.action();
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette and Global Search"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-start justify-center pt-14 sm:pt-20 px-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl overflow-hidden animate-scale-in flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <Search className="w-5 h-5 text-slate-400 mr-3 shrink-0" aria-hidden="true" />
          <input
            ref={searchInputRef}
            id="command-palette-search-input"
            type="text"
            placeholder="Type a command or search documents, calendar, theme..."
            aria-label="Search documents and platform commands"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                searchInputRef.current?.focus();
              }}
              className="mr-2 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-1.5 py-0.5 rounded"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dedicated Quick Action Buttons Bar (Always accessible when query is empty or general) */}
        {!query && (
          <div className="px-4 pt-3.5 pb-3 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-950/40 shrink-0">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Common Quick Actions
              </span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                1-click triggers
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {quickActionsConfig.map((item) => {
                const IconComponent = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.action}
                    className="flex items-start gap-2.5 p-2 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700/80 hover:border-indigo-500/60 dark:hover:border-indigo-400/60 hover:shadow-xs transition-all text-left group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <div className={`p-1.5 rounded-lg border shrink-0 transition-transform group-hover:scale-105 ${item.accentColor}`}>
                      <IconComponent className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                          {item.title}
                        </span>
                        {item.shortcut && (
                          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[9px] font-mono font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-700/60 rounded border border-slate-200 dark:border-slate-600 shrink-0">
                            {item.shortcut}
                          </kbd>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {item.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Scrollable Command & Matching List */}
        <div
          ref={listContainerRef}
          className="flex-1 overflow-y-auto p-2 space-y-4 min-h-[160px]"
        >
          {flatVisibleCommands.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching commands or documents found for &quot;{query}&quot;.
            </div>
          ) : (
            ['Quick Actions', 'Google Workspace', 'Platform Tools', 'Documents'].map((categoryName) => {
              const categoryCommands = groupedCommands[categoryName];
              if (!categoryCommands || categoryCommands.length === 0) return null;

              return (
                <div key={categoryName} className="space-y-1">
                  <div className="px-3 py-1 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center justify-between">
                    <span>{categoryName}</span>
                    <span className="font-mono text-[9px] text-slate-400">
                      {categoryCommands.length}
                    </span>
                  </div>

                  {categoryCommands.map((cmd) => {
                    const currentIndex = flatVisibleCommands.findIndex((c) => c.id === cmd.id);
                    const isSelected = currentIndex === selectedIndex;
                    const IconComponent = cmd.icon;

                    return (
                      <button
                        key={cmd.id}
                        type="button"
                        onClick={cmd.action}
                        onMouseEnter={() => setSelectedIndex(currentIndex)}
                        className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-xl transition-all text-left group focus-visible:outline-hidden ${
                          isSelected
                            ? 'bg-indigo-50/90 dark:bg-indigo-950/60 text-indigo-950 dark:text-white shadow-2xs'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 mr-3">
                          <div
                            className={`p-1.5 rounded-lg shrink-0 transition-colors ${
                              isSelected
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <IconComponent className="w-3.5 h-3.5" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-medium truncate">{cmd.title}</span>
                              {cmd.id === 'quick-google-sso' && isGoogleAuthenticated() && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] text-emerald-600 dark:text-emerald-400 font-medium">
                                  <CheckCircle2 className="w-2.5 h-2.5" />
                                  Active
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              {cmd.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {cmd.shortcut && (
                            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded">
                              {cmd.shortcut}
                            </kbd>
                          )}
                          {cmd.badge && (
                            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                              {cmd.badge}
                            </span>
                          )}
                          <ArrowRight
                            className={`w-3.5 h-3.5 transition-transform ${
                              isSelected
                                ? 'text-indigo-600 dark:text-indigo-400 translate-x-0.5'
                                : 'text-slate-400 group-hover:translate-x-0.5'
                            }`}
                            aria-hidden="true"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        {/* Footer Navigation Hints */}
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 font-mono text-[10px] bg-white dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">↑</kbd>
              <kbd className="px-1.5 py-0.5 font-mono text-[10px] bg-white dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">↓</kbd>
              <span>to navigate</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 font-mono text-[10px] bg-white dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 inline-flex items-center">
                <CornerDownLeft className="w-2.5 h-2.5 mr-0.5" />
                Enter
              </kbd>
              <span>to select</span>
            </span>
          </div>
          <span className="font-mono text-[10px]">ESC to close</span>
        </div>
      </div>
    </div>
  );
};
