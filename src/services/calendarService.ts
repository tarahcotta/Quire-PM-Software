/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getAccessToken, notifyAuthRequired } from './googleAuth';
import { CalendarEvent } from '../types';

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3';

export class CalendarApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'CalendarApiError';
    this.status = status;
  }
}

async function calendarRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  if (!token) {
    notifyAuthRequired();
    throw new CalendarApiError('Google Calendar requires sign in. Please connect your account.', 401);
  }

  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${CALENDAR_API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    notifyAuthRequired();
    throw new CalendarApiError('Google Calendar token expired. Please re-authenticate.', 401);
  }

  if (response.status === 403) {
    const errorData = await response.json().catch(() => null);
    const msg = errorData?.error?.message || 'Access denied to Google Calendar.';
    throw new CalendarApiError(msg, 403);
  }

  if (response.status === 404) {
    throw new CalendarApiError('The requested Google Calendar or event was not found.', 404);
  }

  if (response.status === 429) {
    throw new CalendarApiError('Google Calendar API rate limit exceeded. Please wait a moment.', 429);
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    const msg = errorData?.error?.message || `Calendar API error (${response.status}): ${response.statusText}`;
    throw new CalendarApiError(msg, response.status);
  }

  if (response.status === 204 || response.headers.get('content-length') === '0') {
    return {} as T;
  }

  return response.json() as Promise<T>;
}

export interface GoogleCalendarItem {
  id: string;
  summary: string;
  description?: string;
  primary?: boolean;
  backgroundColor?: string;
}

export interface GoogleCalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  start: { dateTime?: string; date?: string; timeZone?: string };
  end: { dateTime?: string; date?: string; timeZone?: string };
  attendees?: { email: string; displayName?: string }[];
  htmlLink?: string;
}

export async function listGoogleCalendars(): Promise<GoogleCalendarItem[]> {
  const res = await calendarRequest<{ items: GoogleCalendarItem[] }>('/users/me/calendarList');
  return res.items || [];
}

export async function listGoogleEvents(
  calendarId: string = 'primary',
  options: { timeMin?: string; timeMax?: string; maxResults?: number } = {}
): Promise<GoogleCalendarEventItem[]> {
  const queryParams = new URLSearchParams();
  queryParams.set('singleEvents', 'true');
  queryParams.set('orderBy', 'startTime');
  queryParams.set('maxResults', (options.maxResults || 50).toString());

  if (options.timeMin) {
    queryParams.set('timeMin', options.timeMin);
  } else {
    // Default to start of current month
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    queryParams.set('timeMin', startOfMonth);
  }

  if (options.timeMax) {
    queryParams.set('timeMax', options.timeMax);
  }

  const encodedId = encodeURIComponent(calendarId);
  const res = await calendarRequest<{ items: GoogleCalendarEventItem[] }>(
    `/calendars/${encodedId}/events?${queryParams.toString()}`
  );
  return res.items || [];
}

export interface CreateGoogleEventParams {
  calendarId?: string;
  summary: string;
  description?: string;
  location?: string;
  startTime: string; // ISO string
  endTime: string;   // ISO string
  attendees?: string[];
}

export async function createGoogleEvent(params: CreateGoogleEventParams): Promise<GoogleCalendarEventItem> {
  const calendarId = encodeURIComponent(params.calendarId || 'primary');
  const body = {
    summary: params.summary,
    description: params.description || '',
    location: params.location || '',
    start: {
      dateTime: params.startTime,
    },
    end: {
      dateTime: params.endTime,
    },
    attendees: params.attendees?.map((email) => ({ email })),
  };

  return calendarRequest<GoogleCalendarEventItem>(`/calendars/${calendarId}/events`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function deleteGoogleEvent(calendarId: string = 'primary', eventId: string): Promise<void> {
  const encodedCalId = encodeURIComponent(calendarId);
  const encodedEventId = encodeURIComponent(eventId);
  await calendarRequest(`/calendars/${encodedCalId}/events/${encodedEventId}`, {
    method: 'DELETE',
  });
}

// Transform Google Calendar API event into NexusPM CalendarEvent
export function mapGoogleEventToCalendarEvent(gEvent: GoogleCalendarEventItem): CalendarEvent {
  const startTime = gEvent.start.dateTime || (gEvent.start.date ? `${gEvent.start.date}T09:00:00Z` : new Date().toISOString());
  const endTime = gEvent.end.dateTime || (gEvent.end.date ? `${gEvent.end.date}T10:00:00Z` : new Date().toISOString());

  return {
    id: `gcal_${gEvent.id}`,
    title: gEvent.summary || '(Untitled Event)',
    startTime,
    endTime,
    provider: 'google',
    attendees: gEvent.attendees?.map((a) => a.email) || [],
    location: gEvent.location || '',
    conflictWarning: false,
    color: 'bg-indigo-600 text-white',
  };
}
