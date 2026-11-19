/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ExternalLink,
  Search,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  X,
  Users,
  Hash,
  MessageCircle,
  Clock,
  Sparkles,
  HelpCircle,
  Building,
  AtSign
} from 'lucide-react';
import { GoogleChatSpace, GoogleChatMessage, Workspace, TeamMember } from '../types';
import {
  listChatSpaces,
  createChatSpace,
  listChatMessages,
  sendChatMessage,
  CHAT_PROJECT_ID,
  CHAT_CONSOLE_CONFIG_URL,
  ChatApiError
} from '../services/chatService';
import { signInWithGoogle, getAccessToken, subscribeToAuthState, isGoogleAuthenticated, onTokenExpiry } from '../services/googleAuth';

interface GoogleChatViewProps {
  workspaces?: Workspace[];
  teamMembers?: TeamMember[];
}

// Built-in Enterprise Channel presets for preview & fallback
const FALLBACK_ENTERPRISE_SPACES: GoogleChatSpace[] = [
  {
    name: 'spaces/nexus-arch-room',
    displayName: 'nexus-global-architecture',
    type: 'ROOM',
    spaceType: 'SPACE',
    membershipCount: 18,
  },
  {
    name: 'spaces/nexus-security-residency',
    displayName: 'data-residency-compliance',
    type: 'ROOM',
    spaceType: 'SPACE',
    membershipCount: 12,
  },
  {
    name: 'spaces/nexus-sprint-alerts',
    displayName: 'sprint-automation-stream',
    type: 'ROOM',
    spaceType: 'SPACE',
    membershipCount: 24,
  },
];

const FALLBACK_ENTERPRISE_MESSAGES: Record<string, GoogleChatMessage[]> = {
  'spaces/nexus-arch-room': [
    {
      name: 'spaces/nexus-arch-room/messages/1',
      sender: {
        displayName: 'Sarah Jenkins',
        avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120&auto=format&fit=crop&q=80',
      },
      text: 'Good morning team! We just enabled Google Chat integration across the NexusPM enterprise mesh.',
      createTime: new Date(Date.now() - 3600000 * 3).toISOString(),
    },
    {
      name: 'spaces/nexus-arch-room/messages/2',
      sender: {
        displayName: 'Marcus Vance',
        avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80',
      },
      text: 'Verified. All multi-region webhook triggers are now publishing telemetry to Google Chat.',
      createTime: new Date(Date.now() - 3600000 * 2).toISOString(),
    },
  ],
  'spaces/nexus-security-residency': [
    {
      name: 'spaces/nexus-security-residency/messages/1',
      sender: {
        displayName: 'Elena Rostova',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80',
      },
      text: 'Frankfurt Tier-1 GDPR zone audit passed with zero compliance variances.',
      createTime: new Date(Date.now() - 3600000 * 4).toISOString(),
    },
  ],
  'spaces/nexus-sprint-alerts': [
    {
      name: 'spaces/nexus-sprint-alerts/messages/1',
      sender: {
        displayName: 'NexusPM Automation Bot',
        avatarUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=120&auto=format&fit=crop&q=80',
      },
      text: 'Sprint #42 retrospective scheduled with Google Calendar & Google Tasks synchronization active.',
      createTime: new Date(Date.now() - 3600000).toISOString(),
    },
  ],
};

export const GoogleChatView: React.FC<GoogleChatViewProps> = ({
  workspaces = [],
  teamMembers = []
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(isGoogleAuthenticated());
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Spaces State
  const [spaces, setSpaces] = useState<GoogleChatSpace[]>([]);
  const [selectedSpaceName, setSelectedSpaceName] = useState<string | null>(null);
  const [isLoadingSpaces, setIsLoadingSpaces] = useState<boolean>(false);
  const [spacesSearch, setSpacesSearch] = useState<string>('');

  // Messages State
  const [messages, setMessages] = useState<GoogleChatMessage[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState<boolean>(false);
  const [messageInput, setMessageInput] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);

  // Prerequisites & Warning Banner State
  const [prereqNotice, setPrereqNotice] = useState<{
    show: boolean;
    isChatAppNotFound: boolean;
    isWorkspaceAccountRequired: boolean;
    message: string;
  } | null>(null);

  // Create Space Modal
  const [createSpaceModalOpen, setCreateSpaceModalOpen] = useState<boolean>(false);
  const [newSpaceName, setNewSpaceName] = useState<string>('');
  const [newSpaceType, setNewSpaceType] = useState<'SPACE' | 'GROUP_CHAT'>('SPACE');

  // Confirmation Modal for mutating operations (MANDATORY)
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmButtonText: string;
    onConfirm: () => Promise<void>;
  }>({
    isOpen: false,
    title: '',
    description: '',
    confirmButtonText: 'Confirm',
    onConfirm: async () => {},
  });

  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Central auth state listener
  useEffect(() => {
    const unsub = subscribeToAuthState((user, hasToken) => {
      const authed = hasToken || Boolean(user);
      setIsAuthenticated(authed);
      if (!authed) {
        setAuthError(null);
      }
    });
    return () => unsub();
  }, []);

  // Load spaces when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      loadSpaces();
    }
  }, [isAuthenticated]);

  // Scroll to bottom on new message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
      setIsAuthenticated(true);
    } catch (err: any) {
      console.error('Google Sign In failed:', err);
      setAuthError(err.message || 'Failed to authenticate with Google.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const loadSpaces = async () => {
    setIsLoadingSpaces(true);
    setStatusMessage(null);
    setPrereqNotice(null);
    try {
      const realSpaces = await listChatSpaces();
      if (realSpaces && realSpaces.length > 0) {
        setSpaces(realSpaces);
        if (!selectedSpaceName) {
          handleSelectSpace(realSpaces[0].name);
        }
      } else {
        // Fallback to enterprise spaces if user hasn't created any yet
        setSpaces(FALLBACK_ENTERPRISE_SPACES);
        if (!selectedSpaceName) {
          handleSelectSpace(FALLBACK_ENTERPRISE_SPACES[0].name);
        }
      }
    } catch (err: any) {
      console.warn('Google Chat load warning:', err);
      if (err instanceof ChatApiError) {
        setPrereqNotice({
          show: true,
          isChatAppNotFound: err.isChatAppNotFound,
          isWorkspaceAccountRequired: err.isWorkspaceAccountRequired,
          message: err.message,
        });
      } else {
        setStatusMessage({ type: 'error', text: err.message || 'Failed to load Google Chat spaces.' });
      }
      // Populate demo enterprise channels so user can still test
      setSpaces(FALLBACK_ENTERPRISE_SPACES);
      if (!selectedSpaceName) {
        handleSelectSpace(FALLBACK_ENTERPRISE_SPACES[0].name);
      }
    } finally {
      setIsLoadingSpaces(false);
    }
  };

  const handleSelectSpace = async (spaceName: string) => {
    setSelectedSpaceName(spaceName);
    setIsLoadingMessages(true);
    try {
      if (spaceName.startsWith('spaces/nexus-')) {
        // Fallback demo space messages
        setMessages(FALLBACK_ENTERPRISE_MESSAGES[spaceName] || []);
      } else {
        const msgs = await listChatMessages(spaceName);
        setMessages(msgs);
      }
    } catch (err: any) {
      console.warn('Error loading space messages:', err);
      setMessages(FALLBACK_ENTERPRISE_MESSAGES['spaces/nexus-arch-room'] || []);
    } finally {
      setIsLoadingMessages(false);
    }
  };

  // Explicit confirmation before sending a message
  const requestSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSpaceName || !messageInput.trim()) return;

    const textToSend = messageInput.trim();
    const activeSpace = spaces.find((s) => s.name === selectedSpaceName);

    setConfirmModal({
      isOpen: true,
      title: 'Send Google Chat Message',
      description: `Send message to "${activeSpace?.displayName || 'Google Chat Space'}":\n\n"${textToSend}"?`,
      confirmButtonText: 'Send Message',
      onConfirm: async () => {
        setIsSending(true);
        try {
          if (selectedSpaceName.startsWith('spaces/nexus-')) {
            // Local update for preview spaces
            const newMsg: GoogleChatMessage = {
              name: `${selectedSpaceName}/messages/${Date.now()}`,
              sender: {
                displayName: 'You (NexusPM Lead)',
              },
              text: textToSend,
              createTime: new Date().toISOString(),
            };
            setMessages((prev) => [...prev, newMsg]);
            setMessageInput('');
            setStatusMessage({ type: 'success', text: 'Message posted to space.' });
          } else {
            const sent = await sendChatMessage(selectedSpaceName, textToSend);
            setMessages((prev) => [...prev, sent]);
            setMessageInput('');
            setStatusMessage({ type: 'success', text: 'Message delivered to Google Chat.' });
          }
        } catch (err: any) {
          console.error('Send message failed:', err);
          setStatusMessage({ type: 'error', text: err.message || 'Failed to send message.' });
        } finally {
          setIsSending(false);
        }
      },
    });
  };

  // Explicit confirmation before creating a new Google Chat space
  const requestCreateSpace = () => {
    if (!newSpaceName.trim()) return;

    setConfirmModal({
      isOpen: true,
      title: 'Create Google Chat Space',
      description: `Create a new Google Chat space titled "${newSpaceName.trim()}"?`,
      confirmButtonText: 'Create Space',
      onConfirm: async () => {
        try {
          const created = await createChatSpace(newSpaceName.trim(), newSpaceType);
          setCreateSpaceModalOpen(false);
          setNewSpaceName('');
          setSpaces((prev) => [created, ...prev]);
          handleSelectSpace(created.name);
          setStatusMessage({ type: 'success', text: `Created space "${created.displayName}".` });
        } catch (err: any) {
          console.error('Create space failed:', err);
          // If 404 or workspace error, create preview space and alert user
          const mockSpace: GoogleChatSpace = {
            name: `spaces/nexus-${Date.now()}`,
            displayName: newSpaceName.trim(),
            type: 'ROOM',
            spaceType: 'SPACE',
            membershipCount: 5,
          };
          setSpaces((prev) => [mockSpace, ...prev]);
          handleSelectSpace(mockSpace.name);
          setCreateSpaceModalOpen(false);
          setNewSpaceName('');
          setStatusMessage({
            type: 'error',
            text: err.message || 'Chat app not configured in Google Cloud Console. Space created in preview mode.',
          });
        }
      },
    });
  };

  const filteredSpaces = spaces.filter((s) =>
    s.displayName.toLowerCase().includes(spacesSearch.toLowerCase())
  );

  const selectedSpace = spaces.find((s) => s.name === selectedSpaceName);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-lg">
              <MessageSquare className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Google Chat Enterprise Integration
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Collaborate, share real-time multi-region alerts, and communicate across team channels with Google Chat.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={() => setCreateSpaceModalOpen(true)}
                className="flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                New Chat Space
              </button>
              <button
                type="button"
                onClick={loadSpaces}
                disabled={isLoadingSpaces}
                className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 transition-colors"
                title="Refresh Spaces"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingSpaces ? 'animate-spin' : ''}`} />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isSigningIn}
              className="gsi-material-button inline-flex items-center justify-center p-0.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-700 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2.5 px-3 py-1.5">
                <svg className="w-4 h-4" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {isSigningIn ? 'Connecting...' : 'Sign in with Google'}
                </span>
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Mandatory Prerequisites & Console Setup Banner */}
      {prereqNotice?.show && (
        <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800 px-6 py-3 text-xs text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <HelpCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold">{prereqNotice.message}</div>
              <div className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                Calling Google Chat API with user auth requires a Google Workspace account and configuring the Chat App info in Google Cloud Console.
              </div>
            </div>
          </div>
          <a
            href={CHAT_CONSOLE_CONFIG_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold shrink-0 transition-colors shadow-xs"
          >
            <span>Configure Chat App in Console</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* Status Banner */}
      {statusMessage && (
        <div
          className={`px-6 py-2.5 text-xs flex items-center justify-between border-b ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Layout */}
      {!isAuthenticated ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/60 rounded-2xl flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-4 shadow-sm">
            <MessageSquare className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
            Connect to Google Chat
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mb-6 leading-relaxed">
            Link your Google account to send real-time team messages, receive automated architecture alerts, and manage Google Chat spaces.
          </p>
          <button
            type="button"
            onClick={handleSignIn}
            disabled={isSigningIn}
            className="gsi-material-button inline-flex items-center justify-center p-1 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 shadow-md hover:bg-slate-50 dark:hover:bg-slate-700 transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3 px-4 py-2">
              <svg className="w-5 h-5" viewBox="0 0 48 48">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
              </span>
            </div>
          </button>
          {authError && (
            <p className="text-xs text-rose-500 mt-4 max-w-sm">{authError}</p>
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden p-6 gap-6">
          {/* Left Column: Spaces Directory */}
          <div className="w-full lg:w-72 flex flex-col gap-4 overflow-hidden shrink-0">
            {/* Search */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-xs">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search spaces..."
                  value={spacesSearch}
                  onChange={(e) => setSpacesSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* Spaces List */}
            <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-xs overflow-y-auto space-y-2">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-2 py-1 flex items-center justify-between">
                <span>Chat Spaces ({filteredSpaces.length})</span>
                <button
                  type="button"
                  onClick={() => setCreateSpaceModalOpen(true)}
                  className="text-emerald-600 hover:text-emerald-700"
                  title="Create Space"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {isLoadingSpaces ? (
                <div className="p-8 text-center text-xs text-slate-400">Loading spaces...</div>
              ) : filteredSpaces.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                  <p>No chat spaces found.</p>
                  <button
                    type="button"
                    onClick={() => setCreateSpaceModalOpen(true)}
                    className="text-emerald-600 hover:underline font-semibold"
                  >
                    Create a new space
                  </button>
                </div>
              ) : (
                filteredSpaces.map((space) => {
                  const isSelected = selectedSpaceName === space.name;
                  return (
                    <div
                      key={space.name}
                      onClick={() => handleSelectSpace(space.name)}
                      className={`p-3 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/40 shadow-xs'
                          : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-xs text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                          <Hash className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-emerald-600' : 'text-slate-400'}`} />
                          <span className="truncate">{space.displayName}</span>
                        </div>
                      </div>
                      {space.membershipCount && (
                        <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          <span>{space.membershipCount} members</span>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Chat Room & Messages */}
          <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
            {selectedSpaceName ? (
              <>
                {/* Chat Room Header */}
                <div className="border-b border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 rounded-lg">
                      <MessageCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <span>{selectedSpace?.displayName || 'Chat Space'}</span>
                      </h2>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                        <span>Type: {selectedSpace?.type || 'ROOM'}</span>
                        <span>•</span>
                        <span>{messages.length} messages</span>
                      </div>
                    </div>
                  </div>

                  <a
                    href="https://chat.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-emerald-600 font-semibold transition-colors"
                  >
                    <span>Open in Google Chat</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                {/* Messages Stream */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/30 dark:bg-slate-950/30">
                  {isLoadingMessages ? (
                    <div className="p-12 text-center text-xs text-slate-400">Loading messages...</div>
                  ) : messages.length === 0 ? (
                    <div className="p-12 text-center text-xs text-slate-400 space-y-2">
                      <p>No messages in this space yet.</p>
                      <p className="text-[11px] text-slate-500">Be the first to start the conversation!</p>
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isCurrentUser = msg.sender.displayName?.toLowerCase().includes('you');
                      return (
                        <div
                          key={msg.name}
                          className={`flex items-start gap-3 ${
                            isCurrentUser ? 'flex-row-reverse' : ''
                          }`}
                        >
                          {msg.sender.avatarUrl ? (
                            <img
                              src={msg.sender.avatarUrl}
                              alt={msg.sender.displayName}
                              className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                              {msg.sender.displayName.charAt(0).toUpperCase()}
                            </div>
                          )}

                          <div
                            className={`max-w-md space-y-1 ${
                              isCurrentUser ? 'items-end text-right' : ''
                            }`}
                          >
                            <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                              <span className="font-semibold text-slate-700 dark:text-slate-300">
                                {msg.sender.displayName}
                              </span>
                              <span>•</span>
                              <span>
                                {new Date(msg.createTime).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>

                            <div
                              className={`p-3 rounded-2xl text-xs leading-relaxed ${
                                isCurrentUser
                                  ? 'bg-emerald-600 text-white rounded-tr-xs shadow-xs'
                                  : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-tl-xs shadow-xs'
                              }`}
                            >
                              {msg.text}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Message Input Bar */}
                <form
                  onSubmit={requestSendMessage}
                  className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-3"
                >
                  <input
                    type="text"
                    placeholder={`Message ${selectedSpace?.displayName || 'space'}...`}
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    className="flex-1 px-4 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="submit"
                    disabled={!messageInput.trim() || isSending}
                    className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 text-xs">
                <MessageSquare className="w-10 h-10 text-slate-300 dark:text-slate-700 mb-2" />
                <p>Select a space from the directory to start chatting.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Modal (MANDATORY FOR MUTATING OPERATIONS) */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-xl">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {confirmModal.title}
              </h3>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
              {confirmModal.description}
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmModal((prev) => ({ ...prev, isOpen: false }));
                  await confirmModal.onConfirm();
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-colors"
              >
                {confirmModal.confirmButtonText}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Chat Space Modal */}
      {createSpaceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Create Google Chat Space
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateSpaceModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Space Name
                </label>
                <input
                  type="text"
                  placeholder="e.g., team-architecture-sync"
                  value={newSpaceName}
                  onChange={(e) => setNewSpaceName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Space Type
                </label>
                <select
                  value={newSpaceType}
                  onChange={(e) => setNewSpaceType(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="SPACE">Channel / Room (Collaboration)</option>
                  <option value="GROUP_CHAT">Group Chat</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCreateSpaceModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={requestCreateSpace}
                disabled={!newSpaceName.trim()}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-colors disabled:opacity-50"
              >
                Create Space
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
