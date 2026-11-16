/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getAccessToken, notifyAuthRequired } from './googleAuth';
import { GoogleChatSpace, GoogleChatMessage } from '../types';

const CHAT_API_BASE = 'https://chat.googleapis.com/v1';
export const CHAT_PROJECT_ID = 'gen-lang-client-0414420118';
export const CHAT_CONSOLE_CONFIG_URL = `https://console.cloud.google.com/apis/api/chat.googleapis.com/hangouts-chat?project=${CHAT_PROJECT_ID}`;

export class ChatApiError extends Error {
  isChatAppNotFound: boolean;
  isWorkspaceAccountRequired: boolean;
  consoleUrl: string;

  constructor(message: string, isChatAppNotFound = false, isWorkspaceAccountRequired = false) {
    super(message);
    this.name = 'ChatApiError';
    this.isChatAppNotFound = isChatAppNotFound;
    this.isWorkspaceAccountRequired = isWorkspaceAccountRequired;
    this.consoleUrl = CHAT_CONSOLE_CONFIG_URL;
  }
}

async function authorizedFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAccessToken();
  if (!token) {
    notifyAuthRequired();
    throw new Error('Not authenticated with Google. Please sign in to access Google Chat.');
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
 * Handle and parse Chat API errors according to Google Workspace specifications
 */
async function handleChatError(res: Response): Promise<never> {
  let errorMsg = `Google Chat API Error (${res.status})`;
  let isChatAppNotFound = false;
  let isWorkspaceAccountRequired = false;

  try {
    const data = await res.json();
    const serverMsg = data.error?.message || '';
    errorMsg = serverMsg || errorMsg;

    if (
      res.status === 404 ||
      serverMsg.toLowerCase().includes('chat app not found') ||
      serverMsg.toLowerCase().includes('configure the app')
    ) {
      isChatAppNotFound = true;
      errorMsg = 'Google Chat app not found. To create or use a Chat app, configure the app in the Google Cloud Console.';
    } else if (
      res.status === 403 &&
      (serverMsg.toLowerCase().includes('workspace') || serverMsg.toLowerCase().includes('permission denied'))
    ) {
      isWorkspaceAccountRequired = true;
      errorMsg = 'Google Chat API requires a Google Workspace Business or Enterprise account. Consumer @gmail.com accounts are not supported by the Chat API.';
    }
  } catch {
    // Ignore JSON parse errors
  }

  throw new ChatApiError(errorMsg, isChatAppNotFound, isWorkspaceAccountRequired);
}

/**
 * List all Google Chat spaces accessible to the user
 */
export async function listChatSpaces(): Promise<GoogleChatSpace[]> {
  const url = `${CHAT_API_BASE}/spaces?pageSize=50`;
  const res = await authorizedFetch(url);
  if (!res.ok) {
    await handleChatError(res);
  }

  const data = await res.json();
  return (data.spaces || []).map((s: any) => ({
    name: s.name,
    displayName: s.displayName || (s.spaceType === 'DIRECT_MESSAGE' ? 'Direct Message' : 'Unnamed Space'),
    type: s.type || s.spaceType || 'SPACE',
    spaceType: s.spaceType,
    singleUserBotDm: s.singleUserBotDm,
    threaded: s.spaceThreadingState === 'THREADED_MESSAGES',
  }));
}

/**
 * Create a new space in Google Chat
 */
export async function createChatSpace(
  displayName: string,
  spaceType: 'SPACE' | 'GROUP_CHAT' = 'SPACE'
): Promise<GoogleChatSpace> {
  const url = `${CHAT_API_BASE}/spaces`;
  const body = {
    displayName,
    spaceType,
  };

  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    await handleChatError(res);
  }

  const s = await res.json();
  return {
    name: s.name,
    displayName: s.displayName || displayName,
    type: s.type || spaceType,
    spaceType: s.spaceType,
  };
}

/**
 * List messages in a Google Chat space
 */
export async function listChatMessages(spaceName: string): Promise<GoogleChatMessage[]> {
  const url = `${CHAT_API_BASE}/${spaceName}/messages?pageSize=50`;
  const res = await authorizedFetch(url);
  if (!res.ok) {
    await handleChatError(res);
  }

  const data = await res.json();
  return (data.messages || []).map((m: any) => ({
    name: m.name,
    sender: {
      name: m.sender?.name,
      displayName: m.sender?.displayName || 'Teammate',
      avatarUrl: m.sender?.avatarUrl,
      type: m.sender?.type,
    },
    text: m.text || '',
    createTime: m.createTime || new Date().toISOString(),
    threadName: m.thread?.name,
  }));
}

/**
 * Send a message to a Google Chat space
 */
export async function sendChatMessage(
  spaceName: string,
  text: string
): Promise<GoogleChatMessage> {
  const url = `${CHAT_API_BASE}/${spaceName}/messages`;
  const body = {
    text,
  };

  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    await handleChatError(res);
  }

  const m = await res.json();
  return {
    name: m.name,
    sender: {
      name: m.sender?.name,
      displayName: m.sender?.displayName || 'You',
      avatarUrl: m.sender?.avatarUrl,
      type: m.sender?.type,
    },
    text: m.text || text,
    createTime: m.createTime || new Date().toISOString(),
    threadName: m.thread?.name,
  };
}
