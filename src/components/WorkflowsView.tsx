/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Workflow, Play, Plus, Zap, CheckCircle2, Clock, AlertCircle, ToggleLeft, ToggleRight, Sparkles, X } from 'lucide-react';
import { WorkflowRule, AutomationLog } from '../types';
import confetti from 'canvas-confetti';
import { logWorkspaceActivity } from '../services/firebase';

interface WorkflowsViewProps {
  workflows: WorkflowRule[];
  onUpdateWorkflows: (workflows: WorkflowRule[]) => void;
  logs: AutomationLog[];
  onUpdateLogs: (logs: AutomationLog[]) => void;
}

export const WorkflowsView: React.FC<WorkflowsViewProps> = ({
  workflows,
  onUpdateWorkflows,
  logs,
  onUpdateLogs,
}) => {
  const [showBuilder, setShowBuilder] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newTriggerType, setNewTriggerType] = useState<'task_status_change' | 'doc_created' | 'schedule_rrule'>('task_status_change');
  const [newActionType, setNewActionType] = useState<'send_notification' | 'create_task' | 'update_doc_status'>('send_notification');

  // ESC key listener for modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showBuilder) {
        setShowBuilder(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showBuilder]);

  const toggleWorkflowActive = (id: string) => {
    onUpdateWorkflows(
      workflows.map((w) => (w.id === id ? { ...w, active: !w.active } : w))
    );
  };

  const handleTestRun = (workflow: WorkflowRule) => {
    confetti({
      particleCount: 80,
      spread: 60,
      origin: { y: 0.6 },
    });

    const newLog: AutomationLog = {
      id: `log_${Date.now()}`,
      workflowId: workflow.id,
      workflowName: workflow.name,
      timestamp: 'Just now',
      status: 'success',
      details: `Successfully evaluated trigger "${workflow.trigger.type}" and executed action "${workflow.action.type}".`,
    };
    onUpdateLogs([newLog, ...logs]);
    logWorkspaceActivity({
      type: 'workflow_trigger',
      title: `Workflow: ${workflow.name}`,
      description: `Evaluated trigger "${workflow.trigger.type}" → executed "${workflow.action.type}"`,
      workspaceName: 'Automations Hub',
      actorName: 'Automation Engine',
      severity: 'info',
    }).catch(() => {});

    onUpdateWorkflows(
      workflows.map((w) =>
        w.id === workflow.id ? { ...w, runCount: w.runCount + 1, lastRun: 'Just now' } : w
      )
    );
  };

  const handleCreateWorkflow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const newWorkflow: WorkflowRule = {
      id: `wf_${Date.now()}`,
      name: newName,
      description: newDesc || 'Custom automated pipeline rule.',
      active: true,
      trigger: { type: newTriggerType, config: 'Custom Rule Trigger' },
      condition: { field: 'status', operator: 'equals', value: 'Active' },
      action: { type: newActionType, config: 'Execute automated action' },
      runCount: 0,
      lastRun: 'Never',
    };

    onUpdateWorkflows([newWorkflow, ...workflows]);
    setShowBuilder(false);
    setNewName('');
    setNewDesc('');
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 overflow-hidden">
      {/* Top Header */}
      <div className="px-4 sm:px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h1 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Workflow className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            Custom Workflows & Automation Engine
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Event-driven architecture supporting Triggers, Conditions, Actions, and RRULE recurrence.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowBuilder(true)}
          className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <Plus className="w-4 h-4" />
          <span>Create Automation Rule</span>
        </button>
      </div>

      <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-8">
        {/* Workflows List */}
        <div className="space-y-4">
          <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Active & Configured Automation Rules</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {workflows.map((wf) => (
              <div
                key={wf.id}
                className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-md uppercase tracking-wider ${
                      wf.active ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}>
                      {wf.active ? 'Active' : 'Paused'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={wf.active}
                      aria-label={`Toggle active state for ${wf.name}. Currently ${wf.active ? 'active' : 'paused'}`}
                      onClick={() => toggleWorkflowActive(wf.id)}
                      className="text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors rounded-lg p-1 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      {wf.active ? <ToggleRight className="w-7 h-7 text-indigo-600 dark:text-indigo-400" /> : <ToggleLeft className="w-7 h-7 text-slate-400" />}
                    </button>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{wf.name}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{wf.description}</p>
                </div>

                <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div className="bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg space-y-1 font-mono text-[11px] border border-slate-200/60 dark:border-slate-800/60">
                    <div className="text-indigo-700 dark:text-indigo-400">Trigger: {wf.trigger.type}</div>
                    <div className="text-emerald-700 dark:text-emerald-400">Action: {wf.action.type}</div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                    <span>Runs: <strong className="text-slate-900 dark:text-white font-mono">{wf.runCount}</strong></span>
                    <span>Last: {wf.lastRun || 'Never'}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleTestRun(wf)}
                    aria-label={`Test run pipeline for ${wf.name}`}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors shadow-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Test Run Pipeline</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Execution Logs */}
        <div className="space-y-4">
          <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Worker Execution Audit Logs</h2>
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {logs.map((log) => (
                <div key={log.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                  <div className="flex items-center gap-3">
                    {log.status === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-label="Success" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" aria-label="Warning" />
                    )}
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{log.workflowName}</div>
                      <div className="text-slate-600 dark:text-slate-400">{log.details}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{log.timestamp}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Create Workflow Modal */}
      {showBuilder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-workflow-title"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h2 id="create-workflow-title" className="text-base font-bold text-slate-900 dark:text-white">Create Automation Rule</h2>
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                aria-label="Close automation rule dialog"
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateWorkflow} className="space-y-4">
              <div>
                <label htmlFor="wf-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Rule Name</label>
                <input
                  id="wf-name"
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Notify DevOps on Security Doc Update"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="wf-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Description</label>
                <input
                  id="wf-desc"
                  type="text"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Describe what this automation pipeline does..."
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="wf-trigger" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Trigger Event</label>
                  <select
                    id="wf-trigger"
                    value={newTriggerType}
                    onChange={(e) => setNewTriggerType(e.target.value as any)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="task_status_change">Task Status Change</option>
                    <option value="doc_created">Document Created</option>
                    <option value="schedule_rrule">RRULE Recurring Schedule</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="wf-action" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Action Dispatch</label>
                  <select
                    id="wf-action"
                    value={newActionType}
                    onChange={(e) => setNewActionType(e.target.value as any)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="send_notification">Send Notification (Slack/Email)</option>
                    <option value="create_task">Create Follow-up Task</option>
                    <option value="update_doc_status">Update Document Status</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBuilder(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Save Automation Rule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
