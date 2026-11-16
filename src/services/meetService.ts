/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getAccessToken, notifyAuthRequired } from './googleAuth';
import {
  GoogleMeetSpace,
  GoogleMeetConferenceRecord,
  GoogleMeetSpaceConfig
} from '../types';

const MEET_API_BASE = 'https://meet.googleapis.com/v2';

export class MeetApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public isAuthError?: boolean
  ) {
    super(message);
    this.name = 'MeetApiError';
  }
}

async function authorizedFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAccessToken();
  if (!token) {
    notifyAuthRequired();
    throw new MeetApiError('Not authenticated with Google. Please sign in to access Google Meet.', 401, true);
  }

  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type') && options.method && options.method !== 'GET') {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    notifyAuthRequired();
    throw new MeetApiError('Google session expired. Please sign in again.', 401, true);
  }
  return res;
}

/**
 * Create a new Google Meet virtual space
 */
export async function createMeetingSpace(
  accessType: 'OPEN' | 'TRUSTED' | 'RESTRICTED' = 'OPEN',
  topic?: string,
  workspaceName?: string
): Promise<GoogleMeetSpace> {
  const url = `${MEET_API_BASE}/spaces`;

  const payload = {
    config: {
      accessType: accessType || 'OPEN',
      entryPointAccess: 'ALL',
    },
  };

  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new MeetApiError(errorData.error?.message || 'Failed to create Google Meet space.', res.status);
  }

  const data = await res.json();
  return {
    name: data.name,
    meetingUri: data.meetingUri || `https://meet.google.com/${data.meetingCode}`,
    meetingCode: data.meetingCode,
    config: data.config,
    activeConference: data.activeConference,
    topic: topic || 'NexusPM Video Conference',
    workspaceName: workspaceName || 'Enterprise Workspace',
    createdTime: new Date().toISOString(),
  };
}

/**
 * Fetch a specific meeting space details
 */
export async function getMeetingSpace(spaceName: string): Promise<GoogleMeetSpace> {
  const safeName = spaceName.startsWith('spaces/') ? spaceName : `spaces/${spaceName}`;
  const url = `${MEET_API_BASE}/${encodeURIComponent(safeName)}`;

  const res = await authorizedFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new MeetApiError(errorData.error?.message || `Failed to fetch space ${spaceName}.`, res.status);
  }

  const data = await res.json();
  return {
    name: data.name,
    meetingUri: data.meetingUri,
    meetingCode: data.meetingCode,
    config: data.config,
    activeConference: data.activeConference,
  };
}

/**
 * End an active conference call in a Google Meet space
 */
export async function endActiveConference(spaceName: string): Promise<void> {
  const safeName = spaceName.startsWith('spaces/') ? spaceName : `spaces/${spaceName}`;
  const url = `${MEET_API_BASE}/${encodeURIComponent(safeName)}:endActiveConference`;

  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify({}),
  });

  if (!res.ok && res.status !== 404) {
    const errorData = await res.json().catch(() => ({}));
    throw new MeetApiError(errorData.error?.message || 'Failed to end active conference.', res.status);
  }
}

/**
 * List recent conference records (past calls & participant metadata)
 */
export async function listConferenceRecords(pageSize: number = 20): Promise<GoogleMeetConferenceRecord[]> {
  const url = `${MEET_API_BASE}/conferenceRecords?pageSize=${pageSize}`;

  try {
    const res = await authorizedFetch(url);
    if (!res.ok) {
      return [];
    }
    const data = await res.json();
    return (data.conferenceRecords || []).map((r: any) => ({
      name: r.name,
      startTime: r.startTime,
      endTime: r.endTime,
      space: r.space,
    }));
  } catch (err) {
    console.warn('Could not list conference records from Meet API:', err);
    return [];
  }
}
