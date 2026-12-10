/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Layers, Search, Sun, Moon, Sparkles, Plus, ChevronDown, Check, Menu, Mail, HardDrive, Sliders } from 'lucide-react';
import { ViewMode, User, Workspace } from '../types';
import { CentralGoogleAuth } from './CentralGoogleAuth';

interface NavbarProps {
  currentView: ViewMode;
  onSelectView: (view: ViewMode) => void;
  currentUser: User;
  workspaces: Workspace[];
  activeWorkspace: Workspace;
  onSelectWorkspace: (ws: Workspace) => void;
  onOpenCreateWorkspaceModal: () => void;
  onOpenWorkspaceFeaturesModal?: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenCommandPalette: () => void;
  onOpenAICoPilot: () => void;
  onOpenMobileMenu: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onSelectView,
  currentUser,
  workspaces,
  activeWorkspace,
  onSelectWorkspace,
  onOpenCreateWorkspaceModal,
  onOpenWorkspaceFeaturesModal,
  darkMode,
  onToggleDarkMode,
  onOpenCommandPalette,
  onOpenAICoPilot,
  onOpenMobileMenu,
}) => {
  const [workspaceDropdownOpen, setWorkspaceDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const dropdownTriggerRef = useRef<HTMLButtonElement | null>(null);

  // The menu item that opens a modal disappears with the menu, so move focus
  // to the (persistent) menu button first. The dialog then returns focus there
  // when it closes instead of dropping it on <body>.
  const openModalFromMenu = (open: () => void) => {
    setWorkspaceDropdownOpen(false);
    dropdownTriggerRef.current?.focus();
    open();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && workspaceDropdownOpen) {
        setWorkspaceDropdownOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setWorkspaceDropdownOpen(false);
      }
    };

    if (workspaceDropdownOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [workspaceDropdownOpen]);

  return (
    <header className="flex items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 py-2.5 sm:py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 z-30 transition-colors">
      {/* Zone 1: Mobile Hamburger + Brand Wordmark + Workspace Switcher */}
      <div className="flex items-center gap-2 sm:gap-4 shrink-0 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="md:hidden p-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 dark:bg-indigo-500 flex items-center justify-center text-white shadow-sm shrink-0" aria-hidden="true">
            <Layers className="w-5 h-5" />
          </div>
          <span className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            Quire
          </span>
        </div>

        <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 hidden sm:block mx-0.5" aria-hidden="true" />

        {/* Workspace Dropdown Switcher */}
        <div className="relative flex items-center gap-1.5" ref={dropdownRef}>
          <span className="text-[10px] uppercase font-mono font-bold text-slate-400 dark:text-slate-500 hidden lg:inline">
            Workspace:
          </span>
          <button
            ref={dropdownTriggerRef}
            type="button"
            onClick={() => setWorkspaceDropdownOpen(!workspaceDropdownOpen)}
            aria-haspopup="listbox"
            aria-expanded={workspaceDropdownOpen}
            aria-label={`Current workspace: ${activeWorkspace.name}. Click to switch workspace.`}
            className="flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors border border-slate-200 dark:border-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[34px]"
          >
            <span className="truncate max-w-[120px] sm:max-w-[180px]">{activeWorkspace.name}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
          </button>

          {workspaceDropdownOpen && (
            <div
              role="listbox"
              aria-label="Workspaces"
              className="absolute left-0 mt-2 w-72 max-w-[90vw] bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 py-2 z-50 animate-fade-in space-y-1"
            >
              <div className="px-3 py-1 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <span>Switch Workspace</span>
                <span className="font-mono text-[10px] text-slate-400">{workspaces.length} active</span>
              </div>
              {workspaces.map((ws) => {
                const isSelected = ws.id === activeWorkspace.id;
                const featuresCount = ws.enabledFeatures?.length ?? 21;
                return (
                  <button
                    type="button"
                    key={ws.id}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSelectWorkspace(ws);
                      setWorkspaceDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-xs text-left transition-colors focus-visible:outline-none focus-visible:bg-indigo-50 dark:focus-visible:bg-indigo-950/60 ${
                      isSelected
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div>
                      <div className="font-medium">{ws.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        {ws.region} · {featuresCount} modules
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}

              <div className="pt-1 mt-1 border-t border-slate-100 dark:border-slate-800 space-y-0.5">
                {onOpenWorkspaceFeaturesModal && (
                  <button
                    type="button"
                    onClick={() => openModalFromMenu(onOpenWorkspaceFeaturesModal)}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <Sliders className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
                    <span>Customize Features ({activeWorkspace.name})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openModalFromMenu(onOpenCreateWorkspaceModal)}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Create New Workspace</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Utility Controls & Actions */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          aria-label="Search documents and commands (Shortcut: Cmd K)"
          className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors border border-slate-200 dark:border-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[36px]"
        >
          <Search className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          <span className="hidden sm:inline">Search...</span>
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-900 rounded shadow-xs text-slate-500 dark:text-slate-400" aria-hidden="true">Cmd K</kbd>
        </button>

        <button
          type="button"
          onClick={onOpenAICoPilot}
          aria-label="Open Gemini AI Co-Pilot assistant"
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors border border-indigo-200/60 dark:border-indigo-800/60 shadow-xs whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[36px]"
          title="Gemini AI Assistant"
        >
          <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">AI Co-Pilot</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectView('gmail')}
          aria-label="Open Gmail communications"
          className={`p-2 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[36px] min-w-[36px] flex items-center justify-center ${
            currentView === 'gmail'
              ? 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
          title="Gmail Workspace & Communications"
        >
          <Mail className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onSelectView('drive')}
          aria-label="Open Google Drive Files"
          className={`p-2 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[36px] min-w-[36px] flex items-center justify-center ${
            currentView === 'drive'
              ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
          title="Google Drive Files & Assets"
        >
          <HardDrive className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleDarkMode}
          className="p-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[36px] min-w-[36px] flex items-center justify-center"
          aria-label={darkMode ? 'Switch to light mode theme' : 'Switch to dark mode theme'}
          title={darkMode ? 'Switch to light mode theme' : 'Switch to dark mode theme'}
        >
          {darkMode ? <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" /> : <Moon className="w-4 h-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />}
        </button>

        {/* Centralized Google Workspace Sign-In & Account Hub */}
        <CentralGoogleAuth onSelectView={onSelectView} />

        <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-700">
          <img
            src={currentUser.avatar}
            alt={currentUser.name}
            className="w-8 h-8 rounded-full object-cover ring-2 ring-indigo-500/20"
          />
          <div className="hidden xl:block text-left">
            <div className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">{currentUser.name}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">{currentUser.role}</div>
          </div>
        </div>
      </div>
    </header>
  );
};
