/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getAccessToken, notifyAuthRequired } from './googleAuth';
import { GoogleKeepNote, KeepNoteColor } from '../types';

export const KEEP_PROJECT_ID = 'gen-lang-client-0414420118';
export const KEEP_CONSOLE_URL = `https://console.cloud.google.com/apis/api/keep.googleapis.com?project=${KEEP_PROJECT_ID}`;
export const KEEP_WEB_APP_URL = 'https://keep.google.com';

const KEEP_API_BASE = 'https://keep.googleapis.com/v1';

export class KeepApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public isEnterpriseDelegationRequired?: boolean
  ) {
    super(message);
    this.name = 'KeepApiError';
  }
}

async function authorizedFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAccessToken();
  if (!token) {
    notifyAuthRequired();
    throw new KeepApiError('Not authenticated with Google. Please sign in to access Google Keep.', 401);
  }

  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type') && options.method && options.method !== 'GET') {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    notifyAuthRequired();
    throw new KeepApiError('Google session expired. Please sign in again.', 401);
  }
  return res;
}

/**
 * List notes from the Google Keep API.
 * NOTE: Google Keep API requires domain-wide delegation in Google Workspace.
 * If 403 or 404 is returned, this flags isEnterpriseDelegationRequired.
 */
export async function listKeepNotes(pageSize: number = 50): Promise<GoogleKeepNote[]> {
  const url = `${KEEP_API_BASE}/notes?pageSize=${pageSize}`;

  try {
    const res = await authorizedFetch(url);
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      const msg = errorData.error?.message || 'Failed to fetch notes from Google Keep.';
      const isDelegationErr = res.status === 403 || res.status === 404 || msg.includes('delegation') || msg.includes('permission');
      throw new KeepApiError(msg, res.status, isDelegationErr);
    }

    const data = await res.json();
    return (data.notes || []).map((n: any) => ({
      name: n.name,
      title: n.title || 'Untitled Note',
      body: n.body || {},
      createTime: n.createTime,
      updateTime: n.updateTime,
      trashTime: n.trashTime,
      trashed: n.trashed || false,
    }));
  } catch (err: any) {
    if (err instanceof KeepApiError) {
      throw err;
    }
    throw new KeepApiError(err.message || 'Network error communicating with Google Keep API.', 500);
  }
}

/**
 * Create a new note in Google Keep API
 */
export async function createKeepNote(
  title: string,
  content: string,
  isList: boolean = false,
  listItems?: string[]
): Promise<GoogleKeepNote> {
  const url = `${KEEP_API_BASE}/notes`;

  let bodyPayload: any = {};
  if (isList && listItems && listItems.length > 0) {
    bodyPayload = {
      list: {
        listItems: listItems.map((item) => ({
          text: { text: item },
          checked: false,
        })),
      },
    };
  } else {
    bodyPayload = {
      text: {
        text: content,
      },
    };
  }

  const payload = {
    title: title.trim(),
    body: bodyPayload,
  };

  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    const msg = errorData.error?.message || 'Failed to create Google Keep note.';
    const isDelegationErr = res.status === 403 || res.status === 404;
    throw new KeepApiError(msg, res.status, isDelegationErr);
  }

  const data = await res.json();
  return {
    name: data.name,
    title: data.title || title,
    body: data.body || bodyPayload,
    createTime: data.createTime || new Date().toISOString(),
    updateTime: data.updateTime || new Date().toISOString(),
    trashed: false,
  };
}

/**
 * Delete / trash a note in Google Keep API
 */
export async function deleteKeepNote(noteName: string): Promise<void> {
  const safeName = noteName.startsWith('notes/') ? noteName : `notes/${noteName}`;
  const url = `${KEEP_API_BASE}/${encodeURIComponent(safeName)}`;

  const res = await authorizedFetch(url, {
    method: 'DELETE',
  });

  if (!res.ok && res.status !== 404) {
    const errorData = await res.json().catch(() => ({}));
    const msg = errorData.error?.message || 'Failed to delete Google Keep note.';
    throw new KeepApiError(msg, res.status, res.status === 403);
  }
}
