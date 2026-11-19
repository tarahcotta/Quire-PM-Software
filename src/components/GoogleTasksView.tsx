/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  ListTodo,
  Plus,
  RefreshCw,
  CheckCircle2,
  Circle,
  AlertCircle,
  ShieldCheck,
  Trash2,
  Edit2,
  Calendar,
  Clock,
  X,
  Search,
  Sparkles,
  Download,
  FolderPlus,
  CheckSquare,
  ArrowRight
} from 'lucide-react';
import { GoogleTaskList, GoogleTaskItem, WorkflowRule } from '../types';
import {
  listTaskLists,
  createTaskList,
  listTasks,
  createTask,
  updateTask,
  toggleTaskCompletion,
  deleteTask,
  clearCompletedTasks
} from '../services/tasksService';
import { signInWithGoogle, getAccessToken, subscribeToAuthState, isGoogleAuthenticated, onTokenExpiry } from '../services/googleAuth';

interface GoogleTasksViewProps {
  workflows?: WorkflowRule[];
}

export const GoogleTasksView: React.FC<GoogleTasksViewProps> = ({
  workflows = []
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(isGoogleAuthenticated());
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Task Lists State
  const [taskLists, setTaskLists] = useState<GoogleTaskList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [isLoadingLists, setIsLoadingLists] = useState<boolean>(false);

  // Tasks State
  const [tasks, setTasks] = useState<GoogleTaskItem[]>([]);
  const [isLoadingTasks, setIsLoadingTasks] = useState<boolean>(false);
  const [taskFilter, setTaskFilter] = useState<'all' | 'needsAction' | 'completed'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Quick Add Task State
  const [quickTitle, setQuickTitle] = useState<string>('');
  const [quickNotes, setQuickNotes] = useState<string>('');
  const [quickDueDate, setQuickDueDate] = useState<string>('');
  const [isQuickAdding, setIsQuickAdding] = useState<boolean>(false);

  // New List Modal
  const [newListModalOpen, setNewListModalOpen] = useState<boolean>(false);
  const [newListTitle, setNewListTitle] = useState<string>('');
  const [isCreatingList, setIsCreatingList] = useState<boolean>(false);

  // Edit Task Modal
  const [editingTask, setEditingTask] = useState<GoogleTaskItem | null>(null);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editNotes, setEditNotes] = useState<string>('');
  const [editDueDate, setEditDueDate] = useState<string>('');

  // Confirmation Modal for mutating operations (MANDATORY)
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmButtonText: string;
    isDestructive?: boolean;
    onConfirm: () => Promise<void>;
  }>({
    isOpen: false,
    title: '',
    description: '',
    confirmButtonText: 'Confirm',
    onConfirm: async () => {},
  });

  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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

  // Load task lists when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      loadTaskLists();
    }
  }, [isAuthenticated]);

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

  const loadTaskLists = async () => {
    setIsLoadingLists(true);
    setStatusMessage(null);
    try {
      const lists = await listTaskLists();
      setTaskLists(lists);
      if (lists.length > 0 && !selectedListId) {
        handleSelectList(lists[0].id);
      }
    } catch (err: any) {
      console.error('Error loading task lists:', err);
      setStatusMessage({ type: 'error', text: err.message || 'Failed to load task lists.' });
    } finally {
      setIsLoadingLists(false);
    }
  };

  const handleSelectList = async (listId: string) => {
    setSelectedListId(listId);
    setIsLoadingTasks(true);
    try {
      const taskItems = await listTasks(listId);
      setTasks(taskItems);
    } catch (err: any) {
      console.error('Error loading tasks:', err);
      setStatusMessage({ type: 'error', text: err.message || 'Failed to load tasks.' });
    } finally {
      setIsLoadingTasks(false);
    }
  };

  const handleQuickAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListId || !quickTitle.trim()) return;

    setIsQuickAdding(true);
    try {
      const dueTimestamp = quickDueDate
        ? new Date(`${quickDueDate}T23:59:59Z`).toISOString()
        : undefined;

      const created = await createTask(selectedListId, {
        title: quickTitle.trim(),
        notes: quickNotes.trim() || undefined,
        due: dueTimestamp,
      });

      setTasks((prev) => [created, ...prev]);
      setQuickTitle('');
      setQuickNotes('');
      setQuickDueDate('');
      setStatusMessage({ type: 'success', text: `Task "${created.title}" added.` });
    } catch (err: any) {
      console.error('Create task failed:', err);
      setStatusMessage({ type: 'error', text: err.message || 'Failed to add task.' });
    } finally {
      setIsQuickAdding(false);
    }
  };

  const handleToggleTask = async (task: GoogleTaskItem) => {
    if (!selectedListId) return;

    // Optimistic UI update
    const targetStatus = task.status === 'completed' ? 'needsAction' : 'completed';
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: targetStatus } : t))
    );

    try {
      await toggleTaskCompletion(selectedListId, task);
    } catch (err: any) {
      console.error('Toggle task failed:', err);
      // Revert optimistic update
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, status: task.status } : t))
      );
      setStatusMessage({ type: 'error', text: err.message || 'Failed to update task status.' });
    }
  };

  // Explicit confirmation before updating task details
  const requestUpdateTask = () => {
    if (!selectedListId || !editingTask) return;

    setConfirmModal({
      isOpen: true,
      title: 'Update Google Task',
      description: `Save updates to task "${editingTask.title}"?`,
      confirmButtonText: 'Save Task',
      onConfirm: async () => {
        try {
          const dueTimestamp = editDueDate
            ? new Date(`${editDueDate}T23:59:59Z`).toISOString()
            : undefined;

          const updated = await updateTask(selectedListId, editingTask.id, {
            title: editTitle.trim(),
            notes: editNotes.trim(),
            due: dueTimestamp,
          });

          setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
          setEditingTask(null);
          setStatusMessage({ type: 'success', text: 'Task updated successfully.' });
        } catch (err: any) {
          console.error('Update failed:', err);
          setStatusMessage({ type: 'error', text: err.message || 'Failed to update task.' });
        }
      },
    });
  };

  // Explicit confirmation before deleting a task
  const requestDeleteTask = (task: GoogleTaskItem) => {
    if (!selectedListId) return;

    setConfirmModal({
      isOpen: true,
      title: 'Delete Task from Google Tasks',
      description: `Are you sure you want to delete task "${task.title}"? This action cannot be undone.`,
      confirmButtonText: 'Delete Task',
      isDestructive: true,
      onConfirm: async () => {
        try {
          await deleteTask(selectedListId, task.id);
          setTasks((prev) => prev.filter((t) => t.id !== task.id));
          setStatusMessage({ type: 'success', text: `Deleted task "${task.title}".` });
        } catch (err: any) {
          console.error('Delete failed:', err);
          setStatusMessage({ type: 'error', text: err.message || 'Failed to delete task.' });
        }
      },
    });
  };

  // Explicit confirmation before clearing all completed tasks
  const requestClearCompleted = () => {
    if (!selectedListId) return;
    const completedCount = tasks.filter((t) => t.status === 'completed').length;
    if (completedCount === 0) return;

    setConfirmModal({
      isOpen: true,
      title: 'Clear Completed Tasks',
      description: `Permanently clear all ${completedCount} completed task(s) from this list?`,
      confirmButtonText: 'Clear Completed',
      isDestructive: true,
      onConfirm: async () => {
        try {
          await clearCompletedTasks(selectedListId);
          await handleSelectList(selectedListId);
          setStatusMessage({ type: 'success', text: `Cleared ${completedCount} completed tasks.` });
        } catch (err: any) {
          console.error('Clear failed:', err);
          setStatusMessage({ type: 'error', text: err.message || 'Failed to clear completed tasks.' });
        }
      },
    });
  };

  // Explicit confirmation before creating a new task list
  const requestCreateList = () => {
    if (!newListTitle.trim()) return;

    setConfirmModal({
      isOpen: true,
      title: 'Create Task List',
      description: `Create new Google Task list titled "${newListTitle.trim()}"?`,
      confirmButtonText: 'Create List',
      onConfirm: async () => {
        setIsCreatingList(true);
        try {
          const created = await createTaskList(newListTitle.trim());
          setNewListModalOpen(false);
          setNewListTitle('');
          await loadTaskLists();
          handleSelectList(created.id);
          setStatusMessage({ type: 'success', text: `Created list "${created.title}".` });
        } catch (err: any) {
          console.error('Create list failed:', err);
          setStatusMessage({ type: 'error', text: err.message || 'Failed to create list.' });
        } finally {
          setIsCreatingList(false);
        }
      },
    });
  };

  // Filter tasks
  const filteredTasks = tasks.filter((t) => {
    const matchesStatus =
      taskFilter === 'all' ||
      (taskFilter === 'needsAction' && t.status === 'needsAction') ||
      (taskFilter === 'completed' && t.status === 'completed');

    const matchesSearch =
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.notes && t.notes.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesStatus && matchesSearch;
  });

  const selectedList = taskLists.find((l) => l.id === selectedListId);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-lg">
              <ListTodo className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Google Tasks Integration
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Organize, prioritize, schedule, and sync your executive to-do lists and automation milestones with Google Tasks.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={() => setNewListModalOpen(true)}
                className="flex items-center gap-2 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
              >
                <FolderPlus className="w-4 h-4" />
                New Task List
              </button>
              <button
                type="button"
                onClick={loadTaskLists}
                disabled={isLoadingLists}
                className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 transition-colors"
                title="Refresh Lists"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingLists ? 'animate-spin' : ''}`} />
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

      {/* Main Content Layout */}
      {!isAuthenticated ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <div className="w-16 h-16 bg-blue-100 dark:bg-blue-950/60 rounded-2xl flex items-center justify-center text-blue-600 dark:text-blue-400 mb-4 shadow-sm">
            <ListTodo className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
            Connect to Google Tasks
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mb-6 leading-relaxed">
            Link your Google account to create, manage, schedule, and synchronize task lists and action items directly in Google Tasks.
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
          {/* Left Column: Task Lists Directory */}
          <div className="w-full lg:w-72 flex flex-col gap-4 overflow-hidden shrink-0">
            <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-xs overflow-y-auto space-y-2">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-2 py-1 flex items-center justify-between">
                <span>Task Lists ({taskLists.length})</span>
                <button
                  type="button"
                  onClick={() => setNewListModalOpen(true)}
                  className="text-blue-600 hover:text-blue-700"
                  title="Create List"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {isLoadingLists ? (
                <div className="p-8 text-center text-xs text-slate-400">Loading lists...</div>
              ) : taskLists.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                  <p>No task lists found.</p>
                  <button
                    type="button"
                    onClick={() => setNewListModalOpen(true)}
                    className="text-blue-600 hover:underline font-semibold"
                  >
                    Create a task list
                  </button>
                </div>
              ) : (
                taskLists.map((list) => {
                  const isSelected = selectedListId === list.id;
                  return (
                    <div
                      key={list.id}
                      onClick={() => handleSelectList(list.id)}
                      className={`p-3 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/40 shadow-xs'
                          : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="font-semibold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                        <CheckSquare className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-blue-600' : 'text-slate-400'}`} />
                        <span className="truncate">{list.title}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Task Manager */}
          <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
            {selectedListId ? (
              <>
                {/* List Toolbar */}
                <div className="border-b border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>{selectedList?.title || 'Tasks'}</span>
                      <span className="text-[11px] font-normal text-slate-500 font-mono">
                        ({tasks.length} total)
                      </span>
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Filter buttons */}
                    <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'needsAction', label: 'Active' },
                          { id: 'completed', label: 'Completed' },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setTaskFilter(f.id)}
                          className={`px-2.5 py-1 font-semibold rounded-md transition-colors ${
                            taskFilter === f.id
                              ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    {tasks.some((t) => t.status === 'completed') && (
                      <button
                        type="button"
                        onClick={requestClearCompleted}
                        className="px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors border border-rose-200 dark:border-rose-900/50"
                      >
                        Clear Completed
                      </button>
                    )}
                  </div>
                </div>

                {/* Quick Add Task Form */}
                <form
                  onSubmit={handleQuickAddTask}
                  className="p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col md:flex-row gap-2.5"
                >
                  <input
                    type="text"
                    placeholder="Add a new task..."
                    value={quickTitle}
                    onChange={(e) => setQuickTitle(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    placeholder="Notes (optional)"
                    value={quickNotes}
                    onChange={(e) => setQuickNotes(e.target.value)}
                    className="md:w-48 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="date"
                    value={quickDueDate}
                    onChange={(e) => setQuickDueDate(e.target.value)}
                    className="md:w-36 px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={!quickTitle.trim() || isQuickAdding}
                    className="flex items-center justify-center gap-1.5 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors disabled:opacity-50 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {isQuickAdding ? 'Adding...' : 'Add Task'}
                  </button>
                </form>

                {/* Task Items List */}
                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                  {isLoadingTasks ? (
                    <div className="p-8 text-center text-xs text-slate-400">Loading tasks...</div>
                  ) : filteredTasks.length === 0 ? (
                    <div className="p-12 text-center text-xs text-slate-400">
                      No tasks found in this view.
                    </div>
                  ) : (
                    filteredTasks.map((task) => {
                      const isCompleted = task.status === 'completed';
                      return (
                        <div
                          key={task.id}
                          className={`p-3 rounded-xl border flex items-start justify-between gap-3 transition-all ${
                            isCompleted
                              ? 'bg-slate-50/70 dark:bg-slate-950/40 border-slate-200 dark:border-slate-850 opacity-70'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-xs'
                          }`}
                        >
                          <div className="flex items-start gap-3 flex-1">
                            <button
                              type="button"
                              onClick={() => handleToggleTask(task)}
                              className="mt-0.5 text-slate-400 hover:text-blue-600 transition-colors"
                            >
                              {isCompleted ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 fill-emerald-50" />
                              ) : (
                                <Circle className="w-4 h-4 text-slate-400" />
                              )}
                            </button>

                            <div className="flex-1 space-y-1">
                              <div
                                className={`text-xs font-semibold leading-relaxed ${
                                  isCompleted
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {task.title}
                              </div>

                              {task.notes && (
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed whitespace-pre-wrap">
                                  {task.notes}
                                </div>
                              )}

                              {task.due && (
                                <div className="flex items-center gap-1 text-[10px] text-blue-600 dark:text-blue-400 pt-0.5">
                                  <Calendar className="w-3 h-3" />
                                  <span>Due: {new Date(task.due).toLocaleDateString()}</span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTask(task);
                                setEditTitle(task.title);
                                setEditNotes(task.notes || '');
                                setEditDueDate(task.due ? task.due.split('T')[0] : '');
                              }}
                              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md transition-colors"
                              title="Edit Task"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => requestDeleteTask(task)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md transition-colors"
                              title="Delete Task"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 text-xs">
                <ListTodo className="w-10 h-10 text-slate-300 dark:text-slate-700 mb-2" />
                <p>Select a task list from the sidebar to view tasks.</p>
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
              <div
                className={`p-2 rounded-xl ${
                  confirmModal.isDestructive
                    ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                    : 'bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                }`}
              >
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {confirmModal.title}
              </h3>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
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
                className={`px-4 py-2 text-xs font-semibold text-white rounded-lg shadow-sm transition-colors ${
                  confirmModal.isDestructive
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {confirmModal.confirmButtonText}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Task List Modal */}
      {newListModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderPlus className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Create Google Task List
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNewListModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                List Title
              </label>
              <input
                type="text"
                placeholder="e.g., NexusPM Q3 Deliverables"
                value={newListTitle}
                onChange={(e) => setNewListTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setNewListModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={requestCreateList}
                disabled={!newListTitle.trim() || isCreatingList}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors disabled:opacity-50"
              >
                {isCreatingList ? 'Creating...' : 'Create List'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Task Modal */}
      {editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Edit Task
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Task Title
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Notes
                </label>
                <textarea
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Due Date
                </label>
                <input
                  type="date"
                  value={editDueDate}
                  onChange={(e) => setEditDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={requestUpdateTask}
                disabled={!editTitle.trim()}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors disabled:opacity-50"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
