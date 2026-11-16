/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getAccessToken, notifyAuthRequired } from './googleAuth';
import { GoogleContact } from '../types';

const PEOPLE_API_BASE = 'https://people.googleapis.com/v1';

export class ContactsApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public isAuthError?: boolean
  ) {
    super(message);
    this.name = 'ContactsApiError';
  }
}

async function authorizedFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAccessToken();
  if (!token) {
    notifyAuthRequired();
    throw new ContactsApiError('Not authenticated with Google. Please sign in to access Contacts.', 401, true);
  }

  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type') && options.method && options.method !== 'GET') {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    notifyAuthRequired();
    throw new ContactsApiError('Google session expired. Please sign in again.', 401, true);
  }
  return res;
}

/**
 * List contacts via Google People API
 */
export async function listGoogleContacts(pageSize: number = 100): Promise<GoogleContact[]> {
  const fields = 'names,emailAddresses,phoneNumbers,photos,organizations,addresses,biographies';
  const url = `${PEOPLE_API_BASE}/people/me/connections?personFields=${encodeURIComponent(fields)}&pageSize=${pageSize}&sortOrder=FIRST_NAME_ASCENDING`;

  const res = await authorizedFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new ContactsApiError(errorData.error?.message || 'Failed to list Google Contacts.', res.status);
  }

  const data = await res.json();
  return (data.connections || []).map((p: any) => ({
    resourceName: p.resourceName,
    etag: p.etag,
    names: p.names || [],
    emailAddresses: p.emailAddresses || [],
    phoneNumbers: p.phoneNumbers || [],
    organizations: p.organizations || [],
    photos: p.photos || [],
  }));
}

/**
 * Create a new contact in Google Contacts via Google People API
 */
export async function createGoogleContact(contactData: {
  givenName: string;
  familyName?: string;
  email: string;
  phone?: string;
  company?: string;
  jobTitle?: string;
  department?: string;
}): Promise<GoogleContact> {
  const url = `${PEOPLE_API_BASE}/people:createContact`;

  const body: any = {
    names: [
      {
        givenName: contactData.givenName.trim(),
        familyName: contactData.familyName?.trim() || '',
      },
    ],
    emailAddresses: [
      {
        value: contactData.email.trim(),
        type: 'work',
      },
    ],
  };

  if (contactData.phone?.trim()) {
    body.phoneNumbers = [
      {
        value: contactData.phone.trim(),
        type: 'mobile',
      },
    ];
  }

  if (contactData.company?.trim() || contactData.jobTitle?.trim() || contactData.department?.trim()) {
    body.organizations = [
      {
        name: contactData.company?.trim() || 'NexusPM Enterprise',
        title: contactData.jobTitle?.trim() || '',
        department: contactData.department?.trim() || '',
      },
    ];
  }

  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new ContactsApiError(errorData.error?.message || 'Failed to create Google Contact.', res.status);
  }

  const data = await res.json();
  return {
    resourceName: data.resourceName,
    etag: data.etag,
    names: data.names || [],
    emailAddresses: data.emailAddresses || [],
    phoneNumbers: data.phoneNumbers || [],
    organizations: data.organizations || [],
    photos: data.photos || [],
  };
}

/**
 * Delete a contact from Google Contacts via Google People API
 */
export async function deleteGoogleContact(resourceName: string): Promise<void> {
  const url = `${PEOPLE_API_BASE}/${encodeURIComponent(resourceName)}:deleteContact`;

  const res = await authorizedFetch(url, {
    method: 'DELETE',
  });

  if (!res.ok && res.status !== 404) {
    const errorData = await res.json().catch(() => ({}));
    throw new ContactsApiError(errorData.error?.message || 'Failed to delete Google Contact.', res.status);
  }
}

/**
 * Search contacts via Google People API
 */
export async function searchGoogleContacts(query: string): Promise<GoogleContact[]> {
  const fields = 'names,emailAddresses,phoneNumbers,photos,organizations';
  const url = `${PEOPLE_API_BASE}/people:searchContacts?query=${encodeURIComponent(query)}&readMask=${encodeURIComponent(fields)}`;

  const res = await authorizedFetch(url);
  if (!res.ok) {
    return [];
  }

  const data = await res.json();
  return (data.results || []).map((item: any) => ({
    resourceName: item.person.resourceName,
    etag: item.person.etag,
    names: item.person.names || [],
    emailAddresses: item.person.emailAddresses || [],
    phoneNumbers: item.person.phoneNumbers || [],
    organizations: item.person.organizations || [],
    photos: item.person.photos || [],
  }));
}
