/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getAccessToken, notifyAuthRequired } from './googleAuth';
import { GoogleSheetSummary, GoogleSpreadsheetDetail, GoogleSheetTab } from '../types';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';

async function authorizedFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAccessToken();
  if (!token) {
    notifyAuthRequired();
    throw new Error('Not authenticated with Google. Please sign in to access Google Sheets.');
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
 * List all Google Sheets belonging to the user via Google Drive API
 */
export async function listGoogleSheets(pageSize: number = 30): Promise<GoogleSheetSummary[]> {
  const q = "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false";
  const fields = 'files(id, name, modifiedTime, webViewLink)';
  const url = `${DRIVE_API_BASE}/files?q=${encodeURIComponent(q)}&pageSize=${pageSize}&fields=${encodeURIComponent(fields)}&orderBy=modifiedTime desc`;

  const res = await authorizedFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to list Google Sheets.');
  }

  const data = await res.json();
  return (data.files || []).map((f: any) => ({
    id: f.id,
    name: f.name,
    modifiedTime: f.modifiedTime,
    webViewLink: f.webViewLink,
  }));
}

/**
 * Retrieve spreadsheet metadata and sheet tabs
 */
export async function getSpreadsheetDetails(spreadsheetId: string): Promise<GoogleSpreadsheetDetail> {
  const url = `${SHEETS_API_BASE}/${spreadsheetId}?includeGridData=false`;
  const res = await authorizedFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to retrieve spreadsheet metadata.');
  }

  const data = await res.json();
  const sheets: GoogleSheetTab[] = (data.sheets || []).map((s: any) => ({
    sheetId: s.properties?.sheetId ?? 0,
    title: s.properties?.title || 'Sheet',
    index: s.properties?.index ?? 0,
    rowCount: s.properties?.gridProperties?.rowCount ?? 100,
    columnCount: s.properties?.gridProperties?.columnCount ?? 26,
  }));

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Untitled Spreadsheet',
    spreadsheetUrl: data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
    sheets,
  };
}

/**
 * Read range values from a spreadsheet
 */
export async function getSheetValues(
  spreadsheetId: string,
  range: string
): Promise<{ range: string; majorDimension: string; values: string[][] }> {
  const url = `${SHEETS_API_BASE}/${spreadsheetId}/values/${encodeURIComponent(range)}`;
  const res = await authorizedFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to read sheet cells.');
  }

  const data = await res.json();
  return {
    range: data.range || range,
    majorDimension: data.majorDimension || 'ROWS',
    values: data.values || [],
  };
}

/**
 * Update cell values for a range (Requires explicit user confirmation)
 */
export async function updateSheetValues(
  spreadsheetId: string,
  range: string,
  values: string[][]
): Promise<any> {
  const url = `${SHEETS_API_BASE}/${spreadsheetId}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`;
  const res = await authorizedFetch(url, {
    method: 'PUT',
    body: JSON.stringify({
      range,
      majorDimension: 'ROWS',
      values,
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update sheet cells.');
  }

  return res.json();
}

/**
 * Append row(s) to a sheet tab (Requires explicit user confirmation)
 */
export async function appendSheetRow(
  spreadsheetId: string,
  range: string,
  rowValues: string[]
): Promise<any> {
  const url = `${SHEETS_API_BASE}/${spreadsheetId}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;
  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify({
      range,
      majorDimension: 'ROWS',
      values: [rowValues],
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to append row.');
  }

  return res.json();
}

/**
 * Create a new Google Spreadsheet with optional initial data
 */
export async function createGoogleSpreadsheet(
  title: string,
  sheetTitle: string = 'Overview',
  initialHeaders?: string[],
  initialRows?: string[][]
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  const body: any = {
    properties: {
      title,
    },
    sheets: [
      {
        properties: {
          title: sheetTitle,
          gridProperties: {
            rowCount: 100,
            columnCount: 20,
          },
        },
      },
    ],
  };

  const res = await authorizedFetch(SHEETS_API_BASE, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to create Google Spreadsheet.');
  }

  const created = await res.json();
  const spreadsheetId = created.spreadsheetId;

  // If initial headers or rows provided, write them
  if (initialHeaders && initialHeaders.length > 0) {
    const rowsToWrite = [initialHeaders, ...(initialRows || [])];
    await updateSheetValues(spreadsheetId, `${sheetTitle}!A1`, rowsToWrite).catch((err) => {
      console.warn('Could not populate initial sheet rows:', err);
    });
  }

  return {
    spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
  };
}

/**
 * Add a new tab/sheet to an existing spreadsheet
 */
export async function addSheetTab(
  spreadsheetId: string,
  newTabTitle: string
): Promise<any> {
  const url = `${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`;
  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          addSheet: {
            properties: {
              title: newTabTitle,
              gridProperties: {
                rowCount: 100,
                columnCount: 20,
              },
            },
          },
        },
      ],
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to add sheet tab.');
  }

  return res.json();
}
