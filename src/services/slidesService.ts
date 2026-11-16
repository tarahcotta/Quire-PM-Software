/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getAccessToken, notifyAuthRequired } from './googleAuth';
import { GoogleSlideSummary, GooglePresentationDetail, GoogleSlidePage, Workspace } from '../types';

const SLIDES_API_BASE = 'https://slides.googleapis.com/v1/presentations';
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';

async function authorizedFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAccessToken();
  if (!token) {
    notifyAuthRequired();
    throw new Error('Not authenticated with Google. Please sign in to access Google Slides.');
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
 * List all Google Slides presentations via Google Drive API
 */
export async function listGooglePresentations(pageSize: number = 30): Promise<GoogleSlideSummary[]> {
  const q = "mimeType='application/vnd.google-apps.presentation' and trashed=false";
  const fields = 'files(id, name, modifiedTime, webViewLink, thumbnailLink)';
  const url = `${DRIVE_API_BASE}/files?q=${encodeURIComponent(q)}&pageSize=${pageSize}&fields=${encodeURIComponent(fields)}&orderBy=modifiedTime desc`;

  const res = await authorizedFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to list Google Slides presentations.');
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
 * Extract slide text (title & body) from slide page elements
 */
function parseSlidePage(slide: any, pageIndex: number): GoogleSlidePage {
  let title = `Slide ${pageIndex + 1}`;
  let bodySnippet = '';
  const elements = slide.pageElements || [];

  for (const element of elements) {
    if (element.shape && element.shape.text) {
      const textElements = element.shape.text.textElements || [];
      let fullShapeText = '';
      for (const tElem of textElements) {
        if (tElem.textRun && tElem.textRun.content) {
          fullShapeText += tElem.textRun.content;
        }
      }
      const trimmed = fullShapeText.trim();
      if (!trimmed) continue;

      // Identify title vs body
      if (element.shape.placeholder?.type === 'TITLE' || element.shape.placeholder?.type === 'CENTERED_TITLE') {
        title = trimmed;
      } else if (!bodySnippet) {
        bodySnippet = trimmed;
      } else {
        bodySnippet += '\n' + trimmed;
      }
    }
  }

  return {
    objectId: slide.objectId,
    pageIndex,
    title,
    bodySnippet: bodySnippet || 'No text elements on this slide.',
    elementsCount: elements.length,
  };
}

/**
 * Retrieve presentation details and slide breakdown
 */
export async function getPresentationDetails(presentationId: string): Promise<GooglePresentationDetail> {
  const url = `${SLIDES_API_BASE}/${presentationId}`;
  const res = await authorizedFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to retrieve presentation details.');
  }

  const data = await res.json();
  const rawSlides = data.slides || [];
  const parsedSlides = rawSlides.map((s: any, idx: number) => parseSlidePage(s, idx));

  return {
    presentationId: data.presentationId,
    title: data.title || 'Untitled Presentation',
    slides: parsedSlides,
    webViewLink: `https://docs.google.com/presentation/d/${presentationId}/edit`,
    revisionId: data.revisionId,
  };
}

/**
 * Create a new presentation
 */
export async function createGooglePresentation(
  title: string
): Promise<{ presentationId: string; title: string }> {
  const url = SLIDES_API_BASE;
  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify({
      title,
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to create Google Presentation.');
  }

  const created = await res.json();
  return {
    presentationId: created.presentationId,
    title: created.title || title,
  };
}

/**
 * Batch update requests on a presentation
 */
export async function batchUpdatePresentation(
  presentationId: string,
  requests: any[]
): Promise<any> {
  const url = `${SLIDES_API_BASE}/${presentationId}:batchUpdate`;
  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify({ requests }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update Google Presentation.');
  }

  return res.json();
}

/**
 * Create a structured slide deck from an Enterprise template
 */
export async function createPresentationFromTemplate(
  title: string,
  templateType: 'qbr' | 'architecture' | 'security' | 'sprint' | 'blank',
  workspaces?: Workspace[]
): Promise<{ presentationId: string; title: string }> {
  const created = await createGooglePresentation(title);
  const pId = created.presentationId;

  if (templateType === 'blank') {
    return created;
  }

  // Generate slide creation batch update requests
  const requests: any[] = [];

  if (templateType === 'qbr') {
    // Slide 2: Executive Summary
    const slide2Id = `slide_qbr_${Date.now()}_2`;
    requests.push({
      createSlide: {
        objectId: slide2Id,
        slideLayoutReference: { predefinedLayout: 'TITLE_AND_BODY' },
      },
    });
    // Slide 3: Regional Portfolio Performance
    const slide3Id = `slide_qbr_${Date.now()}_3`;
    requests.push({
      createSlide: {
        objectId: slide3Id,
        slideLayoutReference: { predefinedLayout: 'TITLE_AND_TWO_COLUMNS' },
      },
    });
    // Slide 4: Strategic Roadmaps & Goals
    const slide4Id = `slide_qbr_${Date.now()}_4`;
    requests.push({
      createSlide: {
        objectId: slide4Id,
        slideLayoutReference: { predefinedLayout: 'BIG_NUMBER' },
      },
    });
  } else if (templateType === 'architecture') {
    // Architecture Deck
    const slide2Id = `slide_arch_${Date.now()}_2`;
    requests.push({
      createSlide: {
        objectId: slide2Id,
        slideLayoutReference: { predefinedLayout: 'SECTION_HEADER' },
      },
    });
    const slide3Id = `slide_arch_${Date.now()}_3`;
    requests.push({
      createSlide: {
        objectId: slide3Id,
        slideLayoutReference: { predefinedLayout: 'TITLE_AND_BODY' },
      },
    });
  } else if (templateType === 'security') {
    // Security Deck
    const slide2Id = `slide_sec_${Date.now()}_2`;
    requests.push({
      createSlide: {
        objectId: slide2Id,
        slideLayoutReference: { predefinedLayout: 'TITLE_AND_BODY' },
      },
    });
    const slide3Id = `slide_sec_${Date.now()}_3`;
    requests.push({
      createSlide: {
        objectId: slide3Id,
        slideLayoutReference: { predefinedLayout: 'MAIN_POINT' },
      },
    });
  } else if (templateType === 'sprint') {
    // Sprint Demo Deck
    const slide2Id = `slide_sprint_${Date.now()}_2`;
    requests.push({
      createSlide: {
        objectId: slide2Id,
        slideLayoutReference: { predefinedLayout: 'TITLE_AND_BODY' },
      },
    });
  }

  if (requests.length > 0) {
    await batchUpdatePresentation(pId, requests).catch((err) => {
      console.warn('Could not populate initial slides batch:', err);
    });
  }

  return created;
}

/**
 * Add a new slide to an existing presentation (Requires user confirmation)
 */
export async function addSlideToPresentation(
  presentationId: string,
  layout: string = 'TITLE_AND_BODY'
): Promise<any> {
  const newSlideId = `slide_${Date.now()}`;
  const requests = [
    {
      createSlide: {
        objectId: newSlideId,
        slideLayoutReference: { predefinedLayout: layout },
      },
    },
  ];

  return batchUpdatePresentation(presentationId, requests);
}
