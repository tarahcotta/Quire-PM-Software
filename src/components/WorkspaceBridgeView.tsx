/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Network, Plus, RefreshCw, CheckCircle2, ArrowRight, Layers, Trash2, X, AlertCircle } from 'lucide-react';
import { Workspace, WorkspaceBridge } from '../types';
import { WorkspaceNetworkGraph } from './WorkspaceNetworkGraph';

interface WorkspaceBridgeViewProps {
  workspaces: Workspace[];
  bridges: WorkspaceBridge[];
  onUpdateBridges: (bridges: WorkspaceBridge[]) => void;
}

export const WorkspaceBridgeView: React.FC<WorkspaceBridgeViewProps> = ({
  workspaces,
  bridges,
  onUpdateBridges,
}) => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [sourceId, setSourceId] = useState(workspaces[0]?.id || '');
  const [targetId, setTargetId] = useState(workspaces[1]?.id || workspaces[0]?.id || '');
  const [bridgeType, setBridgeType] = useState<'document_sync' | 'team_federation' | 'calendar_bridge' | 'full_relic_mesh'>('document_sync');
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // ESC key listener for modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showCreateModal) {
        setShowCreateModal(false);
        setFormError(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showCreateModal]);

  const handleCreateBridge = (e: React.FormEvent) => {
    e.preventDefault();
    if (sourceId === targetId) {
      setFormError('Source and target workspaces must be different containers.');
      return;
    }

    const newBridge: WorkspaceBridge = {
      id: `wb_${Date.now()}`,
      sourceWorkspaceId: sourceId,
      targetWorkspaceId: targetId,
      bridgeType,
      status: 'active',
      lastSynced: 'Just now',
    };

    onUpdateBridges([...bridges, newBridge]);
    setShowCreateModal(false);
    setFormError(null);
  };

  const handleDeleteBridge = (id: string) => {
    onUpdateBridges(bridges.filter((b) => b.id !== id));
  };

  const handleSyncBridge = (id: string) => {
    setSyncingId(id);
    setTimeout(() => {
      setSyncingId(null);
      onUpdateBridges(
        bridges.map((b) => (b.id === id ? { ...b, lastSynced: 'Just now' } : b))
      );
    }, 1000);
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 overflow-hidden">
      {/* Top Header */}
      <div className="px-4 sm:px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h1 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Network className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
            Cross-Workspace Bridges & Federation
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Connect disparate workspace containers to federate documents, team rosters, and calendar schedules.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setShowCreateModal(true);
          }}
          className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <Plus className="w-4 h-4" />
          <span>Establish Workspace Bridge</span>
        </button>
      </div>

      <div className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto space-y-8 max-w-5xl mx-auto w-full">
        {/* D3.js Visual Network Graph */}
        <WorkspaceNetworkGraph workspaces={workspaces} bridges={bridges} />

        <div className="space-y-4">
          <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Active Bridge Connections</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {bridges.map((bridge) => {
              const sourceWs = workspaces.find((w) => w.id === bridge.sourceWorkspaceId);
              const targetWs = workspaces.find((w) => w.id === bridge.targetWorkspaceId);
              const isSyncing = syncingId === bridge.id;

              return (
                <div
                  key={bridge.id}
                  className="p-5 sm:p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-6"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 text-[10px] font-semibold rounded-md uppercase tracking-wider bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                        {bridge.bridgeType.replace(/_/g, ' ')}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteBridge(bridge.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-red-500"
                        aria-label={`Disconnect bridge between ${sourceWs?.name || 'source'} and ${targetWs?.name || 'target'}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Bridge Flow Visualizer */}
                    <div className="flex items-center justify-between gap-3 p-4 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                      <div className="flex-1 min-w-0">
                        <div className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Source</div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{sourceWs?.name || 'Workspace'}</div>
                        <div className="text-[10px] text-slate-500 font-mono truncate">{sourceWs?.region}</div>
                      </div>

                      <div className="w-8 h-8 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0" aria-hidden="true">
                        <ArrowRight className="w-4 h-4" />
                      </div>

                      <div className="flex-1 min-w-0 text-right">
                        <div className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Target</div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{targetWs?.name || 'Workspace'}</div>
                        <div className="text-[10px] text-slate-500 font-mono truncate">{targetWs?.region}</div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800 text-xs gap-2">
                    <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                      <span>Last Synced: {bridge.lastSynced}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSyncBridge(bridge.id)}
                      disabled={isSyncing}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                      aria-label={`Sync bridge between ${sourceWs?.name} and ${targetWs?.name}`}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 ${isSyncing ? 'animate-spin' : ''}`} />
                      <span>{isSyncing ? 'Syncing...' : 'Sync Bridge'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Create Bridge Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-bridge-title"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h2 id="create-bridge-title" className="text-base font-bold text-slate-900 dark:text-white">Establish Cross-Workspace Bridge</h2>
              <button
                type="button"
                onClick={() => {
                  setShowCreateModal(false);
                  setFormError(null);
                }}
                aria-label="Close dialog"
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div role="alert" className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateBridge} className="space-y-4">
              <div>
                <label htmlFor="bridge-source-ws" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Source Workspace</label>
                <select
                  id="bridge-source-ws"
                  value={sourceId}
                  onChange={(e) => {
                    setSourceId(e.target.value);
                    setFormError(null);
                  }}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                >
                  {workspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>{ws.name} ({ws.region})</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="bridge-target-ws" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Target Workspace</label>
                <select
                  id="bridge-target-ws"
                  value={targetId}
                  onChange={(e) => {
                    setTargetId(e.target.value);
                    setFormError(null);
                  }}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                >
                  {workspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>{ws.name} ({ws.region})</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="bridge-protocol-type" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Bridge Type & Protocol</label>
                <select
                  id="bridge-protocol-type"
                  value={bridgeType}
                  onChange={(e) => setBridgeType(e.target.value as any)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="document_sync">Document Sync (Bi-directional markdown sync)</option>
                  <option value="team_federation">Team Federation (Shared org chart & capacity)</option>
                  <option value="calendar_bridge">Calendar Bridge (Shared availability blocks)</option>
                  <option value="full_relic_mesh">Full Relic Mesh (Complete state replication)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    setFormError(null);
                  }}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Connect Workspaces
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
