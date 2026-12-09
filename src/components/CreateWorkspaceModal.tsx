/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Layers,
  X,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  FolderTree,
  FileText,
  Plus,
  Trash2,
  Sparkles,
  ChevronDown,
  ChevronRight,
  FolderPlus,
  FilePlus2,
  BookmarkPlus,
  Briefcase,
  Kanban,
  Check,
} from 'lucide-react';
import {
  Workspace,
  FolderItem,
  DocumentItem,
  WorkspaceStructureTemplate,
  TemplateFolderDef,
  TemplateDocumentDef,
} from '../types';

// Enterprise Workspace Naming Standard:
export const WORKSPACE_NAME_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9\s\-_]{1,62}[A-Za-z0-9])$/;
export const WORKSPACE_NAME_PATTERN = '^[A-Za-z0-9](?:[A-Za-z0-9\\s\\-_]{1,62}[A-Za-z0-9])$';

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

// Built-in Enterprise Workspace Structure Templates
export const DEFAULT_WORKSPACE_TEMPLATES: WorkspaceStructureTemplate[] = [
  {
    id: 'tpl_blank',
    name: 'Blank Workspace',
    description: 'Clean slate container with an initial General folder and starter specification note.',
    isCustom: false,
    folders: [
      { id: 'f_general', name: 'General & Notes', color: 'slate' },
    ],
    documents: [
      {
        id: 'doc_starter',
        title: 'Workspace Charter & Overview',
        folderId: 'f_general',
        tags: ['Charter', 'Overview'],
        content: `# Workspace Charter\n\nWelcome to your new workspace container.\n\n## Quick Start\n- Add technical specifications or project documentation.\n- Structure folders by team, epic, or project milestones.\n- Connect automated workflows and calendar synchronization.`,
      },
    ],
  },
  {
    id: 'tpl_project_management',
    name: 'Project Management & Agile',
    description: 'Complete agile framework pre-populated with Sprint Backlogs, Architecture RFCs, Roadmaps, and Retrospectives.',
    isCustom: false,
    folders: [
      {
        id: 'f_sprint',
        name: 'Sprint Planning & Backlog',
        color: 'indigo',
        subfolders: [
          { id: 'f_sprint_active', name: 'Active Sprint 42' },
          { id: 'f_sprint_backlog', name: 'Product Backlog' },
        ],
      },
      { id: 'f_rfcs', name: 'Architecture Decisions & RFCs', color: 'blue' },
      { id: 'f_roadmap', name: 'Milestones & Release Roadmaps', color: 'emerald' },
      { id: 'f_meetings', name: 'Team Standups & Retrospectives', color: 'amber' },
    ],
    documents: [
      {
        id: 'doc_pm_roadmap',
        title: 'Q1 Technical Roadmap & Deliverables',
        folderId: 'f_roadmap',
        tags: ['Roadmap', 'Strategy', 'Q1'],
        content: `# Q1 Technical Roadmap\n\n## Strategic Milestones\n1. **Event Streaming Sharding**: Complete multi-region replication.\n2. **Passkey & Biometric Auth**: Roll out FIDO2 enterprise identity.\n3. **Real-Time Canvas Collaboration**: Zero-latency collaborative editor.`,
      },
      {
        id: 'doc_pm_sprint',
        title: 'Sprint 42 Goals & Task Allocation',
        folderId: 'f_sprint_active',
        tags: ['Sprint', 'Tasks', 'Backlog'],
        content: `# Sprint 42 Charter\n\n**Sprint Goal**: Harden event-bus fault tolerance and verify disaster recovery failover under high-load benchmarks.\n\n## Committed Epics\n- [ ] Latency budget verification (< 45ms P99)\n- [ ] RBAC policy inheritance audit\n- [ ] Automated regression test pass`,
      },
      {
        id: 'doc_pm_adr',
        title: 'ADR-001 High-Throughput Event Streaming Architecture',
        folderId: 'f_rfcs',
        tags: ['Architecture', 'ADR', 'RFC'],
        content: `# ADR-001: Event Bus Streaming\n\n## Context\nWe require an event streaming backbone capable of handling 50k events/sec across multi-region datacenters.\n\n## Decision\nImplement partitioned WebSocket streams with SQLite WAL local caching and guaranteed at-least-once semantics.\n\n## Consequences\nReduces client bandwidth usage by 40% while preserving strict causal consistency.`,
      },
      {
        id: 'doc_pm_standup',
        title: 'Weekly Engineering Standup Notes',
        folderId: 'f_meetings',
        tags: ['Standup', 'Notes', 'Agile'],
        content: `# Engineering Standup\n\n**Cadence**: Every Tuesday 10:00 AM UTC\n\n## Agenda\n- Blocker triage\n- Cross-workspace bridge sync verification\n- Incident post-mortem review`,
      },
    ],
  },
  {
    id: 'tpl_crm',
    name: 'CRM & Client Off-Takers',
    description: 'Designed for enterprise accounts, Power Purchase Agreements (PPAs), pipeline discovery, and stakeholder minutes.',
    isCustom: false,
    folders: [
      { id: 'f_accounts', name: 'Industrial Off-Taker Accounts', color: 'rose' },
      { id: 'f_contracts', name: 'Power Purchase Agreements (PPAs)', color: 'amber' },
      { id: 'f_pipeline', name: 'Sales Pipeline & Discovery', color: 'blue' },
      { id: 'f_qbr', name: 'Executive QBRs & Minutes', color: 'purple' },
    ],
    documents: [
      {
        id: 'doc_crm_directory',
        title: 'Tier-1 Enterprise Off-Taker Master Directory',
        folderId: 'f_accounts',
        tags: ['CRM', 'Enterprise', 'Accounts'],
        content: `# Enterprise Off-Takers Directory\n\n| Account Name | Primary Contact | Sector | Baseload Capacity (MW) | PPA Status |\n| :--- | :--- | :--- | :--- | :--- |\n| Helios AI Compute | Elena Vance | Hyperscale Datacenter | 50 MW | Active Term Sheet |\n| Pacific Microchip Foundry | Kenji Sato | Semiconductor Fab | 30 MW | Executed PPA |\n| Aurora Metal Refineries | David K. | Industrial Electrolysis | 20 MW | Discovery Stage |`,
      },
      {
        id: 'doc_crm_ppa',
        title: 'Master PPA Terms & Tariff Schedule',
        folderId: 'f_contracts',
        tags: ['PPA', 'Legal', 'Tariffs'],
        content: `# Master Power Purchase Agreement (PPA)\n\n## Key Terms\n- **Term Duration**: 15-Year Take-or-Pay Structure.\n- **Baseload Guarantee**: 99.9% capacity availability factor.\n- **Inflation Hedging**: Fixed indexed escalations capped at 2.5% annually.`,
      },
      {
        id: 'doc_crm_discovery',
        title: 'AI Datacenter Power Demand Discovery Brief',
        folderId: 'f_pipeline',
        tags: ['Discovery', 'AI Infrastructure'],
        content: `# Hyperscale Datacenter Energy Brief\n\n## Demand Drivers\nRapid expansion of next-gen AI training clusters requires co-located, non-intermittent carbon-free baseload energy.\n\n## Solution Match\nAurora micro-powerhouse cluster providing direct-to-busbar 15MW units with zero grid queuing delay.`,
      },
    ],
  },
  {
    id: 'tpl_engineering_oklo',
    name: 'Fast-Fission Systems & Reactor Specs',
    description: 'Tailored for advanced nuclear engineering: liquid metal sodium heat-pipe physics, telemetry, and NRC NUREG-0700 compliance.',
    isCustom: false,
    folders: [
      { id: 'f_core', name: 'Reactor Physics & Core Neutronics', color: 'amber' },
      { id: 'f_thermal', name: 'Liquid Metal Sodium Heat-Pipe Telemetry', color: 'orange' },
      { id: 'f_nrc', name: 'NRC Licensing & NUREG-0700 Ergonomics', color: 'indigo' },
      { id: 'f_safety', name: 'Passive Safety & SCRAM Procedures', color: 'red' },
    ],
    documents: [
      {
        id: 'doc_oklo_heatpipe',
        title: 'Aurora Powerhouse Sodium Heat-Pipe Physics Spec',
        folderId: 'f_thermal',
        tags: ['Physics', 'Aurora', 'Heat-Pipes'],
        content: `# Sodium Heat-Pipe Thermal Specification\n\n## System Architecture\nUtilizes high-temperature alkali liquid metal heat pipes operating at nominal 650°C.\n\n### Passive Safety Mechanics\n- Inherent negative reactivity feedback coefficient.\n- Capillary-driven passive circulation requires zero electrical pump power.\n- Automated convective cooling provides indefinite decay heat removal under all postulated design-basis events.`,
      },
      {
        id: 'doc_oklo_nureg',
        title: 'NUREG-0700 Human-System Interface Verification',
        folderId: 'f_nrc',
        tags: ['NRC', 'Compliance', 'NUREG-0700'],
        content: `# NUREG-0700 Human Factors Engineering Review\n\n## Regulatory Conformance Checklist\n- [x] Control room alarm prioritization logic verified\n- [x] High-contrast alert indicator color palette (WCAG AAA compliant)\n- [x] Small-crew automation interface validated against human error modes\n- [x] Fail-safe passive override states clearly demarcated`,
      },
      {
        id: 'doc_oklo_scram',
        title: 'Passive Shutdown & SCRAM Verification Runbook',
        folderId: 'f_safety',
        tags: ['Safety', 'SCRAM', 'Passive'],
        content: `# Passive Trip & SCRAM Protocol\n\n## Automatic Protective Features\n1. **Thermal Expansion Reactivity Shutdown**: Natural core expansion terminates fission chain reaction upon elevated temperatures.\n2. **Gravity-Assisted Control Rod Insertion**: Mechanically unlatched on loss-of-station-power.\n3. **Heat Pipe Convection**: Direct heat transfer to ambient air heat exchangers.`,
      },
    ],
  },
  {
    id: 'tpl_compliance',
    name: 'SOC2 & Cloud Security Compliance',
    description: 'Security policies, continuous audit evidence, disaster recovery runbooks, and encryption matrices.',
    isCustom: false,
    folders: [
      { id: 'f_sec_policies', name: 'Security & Access Policies', color: 'emerald' },
      { id: 'f_sec_audits', name: 'Audit Evidence & Control Testing', color: 'teal' },
      { id: 'f_sec_dr', name: 'Disaster Recovery & Incident Response', color: 'blue' },
    ],
    documents: [
      {
        id: 'doc_sec_soc2',
        title: 'SOC2 Type II Control Mapping & Encryption Standards',
        folderId: 'f_sec_policies',
        tags: ['Security', 'SOC2', 'Encryption'],
        content: `# SOC2 Type II Security Standard\n\n## Trust Services Criteria\n- **CC6.1**: AES-256 at rest, TLS 1.3 in transit.\n- **CC6.3**: Granular Role-Based Access Control (RBAC) with quarterly access re-certification.\n- **CC7.1**: Real-time audit log streaming to immutable tamper-evident storage.`,
      },
      {
        id: 'doc_sec_dr',
        title: 'Multi-Region Disaster Recovery & RTO/RPO SLAs',
        folderId: 'f_sec_dr',
        tags: ['DR', 'Business Continuity', 'SLAs'],
        content: `# Disaster Recovery Plan\n\n## Metrics\n- **Recovery Time Objective (RTO)**: < 15 minutes.\n- **Recovery Point Objective (RPO)**: < 60 seconds across primary and replica cloud regions.`,
      },
    ],
  },
];

const LOCAL_STORAGE_CUSTOM_TEMPLATES_KEY = 'quire_custom_workspace_templates';
const LEGACY_STORAGE_CUSTOM_TEMPLATES_KEY = 'nexuspm_custom_workspace_templates';

interface CreateWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: { name: string };
  onCreateWorkspace: (
    newWorkspace: Workspace,
    folders: FolderItem[],
    documents: DocumentItem[]
  ) => void;
}

export const CreateWorkspaceModal: React.FC<CreateWorkspaceModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onCreateWorkspace,
}) => {
  // Form State
  const [newWsName, setNewWsName] = useState('');
  const [newWsDesc, setNewWsDesc] = useState('');
  const [newWsRegion, setNewWsRegion] = useState('us-east-1 (N. Virginia)');
  const [wsNameTouched, setWsNameTouched] = useState(false);
  const [isInputShaking, setIsInputShaking] = useState(false);
  const wsInputRef = useRef<HTMLInputElement | null>(null);

  // Template State
  const [templates, setTemplates] = useState<WorkspaceStructureTemplate[]>(DEFAULT_WORKSPACE_TEMPLATES);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('tpl_blank');
  const [previewExpanded, setPreviewExpanded] = useState(false);

  // Custom Template Builder State
  const [isCreatingCustomTemplate, setIsCreatingCustomTemplate] = useState(false);
  const [customTplName, setCustomTplName] = useState('');
  const [customTplDesc, setCustomTplDesc] = useState('');
  const [customFolders, setCustomFolders] = useState<string[]>(['General', 'Specifications']);
  const [newFolderInput, setNewFolderInput] = useState('');
  const [customDocs, setCustomDocs] = useState<{ title: string; folderName: string; content: string }[]>([
    { title: 'Workspace Charter', folderName: 'General', content: '# Workspace Charter\n\nCustom template starter document.' },
  ]);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocFolder, setNewDocFolder] = useState('General');
  const [customBuilderError, setCustomBuilderError] = useState<string | null>(null);

  // Load custom templates from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_CUSTOM_TEMPLATES_KEY) || localStorage.getItem(LEGACY_STORAGE_CUSTOM_TEMPLATES_KEY);
      if (stored) {
        const parsed: WorkspaceStructureTemplate[] = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setTemplates([...DEFAULT_WORKSPACE_TEMPLATES, ...parsed]);
        }
      }
    } catch (err) {
      console.warn('Could not read custom templates from localStorage:', err);
    }
  }, []);

  // Handle ESC key and focus management (WCAG 2.1.2)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isCreatingCustomTemplate) {
          setIsCreatingCustomTemplate(false);
        } else {
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const timeout = setTimeout(() => {
      wsInputRef.current?.focus();
    }, 50);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timeout);
    };
  }, [isOpen, isCreatingCustomTemplate, onClose]);

  const saveCustomTemplatesToStorage = (updatedTemplates: WorkspaceStructureTemplate[]) => {
    try {
      const onlyCustom = updatedTemplates.filter((t) => t.isCustom);
      localStorage.setItem(LOCAL_STORAGE_CUSTOM_TEMPLATES_KEY, JSON.stringify(onlyCustom));
    } catch (err) {
      console.warn('Could not persist custom templates to localStorage:', err);
    }
  };

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId) || templates[0];

  const handleAddCustomFolder = () => {
    const trimmed = newFolderInput.trim();
    if (!trimmed) return;
    if (customFolders.includes(trimmed)) {
      setCustomBuilderError('A folder with this name already exists.');
      return;
    }
    setCustomFolders([...customFolders, trimmed]);
    setNewFolderInput('');
    setCustomBuilderError(null);
  };

  const handleRemoveCustomFolder = (folderToRemove: string) => {
    setCustomFolders(customFolders.filter((f) => f !== folderToRemove));
    // Remove or reassign docs in that folder
    setCustomDocs(customDocs.filter((d) => d.folderName !== folderToRemove));
  };

  const handleAddCustomDoc = () => {
    const titleTrimmed = newDocTitle.trim();
    if (!titleTrimmed) {
      setCustomBuilderError('Document title is required.');
      return;
    }
    setCustomDocs([
      ...customDocs,
      {
        title: titleTrimmed,
        folderName: newDocFolder || customFolders[0] || 'General',
        content: `# ${titleTrimmed}\n\nDraft specification initialized via custom template.`,
      },
    ]);
    setNewDocTitle('');
    setCustomBuilderError(null);
  };

  const handleRemoveCustomDoc = (index: number) => {
    setCustomDocs(customDocs.filter((_, i) => i !== index));
  };

  const handleSaveCustomTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTplName.trim()) {
      setCustomBuilderError('Template name is required.');
      return;
    }
    if (customFolders.length === 0) {
      setCustomBuilderError('Please add at least one folder to your template.');
      return;
    }

    const newTemplateId = `tpl_custom_${Date.now()}`;
    const mappedFolders: TemplateFolderDef[] = customFolders.map((fName, idx) => ({
      id: `cf_${idx}`,
      name: fName,
      color: 'indigo',
    }));

    const mappedDocs: TemplateDocumentDef[] = customDocs.map((doc, idx) => {
      const folderMatch = mappedFolders.find((f) => f.name === doc.folderName);
      return {
        id: `cdoc_${idx}`,
        title: doc.title,
        folderId: folderMatch?.id || mappedFolders[0]?.id,
        content: doc.content,
        tags: ['Custom', 'Template'],
      };
    });

    const newCustomTemplate: WorkspaceStructureTemplate = {
      id: newTemplateId,
      name: customTplName.trim(),
      description: customTplDesc.trim() || 'Custom user-created workspace structure template.',
      isCustom: true,
      folders: mappedFolders,
      documents: mappedDocs,
    };

    const nextTemplates = [...templates, newCustomTemplate];
    setTemplates(nextTemplates);
    saveCustomTemplatesToStorage(nextTemplates);
    setSelectedTemplateId(newTemplateId);
    setIsCreatingCustomTemplate(false);
    setCustomTplName('');
    setCustomTplDesc('');
    setCustomBuilderError(null);
  };

  const handleDeleteCustomTemplate = (tplId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextTemplates = templates.filter((t) => t.id !== tplId);
    setTemplates(nextTemplates);
    saveCustomTemplatesToStorage(nextTemplates);
    if (selectedTemplateId === tplId) {
      setSelectedTemplateId('tpl_blank');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setWsNameTouched(true);
    const validation = validateWorkspaceName(newWsName);
    if (!validation.isValid) {
      setIsInputShaking(false);
      setTimeout(() => {
        setIsInputShaking(true);
        wsInputRef.current?.focus();
      }, 10);
      return;
    }

    const wsId = `ws_${Date.now()}`;
    const newWs: Workspace = {
      id: wsId,
      name: newWsName.trim(),
      description: newWsDesc.trim() || 'New enterprise workspace container.',
      region: newWsRegion,
      createdAt: new Date().toISOString(),
      enabledFeatures: undefined, // All features enabled by default
    };

    // Pre-populate folders from selected template
    const createdFolders: FolderItem[] = [];
    const folderIdMapping: Record<string, string> = {};

    selectedTemplate.folders.forEach((tf, fIdx) => {
      const realFolderId = `f_${wsId}_${fIdx}`;
      folderIdMapping[tf.id] = realFolderId;

      createdFolders.push({
        id: realFolderId,
        name: tf.name,
        parentId: null,
        color: tf.color || 'indigo',
        expanded: true,
      });

      // Handle subfolders if defined
      if (tf.subfolders && tf.subfolders.length > 0) {
        tf.subfolders.forEach((sub, sIdx) => {
          const realSubId = `f_${wsId}_${fIdx}_sub_${sIdx}`;
          folderIdMapping[sub.id] = realSubId;
          createdFolders.push({
            id: realSubId,
            name: sub.name,
            parentId: realFolderId,
            color: tf.color || 'indigo',
            expanded: true,
          });
        });
      }
    });

    // Pre-populate documents from selected template
    const createdDocuments: DocumentItem[] = selectedTemplate.documents.map((td, dIdx) => {
      const realFolderId = td.folderId ? folderIdMapping[td.folderId] || createdFolders[0]?.id || null : null;
      return {
        id: `doc_${wsId}_${dIdx}`,
        title: td.title,
        folderId: realFolderId,
        content: td.content,
        updatedAt: new Date().toISOString(),
        author: currentUser.name,
        tags: td.tags || ['Initial', 'Template'],
        commentsCount: 0,
        isFavorite: false,
        verificationStatus: 'DRAFT',
      };
    });

    onCreateWorkspace(newWs, createdFolders, createdDocuments);
    onClose();

    // Reset Form
    setNewWsName('');
    setNewWsDesc('');
    setWsNameTouched(false);
    setIsInputShaking(false);
    setSelectedTemplateId('tpl_blank');
    setPreviewExpanded(false);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-workspace-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-xl p-5 sm:p-6 space-y-4 animate-scale-in max-h-[92vh] flex flex-col overflow-hidden text-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0 shadow-xs" aria-hidden="true">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h2 id="create-workspace-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                Create New Workspace
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Provision an isolated multi-tenant container with customized folder and document structures.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-4">
          <form id="create-workspace-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Workspace Name Input */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="ws-name-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Workspace Name <span className="text-indigo-600 dark:text-indigo-400">*</span>
                </label>
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                  {newWsName.trim().length}/64 chars
                </span>
              </div>

              <div className={`relative ${isInputShaking ? 'animate-shake' : ''}`}>
                <input
                  ref={wsInputRef}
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
                    if (isInputShaking) setIsInputShaking(false);
                  }}
                  onBlur={() => setWsNameTouched(true)}
                  onAnimationEnd={() => setIsInputShaking(false)}
                  placeholder="e.g. European Operations Hub"
                  aria-invalid={wsNameTouched && !validateWorkspaceName(newWsName).isValid}
                  aria-describedby="ws-name-validation-desc"
                  className={`w-full text-xs bg-slate-50 dark:bg-slate-800 border rounded-lg px-3 py-2 pr-9 text-slate-900 dark:text-white focus:outline-none transition-all ${
                    isInputShaking
                      ? 'border-red-500 ring-4 ring-red-500/50 animate-error-pulse dark:border-red-500'
                      : wsNameTouched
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
                    <AlertCircle className={`w-4 h-4 text-red-500 ${isInputShaking ? 'animate-bounce' : ''}`} />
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
            </div>

            {/* Template Selector Section */}
            <div className="p-3.5 bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-200/80 dark:border-indigo-800/60 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                  <FolderTree className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Workspace Template & Initial Structure</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCreatingCustomTemplate(!isCreatingCustomTemplate)}
                  className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-1 hover:underline"
                >
                  <Plus className="w-3 h-3" />
                  <span>{isCreatingCustomTemplate ? 'Close Template Creator' : 'Create Custom Template'}</span>
                </button>
              </div>

              {/* Custom Template Creator Sub-Panel */}
              {isCreatingCustomTemplate && (
                <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-indigo-300 dark:border-indigo-700 shadow-sm space-y-3 animate-fade-in text-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      Build Custom Workspace Template
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">Saved to your library</span>
                  </div>

                  {customBuilderError && (
                    <div role="alert" className="p-2 bg-red-50 dark:bg-red-950/40 border border-red-200 text-red-700 dark:text-red-300 rounded text-[11px] flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{customBuilderError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Template Name *
                      </label>
                      <input
                        type="text"
                        value={customTplName}
                        onChange={(e) => setCustomTplName(e.target.value)}
                        placeholder="e.g. Hardware QA Lab"
                        className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Description
                      </label>
                      <input
                        type="text"
                        value={customTplDesc}
                        onChange={(e) => setCustomTplDesc(e.target.value)}
                        placeholder="Brief summary of container purpose..."
                        className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  {/* Folders Management */}
                  <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      Pre-populated Folders ({customFolders.length})
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newFolderInput}
                        onChange={(e) => setNewFolderInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomFolder();
                          }
                        }}
                        placeholder="Folder name (e.g. Incident Runbooks)..."
                        className="flex-1 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1 text-slate-900 dark:text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomFolder}
                        className="px-2.5 py-1 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700 flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {customFolders.map((fName) => (
                        <span
                          key={fName}
                          className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded text-[11px] border border-slate-200 dark:border-slate-700"
                        >
                          <FolderTree className="w-3 h-3 text-indigo-500" />
                          <span>{fName}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomFolder(fName)}
                            className="p-0.5 text-slate-400 hover:text-red-500 ml-0.5"
                            title="Remove folder"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Initial Documents Management */}
                  <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      Initial Starter Documents ({customDocs.length})
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={newDocTitle}
                        onChange={(e) => setNewDocTitle(e.target.value)}
                        placeholder="Document title..."
                        className="sm:col-span-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1 text-slate-900 dark:text-white focus:outline-none"
                      />
                      <select
                        value={newDocFolder}
                        onChange={(e) => setNewDocFolder(e.target.value)}
                        className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-900 dark:text-white"
                      >
                        {customFolders.map((f) => (
                          <option key={f} value={f}>
                            In: {f}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={handleAddCustomDoc}
                        className="px-2.5 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg border border-indigo-200 dark:border-indigo-800 flex items-center gap-1"
                      >
                        <FilePlus2 className="w-3.5 h-3.5" />
                        Add Document to Template
                      </button>
                    </div>

                    <div className="space-y-1 max-h-24 overflow-y-auto">
                      {customDocs.map((doc, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-1.5 bg-slate-50 dark:bg-slate-850 rounded border border-slate-200 dark:border-slate-800 text-[11px]"
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <FileText className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="font-semibold text-slate-900 dark:text-white truncate">
                              {doc.title}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              (in {doc.folderName})
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomDoc(idx)}
                            className="text-slate-400 hover:text-red-500 p-0.5"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Save Custom Template Actions */}
                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setIsCreatingCustomTemplate(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveCustomTemplate}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs flex items-center gap-1"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      Save Template
                    </button>
                  </div>
                </div>
              )}

              {/* Template Select Dropdown */}
              <div>
                <label htmlFor="ws-template-select" className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Select Template
                </label>
                <div className="relative">
                  <select
                    id="ws-template-select"
                    value={selectedTemplateId}
                    onChange={(e) => setSelectedTemplateId(e.target.value)}
                    className="w-full text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 pr-8"
                  >
                    {templates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name} {tpl.isCustom ? '(Custom)' : ''} — {tpl.folders.length} folders, {tpl.documents.length} docs
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Active Template Summary Box */}
              <div className="p-3 bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-700/80 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {selectedTemplate.name}
                    </span>
                    <span
                      className={`text-[9px] uppercase font-mono px-1.5 py-0.2 rounded font-semibold ${
                        selectedTemplate.isCustom
                          ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-800'
                          : 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                      }`}
                    >
                      {selectedTemplate.isCustom ? 'Custom Template' : 'Standard'}
                    </span>
                  </div>

                  {selectedTemplate.isCustom && (
                    <button
                      type="button"
                      onClick={(e) => handleDeleteCustomTemplate(selectedTemplate.id, e)}
                      className="text-[11px] text-red-600 dark:text-red-400 hover:underline flex items-center gap-1"
                      title="Delete this custom template"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  {selectedTemplate.description}
                </p>

                {/* Metrics Badges */}
                <div className="flex items-center gap-3 pt-1 text-[11px] text-slate-600 dark:text-slate-300 font-mono">
                  <span className="flex items-center gap-1">
                    <FolderTree className="w-3.5 h-3.5 text-indigo-500" />
                    <strong>{selectedTemplate.folders.length}</strong> folders
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 text-emerald-500" />
                    <strong>{selectedTemplate.documents.length}</strong> initial documents
                  </span>

                  <button
                    type="button"
                    onClick={() => setPreviewExpanded(!previewExpanded)}
                    className="ml-auto text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5 text-[11px] font-sans"
                  >
                    <span>{previewExpanded ? 'Hide Structure' : 'Preview Structure'}</span>
                    <ChevronDown className={`w-3 h-3 transition-transform ${previewExpanded ? 'rotate-180' : ''}`} />
                  </button>
                </div>

                {/* Collapsible Structure Preview */}
                {previewExpanded && (
                  <div className="mt-2 p-2.5 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2 animate-fade-in text-[11px]">
                    <div className="space-y-1">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        Folders that will be generated:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {selectedTemplate.folders.map((f) => (
                          <div key={f.id} className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                            <FolderTree className="w-3 h-3 text-indigo-500 shrink-0" />
                            <span className="truncate">{f.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1 pt-1.5 border-t border-slate-200 dark:border-slate-800">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        Initial starter documents:
                      </span>
                      <div className="space-y-1">
                        {selectedTemplate.documents.map((d) => (
                          <div key={d.id} className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                            <FileText className="w-3 h-3 text-emerald-500 shrink-0" />
                            <span className="truncate font-medium">{d.title}</span>
                            <span className="text-[10px] text-slate-400 ml-auto shrink-0 font-mono">
                              {d.tags.join(', ')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Description Input */}
            <div>
              <label htmlFor="ws-desc-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Description
              </label>
              <input
                id="ws-desc-input"
                type="text"
                value={newWsDesc}
                onChange={(e) => setNewWsDesc(e.target.value)}
                placeholder="Describe the operational mandate of this workspace..."
                className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Cloud Region Residency */}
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

            {/* Enterprise Naming Standards Checklist */}
            <div className="p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200/80 dark:border-slate-700/80 text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
              <div className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 text-[11px]">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <span>Enterprise Standards Checklist:</span>
              </div>
              <ul className="space-y-0.5 pl-1 text-[10.5px]">
                <li className={`flex items-center gap-1.5 ${newWsName.trim().length >= 3 && newWsName.trim().length <= 64 ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-slate-500 dark:text-slate-400'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${newWsName.trim().length >= 3 && newWsName.trim().length <= 64 ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`} aria-hidden="true" />
                  <span>3 to 64 characters long</span>
                </li>
                <li className={`flex items-center gap-1.5 ${newWsName.trim().length > 0 && /^[A-Za-z0-9]/.test(newWsName.trim()) && /[A-Za-z0-9]$/.test(newWsName.trim()) ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-slate-500 dark:text-slate-400'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${newWsName.trim().length > 0 && /^[A-Za-z0-9]/.test(newWsName.trim()) && /[A-Za-z0-9]$/.test(newWsName.trim()) ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`} aria-hidden="true" />
                  <span>Begins and ends with alphanumeric character</span>
                </li>
              </ul>
            </div>
          </form>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="create-workspace-form"
            className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 flex items-center gap-1.5"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Create Workspace ({selectedTemplate.folders.length} folders, {selectedTemplate.documents.length} docs)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
