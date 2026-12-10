import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  fetchAllWorkspaces,
  upsertWorkspace,
  fetchAllDocuments,
  upsertDocument,
  fetchAllCalendarEvents,
  upsertCalendarEvent,
} from './src/db/repository.ts';
import { getOrCreateUser } from './src/db/users.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { jsonErrorHandler } from './src/middleware/errors.ts';
import {
  validateBody,
  checkEventRange,
  workspaceSchema,
  documentSchema,
  calendarEventSchema,
} from './src/middleware/validate.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '1mb' }));

  // Every /api route needs a valid Firebase ID token (Authorization: Bearer <token>).
  app.use('/api', requireAuth);

  // Cloud SQL REST API routes. Each user only sees and changes their own rows;
  // see src/db/repository.ts for how ownership is enforced.
  const FORBIDDEN_MESSAGE = 'This id belongs to an item you do not own';

  app.get('/api/workspaces', async (req: AuthRequest, res) => {
    try {
      const data = await fetchAllWorkspaces(req.user!.uid);
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to fetch workspaces' });
    }
  });

  app.post('/api/workspaces', validateBody(workspaceSchema), async (req: AuthRequest, res) => {
    try {
      const result = await upsertWorkspace(req.user!.uid, req.body);
      if (!result) return res.status(403).json({ error: FORBIDDEN_MESSAGE });
      res.json([result]);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to save workspace' });
    }
  });

  app.get('/api/documents', async (req: AuthRequest, res) => {
    try {
      const data = await fetchAllDocuments(req.user!.uid);
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to fetch documents' });
    }
  });

  app.post('/api/documents', validateBody(documentSchema), async (req: AuthRequest, res) => {
    try {
      const result = await upsertDocument(req.user!.uid, req.body);
      if (!result) return res.status(403).json({ error: FORBIDDEN_MESSAGE });
      res.json([result]);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to save document' });
    }
  });

  app.get('/api/calendar/events', async (req: AuthRequest, res) => {
    try {
      const data = await fetchAllCalendarEvents(req.user!.uid);
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to fetch calendar events' });
    }
  });

  app.post('/api/calendar/events', validateBody(calendarEventSchema), checkEventRange, async (req: AuthRequest, res) => {
    try {
      const result = await upsertCalendarEvent(req.user!.uid, req.body);
      if (!result) return res.status(403).json({ error: FORBIDDEN_MESSAGE });
      res.json([result]);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to save calendar event' });
    }
  });

  app.post('/api/users/sync', async (req: AuthRequest, res) => {
    try {
      // Identity comes from the verified token, never from the body, so a caller
      // can only create or update their own user row.
      const uid = req.user?.uid;
      const email = req.user?.email;
      if (!uid || !email) {
        return res.status(400).json({ error: 'Signed-in account has no email address' });
      }
      const bodyName = req.body?.name;
      if (bodyName !== undefined && (typeof bodyName !== 'string' || bodyName.length > 200)) {
        return res.status(400).json({ error: 'Invalid request body', details: ['name must be a string of at most 200 characters'] });
      }
      const name = bodyName || (typeof req.user?.name === 'string' ? req.user.name : undefined);
      const user = await getOrCreateUser(uid, email, name);
      res.json(user);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to sync user' });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // JSON errors (no stack traces) for bad request bodies and anything the
  // routes above throw.
  app.use(jsonErrorHandler);

  // Mount Vite middleware in development
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on port ${port} (environment: ${process.env.NODE_ENV || 'development'})`);
  });
}

startServer();
