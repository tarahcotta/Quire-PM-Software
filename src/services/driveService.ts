/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getAccessToken, notifyAuthRequired } from './googleAuth';
import { GoogleDriveFile, GoogleDriveAbout } from '../types';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

export class DriveApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'DriveApiError';
    this.status = status;
  }
}

async function driveRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  if (!token) {
    notifyAuthRequired();
    throw new DriveApiError('Google Drive requires sign-in. Please connect your account.', 401);
  }

  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${DRIVE_API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    notifyAuthRequired();
    throw new DriveApiError('Google Drive session expired. Please re-authenticate.', 401);
  }

  if (response.status === 403) {
    const errorData = await response.json().catch(() => null);
    const msg = errorData?.error?.message || 'Access denied to Google Drive. Check permissions.';
    throw new DriveApiError(msg, 403);
  }

  if (response.status === 404) {
    throw new DriveApiError('The requested Google Drive file or folder was not found.', 404);
  }

  if (response.status === 429) {
    throw new DriveApiError('Google Drive rate limit exceeded. Please wait a moment.', 429);
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    const msg = errorData?.error?.message || `Google Drive error (${response.status}): ${response.statusText}`;
    throw new DriveApiError(msg, response.status);
  }

  if (response.status === 204 || response.headers.get('content-length') === '0') {
    return {} as T;
  }

  return response.json() as Promise<T>;
}

export interface ListDriveFilesParams {
  query?: string;
  folderId?: string | null;
  pageSize?: number;
  pageToken?: string;
  starredOnly?: boolean;
  trashedOnly?: boolean;
}

export async function fetchDriveFiles(params: ListDriveFilesParams = {}): Promise<{
  files: GoogleDriveFile[];
  nextPageToken?: string;
}> {
  const queryParts: string[] = [];

  if (params.trashedOnly) {
    queryParts.push('trashed = true');
  } else {
    queryParts.push('trashed = false');
  }

  if (params.starredOnly) {
    queryParts.push('starred = true');
  }

  if (params.folderId) {
    queryParts.push(`'${params.folderId}' in parents`);
  }

  if (params.query) {
    // Escaped search query for name contains
    const sanitized = params.query.replace(/'/g, "\\'");
    queryParts.push(`name contains '${sanitized}'`);
  }

  const queryParams = new URLSearchParams();
  if (queryParts.length > 0) {
    queryParams.set('q', queryParts.join(' and '));
  }
  queryParams.set(
    'fields',
    'nextPageToken,files(id,name,mimeType,modifiedTime,size,iconLink,webViewLink,webContentLink,parents,starred,trashed)'
  );
  queryParams.set('pageSize', (params.pageSize || 30).toString());
  queryParams.set('orderBy', 'folder,modifiedTime desc');
  if (params.pageToken) {
    queryParams.set('pageToken', params.pageToken);
  }

  const res = await driveRequest<{ files?: GoogleDriveFile[]; nextPageToken?: string }>(
    `/files?${queryParams.toString()}`
  );

  return {
    files: res.files || [],
    nextPageToken: res.nextPageToken,
  };
}

export async function fetchDriveAbout(): Promise<GoogleDriveAbout> {
  return driveRequest<GoogleDriveAbout>('/about?fields=user,storageQuota');
}

export async function createDriveFolder(
  name: string,
  parentFolderId?: string
): Promise<GoogleDriveFile> {
  const metadata: any = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentFolderId) {
    metadata.parents = [parentFolderId];
  }

  return driveRequest<GoogleDriveFile>('/files', {
    method: 'POST',
    body: JSON.stringify(metadata),
  });
}

export async function createDriveFile(params: {
  name: string;
  content: string;
  mimeType?: string;
  parentFolderId?: string;
}): Promise<GoogleDriveFile> {
  const token = getAccessToken();
  if (!token) {
    notifyAuthRequired();
    throw new DriveApiError('Authentication required to upload to Google Drive.', 401);
  }

  const mime = params.mimeType || 'text/plain;charset=utf-8';
  const metadata: any = {
    name: params.name,
    mimeType: mime,
  };
  if (params.parentFolderId) {
    metadata.parents = [params.parentFolderId];
  }

  // Multipart upload for metadata + text content
  const boundary = '-------NexusPM_Drive_Boundary_' + Math.random().toString(36).substring(2);
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const multipartRequestBody =
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    `Content-Type: ${mime}\r\n\r\n` +
    params.content +
    closeDelimiter;

  const response = await fetch(`${DRIVE_UPLOAD_BASE}/files?uploadType=multipart`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartRequestBody,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new DriveApiError(
      errorData?.error?.message || `Failed to upload file to Google Drive: ${response.statusText}`,
      response.status
    );
  }

  return response.json();
}

export async function trashDriveFile(fileId: string, trashed: boolean = true): Promise<void> {
  await driveRequest(`/files/${fileId}`, {
    method: 'PATCH',
    body: JSON.stringify({ trashed }),
  });
}

export async function deleteDriveFilePermanently(fileId: string): Promise<void> {
  await driveRequest(`/files/${fileId}`, {
    method: 'DELETE',
  });
}

export async function toggleStarDriveFile(fileId: string, starred: boolean): Promise<void> {
  await driveRequest(`/files/${fileId}`, {
    method: 'PATCH',
    body: JSON.stringify({ starred }),
  });
}

export async function getDriveFileText(fileId: string, mimeType?: string): Promise<string> {
  const token = getAccessToken();
  if (!token) {
    notifyAuthRequired();
    throw new DriveApiError('Authentication required to download Google Drive content.', 401);
  }

  // If it's a Google Doc, export it as plain text
  const isGoogleDoc = mimeType === 'application/vnd.google-apps.document';
  const url = isGoogleDoc
    ? `${DRIVE_API_BASE}/files/${fileId}/export?mimeType=text/plain`
    : `${DRIVE_API_BASE}/files/${fileId}?alt=media`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new DriveApiError(`Failed to read file content (${response.status})`, response.status);
  }

  return response.text();
}
