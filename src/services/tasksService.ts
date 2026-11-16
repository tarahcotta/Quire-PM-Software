/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getAccessToken, notifyAuthRequired } from './googleAuth';
import { GoogleTaskList, GoogleTaskItem } from '../types';

const TASKS_API_BASE = 'https://tasks.googleapis.com/tasks/v1';

async function authorizedFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAccessToken();
  if (!token) {
    notifyAuthRequired();
    throw new Error('Not authenticated with Google. Please sign in to access Google Tasks.');
  }

  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type') && options.method && options.method !== 'GET') {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    notifyAuthRequired();
    throw new Error('Google session expired. Please sign in again.');
  }
  return res;
}

/**
 * List all task lists for the user
 */
export async function listTaskLists(): Promise<GoogleTaskList[]> {
  const url = `${TASKS_API_BASE}/users/@me/lists?maxResults=50`;
  const res = await authorizedFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to list task lists.');
  }

  const data = await res.json();
  return (data.items || []).map((item: any) => ({
    id: item.id,
    title: item.title,
    updated: item.updated,
  }));
}

/**
 * Create a new task list
 */
export async function createTaskList(title: string): Promise<GoogleTaskList> {
  const url = `${TASKS_API_BASE}/users/@me/lists`;
  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify({
      title,
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to create task list.');
  }

  const created = await res.json();
  return {
    id: created.id,
    title: created.title,
    updated: created.updated,
  };
}

/**
 * List tasks in a task list
 */
export async function listTasks(
  taskListId: string,
  includeCompleted: boolean = true
): Promise<GoogleTaskItem[]> {
  const url = `${TASKS_API_BASE}/lists/${taskListId}/tasks?showCompleted=${includeCompleted}&showHidden=${includeCompleted}&maxResults=100`;
  const res = await authorizedFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to list tasks.');
  }

  const data = await res.json();
  return (data.items || []).map((item: any) => ({
    id: item.id,
    title: item.title || 'Untitled Task',
    notes: item.notes,
    status: item.status === 'completed' ? 'completed' : 'needsAction',
    due: item.due,
    completed: item.completed,
    deleted: item.deleted,
    hidden: item.hidden,
    updated: item.updated,
    parent: item.parent,
    position: item.position,
  }));
}

/**
 * Create a new task in a task list
 */
export async function createTask(
  taskListId: string,
  task: {
    title: string;
    notes?: string;
    due?: string; // RFC 3339 timestamp (e.g. 2026-11-20T00:00:00.000Z)
  }
): Promise<GoogleTaskItem> {
  const url = `${TASKS_API_BASE}/lists/${taskListId}/tasks`;
  const body: any = {
    title: task.title,
  };
  if (task.notes) body.notes = task.notes;
  if (task.due) body.due = task.due;

  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to create task.');
  }

  const created = await res.json();
  return {
    id: created.id,
    title: created.title,
    notes: created.notes,
    status: created.status === 'completed' ? 'completed' : 'needsAction',
    due: created.due,
    completed: created.completed,
    updated: created.updated,
  };
}

/**
 * Update an existing task (Requires user confirmation)
 */
export async function updateTask(
  taskListId: string,
  taskId: string,
  updates: Partial<GoogleTaskItem>
): Promise<GoogleTaskItem> {
  const url = `${TASKS_API_BASE}/lists/${taskListId}/tasks/${taskId}`;
  const res = await authorizedFetch(url, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update task.');
  }

  const updated = await res.json();
  return {
    id: updated.id,
    title: updated.title,
    notes: updated.notes,
    status: updated.status === 'completed' ? 'completed' : 'needsAction',
    due: updated.due,
    completed: updated.completed,
    updated: updated.updated,
  };
}

/**
 * Toggle task completion status
 */
export async function toggleTaskCompletion(
  taskListId: string,
  task: GoogleTaskItem
): Promise<GoogleTaskItem> {
  const newStatus = task.status === 'completed' ? 'needsAction' : 'completed';
  const updates: any = {
    status: newStatus,
  };
  if (newStatus === 'completed') {
    updates.completed = new Date().toISOString();
  } else {
    updates.completed = null;
  }

  return updateTask(taskListId, task.id, updates);
}

/**
 * Delete a task from a list (Requires user confirmation)
 */
export async function deleteTask(
  taskListId: string,
  taskId: string
): Promise<void> {
  const url = `${TASKS_API_BASE}/lists/${taskListId}/tasks/${taskId}`;
  const res = await authorizedFetch(url, {
    method: 'DELETE',
  });

  if (!res.ok && res.status !== 204) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to delete task.');
  }
}

/**
 * Clear all completed tasks from a list (Requires user confirmation)
 */
export async function clearCompletedTasks(taskListId: string): Promise<void> {
  const url = `${TASKS_API_BASE}/lists/${taskListId}/clear`;
  const res = await authorizedFetch(url, {
    method: 'POST',
  });

  if (!res.ok && res.status !== 204) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to clear completed tasks.');
  }
}
