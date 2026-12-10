// @vitest-environment node
import express from 'express';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Stand-in for Firebase Admin: "good-token" belongs to a user, anything else is rejected.
const verifyIdToken = vi.hoisted(() => vi.fn());
vi.mock('../lib/firebase-admin.ts', () => ({ adminAuth: { verifyIdToken } }));

import { requireAuth, type AuthRequest } from './auth.ts';
import { jsonErrorHandler } from './errors.ts';
import {
  calendarEventSchema,
  checkEventRange,
  documentSchema,
  validateBody,
  workspaceSchema,
} from './validate.ts';

/**
 * A small app wired the same way server.ts wires /api: auth on every route,
 * then per-route validation. The handlers echo what reached them, so tests can
 * see exactly what the database layer would receive.
 */
function buildApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', requireAuth);
  const echo = (req: AuthRequest, res: express.Response) =>
    res.json({ uid: req.user?.uid, body: req.body });
  app.get('/api/workspaces', echo);
  app.post('/api/workspaces', validateBody(workspaceSchema), echo);
  app.post('/api/documents', validateBody(documentSchema), echo);
  app.post('/api/calendar/events', validateBody(calendarEventSchema), checkEventRange, echo);
  app.get('/api/boom', () => {
    throw new Error('secret database detail');
  });
  app.use(jsonErrorHandler);
  return app;
}

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = buildApp().listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

beforeEach(() => {
  verifyIdToken.mockReset();
  verifyIdToken.mockImplementation(async (token: string) => {
    if (token === 'good-token') return { uid: 'user-1', email: 'a@example.com' };
    throw new Error('invalid token');
  });
  // requireAuth logs rejected tokens; keep test output readable.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

async function call(
  path: string,
  { method = 'GET', token, body }: { method?: string; token?: string | null; body?: unknown } = {}
) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (token !== null) headers.authorization = `Bearer ${token ?? 'good-token'}`;
  const res = await fetch(baseUrl + path, {
    method,
    headers,
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  return { status: res.status, json: await res.json() };
}

const validWorkspace = {
  id: 'ws-1',
  name: 'Design',
  region: 'us-east1',
  createdAt: '2026-12-10T00:00:00.000Z',
};

const validEvent = {
  id: 'ev-1',
  title: 'Standup',
  startTime: '2026-12-10T09:00:00Z',
  endTime: '2026-12-10T09:15:00Z',
  provider: 'google',
};

describe('requireAuth', () => {
  it('rejects a request with no Authorization header', async () => {
    const { status, json } = await call('/api/workspaces', { token: null });
    expect(status).toBe(401);
    expect(json.error).toMatch(/missing token/i);
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it('rejects a non-Bearer scheme', async () => {
    const res = await fetch(`${baseUrl}/api/workspaces`, { headers: { authorization: 'Basic abc' } });
    expect(res.status).toBe(401);
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it('rejects a token Firebase does not accept', async () => {
    const { status, json } = await call('/api/workspaces', { token: 'forged' });
    expect(status).toBe(401);
    expect(json.error).toMatch(/invalid token/i);
    expect(verifyIdToken).toHaveBeenCalledWith('forged');
  });

  it('lets a verified user through and attaches their identity', async () => {
    const { status, json } = await call('/api/workspaces');
    expect(status).toBe(200);
    expect(json.uid).toBe('user-1');
  });

  it('checks the token before validating the body', async () => {
    const { status } = await call('/api/workspaces', { method: 'POST', token: null, body: {} });
    expect(status).toBe(401);
  });
});

describe('validateBody', () => {
  it('accepts a valid workspace and drops unknown fields', async () => {
    const { status, json } = await call('/api/workspaces', {
      method: 'POST',
      body: { ...validWorkspace, ownerId: 'someone-else', isAdmin: true },
    });
    expect(status).toBe(200);
    expect(json.body).toEqual(validWorkspace);
  });

  it('rejects an array as the body', async () => {
    const { status, json } = await call('/api/workspaces', { method: 'POST', body: [validWorkspace] });
    expect(status).toBe(400);
    expect(json.error).toBe('Request body must be a JSON object');
  });

  it('lists every missing required field', async () => {
    const { status, json } = await call('/api/workspaces', { method: 'POST', body: {} });
    expect(status).toBe(400);
    expect(json.details).toEqual([
      'id is required',
      'name is required',
      'region is required',
      'createdAt is required',
    ]);
  });

  it('rejects blank, non-string, too-long and badly dated values', async () => {
    const { status, json } = await call('/api/workspaces', {
      method: 'POST',
      body: {
        id: '   ',
        name: 42,
        region: 'x'.repeat(65),
        createdAt: 'not a date',
      },
    });
    expect(status).toBe(400);
    expect(json.details).toEqual([
      'id must not be blank',
      'name must be a string',
      'region must be at most 64 characters',
      'createdAt must be a valid ISO 8601 date',
    ]);
  });

  it('allows optional fields to be left out', async () => {
    const doc = { id: 'd1', title: 'Notes', content: 'Hello', updatedAt: '2026-12-10' };
    const { status, json } = await call('/api/documents', { method: 'POST', body: doc });
    expect(status).toBe(200);
    expect(json.body).toEqual(doc);
  });

  it('enforces the 500,000-character limit on document content', async () => {
    const doc = { id: 'd1', title: 'Big', content: 'x'.repeat(500_001), updatedAt: '2026-12-10' };
    const { status, json } = await call('/api/documents', { method: 'POST', body: doc });
    expect(status).toBe(400);
    expect(json.details).toEqual(['content must be at most 500000 characters']);
  });
});

describe('checkEventRange', () => {
  it('accepts an event that ends after it starts', async () => {
    const { status } = await call('/api/calendar/events', { method: 'POST', body: validEvent });
    expect(status).toBe(200);
  });

  it('accepts a zero-length event', async () => {
    const body = { ...validEvent, endTime: validEvent.startTime };
    const { status } = await call('/api/calendar/events', { method: 'POST', body });
    expect(status).toBe(200);
  });

  it('rejects an event that ends before it starts', async () => {
    const body = { ...validEvent, endTime: '2026-12-10T08:00:00Z' };
    const { status, json } = await call('/api/calendar/events', { method: 'POST', body });
    expect(status).toBe(400);
    expect(json.details).toEqual(['endTime must not be before startTime']);
  });
});

describe('jsonErrorHandler', () => {
  async function postRaw(body: string) {
    const res = await fetch(`${baseUrl}/api/workspaces`, {
      method: 'POST',
      headers: { authorization: 'Bearer good-token', 'content-type': 'application/json' },
      body,
    });
    return { status: res.status, type: res.headers.get('content-type'), text: await res.text() };
  }

  it.each([
    ['malformed JSON', '{"id": '],
    ['a top-level string', '"hello"'],
    ['a top-level number', '42'],
  ])('answers %s with a JSON 400 and no stack trace', async (_label, body) => {
    const { status, type, text } = await postRaw(body);
    expect(status).toBe(400);
    expect(type).toMatch(/application\/json/);
    expect(JSON.parse(text)).toEqual({ error: 'Request body must be valid JSON' });
    expect(text).not.toMatch(/at .*\.(js|ts):\d+/);
  });

  it('answers a body over the 1 MB limit with a JSON 413', async () => {
    const { status, text } = await postRaw(JSON.stringify({ content: 'x'.repeat(1_100_000) }));
    expect(status).toBe(413);
    expect(JSON.parse(text)).toEqual({ error: 'Request body is too large' });
  });

  it('hides the details of an unexpected error behind a generic 500', async () => {
    const res = await fetch(`${baseUrl}/api/boom`, { headers: { authorization: 'Bearer good-token' } });
    const text = await res.text();
    expect(res.status).toBe(500);
    expect(JSON.parse(text)).toEqual({ error: 'Internal server error' });
    expect(text).not.toContain('secret database detail');
    expect(text).not.toMatch(/at .*\.(js|ts):\d+/);
  });
});
