/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getAccessToken, notifyAuthRequired } from './googleAuth';
import {
  GoogleFormSummary,
  GoogleFormDetail,
  GoogleFormSubmission,
  GoogleFormItem
} from '../types';

const FORMS_API_BASE = 'https://forms.googleapis.com/v1/forms';
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';

export class FormsApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public isAuthError?: boolean
  ) {
    super(message);
    this.name = 'FormsApiError';
  }
}

async function authorizedFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAccessToken();
  if (!token) {
    notifyAuthRequired();
    throw new FormsApiError('Not authenticated with Google. Please sign in to access Google Forms.', 401, true);
  }

  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type') && options.method && options.method !== 'GET') {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    notifyAuthRequired();
    throw new FormsApiError('Google session expired. Please sign in again.', 401, true);
  }
  return res;
}

/**
 * List all Google Forms belonging to the user via Google Drive API
 */
export async function listGoogleForms(pageSize: number = 30): Promise<GoogleFormSummary[]> {
  const q = "mimeType='application/vnd.google-apps.form' and trashed=false";
  const fields = 'files(id, name, modifiedTime, webViewLink, thumbnailLink)';
  const url = `${DRIVE_API_BASE}/files?q=${encodeURIComponent(q)}&pageSize=${pageSize}&fields=${encodeURIComponent(fields)}&orderBy=modifiedTime desc`;

  const res = await authorizedFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new FormsApiError(errorData.error?.message || 'Failed to list Google Forms.', res.status);
  }

  const data = await res.json();
  return (data.files || []).map((f: any) => ({
    id: f.id,
    title: f.name,
    modifiedTime: f.modifiedTime,
    webViewLink: f.webViewLink || `https://docs.google.com/forms/d/${f.id}/edit`,
    thumbnailLink: f.thumbnailLink,
  }));
}

/**
 * Fetch detailed form metadata and structure (questions, settings, responderUri)
 */
export async function getGoogleForm(formId: string): Promise<GoogleFormDetail> {
  const safeFormId = encodeURIComponent(formId.trim());
  const url = `${FORMS_API_BASE}/${safeFormId}`;

  const res = await authorizedFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new FormsApiError(errorData.error?.message || `Failed to fetch form ${formId}.`, res.status);
  }

  const data = await res.json();
  return {
    formId: data.formId || formId,
    info: {
      title: data.info?.title || 'Untitled Form',
      description: data.info?.description || '',
      documentTitle: data.info?.documentTitle || data.info?.title || '',
    },
    settings: data.settings || {},
    items: data.items || [],
    revisionId: data.revisionId,
    responderUri: data.responderUri || `https://docs.google.com/forms/d/e/${formId}/viewform`,
  };
}

/**
 * Fetch responses submitted to a Google Form
 */
export async function getGoogleFormResponses(formId: string): Promise<GoogleFormSubmission[]> {
  const safeFormId = encodeURIComponent(formId.trim());
  const url = `${FORMS_API_BASE}/${safeFormId}/responses`;

  const res = await authorizedFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    // Note: If forms has 0 responses or user does not own it, 404 or empty can occur
    if (res.status === 404) {
      return [];
    }
    throw new FormsApiError(errorData.error?.message || `Failed to fetch responses for form ${formId}.`, res.status);
  }

  const data = await res.json();
  return (data.responses || []).map((r: any) => ({
    responseId: r.responseId,
    createTime: r.createTime,
    lastSubmittedTime: r.lastSubmittedTime || r.createTime,
    respondentEmail: r.respondentEmail,
    answers: r.answers || {},
  }));
}

/**
 * Create a new Google Form
 */
export async function createGoogleForm(title: string, documentTitle?: string): Promise<GoogleFormDetail> {
  const body = {
    info: {
      title: title.trim(),
      documentTitle: (documentTitle || title).trim(),
    },
  };

  const res = await authorizedFetch(FORMS_API_BASE, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new FormsApiError(errorData.error?.message || 'Failed to create Google Form.', res.status);
  }

  const data = await res.json();
  return {
    formId: data.formId,
    info: {
      title: data.info?.title || title,
      description: data.info?.description || '',
      documentTitle: data.info?.documentTitle || title,
    },
    items: data.items || [],
    revisionId: data.revisionId,
    responderUri: data.responderUri,
  };
}

/**
 * Add a new question to an existing Google Form via batchUpdate
 */
export async function addQuestionToGoogleForm(
  formId: string,
  questionTitle: string,
  questionType: 'TEXT' | 'PARAGRAPH' | 'RADIO' | 'CHECKBOX' | 'SCALE',
  options?: string[],
  scaleRange?: { low: number; high: number; lowLabel?: string; highLabel?: string },
  required: boolean = true
): Promise<void> {
  const safeFormId = encodeURIComponent(formId.trim());
  const url = `${FORMS_API_BASE}/${safeFormId}:batchUpdate`;

  let questionObj: any = {
    required,
  };

  if (questionType === 'TEXT') {
    questionObj.textQuestion = { paragraph: false };
  } else if (questionType === 'PARAGRAPH') {
    questionObj.textQuestion = { paragraph: true };
  } else if (questionType === 'RADIO') {
    questionObj.choiceQuestion = {
      type: 'RADIO',
      options: (options && options.length > 0 ? options : ['Option 1', 'Option 2']).map((val) => ({ value: val })),
    };
  } else if (questionType === 'CHECKBOX') {
    questionObj.choiceQuestion = {
      type: 'CHECKBOX',
      options: (options && options.length > 0 ? options : ['Option 1', 'Option 2']).map((val) => ({ value: val })),
    };
  } else if (questionType === 'SCALE') {
    questionObj.scaleQuestion = {
      low: scaleRange?.low || 1,
      high: scaleRange?.high || 5,
      lowLabel: scaleRange?.lowLabel || 'Poor',
      highLabel: scaleRange?.highLabel || 'Excellent',
    };
  }

  const body = {
    requests: [
      {
        createItem: {
          item: {
            title: questionTitle.trim(),
            questionItem: {
              question: questionObj,
            },
          },
          location: {
            index: 0,
          },
        },
      },
    ],
  };

  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new FormsApiError(errorData.error?.message || 'Failed to add question to form.', res.status);
  }
}
