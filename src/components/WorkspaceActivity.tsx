/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  FileText,
  UserPlus,
  Zap,
  Radio,
  ExternalLink,
  ChevronRight,
  Filter,
  Search,
  X,
  Clock,
  Sparkles,
  RefreshCw,
  PlusCircle,
} from 'lucide-react';
import { WorkspaceActivity, ActivityType } from '../types';
import { logWorkspaceActivity } from '../services/firebase';

interface WorkspaceActivityProps {
  activities: WorkspaceActivity[];
  onSelectActivity?: (activity: WorkspaceActivity) => void;
  className?: string;
}

function formatRelativeTime(dateString: string): string {
  try {
    const now = Date.now();
    const past = new Date(dateString).getTime();
    const diffSec = Math.floor((now - past) / 1000);

    if (diffSec < 45) return 'just now';
    if (diffSec < 90) return '1m ago';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Date(dateString).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return 'recently';
  }
}

function getActivityIcon(type: ActivityType) {
  switch (type) {
    case 'document_change':
      return <FileText className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />;
    case 'member_join':
      return <UserPlus className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />;
    case 'workflow_trigger':
      return <Zap className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />;
    default:
      return <Radio className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />;
  }
}

function getTypeBadge(type: ActivityType) {
  switch (type) {
    case 'document_change':
      return {
        label: 'Doc Change',
        bg: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
      };
    case 'member_join':
      return {
        label: 'Member Joined',
        bg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      };
    case 'workflow_trigger':
      return {
        label: 'Workflow Trigger',
        bg: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
      };
    default:
      return {
        label: 'Event',
        bg: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
      };
  }
}

export const WorkspaceActivityWidget: React.FC<WorkspaceActivityProps> = ({
  activities,
  onSelectActivity,
  className = '',
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [filterType, setFilterType] = useState<ActivityType | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSimulating, setIsSimulating] = useState(false);

  // Take the most recent 4 activities for the compact sidebar widget
  const compactActivities = activities.slice(0, 4);

  // Filtered list for the modal
  const filteredActivities = activities.filter((act) => {
    const matchesType = filterType === 'all' || act.type === filterType;
    const matchesSearch =
      searchQuery.trim() === '' ||
      act.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      act.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      act.actorName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (act.workspaceName && act.workspaceName.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesType && matchesSearch;
  });

  const handleSimulateQuickEvent = async () => {
    setIsSimulating(true);
    const mockEvents: Array<Parameters<typeof logWorkspaceActivity>[0]> = [
      {
        type: 'document_change',
        title: 'Updated API Architecture V2',
        description: 'Auto-saved revisions to endpoints and schema guidelines.',
        workspaceName: 'Global Cloud Architecture',
        actorName: 'Marcus Vance',
        severity: 'info',
      },
      {
        type: 'member_join',
        title: 'New Member: Priya Patel',
        description: 'Joined Infrastructure Dev & assigned Contributor role.',
        workspaceName: 'Core Platform Engineering',
        actorName: 'Priya Patel',
        severity: 'success',
      },
      {
        type: 'workflow_trigger',
        title: 'Automated Slack/Chat Notification fired',
        description: 'Triggered by tag change #priority-urgent on task backlog.',
        workspaceName: 'European Operations Hub',
        actorName: 'Quire Automator Engine',
        severity: 'info',
      },
    ];

    const randomEvent = mockEvents[Math.floor(Math.random() * mockEvents.length)];
    try {
      await logWorkspaceActivity(randomEvent);
    } catch (err) {
      console.warn('Could not log simulated activity:', err);
    } finally {
      setTimeout(() => setIsSimulating(false), 400);
    }
  };

  return (
    <div className={`flex flex-col border-t border-slate-800 bg-slate-950/40 p-3 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-1.5">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
            Workspace Activity
          </span>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="text-[10px] text-indigo-400 hover:text-indigo-300 flex items-center gap-0.5 font-medium transition-colors"
          title="Open full live activity log"
          aria-label="View all workspace activities"
        >
          <span>View All</span>
          <ChevronRight className="w-3 h-3" />
        </button>
      </div>

      {/* Mini Activity Feed */}
      <ul className="space-y-2" role="list" aria-label="Recent activity log">
        {compactActivities.length === 0 ? (
          <li className="text-[11px] text-slate-500 py-2 italic text-center">
            No activity recorded yet
          </li>
        ) : (
          compactActivities.map((act) => {
            const badge = getTypeBadge(act.type);
            return (
              <li
                key={act.id}
                onClick={() => {
                  onSelectActivity?.(act);
                  setModalOpen(true);
                }}
                className="group relative cursor-pointer rounded-md p-1.5 bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/80 hover:border-slate-700 transition-all text-left"
              >
                <div className="flex items-start gap-2">
                  <div className="mt-0.5 p-1 rounded bg-slate-800 border border-slate-700/70 shrink-0">
                    {getActivityIcon(act.type)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-medium text-slate-200 truncate group-hover:text-white">
                        {act.title}
                      </span>
                      <span className="text-[9px] text-slate-400 shrink-0 font-mono">
                        {formatRelativeTime(act.timestamp)}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 truncate mt-0.5 leading-tight">
                      {act.actorName} {act.workspaceName ? `· ${act.workspaceName}` : ''}
                    </p>
                  </div>
                </div>
              </li>
            );
          })
        )}
      </ul>

      {/* Quick Trigger Bar */}
      <div className="mt-2.5 pt-2 border-t border-slate-800/60 flex items-center justify-between text-[10px] text-slate-400">
        <span className="flex items-center gap-1">
          <Clock className="w-3 h-3 text-slate-400" />
          <span>Real-time Sync</span>
        </span>
        <button
          type="button"
          onClick={handleSimulateQuickEvent}
          disabled={isSimulating}
          className="text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-slate-800 disabled:opacity-50"
          title="Simulate a real-time event to test the feed"
        >
          <RefreshCw className={`w-2.5 h-2.5 ${isSimulating ? 'animate-spin text-indigo-400' : ''}`} />
          <span>Test Ping</span>
        </button>
      </div>

      {/* Expanded Modal for Detailed Team Activity Inspection */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="activity-modal-title"
        >
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden animate-scale-up">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 rounded-lg">
                  <Radio className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="activity-modal-title" className="text-base font-semibold text-white flex items-center gap-2">
                    <span>Live Workspace Activity Feed</span>
                    <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-mono px-2 py-0.5 rounded-full flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                      Real-time Firestore
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Audit log of document revisions, member join events, and automated workflow triggers.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                aria-label="Close activity feed"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter & Search Bar */}
            <div className="px-5 py-3 border-b border-slate-800 bg-slate-900/60 flex flex-wrap items-center justify-between gap-3">
              {/* Type Pills */}
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All Activities' },
                    { id: 'document_change', label: 'Documents' },
                    { id: 'member_join', label: 'Members' },
                    { id: 'workflow_trigger', label: 'Workflows' },
                  ] as const
                ).map((tab) => {
                  const isActive = filterType === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterType(tab.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                        isActive
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Search input */}
              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search logs or actors..."
                  className="w-full pl-8 pr-3 py-1 bg-slate-950 border border-slate-800 rounded-md text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Feed List */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {filteredActivities.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <Filter className="w-8 h-8 mx-auto text-slate-600 mb-2" />
                  <p className="text-sm font-medium">No matching activities found</p>
                  <p className="text-xs text-slate-500 mt-1">Try resetting search filters</p>
                </div>
              ) : (
                filteredActivities.map((act) => {
                  const badge = getTypeBadge(act.type);
                  return (
                    <div
                      key={act.id}
                      className="p-3.5 rounded-lg bg-slate-950/60 border border-slate-800 hover:border-slate-700 transition-colors flex items-start gap-3.5"
                    >
                      <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 shrink-0">
                        {getActivityIcon(act.type)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-white">
                              {act.title}
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${badge.bg}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} · {formatRelativeTime(act.timestamp)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-1">
                          {act.description}
                        </p>
                        <div className="flex items-center gap-4 mt-2 text-[11px] text-slate-400">
                          <span className="font-medium text-slate-300">
                            Actor: <span className="text-indigo-300">{act.actorName}</span>
                          </span>
                          {act.workspaceName && (
                            <span>
                              Workspace: <span className="text-slate-300">{act.workspaceName}</span>
                            </span>
                          )}
                          {act.targetResource && (
                            <span className="font-mono text-slate-400">
                              Ref: {act.targetResource}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs text-slate-400">
              <span>Showing {filteredActivities.length} of {activities.length} total events</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSimulateQuickEvent}
                  disabled={isSimulating}
                  className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors flex items-center gap-1.5 font-medium disabled:opacity-50"
                >
                  <PlusCircle className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Emit Test Event</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
