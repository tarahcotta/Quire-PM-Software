/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Search, FolderTree, Calendar, Workflow, ShieldCheck, Users, Mail, HardDrive, Plus, X, ArrowRight, ListChecks, StickyNote, Video, Contact, GraduationCap, Layers } from 'lucide-react';
import { ViewMode, DocumentItem } from '../types';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectView: (view: ViewMode) => void;
  documents: DocumentItem[];
  onSelectDocument: (docId: string) => void;
  onCreateNewDoc: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onSelectView,
  documents,
  onSelectDocument,
  onCreateNewDoc,
}) => {
  const [query, setQuery] = useState('');

  // Handle ESC key inside palette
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

  const filteredDocs = documents.filter((d) =>
    d.title.toLowerCase().includes(query.toLowerCase()) ||
    d.tags.some((t) => t.toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette and Global Search"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-start justify-center pt-16 sm:pt-20 px-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-5 h-5 text-slate-400 mr-3 shrink-0" aria-hidden="true" />
          <input
            id="command-palette-search-input"
            type="text"
            placeholder="Type a command or search documents, workflows, calendar..."
            aria-label="Search documents and platform commands"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2 space-y-4">
          <div>
            <div className="px-3 py-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Quick Actions</div>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  onCreateNewDoc();
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span className="flex items-center gap-2">
                  <Plus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  Create New Workspace Document
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectView('workspace');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span className="flex items-center gap-2">
                  <FolderTree className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  Go to Workspace & Folder Tree
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectView('templates');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  Browse Workspace Templates & RFC Blueprints
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectView('gmail');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-red-600 dark:text-red-400" aria-hidden="true" />
                  Open Gmail Workspace & Communications
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectView('drive');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span className="flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  Browse Google Drive Files & Assets
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectView('forms');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span className="flex items-center gap-2">
                  <ListChecks className="w-4 h-4 text-purple-600 dark:text-purple-400" aria-hidden="true" />
                  Manage Google Forms & Response Audits
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectView('keep');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span className="flex items-center gap-2">
                  <StickyNote className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  Open Google Keep Notes & Runbooks
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectView('meet');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span className="flex items-center gap-2">
                  <Video className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                  Launch Google Meet Video Conferences
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectView('contacts');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span className="flex items-center gap-2">
                  <Contact className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  Browse Google Contacts & Corporate Directory
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectView('classroom');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  Open Google Classroom Courses & Coursework
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectView('team');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-purple-600 dark:text-purple-400" aria-hidden="true" />
                  View Team Hierarchy & Org Chart Tree
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectView('calendar');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  Open Bi-directional Calendar
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectView('workflows');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span className="flex items-center gap-2">
                  <Workflow className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  Manage Automation Engine & RRULE
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectView('rbac');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-purple-600 dark:text-purple-400" aria-hidden="true" />
                  View RBAC Permission Matrix
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div>
            <div className="px-3 py-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Matching Documents</div>
            <div className="space-y-1">
              {filteredDocs.map((doc) => (
                <button
                  type="button"
                  key={doc.id}
                  onClick={() => {
                    onSelectDocument(doc.id);
                    onSelectView('workspace');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <div className="flex items-center gap-2 text-left truncate mr-2">
                    <FolderTree className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                    <span className="truncate">{doc.title}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {doc.tags.map((t) => (
                      <span key={t} className="text-[10px] text-slate-500 dark:text-slate-400">
                        {t}
                      </span>
                    ))}
                  </div>
                </button>
              ))}
              {filteredDocs.length === 0 && (
                <div className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">No matching documents found.</div>
              )}
            </div>
          </div>
        </div>

        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>Use Tab and arrow keys to navigate or click to select</span>
          <span className="font-mono">ESC to close</span>
        </div>
      </div>
    </div>
  );
};
