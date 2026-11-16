/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getAccessToken, notifyAuthRequired } from './googleAuth';
import {
  GmailHeader,
  GmailLabel,
  GmailMessageDetail,
  GmailMessageSummary,
  GmailUserProfile,
} from '../types';

const BASE_URL = 'https://gmail.googleapis.com/gmail/v1/users/me';

class GmailApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'GmailApiError';
    this.status = status;
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  if (!token) {
    notifyAuthRequired();
    throw new GmailApiError('Authentication required. Please sign in with Google.', 401);
  }

  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    notifyAuthRequired();
    throw new GmailApiError('Session expired. Please reconnect your Google account.', 401);
  }

  if (response.status === 403) {
    const errorData = await response.json().catch(() => null);
    const message = errorData?.error?.message || 'Permission denied. Please verify Gmail scopes.';
    throw new GmailApiError(message, 403);
  }

  if (response.status === 404) {
    throw new GmailApiError('The requested Gmail item was not found.', 404);
  }

  if (response.status === 429) {
    throw new GmailApiError('Gmail API rate limit exceeded. Please wait a moment and try again.', 429);
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    const msg = errorData?.error?.message || `Gmail API error (${response.status}): ${response.statusText}`;
    throw new GmailApiError(msg, response.status);
  }

  // Handle empty 204 or no content responses
  if (response.status === 204 || response.headers.get('content-length') === '0') {
    return {} as T;
  }

  return response.json() as Promise<T>;
}

// Decode base64url string to UTF-8
function decodeBase64Url(data?: string): string {
  if (!data) return '';
  try {
    let base64 = data.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
      base64 += '=';
    }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch (err) {
    console.error('Failed to decode base64url data', err);
    return '';
  }
}

// Extract body recursively from message parts
interface GmailPart {
  mimeType: string;
  body?: { data?: string; size?: number };
  parts?: GmailPart[];
}

function extractBody(payload?: GmailPart): { text: string; html?: string } {
  if (!payload) return { text: '' };

  let text = '';
  let html: string | undefined = undefined;

  const traverse = (part: GmailPart) => {
    if (part.mimeType === 'text/plain' && part.body?.data && !text) {
      text = decodeBase64Url(part.body.data);
    } else if (part.mimeType === 'text/html' && part.body?.data && !html) {
      html = decodeBase64Url(part.body.data);
    }

    if (part.parts && part.parts.length > 0) {
      for (const subPart of part.parts) {
        traverse(subPart);
      }
    }
  };

  traverse(payload);

  if (!text && html) {
    // Basic text fallback from html
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    text = tempDiv.textContent || tempDiv.innerText || '';
  }

  return { text: text || '(No readable content)', html };
}

// Extract header helper
function getHeader(headers: GmailHeader[] | undefined, name: string): string {
  if (!headers) return '';
  const match = headers.find((h) => h.name.toLowerCase() === name.toLowerCase());
  return match?.value || '';
}

// Parse "From" header to extract display name and clean email address
function parseFromHeader(from: string): { name: string; email: string } {
  if (!from) return { name: 'Unknown', email: '' };
  const match = from.match(/^(.*?)\s*<(.+?)>$/);
  if (match) {
    const rawName = match[1].replace(/^["']|["']$/g, '').trim();
    return { name: rawName || match[2], email: match[2] };
  }
  return { name: from, email: from };
}

// Transform raw API message into summary
function transformMessage(raw: any): GmailMessageSummary {
  const headers: GmailHeader[] = raw.payload?.headers || [];
  const fromHeader = getHeader(headers, 'from');
  const { name: fromName, email: fromEmail } = parseFromHeader(fromHeader);
  const subject = getHeader(headers, 'subject') || '(No Subject)';
  const date = getHeader(headers, 'date') || new Date().toISOString();
  const to = getHeader(headers, 'to');
  const labelIds: string[] = raw.labelIds || [];

  return {
    id: raw.id,
    threadId: raw.threadId,
    snippet: raw.snippet || '',
    internalDate: raw.internalDate || Date.now().toString(),
    labelIds,
    from: fromEmail,
    fromName,
    to,
    subject,
    date,
    isUnread: labelIds.includes('UNREAD'),
    isStarred: labelIds.includes('STARRED'),
  };
}

export async function fetchUserProfile(): Promise<GmailUserProfile> {
  return request<GmailUserProfile>('/profile');
}

export async function fetchLabels(): Promise<GmailLabel[]> {
  const res = await request<{ labels: GmailLabel[] }>('/labels');
  return res.labels || [];
}

export interface ListMessagesParams {
  query?: string;
  labelIds?: string[];
  maxResults?: number;
  pageToken?: string;
}

export async function fetchMessages(params: ListMessagesParams = {}): Promise<{
  messages: GmailMessageSummary[];
  nextPageToken?: string;
  resultSizeEstimate: number;
}> {
  const queryParams = new URLSearchParams();
  if (params.query) queryParams.set('q', params.query);
  if (params.labelIds && params.labelIds.length > 0) {
    params.labelIds.forEach((id) => queryParams.append('labelIds', id));
  }
  queryParams.set('maxResults', (params.maxResults || 20).toString());
  if (params.pageToken) queryParams.set('pageToken', params.pageToken);

  const listRes = await request<{
    messages?: { id: string; threadId: string }[];
    nextPageToken?: string;
    resultSizeEstimate?: number;
  }>(`/messages?${queryParams.toString()}`);

  if (!listRes.messages || listRes.messages.length === 0) {
    return {
      messages: [],
      nextPageToken: undefined,
      resultSizeEstimate: listRes.resultSizeEstimate || 0,
    };
  }

  // Fetch message details in parallel (format=metadata for fast listing)
  const detailPromises = listRes.messages.map(async (msg) => {
    try {
      const detail = await request<any>(
        `/messages/${msg.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date&metadataHeaders=To`
      );
      return transformMessage(detail);
    } catch {
      return {
        id: msg.id,
        threadId: msg.threadId,
        snippet: '',
        internalDate: Date.now().toString(),
        labelIds: [],
        from: '',
        fromName: 'Message',
        to: '',
        subject: '(Failed to load preview)',
        date: '',
        isUnread: false,
        isStarred: false,
      };
    }
  });

  const messages = await Promise.all(detailPromises);

  return {
    messages,
    nextPageToken: listRes.nextPageToken,
    resultSizeEstimate: listRes.resultSizeEstimate || messages.length,
  };
}

export async function fetchMessageDetails(id: string): Promise<GmailMessageDetail> {
  const raw = await request<any>(`/messages/${id}?format=full`);
  const summary = transformMessage(raw);
  const { text: bodyText, html: bodyHtml } = extractBody(raw.payload);

  return {
    ...summary,
    bodyText,
    bodyHtml,
    headers: raw.payload?.headers || [],
  };
}

export interface SendEmailPayload {
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  body: string;
  threadId?: string;
}

// Encode email into RFC 2822 base64url format
function createEmailRaw({ to, cc, bcc, subject, body }: SendEmailPayload): string {
  const utf8Subject = `=?utf-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`;

  const headers = [
    `To: ${to}`,
    ...(cc ? [`Cc: ${cc}`] : []),
    ...(bcc ? [`Bcc: ${bcc}`] : []),
    `Subject: ${utf8Subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 7bit',
  ];

  const email = `${headers.join('\r\n')}\r\n\r\n${body}`;

  // Encode to base64url safely with UTF-8 support
  const utf8Bytes = new TextEncoder().encode(email);
  let binary = '';
  for (let i = 0; i < utf8Bytes.length; i++) {
    binary += String.fromCharCode(utf8Bytes[i]);
  }

  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export async function sendMessage(payload: SendEmailPayload): Promise<{ id: string; threadId: string }> {
  const raw = createEmailRaw(payload);
  const body: any = { raw };
  if (payload.threadId) {
    body.threadId = payload.threadId;
  }

  return request<{ id: string; threadId: string }>('/messages/send', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function trashMessage(id: string): Promise<void> {
  await request(`/messages/${id}/trash`, {
    method: 'POST',
  });
}

export async function untrashMessage(id: string): Promise<void> {
  await request(`/messages/${id}/untrash`, {
    method: 'POST',
  });
}

export async function markAsRead(id: string, isRead: boolean): Promise<void> {
  await request(`/messages/${id}/modify`, {
    method: 'POST',
    body: JSON.stringify({
      removeLabelIds: isRead ? ['UNREAD'] : [],
      addLabelIds: !isRead ? ['UNREAD'] : [],
    }),
  });
}

export async function toggleStar(id: string, isStarred: boolean): Promise<void> {
  await request(`/messages/${id}/modify`, {
    method: 'POST',
    body: JSON.stringify({
      addLabelIds: isStarred ? ['STARRED'] : [],
      removeLabelIds: !isStarred ? ['STARRED'] : [],
    }),
  });
}
