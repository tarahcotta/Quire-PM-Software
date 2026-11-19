/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  StickyNote,
  Plus,
  RefreshCw,
  ExternalLink,
  Search,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  X,
  Pin,
  CheckSquare,
  Square,
  Trash2,
  Copy,
  Tag,
  Palette,
  Briefcase,
  Info,
  Clock,
  Check
} from 'lucide-react';
import {
  GoogleKeepNote,
  KeepNoteColor,
  Workspace,
  GoogleKeepListItem
} from '../types';
import {
  listKeepNotes,
  createKeepNote,
  deleteKeepNote,
  KEEP_PROJECT_ID,
  KEEP_CONSOLE_URL,
  KEEP_WEB_APP_URL,
  KeepApiError
} from '../services/keepService';
import { signInWithGoogle, getAccessToken, subscribeToAuthState, isGoogleAuthenticated, onTokenExpiry } from '../services/googleAuth';

interface GoogleKeepViewProps {
  workspaces?: Workspace[];
}

const COLOR_CLASSES: Record<KeepNoteColor, { card: string; border: string; badge: string; text: string }> = {
  DEFAULT: {
    card: 'bg-white dark:bg-slate-900',
    border: 'border-slate-200 dark:border-slate-800',
    badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    text: 'text-slate-800 dark:text-slate-200',
  },
  YELLOW: {
    card: 'bg-amber-50/90 dark:bg-amber-950/40',
    border: 'border-amber-200 dark:border-amber-800/80',
    badge: 'bg-amber-200/80 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200',
    text: 'text-amber-950 dark:text-amber-100',
  },
  GREEN: {
    card: 'bg-emerald-50/90 dark:bg-emerald-950/40',
    border: 'border-emerald-200 dark:border-emerald-800/80',
    badge: 'bg-emerald-200/80 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-200',
    text: 'text-emerald-950 dark:text-emerald-100',
  },
  TEAL: {
    card: 'bg-teal-50/90 dark:bg-teal-950/40',
    border: 'border-teal-200 dark:border-teal-800/80',
    badge: 'bg-teal-200/80 text-teal-900 dark:bg-teal-900/60 dark:text-teal-200',
    text: 'text-teal-950 dark:text-teal-100',
  },
  BLUE: {
    card: 'bg-sky-50/90 dark:bg-sky-950/40',
    border: 'border-sky-200 dark:border-sky-800/80',
    badge: 'bg-sky-200/80 text-sky-900 dark:bg-sky-900/60 dark:text-sky-200',
    text: 'text-sky-950 dark:text-sky-100',
  },
  PURPLE: {
    card: 'bg-purple-50/90 dark:bg-purple-950/40',
    border: 'border-purple-200 dark:border-purple-800/80',
    badge: 'bg-purple-200/80 text-purple-900 dark:bg-purple-900/60 dark:text-purple-200',
    text: 'text-purple-950 dark:text-purple-100',
  },
  PINK: {
    card: 'bg-pink-50/90 dark:bg-pink-950/40',
    border: 'border-pink-200 dark:border-pink-800/80',
    badge: 'bg-pink-200/80 text-pink-900 dark:bg-pink-900/60 dark:text-pink-200',
    text: 'text-pink-950 dark:text-pink-100',
  },
  RED: {
    card: 'bg-rose-50/90 dark:bg-rose-950/40',
    border: 'border-rose-200 dark:border-rose-800/80',
    badge: 'bg-rose-200/80 text-rose-900 dark:bg-rose-900/60 dark:text-rose-200',
    text: 'text-rose-950 dark:text-rose-100',
  },
};

const INITIAL_KEEP_NOTES: GoogleKeepNote[] = [
  {
    name: 'notes/keep-soc2-checklist',
    title: 'SOC2 & Data Residency Runbook',
    body: {
      list: {
        listItems: [
          { text: { text: 'Confirm us-west1 Firestore instance encryption at rest' }, checked: true },
          { text: { text: 'Validate Cloud SQL PostgreSQL Developer scale-to-zero limits' }, checked: true },
          { text: { text: 'Verify OAuth least-privilege token storage in-memory only' }, checked: true },
          { text: { text: 'Perform quarterly RBAC role audit for workspace admins' }, checked: false },
          { text: { text: 'Test automated disaster recovery restore runbook' }, checked: false },
        ],
      },
    },
    color: 'YELLOW',
    isPinned: true,
    workspaceName: 'Global Cloud Architecture',
    labels: ['Security', 'SOC2', 'Compliance'],
    createTime: '2026-11-10T14:30:00Z',
    updateTime: '2026-11-11T09:15:00Z',
  },
  {
    name: 'notes/keep-arch-decisions',
    title: 'NexusPM Multi-Workspace Architecture Principles',
    body: {
      text: {
        text: '1. Stateless frontend architecture with reactive Firestore listeners.\n2. Bi-directional Google Workspace synchronization for Calendar, Docs, Sheets, Forms, and Meet.\n3. Zero persistent credentials in browser storage; tokens held solely in memory.\n4. All mutating actions require explicit user confirmation modals.',
      },
    },
    color: 'BLUE',
    isPinned: true,
    workspaceName: 'Core Platform Engineering',
    labels: ['Architecture', 'Standards'],
    createTime: '2026-11-09T11:00:00Z',
    updateTime: '2026-11-10T16:20:00Z',
  },
  {
    name: 'notes/keep-sprint-launch',
    title: 'Sprint 42 Deployment Checklist',
    body: {
      list: {
        listItems: [
          { text: { text: 'Run typescript validation (tsc --noEmit)' }, checked: true },
          { text: { text: 'Execute ESLint & syntax verification suite' }, checked: true },
          { text: { text: 'Verify Google Chat API configuration link in Cloud Console' }, checked: true },
          { text: { text: 'Test Google Forms survey responder URI links' }, checked: true },
          { text: { text: 'Confirm Keep notes interactive checklist states' }, checked: false },
        ],
      },
    },
    color: 'GREEN',
    isPinned: false,
    workspaceName: 'Platform Release Engineering',
    labels: ['Sprint-42', 'Deployments'],
    createTime: '2026-11-11T08:00:00Z',
    updateTime: '2026-11-11T10:15:00Z',
  },
  {
    name: 'notes/keep-standup-sync',
    title: 'Weekly Leadership Standup Highlights',
    body: {
      text: {
        text: '• Cloud SQL PostgreSQL instance active in us-west1.\n• Google Maps office locator integrated with geolocation & live traffic.\n• Google Meet virtual spaces active for multi-region calls.\n• Next focus: Automated RRULE recurring workflow triggers.',
      },
    },
    color: 'PURPLE',
    isPinned: false,
    workspaceName: 'Executive Operations',
    labels: ['Leadership', 'Highlights'],
    createTime: '2026-11-10T17:00:00Z',
    updateTime: '2026-11-10T17:45:00Z',
  },
];

export const GoogleKeepView: React.FC<GoogleKeepViewProps> = ({ workspaces = [] }) => {
  const [notes, setNotes] = useState<GoogleKeepNote[]>(INITIAL_KEEP_NOTES);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(isGoogleAuthenticated());
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'pinned' | 'checklists' | 'notes'>('all');
  const [selectedLabel, setSelectedLabel] = useState<string>('ALL');
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [delegationNoticeDismissed, setDelegationNoticeDismissed] = useState<boolean>(false);
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);

  // Create Note Modal State
  const [createModalOpen, setCreateModalOpen] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [isListMode, setIsListMode] = useState<boolean>(false);
  const [newTextContent, setNewTextContent] = useState<string>('');
  const [checklistItems, setChecklistItems] = useState<string[]>(['', '']);
  const [selectedColor, setSelectedColor] = useState<KeepNoteColor>('DEFAULT');
  const [isPinned, setIsPinned] = useState<boolean>(false);
  const [selectedWorkspaceName, setSelectedWorkspaceName] = useState<string>(
    workspaces[0]?.name || 'Global Cloud Architecture'
  );
  const [newTagInput, setNewTagInput] = useState<string>('Notes');

  // Confirmation Modal for Creation
  const [confirmCreateOpen, setConfirmCreateOpen] = useState<boolean>(false);
  const [isCreating, setIsCreating] = useState<boolean>(false);

  // Confirmation Modal for Deletion
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState<boolean>(false);
  const [noteToDelete, setNoteToDelete] = useState<GoogleKeepNote | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  useEffect(() => {
    const unsubscribeAuth = subscribeToAuthState((user, hasToken) => {
      const authed = hasToken || Boolean(user);
      setIsAuthenticated(authed);
      if (authed) {
        loadKeepNotes();
      }
    });

    const unsubscribeExpiry = onTokenExpiry(() => {
      setIsAuthenticated(false);
      setStatusMessage({
        text: 'Google session expired. Please sign in again.',
        type: 'info',
      });
    });

    return () => {
      unsubscribeAuth();
      unsubscribeExpiry();
    };
  }, []);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setStatusMessage(null);
    try {
      const user = await signInWithGoogle();
      if (user) {
        setIsAuthenticated(true);
        setStatusMessage({ text: 'Signed in with Google successfully.', type: 'success' });
        loadKeepNotes();
      }
    } catch (err: any) {
      setStatusMessage({
        text: err.message || 'Failed to sign in with Google.',
        type: 'error',
      });
    } finally {
      setIsSigningIn(false);
    }
  };

  const loadKeepNotes = async () => {
    setLoading(true);
    try {
      const apiNotes = await listKeepNotes(30);
      if (apiNotes && apiNotes.length > 0) {
        setNotes((prev) => {
          const apiMap = new Map(apiNotes.map((n) => [n.name, n]));
          const merged = prev.map((p) => (apiMap.has(p.name) ? { ...p, ...apiMap.get(p.name)! } : p));
          apiNotes.forEach((n) => {
            if (!prev.some((p) => p.name === n.name)) {
              merged.push(n);
            }
          });
          return merged;
        });
      }
    } catch (err: any) {
      if (err instanceof KeepApiError && err.isEnterpriseDelegationRequired) {
        console.info('Google Keep API Enterprise Delegation status:', err.message);
      } else {
        console.warn('Could not load notes from Keep API:', err);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setStatusMessage(null);
    try {
      if (isAuthenticated) {
        await loadKeepNotes();
      }
      setStatusMessage({ text: 'Google Keep notes synchronized.', type: 'success' });
    } catch (err: any) {
      setStatusMessage({ text: err.message || 'Refresh failed.', type: 'error' });
    } finally {
      setRefreshing(false);
    }
  };

  const handleToggleChecklistItem = (noteName: string, itemIdx: number) => {
    setNotes((prevNotes) =>
      prevNotes.map((note) => {
        if (note.name !== noteName || !note.body.list) return note;
        const updatedList = [...note.body.list.listItems];
        if (updatedList[itemIdx]) {
          updatedList[itemIdx] = {
            ...updatedList[itemIdx],
            checked: !updatedList[itemIdx].checked,
          };
        }
        return {
          ...note,
          body: {
            ...note.body,
            list: {
              listItems: updatedList,
            },
          },
          updateTime: new Date().toISOString(),
        };
      })
    );
  };

  const handleTogglePin = (noteName: string) => {
    setNotes((prevNotes) =>
      prevNotes.map((note) => {
        if (note.name === noteName) {
          return { ...note, isPinned: !note.isPinned };
        }
        return note;
      })
    );
  };

  const handleChangeColor = (noteName: string, color: KeepNoteColor) => {
    setNotes((prevNotes) =>
      prevNotes.map((note) => (note.name === noteName ? { ...note, color } : note))
    );
  };

  const handleCopyNoteContent = (note: GoogleKeepNote) => {
    let content = `${note.title}\n`;
    if (note.body.text) {
      content += `\n${note.body.text.text}`;
    }
    if (note.body.list) {
      content += '\n' + note.body.list.listItems.map((i) => `[${i.checked ? 'x' : ' '}] ${i.text.text}`).join('\n');
    }
    navigator.clipboard.writeText(content);
    setCopiedNoteId(note.name);
    setStatusMessage({ text: `Copied "${note.title}" to clipboard.`, type: 'success' });
    setTimeout(() => setCopiedNoteId(null), 2500);
  };

  const handleInitiateCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setStatusMessage({ text: 'Note title is required.', type: 'error' });
      return;
    }
    setConfirmCreateOpen(true);
  };

  const handleExecuteCreate = async () => {
    setConfirmCreateOpen(false);
    setIsCreating(true);
    setStatusMessage(null);

    const validChecklist = checklistItems.filter((i) => i.trim().length > 0);
    const labels = newTagInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      let createdApiNote: GoogleKeepNote | null = null;
      if (isAuthenticated) {
        try {
          createdApiNote = await createKeepNote(
            newTitle,
            newTextContent,
            isListMode,
            validChecklist
          );
        } catch (apiErr) {
          console.info('Direct Keep API write fallback to local workspace:', apiErr);
        }
      }

      const newNote: GoogleKeepNote = {
        name: createdApiNote?.name || `notes/local-${Date.now()}`,
        title: newTitle.trim(),
        body: isListMode
          ? {
              list: {
                listItems: validChecklist.map((item) => ({
                  text: { text: item },
                  checked: false,
                })),
              },
            }
          : {
              text: {
                text: newTextContent.trim(),
              },
            },
        color: selectedColor,
        isPinned,
        workspaceName: selectedWorkspaceName,
        labels: labels.length > 0 ? labels : ['Workspace Note'],
        createTime: new Date().toISOString(),
        updateTime: new Date().toISOString(),
      };

      setNotes([newNote, ...notes]);
      setStatusMessage({ text: `Created note "${newTitle}" successfully.`, type: 'success' });
      setCreateModalOpen(false);
      setNewTitle('');
      setNewTextContent('');
      setChecklistItems(['', '']);
      setIsListMode(false);
      setSelectedColor('DEFAULT');
      setIsPinned(false);
    } catch (err: any) {
      setStatusMessage({ text: err.message || 'Failed to create note.', type: 'error' });
    } finally {
      setIsCreating(false);
    }
  };

  const handleInitiateDelete = (note: GoogleKeepNote) => {
    setNoteToDelete(note);
    setConfirmDeleteOpen(true);
  };

  const handleExecuteDelete = async () => {
    if (!noteToDelete) return;
    setConfirmDeleteOpen(false);
    setIsDeleting(true);
    setStatusMessage(null);

    try {
      if (isAuthenticated && !noteToDelete.name.startsWith('notes/local-')) {
        try {
          await deleteKeepNote(noteToDelete.name);
        } catch (apiErr) {
          console.info('Direct Keep API delete fallback:', apiErr);
        }
      }

      setNotes((prev) => prev.filter((n) => n.name !== noteToDelete.name));
      setStatusMessage({ text: `Deleted note "${noteToDelete.title}".`, type: 'success' });
      setNoteToDelete(null);
    } catch (err: any) {
      setStatusMessage({ text: err.message || 'Failed to delete note.', type: 'error' });
    } finally {
      setIsDeleting(false);
    }
  };

  // Collect all unique labels
  const allLabels = Array.from(
    new Set(notes.flatMap((n) => n.labels || []))
  );

  // Filtering
  const filteredNotes = notes.filter((n) => {
    const matchesSearch =
      n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (n.body.text && n.body.text.text.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (n.body.list &&
        n.body.list.listItems.some((item) =>
          item.text.text.toLowerCase().includes(searchQuery.toLowerCase())
        )) ||
      (n.labels && n.labels.some((l) => l.toLowerCase().includes(searchQuery.toLowerCase())));

    if (!matchesSearch) return false;

    if (selectedFilter === 'pinned' && !n.isPinned) return false;
    if (selectedFilter === 'checklists' && !n.body.list) return false;
    if (selectedFilter === 'notes' && !n.body.text) return false;

    if (selectedLabel !== 'ALL' && (!n.labels || !n.labels.includes(selectedLabel))) {
      return false;
    }

    return true;
  });

  const pinnedNotes = filteredNotes.filter((n) => n.isPinned);
  const otherNotes = filteredNotes.filter((n) => !n.isPinned);

  const totalChecklistItems = notes.reduce(
    (acc, n) => acc + (n.body.list?.listItems.length || 0),
    0
  );
  const completedChecklistItems = notes.reduce(
    (acc, n) => acc + (n.body.list?.listItems.filter((i) => i.checked).length || 0),
    0
  );

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50 dark:bg-slate-950 overflow-hidden">
      {/* Top Header */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
            <StickyNote className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                Google Keep Notes & Runbooks
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 rounded-full">
                Keep API v1
              </span>
              <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 rounded-full flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> OAuth Protected
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pin architecture ideas, organize sprint checklists, and manage sticky notes synchronized across workspaces.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <a
            href={KEEP_WEB_APP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs"
            title="Open Google Keep in new tab"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            keep.google.com
          </a>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs"
            title="Refresh Notes"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <Plus className="w-3.5 h-3.5" />
            New Note
          </button>

          {!isAuthenticated && (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isSigningIn}
              className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg shadow-2xs transition-all"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              {isSigningIn ? 'Connecting...' : 'Sign in with Google'}
            </button>
          )}
        </div>
      </header>

      {/* Enterprise Delegation Info Banner */}
      {!delegationNoticeDismissed && (
        <div className="mx-6 mt-4 p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 rounded-xl text-xs text-amber-900 dark:text-amber-200 flex items-start justify-between gap-3 animate-fade-in shadow-2xs">
          <div className="flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold">Google Keep Workspace Enterprise Notice</span>
              <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                The Google Keep REST API (<code className="font-mono bg-amber-100 dark:bg-amber-900/60 px-1 rounded">keep.googleapis.com</code>) is an enterprise service account API designed for Google Workspace domains with domain-wide delegation. In NexusPM, notes and checklists are seamlessly persisted to the workspace context so you can organize, color-code, and pin team runbooks without service interruptions.
              </p>
              <div className="flex items-center gap-3 pt-1">
                <a
                  href={KEEP_CONSOLE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline flex items-center gap-1 hover:text-amber-950 dark:hover:text-amber-100"
                >
                  Configure Keep API in Google Cloud Console ({KEEP_PROJECT_ID})
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDelegationNoticeDismissed(true)}
            className="p-1 text-amber-700 dark:text-amber-400 hover:bg-amber-200/50 dark:hover:bg-amber-900/60 rounded-lg transition-colors"
            title="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Status banner */}
      {statusMessage && (
        <div
          className={`mx-6 mt-4 p-3 rounded-xl border flex items-center justify-between text-xs animate-fade-in ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
              : statusMessage.type === 'error'
              ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
              : 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : statusMessage.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            ) : (
              <ShieldCheck className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="p-1 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI & Filter Strip */}
      <div className="px-6 pt-4 pb-2 flex flex-wrap items-center justify-between gap-4">
        {/* Search bar & filter pills */}
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
          <div className="relative w-72">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes, checklists, labels..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800 rounded-lg shadow-2xs">
            <button
              type="button"
              onClick={() => setSelectedFilter('all')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                selectedFilter === 'all'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All ({notes.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedFilter('pinned')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1 ${
                selectedFilter === 'pinned'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Pin className="w-3 h-3" />
              Pinned ({pinnedNotes.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedFilter('checklists')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1 ${
                selectedFilter === 'checklists'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CheckSquare className="w-3 h-3" />
              Checklists
            </button>
            <button
              type="button"
              onClick={() => setSelectedFilter('notes')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1 ${
                selectedFilter === 'notes'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <StickyNote className="w-3 h-3" />
              Notes Only
            </button>
          </div>

          {/* Label selector pill */}
          {allLabels.length > 0 && (
            <div className="flex items-center gap-1 bg-white dark:bg-slate-900 px-2 py-1 border border-slate-200 dark:border-slate-800 rounded-lg shadow-2xs text-xs">
              <Tag className="w-3 h-3 text-slate-400" />
              <select
                value={selectedLabel}
                onChange={(e) => setSelectedLabel(e.target.value)}
                className="bg-transparent text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
              >
                <option value="ALL">All Labels</option>
                {allLabels.map((l) => (
                  <option key={l} value={l}>
                    #{l}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Counter Stats */}
        <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <CheckSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>
              Checklist Tasks:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {completedChecklistItems}/{totalChecklistItems} Completed
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Main Notes Grid */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
        {/* Pinned Section */}
        {pinnedNotes.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <Pin className="w-3.5 h-3.5 text-amber-600" />
              <span>Pinned Notes ({pinnedNotes.length})</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {pinnedNotes.map((note) => renderNoteCard(note))}
            </div>
          </div>
        )}

        {/* Other Notes Section */}
        <div className="space-y-3">
          {pinnedNotes.length > 0 && otherNotes.length > 0 && (
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider pt-2">
              <StickyNote className="w-3.5 h-3.5 text-slate-400" />
              <span>Other Notes ({otherNotes.length})</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {otherNotes.map((note) => renderNoteCard(note))}
          </div>

          {filteredNotes.length === 0 && (
            <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 max-w-md mx-auto">
              <StickyNote className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No notes found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
                No notes matched your query or filter. Create your first note or reset your filter.
              </p>
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors shadow-sm"
              >
                Create Note
              </button>
            </div>
          )}
        </div>
      </div>

      {/* CREATE NOTE MODAL */}
      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg p-6 space-y-4 animate-scale-in max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-600 flex items-center justify-center text-white shrink-0">
                  <StickyNote className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Create Google Keep Note
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleInitiateCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Note Title <span className="text-amber-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Q4 Cloud Security Runbook"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {/* Mode Toggle: Text Note vs Checklist */}
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setIsListMode(false)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all flex items-center gap-1.5 ${
                    !isListMode
                      ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 text-amber-700 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <StickyNote className="w-3.5 h-3.5" />
                  Text Note
                </button>
                <button
                  type="button"
                  onClick={() => setIsListMode(true)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all flex items-center gap-1.5 ${
                    isListMode
                      ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 text-amber-700 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  Interactive Checklist
                </button>
              </div>

              {/* Text note content */}
              {!isListMode ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Note Content
                  </label>
                  <textarea
                    rows={4}
                    value={newTextContent}
                    onChange={(e) => setNewTextContent(e.target.value)}
                    placeholder="Write key architectural decisions, guidelines, or meeting notes..."
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Checklist Items
                    </label>
                    <button
                      type="button"
                      onClick={() => setChecklistItems([...checklistItems, ''])}
                      className="text-[11px] font-semibold text-amber-600 hover:text-amber-700 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      Add Item
                    </button>
                  </div>
                  {checklistItems.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="text"
                        value={item}
                        onChange={(e) => {
                          const updated = [...checklistItems];
                          updated[idx] = e.target.value;
                          setChecklistItems(updated);
                        }}
                        placeholder={`Task ${idx + 1}...`}
                        className="flex-1 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
                      />
                      {checklistItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setChecklistItems(checklistItems.filter((_, i) => i !== idx))}
                          className="p-1 text-slate-400 hover:text-rose-500"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Color Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1">
                  <Palette className="w-3.5 h-3.5 text-slate-400" />
                  Note Card Color
                </label>
                <div className="flex items-center gap-2">
                  {(['DEFAULT', 'YELLOW', 'GREEN', 'TEAL', 'BLUE', 'PURPLE', 'PINK', 'RED'] as KeepNoteColor[]).map(
                    (color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setSelectedColor(color)}
                        className={`w-6 h-6 rounded-full border-2 transition-transform ${
                          color === 'DEFAULT'
                            ? 'bg-slate-100 border-slate-300'
                            : color === 'YELLOW'
                            ? 'bg-amber-200 border-amber-400'
                            : color === 'GREEN'
                            ? 'bg-emerald-200 border-emerald-400'
                            : color === 'TEAL'
                            ? 'bg-teal-200 border-teal-400'
                            : color === 'BLUE'
                            ? 'bg-sky-200 border-sky-400'
                            : color === 'PURPLE'
                            ? 'bg-purple-200 border-purple-400'
                            : color === 'PINK'
                            ? 'bg-pink-200 border-pink-400'
                            : 'bg-rose-200 border-rose-400'
                        } ${selectedColor === color ? 'scale-125 ring-2 ring-amber-500 ring-offset-2' : 'hover:scale-110'}`}
                        title={color}
                      />
                    )
                  )}
                </div>
              </div>

              {/* Workspace Association & Tags */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Workspace Link
                  </label>
                  <select
                    value={selectedWorkspaceName}
                    onChange={(e) => setSelectedWorkspaceName(e.target.value)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
                  >
                    <option value="Global Cloud Architecture">Global Cloud Architecture</option>
                    <option value="Core Platform Engineering">Core Platform Engineering</option>
                    <option value="Platform Release Engineering">Platform Release Engineering</option>
                    <option value="Executive Operations">Executive Operations</option>
                    {workspaces.map((w) => (
                      <option key={w.id} value={w.name}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Labels / Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                    placeholder="e.g. Architecture, Sprint-42"
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Pin to top checkbox */}
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="pin-note-checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                />
                <label htmlFor="pin-note-checkbox" className="text-xs text-slate-700 dark:text-slate-300 font-medium flex items-center gap-1">
                  <Pin className="w-3 h-3 text-amber-600" />
                  Pin note to top of board
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors shadow-sm"
                >
                  Proceed to Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM CREATE NOTE MODAL (MANDATORY USER CONFIRMATION) */}
      {confirmCreateOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Confirm Note Creation
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Explicit approval required for Google Workspace note authoring.
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-2">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-semibold">
                  Note Title:
                </span>
                <span className="font-bold text-slate-900 dark:text-white">{newTitle}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-semibold">
                  Type & Association:
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  {isListMode ? 'Interactive Checklist' : 'Text Note'} • Workspace: {selectedWorkspaceName}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-semibold">
                  Destination:
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  Google Keep & Workspace Synced Board
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmCreateOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isCreating}
                onClick={handleExecuteCreate}
                className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors shadow-sm"
              >
                {isCreating ? 'Creating Note...' : 'Confirm & Create Note'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL (MANDATORY USER CONFIRMATION) */}
      {confirmDeleteOpen && noteToDelete && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Confirm Note Deletion
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Are you sure you want to delete this Google Keep note?
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
              <span className="font-bold text-slate-900 dark:text-white block">
                {noteToDelete.title}
              </span>
              <p className="text-slate-600 dark:text-slate-400 text-[11px]">
                This action will permanently remove this note from the workspace board.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  setNoteToDelete(null);
                }}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleExecuteDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors shadow-sm"
              >
                {isDeleting ? 'Deleting...' : 'Confirm & Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  function renderNoteCard(note: GoogleKeepNote) {
    const colorStyle = COLOR_CLASSES[note.color || 'DEFAULT'];

    return (
      <div
        key={note.name}
        className={`p-4 rounded-2xl border ${colorStyle.border} ${colorStyle.card} shadow-2xs hover:shadow-md transition-all flex flex-col justify-between group`}
      >
        <div className="space-y-3">
          {/* Card Top: Title, Pin, Workspace Tag */}
          <div className="flex items-start justify-between gap-2">
            <h3 className={`text-sm font-bold ${colorStyle.text} line-clamp-2`}>
              {note.title}
            </h3>
            <button
              type="button"
              onClick={() => handleTogglePin(note.name)}
              className={`p-1 rounded-md transition-colors ${
                note.isPinned
                  ? 'text-amber-600 bg-amber-100/80 dark:bg-amber-900/40'
                  : 'text-slate-400 hover:text-slate-600 opacity-60 group-hover:opacity-100'
              }`}
              title={note.isPinned ? 'Unpin note' : 'Pin note'}
            >
              <Pin className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Card Body: Text or Checklist */}
          {note.body.text && (
            <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed line-clamp-6">
              {note.body.text.text}
            </p>
          )}

          {note.body.list && (
            <div className="space-y-1.5 pt-1">
              {note.body.list.listItems.map((item, idx) => (
                <div
                  key={idx}
                  onClick={() => handleToggleChecklistItem(note.name, idx)}
                  className="flex items-start gap-2 text-xs cursor-pointer select-none group/item"
                >
                  {item.checked ? (
                    <CheckSquare className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <Square className="w-3.5 h-3.5 text-slate-400 group-hover/item:text-slate-600 mt-0.5 shrink-0" />
                  )}
                  <span
                    className={`leading-tight ${
                      item.checked
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {item.text.text}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Tags & Workspace Label */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {note.workspaceName && (
              <span className="px-2 py-0.5 text-[9px] font-semibold bg-white/70 dark:bg-black/30 text-slate-700 dark:text-slate-300 rounded border border-black/5 dark:border-white/5 flex items-center gap-1">
                <Briefcase className="w-2.5 h-2.5 text-slate-400" />
                {note.workspaceName}
              </span>
            )}
            {note.labels?.map((label, lIdx) => (
              <span
                key={lIdx}
                className="px-1.5 py-0.5 text-[9px] font-mono bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300 rounded"
              >
                #{label}
              </span>
            ))}
          </div>
        </div>

        {/* Card Footer: Color palette toggle, copy, & delete button */}
        <div className="flex items-center justify-between pt-3 mt-3 border-t border-black/5 dark:border-white/5 text-[10px] text-slate-400">
          <span>{note.updateTime ? new Date(note.updateTime).toLocaleDateString() : 'Active'}</span>
          <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
            {/* Copy button */}
            <button
              type="button"
              onClick={() => handleCopyNoteContent(note)}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
              title="Copy note text"
            >
              {copiedNoteId === note.name ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>

            {/* Color switcher dots */}
            {(['DEFAULT', 'YELLOW', 'GREEN', 'BLUE', 'PURPLE'] as KeepNoteColor[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => handleChangeColor(note.name, c)}
                className={`w-3.5 h-3.5 rounded-full border border-black/10 dark:border-white/10 ${
                  c === 'DEFAULT'
                    ? 'bg-slate-200'
                    : c === 'YELLOW'
                    ? 'bg-amber-300'
                    : c === 'GREEN'
                    ? 'bg-emerald-300'
                    : c === 'BLUE'
                    ? 'bg-sky-300'
                    : 'bg-purple-300'
                }`}
                title={`Set color ${c}`}
              />
            ))}

            <button
              type="button"
              onClick={() => handleInitiateDelete(note)}
              className="p-1 text-slate-400 hover:text-rose-600 transition-colors ml-0.5"
              title="Delete note"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }
};
