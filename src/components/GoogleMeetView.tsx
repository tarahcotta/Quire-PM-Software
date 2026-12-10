/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Dialog } from './ui/Dialog';
import {
  Video,
  Plus,
  RefreshCw,
  ExternalLink,
  Search,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  X,
  Users,
  Copy,
  Clock,
  PhoneOff,
  Radio,
  Lock,
  Globe,
  Briefcase,
  Sparkles,
  Calendar,
  Share2,
  VideoOff
} from 'lucide-react';
import {
  GoogleMeetSpace,
  GoogleMeetConferenceRecord,
  Workspace
} from '../types';
import {
  createMeetingSpace,
  endActiveConference,
  listConferenceRecords,
  MeetApiError
} from '../services/meetService';
import { signInWithGoogle, getAccessToken, subscribeToAuthState, isGoogleAuthenticated, onTokenExpiry } from '../services/googleAuth';

interface GoogleMeetViewProps {
  workspaces?: Workspace[];
}

const PRESET_MEETING_SPACES: GoogleMeetSpace[] = [
  {
    name: 'spaces/quire-arch-council',
    meetingUri: 'https://meet.google.com/qwa-bzkx-tuv',
    meetingCode: 'qwa-bzkx-tuv',
    topic: 'Global Architecture & Data Residency Council',
    workspaceName: 'Global Cloud Architecture',
    config: {
      accessType: 'TRUSTED',
      entryPointAccess: 'ALL',
    },
    activeConference: {
      conferenceRecord: 'conferenceRecords/conf-101',
    },
    createdTime: '2026-11-10T14:00:00Z',
    participantsCount: 6,
  },
  {
    name: 'spaces/quire-incident-war-room',
    meetingUri: 'https://meet.google.com/inc-sec-p09',
    meetingCode: 'inc-sec-p09',
    topic: 'Live Incident Response & SRE War Room',
    workspaceName: 'Core Platform Engineering',
    config: {
      accessType: 'RESTRICTED',
      entryPointAccess: 'ALL',
    },
    activeConference: {
      conferenceRecord: 'conferenceRecords/conf-102',
    },
    createdTime: '2026-11-11T09:30:00Z',
    participantsCount: 4,
  },
  {
    name: 'spaces/quire-weekly-exec',
    meetingUri: 'https://meet.google.com/mno-pqrs-tuv',
    meetingCode: 'mno-pqrs-tuv',
    topic: 'Weekly Executive Briefing & Multi-Region Review',
    workspaceName: 'Executive Operations',
    config: {
      accessType: 'TRUSTED',
      entryPointAccess: 'ALL',
    },
    createdTime: '2026-11-08T16:00:00Z',
    participantsCount: 12,
  },
  {
    name: 'spaces/quire-standup-daily',
    meetingUri: 'https://meet.google.com/std-eng-42x',
    meetingCode: 'std-eng-42x',
    topic: 'Daily Platform Engineering Standup',
    workspaceName: 'Platform Release Engineering',
    config: {
      accessType: 'OPEN',
      entryPointAccess: 'ALL',
    },
    createdTime: '2026-11-11T08:45:00Z',
    participantsCount: 8,
  },
];

const PRESET_CONFERENCE_RECORDS: GoogleMeetConferenceRecord[] = [
  {
    name: 'conferenceRecords/rec-401',
    space: 'spaces/quire-arch-council',
    startTime: '2026-11-10T14:00:00Z',
    endTime: '2026-11-10T14:48:00Z',
  },
  {
    name: 'conferenceRecords/rec-402',
    space: 'spaces/quire-weekly-exec',
    startTime: '2026-11-08T16:00:00Z',
    endTime: '2026-11-08T16:55:00Z',
  },
  {
    name: 'conferenceRecords/rec-403',
    space: 'spaces/quire-standup-daily',
    startTime: '2026-11-10T08:45:00Z',
    endTime: '2026-11-10T09:05:00Z',
  },
];

export const GoogleMeetView: React.FC<GoogleMeetViewProps> = ({ workspaces = [] }) => {
  const [meetingSpaces, setMeetingSpaces] = useState<GoogleMeetSpace[]>(PRESET_MEETING_SPACES);
  const [conferenceRecords, setConferenceRecords] = useState<GoogleMeetConferenceRecord[]>(PRESET_CONFERENCE_RECORDS);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(isGoogleAuthenticated());
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'rooms' | 'records'>('rooms');
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'active' | 'trusted' | 'restricted'>('all');
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Create Space Modal State
  const [createModalOpen, setCreateModalOpen] = useState<boolean>(false);
  const [newTopic, setNewTopic] = useState<string>('');
  const [newAccessType, setNewAccessType] = useState<'OPEN' | 'TRUSTED' | 'RESTRICTED'>('OPEN');
  const [newWorkspaceName, setNewWorkspaceName] = useState<string>(
    workspaces[0]?.name || 'Global Cloud Architecture'
  );

  // Confirmation Modal for Creation
  const [confirmCreateOpen, setConfirmCreateOpen] = useState<boolean>(false);
  const [isCreating, setIsCreating] = useState<boolean>(false);

  // End Conference Confirmation Modal
  const [confirmEndCallOpen, setConfirmEndCallOpen] = useState<boolean>(false);
  const [spaceToEnd, setSpaceToEnd] = useState<GoogleMeetSpace | null>(null);
  const [isEndingCall, setIsEndingCall] = useState<boolean>(false);

  // Copy Feedback
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToAuthState((user, hasToken) => {
      const authed = hasToken || Boolean(user);
      setIsAuthenticated(authed);
      if (authed) {
        loadConferenceRecords();
      }
    });

    return () => {
      unsubscribe();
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
        loadConferenceRecords();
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

  const loadConferenceRecords = async () => {
    try {
      const records = await listConferenceRecords(15);
      if (records && records.length > 0) {
        setConferenceRecords(records);
      }
    } catch (err) {
      console.warn('Could not load conference records:', err);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setStatusMessage(null);
    try {
      if (isAuthenticated) {
        await loadConferenceRecords();
      }
      setStatusMessage({ text: 'Google Meet spaces refreshed.', type: 'success' });
    } catch (err: any) {
      setStatusMessage({ text: err.message || 'Refresh failed.', type: 'error' });
    } finally {
      setRefreshing(false);
    }
  };

  // Copy invite link helper
  const handleCopyInvite = (space: GoogleMeetSpace) => {
    navigator.clipboard.writeText(space.meetingUri);
    setCopiedCode(space.meetingCode);
    setStatusMessage({
      text: `Copied invite link for "${space.topic}": ${space.meetingUri}`,
      type: 'success',
    });
    setTimeout(() => {
      setCopiedCode(null);
    }, 2500);
  };

  // Initiate Create Space
  const handleInitiateCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopic.trim()) {
      setStatusMessage({ text: 'Meeting topic is required.', type: 'error' });
      return;
    }
    setConfirmCreateOpen(true);
  };

  // Execute Confirmed Create Space
  const handleExecuteCreate = async () => {
    setConfirmCreateOpen(false);
    setIsCreating(true);
    setStatusMessage(null);

    try {
      let createdSpace: GoogleMeetSpace;
      if (isAuthenticated) {
        createdSpace = await createMeetingSpace(newAccessType, newTopic.trim(), newWorkspaceName);
      } else {
        // Local preview space creation
        const randCode = `${Math.random().toString(36).substring(2, 5)}-${Math.random().toString(36).substring(2, 6)}-${Math.random().toString(36).substring(2, 5)}`;
        createdSpace = {
          name: `spaces/${randCode}`,
          meetingUri: `https://meet.google.com/${randCode}`,
          meetingCode: randCode,
          topic: newTopic.trim(),
          workspaceName: newWorkspaceName,
          config: {
            accessType: newAccessType,
            entryPointAccess: 'ALL',
          },
          createdTime: new Date().toISOString(),
          participantsCount: 0,
        };
      }

      setMeetingSpaces([createdSpace, ...meetingSpaces]);
      setStatusMessage({
        text: `Created Google Meet space for "${createdSpace.topic}" (${createdSpace.meetingCode}).`,
        type: 'success',
      });
      setCreateModalOpen(false);
      setNewTopic('');
      setNewAccessType('OPEN');
    } catch (err: any) {
      setStatusMessage({
        text: err.message || 'Failed to create Google Meet space.',
        type: 'error',
      });
    } finally {
      setIsCreating(false);
    }
  };

  // Initiate End Call
  const handleInitiateEndCall = (space: GoogleMeetSpace) => {
    setSpaceToEnd(space);
    setConfirmEndCallOpen(true);
  };

  // Execute Confirmed End Call
  const handleExecuteEndCall = async () => {
    if (!spaceToEnd) return;
    setConfirmEndCallOpen(false);
    setIsEndingCall(true);
    setStatusMessage(null);

    try {
      if (isAuthenticated && !spaceToEnd.name.startsWith('spaces/quire-')) {
        await endActiveConference(spaceToEnd.name);
      }

      setMeetingSpaces((prev) =>
        prev.map((s) => (s.name === spaceToEnd.name ? { ...s, activeConference: undefined } : s))
      );
      setStatusMessage({
        text: `Ended active conference call in "${spaceToEnd.topic}".`,
        type: 'success',
      });
      setSpaceToEnd(null);
    } catch (err: any) {
      setStatusMessage({
        text: err.message || 'Failed to end conference call.',
        type: 'error',
      });
    } finally {
      setIsEndingCall(false);
    }
  };

  // Filtering
  const filteredSpaces = meetingSpaces.filter((s) => {
    const matchesSearch =
      s.topic?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.meetingCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.workspaceName?.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (selectedFilter === 'active') return !!s.activeConference;
    if (selectedFilter === 'trusted') return s.config?.accessType === 'TRUSTED';
    if (selectedFilter === 'restricted') return s.config?.accessType === 'RESTRICTED';
    return true;
  });

  const activeCallsCount = meetingSpaces.filter((s) => !!s.activeConference).length;

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50 dark:bg-slate-950 overflow-hidden">
      {/* Top Header */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500/10 dark:bg-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center font-bold">
            <Video className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                Google Meet Video Conferencing
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-semibold bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300 rounded-full">
                Meet API v2
              </span>
              <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 rounded-full flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> OAuth Protected
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Provision virtual conference rooms, launch instant video calls, and manage enterprise security access policies.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs"
            title="Refresh Spaces"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <Plus className="w-3.5 h-3.5" />
            New Meeting Room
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

      {/* KPI Highlights Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 px-6 pt-4">
        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              Active Video Calls Now
            </span>
            <span className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              {activeCallsCount}
              {activeCallsCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded-full">
                  <Radio className="w-2.5 h-2.5 animate-pulse" /> Live
                </span>
              )}
            </span>
          </div>
          <div className="w-9 h-9 rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 flex items-center justify-center">
            <Radio className="w-4 h-4" />
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              Provisioned Meeting Rooms
            </span>
            <span className="text-xl font-bold text-slate-900 dark:text-white">
              {meetingSpaces.length}
            </span>
          </div>
          <div className="w-9 h-9 rounded-lg bg-teal-100 text-teal-600 dark:bg-teal-950/60 dark:text-teal-400 flex items-center justify-center">
            <Video className="w-4 h-4" />
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              Audited Call Records
            </span>
            <span className="text-xl font-bold text-slate-900 dark:text-white">
              {conferenceRecords.length}
            </span>
          </div>
          <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400 flex items-center justify-center">
            <Clock className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Tabs & Filter Bar */}
      <div className="px-6 pt-4 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
        {/* Subtabs switcher */}
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('rooms')}
            className={`pb-2 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === 'rooms'
                ? 'border-teal-600 text-teal-600 dark:text-teal-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Video className="w-4 h-4" />
            Conference Rooms ({meetingSpaces.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('records')}
            className={`pb-2 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === 'records'
                ? 'border-teal-600 text-teal-600 dark:text-teal-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Clock className="w-4 h-4" />
            Call History & Logs ({conferenceRecords.length})
          </button>
        </div>

        {/* Search & Filter pills */}
        {activeTab === 'rooms' && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search rooms, codes, topics..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 shadow-2xs"
              />
            </div>

            <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800 rounded-lg shadow-2xs">
              <button
                type="button"
                onClick={() => setSelectedFilter('all')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                  selectedFilter === 'all'
                    ? 'bg-teal-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setSelectedFilter('active')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1 ${
                  selectedFilter === 'active'
                    ? 'bg-rose-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Radio className="w-3 h-3" />
                Live Now
              </button>
              <button
                type="button"
                onClick={() => setSelectedFilter('trusted')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1 ${
                  selectedFilter === 'trusted'
                    ? 'bg-teal-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <ShieldCheck className="w-3 h-3" />
                Trusted Only
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {activeTab === 'rooms' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSpaces.map((space) => {
              const isLive = !!space.activeConference;
              const accessType = space.config?.accessType || 'OPEN';

              return (
                <div
                  key={space.name}
                  className={`p-5 rounded-2xl border transition-all flex flex-col justify-between bg-white dark:bg-slate-900 ${
                    isLive
                      ? 'border-rose-300 dark:border-rose-800/80 shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 hover:shadow-md'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Header: Status & Topic */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {isLive ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 rounded-full animate-pulse">
                              <Radio className="w-2.5 h-2.5" /> Call In Progress
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 rounded-full">
                              Standby Room
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 text-[9px] font-mono font-bold rounded ${
                              accessType === 'RESTRICTED'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                                : accessType === 'TRUSTED'
                                ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {accessType}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2">
                          {space.topic}
                        </h3>
                      </div>
                    </div>

                    {/* Meeting code chip & invite link */}
                    <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60 flex items-center justify-between">
                      <div className="space-y-0.5">
                        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                          Meeting Code
                        </span>
                        <code className="text-xs font-mono font-bold text-teal-700 dark:text-teal-300">
                          {space.meetingCode}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyInvite(space)}
                        className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-lg transition-colors"
                        title="Copy meeting invite link"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copiedCode === space.meetingCode ? 'Copied!' : 'Copy'}
                      </button>
                    </div>

                    {/* Metadata tags */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      {space.workspaceName && (
                        <span className="flex items-center gap-1">
                          <Briefcase className="w-3 h-3 text-slate-400" />
                          {space.workspaceName}
                        </span>
                      )}
                      {space.participantsCount !== undefined && space.participantsCount > 0 && (
                        <span className="flex items-center gap-1">
                          <Users className="w-3 h-3 text-slate-400" />
                          {space.participantsCount} participants
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <a
                      href={space.meetingUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition-all shadow-xs"
                    >
                      <Video className="w-3.5 h-3.5" />
                      Join Google Meet
                      <ExternalLink className="w-3 h-3 opacity-70" />
                    </a>

                    {isLive && (
                      <button
                        type="button"
                        onClick={() => handleInitiateEndCall(space)}
                        className="px-2.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-xl transition-colors"
                        title="End conference call"
                      >
                        <PhoneOff className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {filteredSpaces.length === 0 && (
              <div className="col-span-full p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                <Video className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  No conference rooms found
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
                  Create a new virtual space for your team or adjust your search filter.
                </p>
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(true)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-sm"
                >
                  Create Meeting Room
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Conference Records Tab */
          <div className="space-y-4 max-w-4xl">
            <div className="p-4 bg-teal-50/50 dark:bg-teal-950/20 border border-teal-100 dark:border-teal-900/40 rounded-xl flex items-center justify-between text-xs text-teal-900 dark:text-teal-200">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Historical logs and meeting records audited from Google Meet API v2.</span>
              </div>
              <span className="font-bold">{conferenceRecords.length} Completed Conferences</span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
              {conferenceRecords.map((rec) => {
                const startTime = new Date(rec.startTime);
                const endTime = rec.endTime ? new Date(rec.endTime) : null;
                const durationMinutes = endTime
                  ? Math.round((endTime.getTime() - startTime.getTime()) / 60000)
                  : null;

                return (
                  <div key={rec.name} className="p-4 flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {rec.space || 'Conference Session'}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {rec.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                        <span>Started: {startTime.toLocaleString()}</span>
                        {durationMinutes && (
                          <span>Duration: {durationMinutes} minutes</span>
                        )}
                      </div>
                    </div>

                    <span className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 rounded-full flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Logged & Archived
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* CREATE MEETING SPACE MODAL */}
      {createModalOpen && (
        <Dialog
          isOpen
          onClose={() => setCreateModalOpen(false)}
          labelledBy="meet-create-title"
          closeOnBackdropClick={false}
          overlayClassName="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg p-6 space-y-4 animate-scale-in"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center text-white shrink-0">
                <Video className="w-4 h-4" />
              </div>
              <h3 id="meet-create-title" className="text-base font-bold text-slate-900 dark:text-white">
                Create Google Meet Space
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
                Conference Topic / Purpose <span className="text-teal-600">*</span>
              </label>
              <input
                type="text"
                required
                value={newTopic}
                onChange={(e) => setNewTopic(e.target.value)}
                placeholder="e.g. Q4 Cloud Security & Multi-Region Review"
                className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Security Access Policy (Google Meet Settings)
              </label>
              <select
                value={newAccessType}
                onChange={(e: any) => setNewAccessType(e.target.value)}
                className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="OPEN">OPEN (Anyone with meeting code/link can join)</option>
                <option value="TRUSTED">TRUSTED (Only Google Workspace organization members)</option>
                <option value="RESTRICTED">RESTRICTED (Explicitly invited stakeholders only)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Associated Workspace
              </label>
              <select
                value={newWorkspaceName}
                onChange={(e) => setNewWorkspaceName(e.target.value)}
                className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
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
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-sm"
              >
                Proceed to Review
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {/* CONFIRM CREATE SPACE MODAL (MANDATORY USER CONFIRMATION) */}
      {confirmCreateOpen && (
        <Dialog
          isOpen
          onClose={() => setConfirmCreateOpen(false)}
          labelledBy="meet-confirm-create-title"
          closeOnBackdropClick={false}
          overlayClassName="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-600 dark:bg-teal-950/60 dark:text-teal-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 id="meet-confirm-create-title" className="text-base font-bold text-slate-900 dark:text-white">
                Confirm Meeting Space Creation
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Explicit approval required for Google Meet space provisioning.
              </p>
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-2">
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-semibold">
                Conference Topic:
              </span>
              <span className="font-bold text-slate-900 dark:text-white">{newTopic}</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-semibold">
                Access Policy:
              </span>
              <span className="text-teal-700 dark:text-teal-300 font-medium">
                {newAccessType} • Linked to {newWorkspaceName}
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
              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-sm"
            >
              {isCreating ? 'Provisioning Room...' : 'Confirm & Create Room'}
            </button>
          </div>
        </Dialog>
      )}

      {/* CONFIRM END ACTIVE CALL MODAL (MANDATORY USER CONFIRMATION) */}
      {confirmEndCallOpen && spaceToEnd && (
        <Dialog
          isOpen
          onClose={() => {
            setConfirmEndCallOpen(false);
            setSpaceToEnd(null);
          }}
          labelledBy="meet-confirm-end-call-title"
          closeOnBackdropClick={false}
          overlayClassName="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 flex items-center justify-center shrink-0">
              <PhoneOff className="w-5 h-5" />
            </div>
            <div>
              <h3 id="meet-confirm-end-call-title" className="text-base font-bold text-slate-900 dark:text-white">
                Confirm Ending Active Conference
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Are you sure you want to terminate this live call for all participants?
              </p>
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
            <span className="font-bold text-slate-900 dark:text-white block">
              {spaceToEnd.topic}
            </span>
            <p className="text-slate-600 dark:text-slate-400 text-[11px]">
              Calling <code className="font-mono">endActiveConference</code> will disconnect all connected attendees from meeting code {spaceToEnd.meetingCode}.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setConfirmEndCallOpen(false);
                setSpaceToEnd(null);
              }}
              className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isEndingCall}
              onClick={handleExecuteEndCall}
              className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors shadow-sm"
            >
              {isEndingCall ? 'Ending Call...' : 'Confirm & Terminate Call'}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
};
