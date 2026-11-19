/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { LayoutDashboard, FolderTree, Calendar, Workflow, ShieldCheck, Settings, Users, Network, Mail, HardDrive, FileSpreadsheet, FileText, Presentation, ListTodo, Globe, MessageSquare, ListChecks, StickyNote, Video, Contact, GraduationCap, Layers, X, Sliders, Lock, AlertTriangle, Octagon, Circle, ShieldAlert } from 'lucide-react';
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
  const menuItems = [
    { id: 'dashboard' as ViewMode, label: 'Executive Dashboard', icon: LayoutDashboard },
    { id: 'workspace' as ViewMode, label: 'Workspace & Documents', icon: FolderTree },
    { id: 'classroom' as ViewMode, label: 'Google Classroom', icon: GraduationCap },
    { id: 'contacts' as ViewMode, label: 'Google Contacts', icon: Contact },
    { id: 'meet' as ViewMode, label: 'Google Meet', icon: Video },
    { id: 'chat' as ViewMode, label: 'Google Chat', icon: MessageSquare },
    { id: 'keep' as ViewMode, label: 'Google Keep', icon: StickyNote },
    { id: 'forms' as ViewMode, label: 'Google Forms', icon: ListChecks },
    { id: 'tasks' as ViewMode, label: 'Google Tasks', icon: ListTodo },
    { id: 'docs' as ViewMode, label: 'Google Docs', icon: FileText },
    { id: 'sheets' as ViewMode, label: 'Google Sheets', icon: FileSpreadsheet },
    { id: 'slides' as ViewMode, label: 'Google Slides', icon: Presentation },
    { id: 'drive' as ViewMode, label: 'Google Drive Files', icon: HardDrive },
    { id: 'gmail' as ViewMode, label: 'Gmail & Communications', icon: Mail },
    { id: 'maps' as ViewMode, label: 'Global Offices & Maps', icon: Globe },
    { id: 'team' as ViewMode, label: 'Team Hierarchy & Org Tree', icon: Users },
    { id: 'bridges' as ViewMode, label: 'Workspace Bridges', icon: Network },
    { id: 'calendar' as ViewMode, label: 'Calendar & Sync', icon: Calendar },
    { id: 'workflows' as ViewMode, label: 'Automations & RRULE', icon: Workflow },
    { id: 'rbac' as ViewMode, label: 'Access Control (RBAC)', icon: ShieldCheck },
    { id: 'sro_log' as ViewMode, label: 'SRO Activity Log (10 CFR 50)', icon: ShieldAlert },
    { id: 'settings' as ViewMode, label: 'Platform Settings', icon: Settings },
  ];

  const handleItemClick = (id: ViewMode) => {
    onSelectView(id);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const enabledFeatures = activeWorkspace?.enabledFeatures;
  const visibleMenuItems = menuItems.filter((item) => {
    // Platform Settings is always accessible
    if (item.id === 'settings') return true;
    if (!enabledFeatures || enabledFeatures.length === 0) return true;
    return enabledFeatures.includes(item.id);
  });

  const navContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-300">
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-sm shadow-md" aria-hidden="true">
            N
          </div>
          <div>
            <div className="text-xs font-semibold text-white tracking-wide">NexusPM Platform</div>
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

      <nav aria-label="Main Navigation" className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 flex items-center justify-between text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
          <span>Active Modules</span>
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
        {visibleMenuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          const isTransient = plantState === 'WARNING' || plantState === 'PASSIVE_SCRAM';
          const isCoreSafetyView = ['dashboard', 'workspace', 'workflows', 'rbac', 'settings'].includes(item.id);
          const isMutedByFocus = isTransient && !sroOverrideActive && !isCoreSafetyView;

          return (
            <button
              type="button"
              key={item.id}
              onClick={() => handleItemClick(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 min-h-[40px] text-left ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-md font-semibold'
                  : isMutedByFocus
                  ? 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/40 opacity-70'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : isMutedByFocus ? 'text-slate-500' : 'text-slate-400'}`} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </div>
              {isMutedByFocus && (
                <span className="shrink-0 text-[10px] text-amber-400/80 font-mono flex items-center gap-1 pl-1" title="Non-safety module restricted under NUREG-0700 supervisory focus">
                  <Lock className="w-2.5 h-2.5" />
                  <span className="text-[9px]">Muted</span>
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Real-time Workspace Activity Component */}
      <WorkspaceActivityWidget activities={activities} />

      <div className="p-3.5 border-t border-slate-800 bg-slate-950/70">
        <div className="flex items-center justify-between text-xs">
          {plantState === 'NOMINAL' && (
            <span className="flex items-center gap-2 text-slate-300 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block animate-pulse" aria-hidden="true" />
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
      <aside aria-label="Desktop Sidebar" className="w-64 shrink-0 border-r border-slate-800 transition-all select-none hidden md:block">
        {navContent}
      </aside>

      {/* Mobile Drawer Backdrop and Menu */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-slate-950/70 backdrop-blur-xs flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Menu"
        >
          <div className="w-72 max-w-[85vw] h-full shadow-2xl animate-slide-in">
            {navContent}
          </div>
          <div
            className="flex-1 cursor-pointer"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
        </div>
      )}
    </>
  );
};
