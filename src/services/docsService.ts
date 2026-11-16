/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getAccessToken, notifyAuthRequired } from './googleAuth';
import { GoogleDocSummary, GoogleDocDetail } from '../types';

const DOCS_API_BASE = 'https://docs.googleapis.com/v1/documents';
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';

async function authorizedFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAccessToken();
  if (!token) {
    notifyAuthRequired();
    throw new Error('Not authenticated with Google. Please sign in to access Google Docs.');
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
 * List all Google Docs belonging to the user via Google Drive API
 */
export async function listGoogleDocs(pageSize: number = 30): Promise<GoogleDocSummary[]> {
  const q = "mimeType='application/vnd.google-apps.document' and trashed=false";
  const fields = 'files(id, name, modifiedTime, webViewLink, thumbnailLink)';
  const url = `${DRIVE_API_BASE}/files?q=${encodeURIComponent(q)}&pageSize=${pageSize}&fields=${encodeURIComponent(fields)}&orderBy=modifiedTime desc`;

  const res = await authorizedFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to list Google Docs.');
  }

  const data = await res.json();
  return (data.files || []).map((f: any) => ({
    id: f.id,
    title: f.name,
    modifiedTime: f.modifiedTime,
    webViewLink: f.webViewLink,
    thumbnailLink: f.thumbnailLink,
  }));
}

/**
 * Extract plain text from Google Docs structural elements
 */
function extractTextFromDocument(doc: any): string {
  let fullText = '';
  const content = doc.body?.content || [];

  for (const element of content) {
    if (element.paragraph) {
      for (const pElem of element.paragraph.elements || []) {
        if (pElem.textRun && pElem.textRun.content) {
          fullText += pElem.textRun.content;
        }
      }
    } else if (element.table) {
      for (const row of element.table.tableRows || []) {
        const rowCells: string[] = [];
        for (const cell of row.tableCells || []) {
          let cellText = '';
          for (const cellElem of cell.content || []) {
            if (cellElem.paragraph) {
              for (const pElem of cellElem.paragraph.elements || []) {
                if (pElem.textRun && pElem.textRun.content) {
                  cellText += pElem.textRun.content.trim();
                }
              }
            }
          }
          rowCells.push(cellText);
        }
        fullText += rowCells.join(' | ') + '\n';
      }
    }
  }

  return fullText.trim();
}

/**
 * Retrieve document details and full text
 */
export async function getGoogleDocDetails(documentId: string): Promise<GoogleDocDetail> {
  const url = `${DOCS_API_BASE}/${documentId}`;
  const res = await authorizedFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to retrieve Google Doc.');
  }

  const data = await res.json();
  const text = extractTextFromDocument(data);
  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;

  return {
    documentId: data.documentId,
    title: data.title || 'Untitled Document',
    bodyText: text,
    revisionId: data.revisionId,
    wordCount: words,
    characterCount: text.length,
    webViewLink: `https://docs.google.com/document/d/${documentId}/edit`,
  };
}

/**
 * Create a new blank or template Google Doc
 */
export async function createGoogleDoc(
  title: string,
  initialContent?: string
): Promise<{ documentId: string; title: string }> {
  const url = DOCS_API_BASE;
  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify({
      title,
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to create Google Doc.');
  }

  const created = await res.json();
  const documentId = created.documentId;

  // Insert initial text if provided
  if (initialContent && initialContent.trim().length > 0) {
    await insertTextIntoGoogleDoc(documentId, initialContent, 1).catch((err) => {
      console.warn('Could not populate initial doc content:', err);
    });
  }

  return {
    documentId,
    title: created.title || title,
  };
}

/**
 * Insert text into Google Doc at a specific index
 */
export async function insertTextIntoGoogleDoc(
  documentId: string,
  text: string,
  index: number = 1
): Promise<any> {
  const url = `${DOCS_API_BASE}/${documentId}:batchUpdate`;
  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          insertText: {
            location: {
              index,
            },
            text,
          },
        },
      ],
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update Google Doc content.');
  }

  return res.json();
}

/**
 * Replace entire Google Doc body with new text (Requires explicit user confirmation)
 */
export async function updateGoogleDocContent(
  documentId: string,
  newContent: string
): Promise<any> {
  // First retrieve doc to get current end index
  const docRes = await authorizedFetch(`${DOCS_API_BASE}/${documentId}`);
  if (!docRes.ok) {
    throw new Error('Failed to inspect document structure before update.');
  }
  const doc = await docRes.json();
  const content = doc.body?.content || [];
  let endIndex = 1;
  if (content.length > 0) {
    const lastElement = content[content.length - 1];
    endIndex = lastElement.endIndex || 1;
  }

  const requests: any[] = [];

  // Delete previous content if document is not empty (indices 1 to endIndex - 1)
  if (endIndex > 2) {
    requests.push({
      deleteContentRange: {
        range: {
          startIndex: 1,
          endIndex: endIndex - 1,
        },
      },
    });
  }

  // Insert new text at index 1
  if (newContent.length > 0) {
    requests.push({
      insertText: {
        location: {
          index: 1,
        },
        text: newContent.endsWith('\n') ? newContent : `${newContent}\n`,
      },
    });
  }

  const updateUrl = `${DOCS_API_BASE}/${documentId}:batchUpdate`;
  const res = await authorizedFetch(updateUrl, {
    method: 'POST',
    body: JSON.stringify({ requests }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to save document content.');
  }

  return res.json();
}
