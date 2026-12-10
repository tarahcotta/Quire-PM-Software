/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { Dialog } from './ui/Dialog';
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
  Layers,
  X,
  Sliders,
  Lock,
  AlertTriangle,
  Octagon,
  Circle,
  ShieldAlert,
  GripVertical,
  RotateCcw,
  MoveVertical,
} from 'lucide-react';
import { ViewMode, WorkspaceActivity, Workspace, PlantOperationalState } from '../types';
import { WorkspaceActivityWidget } from './WorkspaceActivity';

interface SidebarProps {
  currentView: ViewMode;
  onSelectView: (view: ViewMode) => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  activities?: WorkspaceActivity[];
  activeWorkspace?: Workspace;
  onOpenCustomizeFeatures?: () => void;
  plantState?: PlantOperationalState;
  sroOverrideActive?: boolean;
}

const STORAGE_KEY = 'quire_sidebar_order_v2';
const LEGACY_STORAGE_KEY = 'nexuspm_sidebar_order_v2';

const DEFAULT_MENU_ITEMS: { id: ViewMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard },
  { id: 'workspace', label: 'Workspace & Documents', icon: FolderTree },
  { id: 'classroom', label: 'Google Classroom', icon: GraduationCap },
  { id: 'contacts', label: 'Google Contacts', icon: Contact },
  { id: 'meet', label: 'Google Meet', icon: Video },
  { id: 'chat', label: 'Google Chat', icon: MessageSquare },
  { id: 'keep', label: 'Google Keep', icon: StickyNote },
  { id: 'forms', label: 'Google Forms', icon: ListChecks },
  { id: 'tasks', label: 'Google Tasks', icon: ListTodo },
  { id: 'docs', label: 'Google Docs', icon: FileText },
  { id: 'sheets', label: 'Google Sheets', icon: FileSpreadsheet },
  { id: 'slides', label: 'Google Slides', icon: Presentation },
  { id: 'drive', label: 'Google Drive Files', icon: HardDrive },
  { id: 'gmail', label: 'Gmail & Communications', icon: Mail },
  { id: 'maps', label: 'Global Offices & Maps', icon: Globe },
  { id: 'team', label: 'Team Hierarchy & Org Tree', icon: Users },
  { id: 'bridges', label: 'Workspace Bridges', icon: Network },
  { id: 'calendar', label: 'Calendar & Sync', icon: Calendar },
  { id: 'workflows', label: 'Automations & RRULE', icon: Workflow },
  { id: 'rbac', label: 'Access Control (RBAC)', icon: ShieldCheck },
  { id: 'sro_log', label: 'SRO Activity Log (10 CFR 50)', icon: ShieldAlert },
  { id: 'settings', label: 'Platform Settings', icon: Settings },
];

const loadSavedOrder = (): ViewMode[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as ViewMode[];
      }
    }
  } catch {
    // Ignore storage parse error
  }
  return DEFAULT_MENU_ITEMS.map((item) => item.id);
};

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onSelectView,
  mobileOpen = false,
  onCloseMobile,
  activities = [],
  activeWorkspace,
  onOpenCustomizeFeatures,
  plantState = 'NOMINAL',
  sroOverrideActive = false,
}) => {
  const [itemOrder, setItemOrder] = useState<ViewMode[]>(loadSavedOrder);
  const [draggedId, setDraggedId] = useState<ViewMode | null>(null);
  const [dragOverId, setDragOverId] = useState<ViewMode | null>(null);
  const [dropPosition, setDropPosition] = useState<'before' | 'after' | null>(null);
  const [isCustomOrder, setIsCustomOrder] = useState<boolean>(() => {
    try {
      return !!localStorage.getItem(STORAGE_KEY);
    } catch {
      return false;
    }
  });

  const handleItemClick = (id: ViewMode) => {
    onSelectView(id);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  // Build menu item map
  const menuItemsMap = useMemo(() => {
    const map = new Map<ViewMode, typeof DEFAULT_MENU_ITEMS[0]>();
    DEFAULT_MENU_ITEMS.forEach((it) => map.set(it.id, it));
    return map;
  }, []);

  // Compute ordered items based on user preference
  const orderedMenuItems = useMemo(() => {
    const list: typeof DEFAULT_MENU_ITEMS = [];
    itemOrder.forEach((id) => {
      const item = menuItemsMap.get(id);
      if (item) list.push(item);
    });
    // Append any default items missing in the saved order
    DEFAULT_MENU_ITEMS.forEach((it) => {
      if (!list.some((existing) => existing.id === it.id)) {
        list.push(it);
      }
    });
    return list;
  }, [itemOrder, menuItemsMap]);

  const enabledFeatures = activeWorkspace?.enabledFeatures;
  const visibleMenuItems = useMemo(() => {
    return orderedMenuItems.filter((item) => {
      // Platform Settings is always accessible
      if (item.id === 'settings') return true;
      if (!enabledFeatures || enabledFeatures.length === 0) return true;
      return enabledFeatures.includes(item.id);
    });
  }, [orderedMenuItems, enabledFeatures]);

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, id: ViewMode) => {
    setDraggedId(id);
    e.dataTransfer.setData('text/plain', id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, targetId: ViewMode) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!draggedId || draggedId === targetId) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const relY = e.clientY - rect.top;
    const isBefore = relY < rect.height / 2;

    setDragOverId(targetId);
    setDropPosition(isBefore ? 'before' : 'after');
  };

  const handleDragLeave = (e: React.DragEvent, targetId: ViewMode) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    if (dragOverId === targetId) {
      setDragOverId(null);
      setDropPosition(null);
    }
  };

  const handleDrop = (e: React.DragEvent, targetId: ViewMode) => {
    e.preventDefault();
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      setDropPosition(null);
      return;
    }

    const newOrder = [...itemOrder];
    const fromIndex = newOrder.indexOf(draggedId);
    if (fromIndex === -1) return;

    // Remove item from previous position
    newOrder.splice(fromIndex, 1);

    // Insert at target position
    let targetIndex = newOrder.indexOf(targetId);
    if (targetIndex === -1) {
      newOrder.push(draggedId);
    } else {
      if (dropPosition === 'after') {
        targetIndex += 1;
      }
      newOrder.splice(targetIndex, 0, draggedId);
    }

    setItemOrder(newOrder);
    setIsCustomOrder(true);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newOrder));
    } catch {}

    setDraggedId(null);
    setDragOverId(null);
    setDropPosition(null);
  };

  const handleDragEnd = () => {
    setDraggedId(null);
    setDragOverId(null);
    setDropPosition(null);
  };

  const handleResetOrder = (e: React.MouseEvent) => {
    e.stopPropagation();
    const defaultIds = DEFAULT_MENU_ITEMS.map((item) => item.id);
    setItemOrder(defaultIds);
    setIsCustomOrder(false);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  };

  // Accessible keyboard reordering (Alt+ArrowUp / Alt+ArrowDown)
  const handleKeyDown = (e: React.KeyboardEvent, id: ViewMode) => {
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const currIndex = itemOrder.indexOf(id);
      if (currIndex === -1) return;
      const targetIndex = e.key === 'ArrowUp' ? currIndex - 1 : currIndex + 1;
      if (targetIndex >= 0 && targetIndex < itemOrder.length) {
        const newOrder = [...itemOrder];
        const [moved] = newOrder.splice(currIndex, 1);
        newOrder.splice(targetIndex, 0, moved);
        setItemOrder(newOrder);
        setIsCustomOrder(true);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(newOrder));
        } catch {}
      }
    }
  };

  const navContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-300">
      <div className="p-4 border-b border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="w-7 h-7 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-sm shadow-md"
              aria-hidden="true"
            >
              Q
            </div>
            <div>
              <div className="text-xs font-semibold text-white tracking-wide">Quire</div>
              <div className="text-[11px] text-slate-400">Enterprise Edition v3.4</div>
            </div>
          </div>
          {mobileOpen && onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="md:hidden p-2 text-slate-400 hover:text-white rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
        {activeWorkspace && (
          <div className="px-2.5 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700/60 flex items-center justify-between text-xs">
            <span className="text-[10px] uppercase font-mono text-slate-400">Workspace</span>
            <span className="font-semibold text-slate-200 truncate max-w-[140px] text-[11px]" title={activeWorkspace.name}>
              {activeWorkspace.name}
            </span>
          </div>
        )}
      </div>

      <nav aria-label="Main Navigation" className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 flex items-center justify-between text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
          <div className="flex items-center gap-1.5">
            <span>Active Modules</span>
            {isCustomOrder && (
              <button
                type="button"
                onClick={handleResetOrder}
                className="text-[9.5px] font-mono text-slate-400 hover:text-white flex items-center gap-0.5 normal-case px-1.5 py-0.5 rounded bg-slate-800/80 border border-slate-700/60"
                title="Reset sidebar navigation order to default"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {onOpenCustomizeFeatures && (
              <button
                type="button"
                onClick={onOpenCustomizeFeatures}
                className="text-[10px] font-mono text-indigo-400 hover:text-indigo-300 hover:underline flex items-center gap-1 normal-case tracking-normal"
                title={`Customize visible features for ${activeWorkspace?.name || 'this workspace'}`}
              >
                <Sliders className="w-3 h-3" />
                <span>Customize ({visibleMenuItems.length})</span>
              </button>
            )}
          </div>
        </div>

        <div className="space-y-0.5" role="list" aria-label="Navigation Items (Drag to reorder)">
          {visibleMenuItems.map((item, index) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            const isTransient = plantState === 'WARNING' || plantState === 'PASSIVE_SCRAM';
            const isCoreSafetyView = ['dashboard', 'workspace', 'workflows', 'rbac', 'settings'].includes(
              item.id
            );
            const isMutedByFocus = isTransient && !sroOverrideActive && !isCoreSafetyView;

            const isBeingDragged = draggedId === item.id;
            const isDropTarget = dragOverId === item.id;

            return (
              <div
                key={item.id}
                role="listitem"
                draggable
                onDragStart={(e) => handleDragStart(e, item.id)}
                onDragOver={(e) => handleDragOver(e, item.id)}
                onDragLeave={(e) => handleDragLeave(e, item.id)}
                onDrop={(e) => handleDrop(e, item.id)}
                onDragEnd={handleDragEnd}
                onKeyDown={(e) => handleKeyDown(e, item.id)}
                className={`relative group rounded-lg transition-all ${
                  isBeingDragged ? 'opacity-30 scale-[0.98]' : 'opacity-100'
                } ${
                  isDropTarget && dropPosition === 'before'
                    ? 'border-t-2 border-indigo-400 pt-0.5'
                    : isDropTarget && dropPosition === 'after'
                    ? 'border-b-2 border-indigo-400 pb-0.5'
                    : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleItemClick(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  title={`${item.label} (Drag or Alt+Up/Down to sort)`}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 min-h-[38px] text-left select-none ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-md font-semibold'
                      : isMutedByFocus
                      ? 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/40 opacity-70'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {/* Drag Handle */}
                    <span
                      aria-hidden="true"
                      className="cursor-grab active:cursor-grabbing text-slate-500 hover:text-slate-200 opacity-40 group-hover:opacity-100 transition-opacity p-0.5 -ml-1 rounded"
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                    </span>

                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-white' : isMutedByFocus ? 'text-slate-500' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </div>

                  {isMutedByFocus && (
                    <span
                      className="shrink-0 text-[10px] text-amber-400/80 font-mono flex items-center gap-1 pl-1"
                      title="Non-safety module restricted under NUREG-0700 supervisory focus"
                    >
                      <Lock className="w-2.5 h-2.5" />
                      <span className="text-[9px]">Muted</span>
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <div className="px-3 pt-2 text-[10px] text-slate-500 font-mono flex items-center gap-1">
          <MoveVertical className="w-3 h-3 text-slate-500" />
          <span>Drag to reorder menu items</span>
        </div>
      </nav>

      {/* Real-time Workspace Activity Component */}
      <WorkspaceActivityWidget activities={activities} />

      <div className="p-3.5 border-t border-slate-800 bg-slate-950/70">
        <div className="flex items-center justify-between text-xs">
          {plantState === 'NOMINAL' && (
            <span className="flex items-center gap-2 text-slate-300 font-medium">
              <span
                className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block animate-pulse"
                aria-hidden="true"
              />
              <span>Aurora: Nominal (100 MW)</span>
            </span>
          )}
          {plantState === 'ADVISORY' && (
            <span className="flex items-center gap-1.5 text-amber-300 font-medium">
              <span className="text-[10px] text-amber-400 font-bold">▼</span>
              <span>Aurora: Advisory Trim</span>
            </span>
          )}
          {plantState === 'WARNING' && (
            <span className="flex items-center gap-1.5 text-orange-400 font-bold">
              <span className="text-[10px] text-orange-400 font-bold">◆</span>
              <span>Transient: Warning Mode</span>
            </span>
          )}
          {plantState === 'PASSIVE_SCRAM' && (
            <span className="flex items-center gap-1.5 text-rose-400 font-bold animate-pulse">
              <Octagon className="w-3 h-3 fill-rose-600 text-white" />
              <span>Passive SCRAM / Hold</span>
            </span>
          )}
          <span className="font-mono text-[10px] text-slate-400 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">
            NUREG-0700
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        aria-label="Desktop Sidebar"
        className="w-64 shrink-0 border-r border-slate-800 transition-all select-none hidden md:block"
      >
        {navContent}
      </aside>

      {/* Mobile Drawer Backdrop and Menu */}
      {mobileOpen && (
        <Dialog
          isOpen
          onClose={() => onCloseMobile?.()}
          ariaLabel="Mobile Navigation Menu"
          closeWhenMediaMatches="(min-width: 768px)"
          overlayClassName="fixed inset-0 z-50 md:hidden bg-slate-950/70 backdrop-blur-xs flex cursor-pointer"
          className="w-72 max-w-[85vw] h-full shadow-2xl animate-slide-in cursor-auto"
        >
          {navContent}
        </Dialog>
      )}
    </>
  );
};
