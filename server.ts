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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  app.use(express.json());

  // Cloud SQL REST API routes
  app.get('/api/workspaces', async (_req, res) => {
    try {
      const data = await fetchAllWorkspaces();
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to fetch workspaces' });
    }
  });

  app.post('/api/workspaces', async (req, res) => {
    try {
      const result = await upsertWorkspace(req.body);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to save workspace' });
    }
  });

  app.get('/api/documents', async (_req, res) => {
    try {
      const data = await fetchAllDocuments();
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to fetch documents' });
    }
  });

  app.post('/api/documents', async (req, res) => {
    try {
      const result = await upsertDocument(req.body);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to save document' });
    }
  });

  app.get('/api/calendar/events', async (_req, res) => {
    try {
      const data = await fetchAllCalendarEvents();
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to fetch calendar events' });
    }
  });

  app.post('/api/calendar/events', async (req, res) => {
    try {
      const result = await upsertCalendarEvent(req.body);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to save calendar event' });
    }
  });

  app.post('/api/users/sync', async (req, res) => {
    try {
      const { uid, email, name } = req.body;
      if (!uid || !email) {
        return res.status(400).json({ error: 'uid and email are required' });
      }
      const user = await getOrCreateUser(uid, email, name);
      res.json(user);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to sync user' });
    }
  });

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
