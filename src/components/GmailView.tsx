/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useId } from 'react';
import {
  Mail,
  Send,
  Inbox,
  Star,
  Trash2,
  FileText,
  RefreshCw,
  Search,
  Plus,
  AlertTriangle,
  CheckCircle2,
  X,
  Reply,
  ArrowLeft,
  Clock,
  User as UserIcon,
  ExternalLink,
  ShieldCheck,
  ChevronRight,
  LogOut,
  AlertCircle,
  Tag,
} from 'lucide-react';
import {
  signInWithGoogle,
  signOutGoogle,
  getAccessToken,
  subscribeToAuthState,
  isGoogleAuthenticated,
  onTokenExpiry,
} from '../services/googleAuth';
import {
  fetchMessages,
  fetchMessageDetails,
  sendMessage,
  trashMessage,
  markAsRead,
  toggleStar,
  fetchUserProfile,
  SendEmailPayload,
} from '../services/gmailService';
import { GmailMessageSummary, GmailMessageDetail, GmailUserProfile } from '../types';

interface Toast {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export const GmailView: React.FC = () => {
  // Auth state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(isGoogleAuthenticated());
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<GmailUserProfile | null>(null);

  // Folder & list state
  const [activeFolder, setActiveFolder] = useState<string>('INBOX');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [submittedQuery, setSubmittedQuery] = useState<string>('');
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [selectedMessageDetail, setSelectedMessageDetail] = useState<GmailMessageDetail | null>(null);
  const [isLoadingList, setIsLoadingList] = useState<boolean>(false);
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [pageHistory, setPageHistory] = useState<string[]>([]);
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(0);

  // Compose State
  const [composeOpen, setComposeOpen] = useState<boolean>(false);
  const [composeTo, setComposeTo] = useState<string>('');
  const [composeCc, setComposeCc] = useState<string>('');
  const [composeBcc, setComposeBcc] = useState<string>('');
  const [composeSubject, setComposeSubject] = useState<string>('');
  const [composeBody, setComposeBody] = useState<string>('');
  const [showCcBcc, setShowCcBcc] = useState<boolean>(false);

  // Confirmation Modals State
  const [sendConfirmOpen, setSendConfirmOpen] = useState<boolean>(false);
  const [trashConfirmOpen, setTrashConfirmOpen] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [isTrashing, setIsTrashing] = useState<boolean>(false);

  // Notifications
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Unique accessible IDs
  const searchInputId = useId();
  const composeToId = useId();
  const composeCcId = useId();
  const composeBccId = useId();
  const composeSubjectId = useId();
  const composeBodyId = useId();

  const addToast = (type: 'success' | 'error' | 'info', message: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Subscribe to auth changes and token expiry
  useEffect(() => {
    const unsubscribeAuth = subscribeToAuthState((user, hasToken) => {
      const authed = hasToken || Boolean(user);
      setIsAuthenticated(authed);
      if (authed) {
        fetchUserProfile()
          .then(setUserProfile)
          .catch(() => {});
      } else {
        setUserProfile(null);
      }
    });

    const unsubscribeExpiry = onTokenExpiry(() => {
      setIsAuthenticated(false);
      addToast('error', 'Google session expired. Please sign in again.');
    });

    return () => {
      unsubscribeAuth();
      unsubscribeExpiry();
    };
  }, []);

  // Handle Sign-in
  const handleSignIn = async () => {
    setIsAuthenticating(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
      setIsAuthenticated(true);
      addToast('success', 'Successfully connected to Google Workspace & Gmail!');
      const profile = await fetchUserProfile().catch(() => null);
      if (profile) setUserProfile(profile);
    } catch (err: any) {
      console.error('Sign-in error:', err);
      const msg = err?.message || 'Failed to authenticate with Google.';
      setAuthError(msg);
      addToast('error', msg);
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Handle Sign-out
  const handleSignOut = async () => {
    try {
      await signOutGoogle();
      setIsAuthenticated(false);
      setUserProfile(null);
      setMessages([]);
      setSelectedMessageId(null);
      setSelectedMessageDetail(null);
      addToast('info', 'Disconnected from Gmail.');
    } catch (err: any) {
      addToast('error', 'Error signing out.');
    }
  };

  // Load message list
  const loadMessages = useCallback(
    async (token?: string) => {
      if (!isAuthenticated) return;
      setIsLoadingList(true);
      try {
        let labelIds: string[] | undefined = undefined;
        let query = submittedQuery.trim();

        if (activeFolder === 'INBOX') {
          labelIds = ['INBOX'];
        } else if (activeFolder === 'STARRED') {
          labelIds = ['STARRED'];
        } else if (activeFolder === 'SENT') {
          labelIds = ['SENT'];
        } else if (activeFolder === 'DRAFT') {
          labelIds = ['DRAFT'];
        } else if (activeFolder === 'TRASH') {
          labelIds = ['TRASH'];
        }

        const data = await fetchMessages({
          query: query || undefined,
          labelIds,
          maxResults: 20,
          pageToken: token,
        });

        setMessages(data.messages);
        setNextPageToken(data.nextPageToken);
      } catch (err: any) {
        console.error('Error loading Gmail messages:', err);
        addToast('error', err.message || 'Failed to fetch messages.');
      } finally {
        setIsLoadingList(false);
      }
    },
    [isAuthenticated, activeFolder, submittedQuery]
  );

  useEffect(() => {
    if (isAuthenticated) {
      loadMessages();
    }
  }, [isAuthenticated, activeFolder, submittedQuery, loadMessages]);

  // Load message detail
  const handleSelectMessage = async (msgId: string) => {
    setSelectedMessageId(msgId);
    setIsLoadingDetail(true);
    try {
      const detail = await fetchMessageDetails(msgId);
      setSelectedMessageDetail(detail);

      // Auto-mark as read if unread
      if (detail.isUnread) {
        markAsRead(msgId, true).catch(() => {});
        setMessages((prev) =>
          prev.map((m) => (m.id === msgId ? { ...m, isUnread: false } : m))
        );
      }
    } catch (err: any) {
      addToast('error', err.message || 'Failed to load email details.');
    } finally {
      setIsLoadingDetail(false);
    }
  };

  // Toggle Star
  const handleToggleStar = async (msgId: string, currentStarred: boolean, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await toggleStar(msgId, !currentStarred);
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, isStarred: !currentStarred } : m))
      );
      if (selectedMessageDetail && selectedMessageDetail.id === msgId) {
        setSelectedMessageDetail({ ...selectedMessageDetail, isStarred: !currentStarred });
      }
      addToast('info', !currentStarred ? 'Starred message' : 'Unstarred message');
    } catch (err: any) {
      addToast('error', 'Failed to update star status');
    }
  };

  // Prompt Send Confirmation
  const handleOpenSendConfirmation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim()) {
      addToast('error', 'Recipient email (To) is required.');
      return;
    }
    if (!composeSubject.trim()) {
      addToast('error', 'Subject is required.');
      return;
    }
    setSendConfirmOpen(true);
  };

  // Execute Sending after explicit confirmation
  const handleExecuteSend = async () => {
    setIsSending(true);
    try {
      const payload: SendEmailPayload = {
        to: composeTo.trim(),
        cc: composeCc.trim() || undefined,
        bcc: composeBcc.trim() || undefined,
        subject: composeSubject.trim(),
        body: composeBody,
      };

      await sendMessage(payload);
      addToast('success', `Email sent successfully to ${composeTo.trim()}`);
      setSendConfirmOpen(false);
      setComposeOpen(false);
      // Reset compose state
      setComposeTo('');
      setComposeCc('');
      setComposeBcc('');
      setComposeSubject('');
      setComposeBody('');
      setShowCcBcc(false);

      // Refresh list
      loadMessages();
    } catch (err: any) {
      addToast('error', `Failed to send email: ${err.message || 'Unknown error'}`);
      setSendConfirmOpen(false);
    } finally {
      setIsSending(false);
    }
  };

  // Prompt Trash Confirmation
  const handleOpenTrashConfirmation = () => {
    if (!selectedMessageId) return;
    setTrashConfirmOpen(true);
  };

  // Execute Trash after explicit confirmation
  const handleExecuteTrash = async () => {
    if (!selectedMessageId) return;
    setIsTrashing(true);
    try {
      await trashMessage(selectedMessageId);
      addToast('success', 'Conversation moved to Trash.');
      setTrashConfirmOpen(false);
      setMessages((prev) => prev.filter((m) => m.id !== selectedMessageId));
      setSelectedMessageId(null);
      setSelectedMessageDetail(null);
    } catch (err: any) {
      addToast('error', `Failed to trash message: ${err.message || 'Unknown error'}`);
      setTrashConfirmOpen(false);
    } finally {
      setIsTrashing(false);
    }
  };

  // Reply
  const handleReply = () => {
    if (!selectedMessageDetail) return;
    const recipient = selectedMessageDetail.from;
    const cleanSubject = selectedMessageDetail.subject.startsWith('Re:')
      ? selectedMessageDetail.subject
      : `Re: ${selectedMessageDetail.subject}`;
    const quotedBody = `\n\n\n--- On ${selectedMessageDetail.date}, ${selectedMessageDetail.fromName} wrote ---\n> ${selectedMessageDetail.bodyText
      .split('\n')
      .join('\n> ')}`;

    setComposeTo(recipient);
    setComposeSubject(cleanSubject);
    setComposeBody(quotedBody);
    setComposeOpen(true);
  };

  // Search submission
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedQuery(searchQuery);
    setSelectedMessageId(null);
    setSelectedMessageDetail(null);
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setSubmittedQuery('');
  };

  // ==========================================
  // Render: Unauthenticated / Sign In Screen
  // ==========================================
  if (!isAuthenticated) {
    return (
      <div className="flex-1 h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-6 flex flex-col items-center justify-center">
        <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-xl text-center space-y-6">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/80 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shadow-sm">
            <Mail className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              Connect Gmail Workspace
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Connect your Google Workspace account to read, draft, search, and manage project emails directly from NexusPM.
            </p>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-xl p-4 text-left space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>Enterprise Zero-Persistence Guarantee</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Access tokens remain strictly in memory and are never persisted in localStorage or transmitted to secondary servers.
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-lg text-left text-xs text-red-600 dark:text-red-400 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {/* Official Sign in with Google Button adhering to Google Branding */}
          <button
            type="button"
            onClick={handleSignIn}
            disabled={isAuthenticating}
            className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-100 font-semibold text-sm shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 cursor-pointer"
          >
            {isAuthenticating ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-indigo-600 dark:text-indigo-400" />
                <span>Connecting to Google...</span>
              </>
            ) : (
              <>
                {/* Google Multicolor 'G' Logo SVG */}
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                  />
                </svg>
                <span>Sign in with Google</span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  // ==========================================
  // Render: Authenticated Workspace Gmail Client
  // ==========================================
  const folderItems = [
    { id: 'INBOX', label: 'Inbox', icon: Inbox },
    { id: 'STARRED', label: 'Starred', icon: Star },
    { id: 'SENT', label: 'Sent', icon: Send },
    { id: 'DRAFT', label: 'Drafts', icon: FileText },
    { id: 'TRASH', label: 'Trash', icon: Trash2 },
  ];

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50 dark:bg-slate-950 overflow-hidden relative">
      {/* Toast notifications */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 p-3 rounded-xl shadow-lg border text-xs font-medium animate-slide-in ${
              toast.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : toast.type === 'error'
                ? 'bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
                : 'bg-slate-900 dark:bg-white border-slate-700 text-white dark:text-slate-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
              {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />}
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
              aria-label="Dismiss toast"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Top Application Bar */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center text-white shadow-xs" aria-hidden="true">
            <Mail className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-slate-900 dark:text-white">Gmail Integration</h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                Connected
              </span>
            </div>
            {userProfile && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                {userProfile.emailAddress}
              </p>
            )}
          </div>
        </div>

        {/* Global actions: Compose, Refresh, Disconnect */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setComposeOpen(true)}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Plus className="w-4 h-4" />
            <span>Compose</span>
          </button>

          <button
            type="button"
            onClick={() => loadMessages()}
            disabled={isLoadingList}
            aria-label="Refresh messages"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            title="Refresh messages"
          >
            <RefreshCw className={`w-4 h-4 ${isLoadingList ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 text-slate-600 dark:text-slate-400 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            title="Disconnect Google account"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Disconnect</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column or Three-Column Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Folder Nav */}
        <nav aria-label="Mail folders" className="w-48 lg:w-56 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 p-3 space-y-1 hidden md:block shrink-0 overflow-y-auto">
          <div className="px-3 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Folders
          </div>
          {folderItems.map((folder) => {
            const Icon = folder.icon;
            const isActive = activeFolder === folder.id;
            return (
              <button
                type="button"
                key={folder.id}
                onClick={() => {
                  setActiveFolder(folder.id);
                  setSelectedMessageId(null);
                  setSelectedMessageDetail(null);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`} />
                  <span>{folder.label}</span>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Middle Column: Message List */}
        <section
          aria-label="Message list"
          className={`flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ${
            selectedMessageId ? 'hidden lg:flex lg:w-96 shrink-0' : 'w-full lg:w-96 shrink-0'
          }`}
        >
          {/* Search box within message list */}
          <div className="p-3 border-b border-slate-200 dark:border-slate-800">
            <form onSubmit={handleSearchSubmit} className="relative">
              <label htmlFor={searchInputId} className="sr-only">Search emails</label>
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                id={searchInputId}
                type="text"
                placeholder="Search emails (from, subject, keywords)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Clear search query"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>
          </div>

          {/* Message List Items */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
            {isLoadingList ? (
              <div className="p-8 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                <RefreshCw className="w-5 h-5 animate-spin text-indigo-500" />
                <span>Loading emails...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                <Inbox className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                <p>No messages found.</p>
                {submittedQuery && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Clear search filter
                  </button>
                )}
              </div>
            ) : (
              messages.map((msg) => {
                const isSelected = msg.id === selectedMessageId;
                return (
                  <div
                    key={msg.id}
                    onClick={() => handleSelectMessage(msg.id)}
                    className={`p-3.5 cursor-pointer transition-colors relative flex items-start gap-2.5 ${
                      isSelected
                        ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-l-4 border-indigo-600'
                        : msg.isUnread
                        ? 'bg-white dark:bg-slate-900 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => handleToggleStar(msg.id, msg.isStarred, e)}
                      aria-label={msg.isStarred ? 'Unstar message' : 'Star message'}
                      className="p-1 -ml-1 text-slate-300 dark:text-slate-600 hover:text-amber-400 transition-colors"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          msg.isStarred ? 'fill-amber-400 text-amber-400' : ''
                        }`}
                      />
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span
                          className={`text-xs truncate ${
                            msg.isUnread
                              ? 'text-slate-900 dark:text-white font-bold'
                              : 'text-slate-700 dark:text-slate-300 font-medium'
                          }`}
                        >
                          {msg.fromName || msg.from}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0 font-mono">
                          {new Date(msg.date).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </div>

                      <div
                        className={`text-xs truncate ${
                          msg.isUnread ? 'text-slate-900 dark:text-white font-medium' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {msg.subject}
                      </div>

                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {msg.snippet}
                      </div>
                    </div>

                    {msg.isUnread && (
                      <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0 mt-2" aria-hidden="true" />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right Column: Message Detail Reader */}
        <section
          aria-label="Email message detail"
          className={`flex-1 flex flex-col bg-white dark:bg-slate-900 ${
            selectedMessageId ? 'flex' : 'hidden lg:flex items-center justify-center'
          }`}
        >
          {!selectedMessageId ? (
            <div className="p-8 text-center text-slate-400 space-y-2">
              <Mail className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700" />
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Select an email to view</h3>
              <p className="text-xs text-slate-400">Choose a conversation from the list to read or reply</p>
            </div>
          ) : isLoadingDetail ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="text-center space-y-2">
                <RefreshCw className="w-6 h-6 animate-spin text-indigo-500 mx-auto" />
                <p className="text-xs text-slate-400">Loading conversation...</p>
              </div>
            </div>
          ) : selectedMessageDetail ? (
            <div className="flex-1 flex flex-col h-full overflow-hidden">
              {/* Message Header & Action Toolbar */}
              <div className="p-4 sm:p-6 border-b border-slate-200 dark:border-slate-800 space-y-4 shrink-0 bg-white dark:bg-slate-900">
                <div className="flex items-center justify-between gap-3">
                  {/* Back button on mobile */}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMessageId(null);
                      setSelectedMessageDetail(null);
                    }}
                    className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Back to messages list"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate flex-1">
                    {selectedMessageDetail.subject}
                  </h2>

                  {/* Actions: Star, Reply, Move to Trash */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) =>
                        handleToggleStar(
                          selectedMessageDetail.id,
                          selectedMessageDetail.isStarred,
                          e
                        )
                      }
                      aria-label={selectedMessageDetail.isStarred ? 'Unstar message' : 'Star message'}
                      className="p-2 text-slate-500 hover:text-amber-500 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title={selectedMessageDetail.isStarred ? 'Unstar' : 'Star'}
                    >
                      <Star
                        className={`w-4 h-4 ${
                          selectedMessageDetail.isStarred ? 'fill-amber-400 text-amber-400' : ''
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={handleReply}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Reply className="w-3.5 h-3.5" />
                      <span>Reply</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenTrashConfirmation}
                      aria-label="Move conversation to Trash"
                      className="p-2 text-slate-500 hover:text-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                      title="Move to Trash"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Sender & Recipient Meta Details */}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-xs" aria-hidden="true">
                      {selectedMessageDetail.fromName ? selectedMessageDetail.fromName.charAt(0).toUpperCase() : 'M'}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {selectedMessageDetail.fromName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        From: &lt;{selectedMessageDetail.from}&gt;
                      </div>
                      {selectedMessageDetail.to && (
                        <div className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">
                          To: {selectedMessageDetail.to}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-500 dark:text-slate-400 text-right shrink-0">
                    {new Date(selectedMessageDetail.date).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Message Body Content */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50/50 dark:bg-slate-900/50">
                <div className="max-w-3xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs">
                  {selectedMessageDetail.bodyHtml ? (
                    <div
                      className="prose prose-sm dark:prose-invert max-w-none text-xs sm:text-sm overflow-x-auto"
                      dangerouslySetInnerHTML={{ __html: selectedMessageDetail.bodyHtml }}
                    />
                  ) : (
                    <pre className="font-sans text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {selectedMessageDetail.bodyText}
                    </pre>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* ==========================================
          Compose Email Modal
          ========================================== */}
      {composeOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="compose-modal-title"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl flex flex-col max-h-[90vh] overflow-hidden animate-scale-in">
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
              <div className="flex items-center gap-2">
                <Send className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h3 id="compose-modal-title" className="text-sm font-bold text-slate-900 dark:text-white">
                  New Message
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
                aria-label="Close compose modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body Form */}
            <form onSubmit={handleOpenSendConfirmation} className="flex-1 flex flex-col overflow-y-auto p-5 space-y-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor={composeToId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    To <span className="text-indigo-600 dark:text-indigo-400">*</span>
                  </label>
                  {!showCcBcc && (
                    <button
                      type="button"
                      onClick={() => setShowCcBcc(true)}
                      className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Add Cc / Bcc
                    </button>
                  )}
                </div>
                <input
                  id={composeToId}
                  type="email"
                  required
                  placeholder="recipient@example.com"
                  value={composeTo}
                  onChange={(e) => setComposeTo(e.target.value)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {showCcBcc && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor={composeCcId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Cc
                    </label>
                    <input
                      id={composeCcId}
                      type="text"
                      placeholder="cc@example.com"
                      value={composeCc}
                      onChange={(e) => setComposeCc(e.target.value)}
                      className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label htmlFor={composeBccId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Bcc
                    </label>
                    <input
                      id={composeBccId}
                      type="text"
                      placeholder="bcc@example.com"
                      value={composeBcc}
                      onChange={(e) => setComposeBcc(e.target.value)}
                      className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor={composeSubjectId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Subject <span className="text-indigo-600 dark:text-indigo-400">*</span>
                </label>
                <input
                  id={composeSubjectId}
                  type="text"
                  required
                  placeholder="Subject of your email..."
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex-1 flex flex-col">
                <label htmlFor={composeBodyId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Message Body
                </label>
                <textarea
                  id={composeBodyId}
                  rows={8}
                  placeholder="Write your email content here..."
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  className="flex-1 w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-3 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed font-sans"
                />
              </div>

              {/* Footer Controls */}
              <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
                <span className="text-[11px] text-slate-400">
                  Sending requires an explicit confirmation prompt.
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setComposeOpen(false)}
                    className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                  >
                    Discard
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Message</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          Mandatory Confirmation Modal: SEND EMAIL
          ========================================== */}
      {sendConfirmOpen && (
        <div
          className="fixed inset-0 z-60 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="send-confirm-title"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Send className="w-5 h-5" />
              </div>
              <div>
                <h3 id="send-confirm-title" className="text-sm font-bold text-slate-900 dark:text-white">
                  Confirm Sending Email
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Are you sure you want to send this email via your connected Gmail account?
                </p>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3.5 space-y-2 border border-slate-200 dark:border-slate-700/60 text-xs">
              <div>
                <span className="text-slate-400 font-medium">To: </span>
                <span className="font-semibold text-slate-900 dark:text-white">{composeTo}</span>
              </div>
              {composeCc && (
                <div>
                  <span className="text-slate-400 font-medium">Cc: </span>
                  <span className="text-slate-700 dark:text-slate-300">{composeCc}</span>
                </div>
              )}
              <div>
                <span className="text-slate-400 font-medium">Subject: </span>
                <span className="font-semibold text-slate-900 dark:text-white">{composeSubject}</span>
              </div>
              <div className="pt-1 border-t border-slate-200 dark:border-slate-700/60">
                <span className="text-slate-400 font-medium">Body preview: </span>
                <p className="text-slate-600 dark:text-slate-300 line-clamp-3 italic mt-0.5">
                  {composeBody || '(Empty message body)'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSendConfirmOpen(false)}
                disabled={isSending}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteSend}
                disabled={isSending}
                className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors shadow-sm disabled:opacity-50"
              >
                {isSending ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Confirm & Send</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==========================================
          Mandatory Confirmation Modal: TRASH EMAIL
          ========================================== */}
      {trashConfirmOpen && (
        <div
          className="fixed inset-0 z-60 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="trash-confirm-title"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 id="trash-confirm-title" className="text-sm font-bold text-slate-900 dark:text-white">
                  Move to Trash?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  This conversation will be moved to your Gmail Trash folder.
                </p>
              </div>
            </div>

            {selectedMessageDetail && (
              <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-700 dark:text-slate-300">
                <div className="font-semibold text-slate-900 dark:text-white">{selectedMessageDetail.subject}</div>
                <div className="text-[11px] text-slate-400 font-mono mt-0.5">From: {selectedMessageDetail.from}</div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setTrashConfirmOpen(false)}
                disabled={isTrashing}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteTrash}
                disabled={isTrashing}
                className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors shadow-sm disabled:opacity-50"
              >
                {isTrashing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Trashing...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Move to Trash</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
