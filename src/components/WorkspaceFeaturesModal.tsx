/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  LayoutDashboard,
  FolderTree,
  Calendar,
  Workflow,
  ShieldCheck,
  Settings,
  Users,
  Network,
  Mail,
  HardDrive,
  FileSpreadsheet,
  FileText,
  Presentation,
  ListTodo,
  Globe,
  MessageSquare,
  ListChecks,
  StickyNote,
  Video,
  Contact,
  GraduationCap,
  X,
  Check,
  Sliders,
  Sparkles,
  Lock,
  Search,
  RotateCcw,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import { ViewMode, Workspace } from '../types';

export interface FeatureDefinition {
  id: ViewMode;
  name: string;
  category: 'core' | 'productivity' | 'collaboration' | 'infrastructure';
  categoryLabel: string;
  description: string;
  icon: React.ElementType;
  isEssential?: boolean;
}

export const ALL_FEATURES: FeatureDefinition[] = [
  // Core Operations
  {
    id: 'dashboard',
    name: 'Executive Dashboard',
    category: 'core',
    categoryLabel: 'Core Operations',
    description: 'KPI performance metrics, 7-day D3 velocity chart, and real-time audit stream.',
    icon: LayoutDashboard,
    isEssential: true,
  },
  {
    id: 'workspace',
    name: 'Workspace Specifications',
    category: 'core',
    categoryLabel: 'Core Operations',
    description: 'Hierarchical specification tree, Markdown editor, version history, and diff inspector.',
    icon: FolderTree,
  },
  {
    id: 'calendar',
    name: 'Calendar & Schedule Sync',
    category: 'core',
    categoryLabel: 'Core Operations',
    description: 'Bi-directional calendar synchronization across Google Calendar and Microsoft Outlook.',
    icon: Calendar,
  },
  {
    id: 'workflows',
    name: 'Automations & RRULE',
    category: 'core',
    categoryLabel: 'Core Operations',
    description: 'Event-driven triggers, conditional actions, and recurring automation rule pipelines.',
    icon: Workflow,
  },
  {
    id: 'rbac',
    name: 'Access Control (RBAC)',
    category: 'core',
    categoryLabel: 'Core Operations',
    description: 'Role-based access matrix, attribute inheritance, and compliance policy enforcement.',
    icon: ShieldCheck,
  },

  // Productivity Suite
  {
    id: 'drive',
    name: 'Google Drive Files',
    category: 'productivity',
    categoryLabel: 'Productivity Suite',
    description: 'Browse, import, and search shared Google Drive cloud files and engineering assets.',
    icon: HardDrive,
  },
  {
    id: 'docs',
    name: 'Google Docs',
    category: 'productivity',
    categoryLabel: 'Productivity Suite',
    description: 'Collaborative document authoring integrated with Google Workspace APIs.',
    icon: FileText,
  },
  {
    id: 'sheets',
    name: 'Google Sheets',
    category: 'productivity',
    categoryLabel: 'Productivity Suite',
    description: 'Telemetry spreadsheets, budget calculators, and financial data grids.',
    icon: FileSpreadsheet,
  },
  {
    id: 'slides',
    name: 'Google Slides',
    category: 'productivity',
    categoryLabel: 'Productivity Suite',
    description: 'Slide deck presentations for architecture reviews and executive summaries.',
    icon: Presentation,
  },
  {
    id: 'tasks',
    name: 'Google Tasks',
    category: 'productivity',
    categoryLabel: 'Productivity Suite',
    description: 'Task checklists, actionable subtasks, and personal to-do synchronization.',
    icon: ListTodo,
  },
  {
    id: 'keep',
    name: 'Google Keep',
    category: 'productivity',
    categoryLabel: 'Productivity Suite',
    description: 'Quick operational notes, pinned checklists, and color-coded memos.',
    icon: StickyNote,
  },

  // Collaboration & Communications
  {
    id: 'gmail',
    name: 'Gmail & Communications',
    category: 'collaboration',
    categoryLabel: 'Communications & Collaboration',
    description: 'Inbound customer dispatch, off-taker communication threads, and email notifications.',
    icon: Mail,
  },
  {
    id: 'chat',
    name: 'Google Chat',
    category: 'collaboration',
    categoryLabel: 'Communications & Collaboration',
    description: 'Real-time spaces, direct team messaging, and threaded operational alerts.',
    icon: MessageSquare,
  },
  {
    id: 'meet',
    name: 'Google Meet',
    category: 'collaboration',
    categoryLabel: 'Communications & Collaboration',
    description: 'Scheduled video calls, operational briefings, and screen-sharing sessions.',
    icon: Video,
  },
  {
    id: 'forms',
    name: 'Google Forms',
    category: 'collaboration',
    categoryLabel: 'Communications & Collaboration',
    description: 'Safety check surveys, incident reporting forms, and stakeholder questionnaires.',
    icon: ListChecks,
  },
  {
    id: 'contacts',
    name: 'Google Contacts',
    category: 'collaboration',
    categoryLabel: 'Communications & Collaboration',
    description: 'Shared customer, supplier, and regulatory contact directory.',
    icon: Contact,
  },
  {
    id: 'classroom',
    name: 'Google Classroom',
    category: 'collaboration',
    categoryLabel: 'Communications & Collaboration',
    description: 'Nuclear operations training courses, coursework submissions, and staff certifications.',
    icon: GraduationCap,
  },

  // Infrastructure & Management
  {
    id: 'team',
    name: 'Team Hierarchy & Org Chart',
    category: 'infrastructure',
    categoryLabel: 'Infrastructure & Management',
    description: 'Interactive organizational tree, department rosters, and reporting structures.',
    icon: Users,
  },
  {
    id: 'bridges',
    name: 'Workspace Cross-Sync Bridges',
    category: 'infrastructure',
    categoryLabel: 'Infrastructure & Management',
    description: 'Cross-workspace document synchronization and multi-tenant data federation mesh.',
    icon: Network,
  },
  {
    id: 'maps',
    name: 'Global Offices & Maps',
    category: 'infrastructure',
    categoryLabel: 'Infrastructure & Management',
    description: 'Interactive Google Maps GIS layer tracking facilities, powerhouse sites, and offices.',
    icon: Globe,
  },
  {
    id: 'settings',
    name: 'Platform Settings',
    category: 'infrastructure',
    categoryLabel: 'Infrastructure & Management',
    description: 'Residency region settings, workspace configuration, and system preferences.',
    icon: Settings,
    isEssential: true,
  },
];

export const PRESET_PROFILES: {
  name: string;
  description: string;
  features: ViewMode[];
}[] = [
  {
    name: 'Full Enterprise Suite',
    description: 'All 21 modules enabled for comprehensive executive and engineering execution.',
    features: ALL_FEATURES.map((f) => f.id),
  },
  {
    name: 'Engineering & Architecture',
    description: 'Core specs, automations, security RBAC, org charts, and global plant maps.',
    features: [
      'dashboard',
      'workspace',
      'workflows',
      'rbac',
      'team',
      'maps',
      'bridges',
      'settings',
    ],
  },
  {
    name: 'Productivity & Documentation',
    description: 'Focused on document authoring, spreadsheets, slides, drive files, and tasks.',
    features: [
      'dashboard',
      'workspace',
      'calendar',
      'drive',
      'docs',
      'sheets',
      'slides',
      'tasks',
      'keep',
      'settings',
    ],
  },
  {
    name: 'Communications & Operations',
    description: 'Optimized for meetings, messaging, dispatch emails, contacts, and forms.',
    features: [
      'dashboard',
      'workspace',
      'calendar',
      'gmail',
      'chat',
      'meet',
      'contacts',
      'forms',
      'settings',
    ],
  },
  {
    name: 'Focused Minimal Operator',
    description: 'Essential cockpit with only Dashboard, Specifications, Calendar, and Settings.',
    features: ['dashboard', 'workspace', 'calendar', 'settings'],
  },
];

interface WorkspaceFeaturesModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaces: Workspace[];
  activeWorkspaceId: string;
  onUpdateWorkspaceFeatures: (workspaceId: string, features: ViewMode[]) => void;
  onSelectWorkspace?: (ws: Workspace) => void;
}

export const WorkspaceFeaturesModal: React.FC<WorkspaceFeaturesModalProps> = ({
  isOpen,
  onClose,
  workspaces,
  activeWorkspaceId,
  onUpdateWorkspaceFeatures,
  onSelectWorkspace,
}) => {
  const [selectedWsId, setSelectedWsId] = useState<string>(activeWorkspaceId);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [savedToast, setSavedToast] = useState(false);

  // Sync selected workspace when modal opens or active workspace changes
  useEffect(() => {
    setSelectedWsId(activeWorkspaceId);
  }, [activeWorkspaceId, isOpen]);

  const targetWorkspace = useMemo(() => {
    return (
      workspaces.find((w) => w.id === selectedWsId) ||
      workspaces[0] || {
        id: 'ws_1',
        name: 'Workspace',
        description: '',
        region: '',
        createdAt: '',
        enabledFeatures: ALL_FEATURES.map((f) => f.id),
      }
    );
  }, [workspaces, selectedWsId]);

  // Current working set of enabled features for the selected workspace
  const [currentFeatures, setCurrentFeatures] = useState<ViewMode[]>(() => {
    return targetWorkspace.enabledFeatures || ALL_FEATURES.map((f) => f.id);
  });

  // Keep currentFeatures in sync whenever targetWorkspace changes
  useEffect(() => {
    setCurrentFeatures(
      targetWorkspace.enabledFeatures && targetWorkspace.enabledFeatures.length > 0
        ? targetWorkspace.enabledFeatures
        : ALL_FEATURES.map((f) => f.id)
    );
  }, [targetWorkspace]);

  // Handle ESC key inside modal (WCAG 2.1.2)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleFeature = (id: ViewMode) => {
    const isEssential = ALL_FEATURES.find((f) => f.id === id)?.isEssential;
    if (isEssential) return; // Cannot disable essential features

    setCurrentFeatures((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      } else {
        return [...prev, id];
      }
    });
  };

  const applyPreset = (presetFeatures: ViewMode[]) => {
    // Ensure essential features are always retained
    const withEssentials = Array.from(
      new Set([...presetFeatures, 'dashboard' as ViewMode, 'settings' as ViewMode])
    );
    setCurrentFeatures(withEssentials);
  };

  const handleSave = () => {
    onUpdateWorkspaceFeatures(targetWorkspace.id, currentFeatures);
    setSavedToast(true);
    setTimeout(() => {
      setSavedToast(false);
      onClose();
    }, 1000);
  };

  const filteredFeatures = ALL_FEATURES.filter((f) => {
    const matchesCat = activeCategory === 'all' || f.category === activeCategory;
    const matchesQuery =
      !searchQuery ||
      f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesQuery;
  });

  const categories = [
    { id: 'all', label: 'All Modules' },
    { id: 'core', label: 'Core Operations' },
    { id: 'productivity', label: 'Productivity Suite' },
    { id: 'collaboration', label: 'Communications' },
    { id: 'infrastructure', label: 'Infrastructure' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workspace-features-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden text-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <Sliders className="w-4 h-4" />
              </div>
              <h2
                id="workspace-features-modal-title"
                className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight"
              >
                Customize Workspace Features
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Tailor navigation modules and visible workflows individually for each workspace. Adjusting active features updates the sidebar navigation and cockpit layout.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 shrink-0"
            aria-label="Close feature customization dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Workspace Switcher Bar inside Modal */}
        <div className="px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-slate-700 dark:text-slate-300 shrink-0">
              Target Workspace:
            </span>
            <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
              {workspaces.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => setSelectedWsId(ws.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap border ${
                    selectedWsId === ws.id
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750'
                  }`}
                >
                  <span>{ws.name}</span>
                  {ws.id === activeWorkspaceId && (
                    <span className="ml-1.5 opacity-80 text-[10px] uppercase font-mono tracking-wider">
                      (Active)
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-mono text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
              {currentFeatures.length}
            </span>
            <span>of {ALL_FEATURES.length} features active</span>
          </div>
        </div>

        {/* Presets Row */}
        <div className="px-4 sm:px-6 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2 bg-white dark:bg-slate-900 text-xs">
          <span className="font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1 shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Preset Profiles:</span>
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESET_PROFILES.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => applyPreset(preset.features)}
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/70 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 border border-slate-200 dark:border-slate-700 transition-colors"
                title={preset.description}
              >
                {preset.name}
              </button>
            ))}
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="px-4 sm:px-6 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-950/30">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeCategory === cat.id
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search features..."
              className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Features Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
          {filteredFeatures.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No features match your search query.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredFeatures.map((feature) => {
                const Icon = feature.icon;
                const isEnabled = currentFeatures.includes(feature.id);
                const isEssential = Boolean(feature.isEssential);

                return (
                  <div
                    key={feature.id}
                    onClick={() => !isEssential && toggleFeature(feature.id)}
                    className={`p-3.5 rounded-xl border transition-all flex items-start gap-3 select-none group ${
                      isEnabled
                        ? 'bg-indigo-50/50 dark:bg-indigo-950/25 border-indigo-300 dark:border-indigo-700/80 shadow-2xs'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 hover:bg-slate-50/70 dark:hover:bg-slate-850/50 hover:shadow-xs'
                    } ${isEssential ? 'cursor-default' : 'cursor-pointer'}`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                        isEnabled
                          ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 group-hover:bg-slate-200 dark:group-hover:bg-slate-700'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-bold truncate transition-colors ${
                            isEnabled
                              ? 'text-indigo-950 dark:text-white'
                              : 'text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
                          }`}
                        >
                          {feature.name}
                        </span>
                        {isEssential ? (
                          <span
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded"
                            title="Required core module"
                          >
                            <Lock className="w-3 h-3 text-slate-400" />
                            <span>Required</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isEnabled}
                            aria-label={`Toggle ${feature.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFeature(feature.id);
                            }}
                            className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500 shrink-0 ${
                              isEnabled
                                ? 'bg-indigo-600 dark:bg-indigo-500'
                                : 'bg-slate-300 dark:bg-slate-700 hover:bg-slate-400 dark:hover:bg-slate-600'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform absolute top-0.5 left-0.5 ${
                                isEnabled ? 'translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        )}
                      </div>

                      <p
                        className={`text-[11px] leading-snug line-clamp-2 transition-colors ${
                          isEnabled
                            ? 'text-slate-600 dark:text-slate-300'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {feature.description}
                      </p>

                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 pt-0.5">
                        {feature.categoryLabel}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            {savedToast ? (
              <span className="flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <span>Features updated for {targetWorkspace.name}!</span>
              </span>
            ) : (
              <span>Customizations save directly to workspace profile.</span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-colors"
            >
              <Check className="w-4 h-4" />
              <span>Save & Apply Features</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
