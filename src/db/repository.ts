// src/db/repository.ts
import { db } from './index.ts';
import { workspaces, documents, calendarEvents, workflows } from './schema.ts';

export async function fetchAllWorkspaces() {
  try {
    return await db.select().from(workspaces);
  } catch (error) {
    console.error('Failed to query workspaces from Cloud SQL:', error);
    throw new Error('Database query for workspaces failed.', { cause: error });
  }
}

export async function upsertWorkspace(data: {
  id: string;
  name: string;
  description?: string;
  region: string;
  createdAt: string;
}) {
  try {
    return await db
      .insert(workspaces)
      .values({
        id: data.id,
        name: data.name,
        description: data.description || null,
        region: data.region,
        createdAt: data.createdAt,
      })
      .onConflictDoUpdate({
        target: workspaces.id,
        set: {
          name: data.name,
          description: data.description || null,
          region: data.region,
        },
      })
      .returning();
  } catch (error) {
    console.error('Failed to save workspace to Cloud SQL:', error);
    throw new Error('Database insert for workspace failed.', { cause: error });
  }
}

export async function fetchAllDocuments() {
  try {
    return await db.select().from(documents);
  } catch (error) {
    console.error('Failed to query documents from Cloud SQL:', error);
    throw new Error('Database query for documents failed.', { cause: error });
  }
}

export async function upsertDocument(data: {
  id: string;
  title: string;
  folderId?: string;
  content: string;
  author?: string;
  updatedAt: string;
}) {
  try {
    return await db
      .insert(documents)
      .values({
        id: data.id,
        title: data.title,
        folderId: data.folderId || null,
        content: data.content,
        author: data.author || null,
        updatedAt: data.updatedAt,
      })
      .onConflictDoUpdate({
        target: documents.id,
        set: {
          title: data.title,
          folderId: data.folderId || null,
          content: data.content,
          author: data.author || null,
          updatedAt: data.updatedAt,
        },
      })
      .returning();
  } catch (error) {
    console.error('Failed to save document to Cloud SQL:', error);
    throw new Error('Database insert for document failed.', { cause: error });
  }
}

export async function fetchAllCalendarEvents() {
  try {
    return await db.select().from(calendarEvents);
  } catch (error) {
    console.error('Failed to query calendar events from Cloud SQL:', error);
    throw new Error('Database query for calendar events failed.', { cause: error });
  }
}

export async function upsertCalendarEvent(data: {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  provider: string;
  location?: string;
}) {
  try {
    return await db
      .insert(calendarEvents)
      .values({
        id: data.id,
        title: data.title,
        startTime: data.startTime,
        endTime: data.endTime,
        provider: data.provider,
        location: data.location || null,
      })
      .onConflictDoUpdate({
        target: calendarEvents.id,
        set: {
          title: data.title,
          startTime: data.startTime,
          endTime: data.endTime,
          provider: data.provider,
          location: data.location || null,
        },
      })
      .returning();
  } catch (error) {
    console.error('Failed to save calendar event to Cloud SQL:', error);
    throw new Error('Database insert for calendar event failed.', { cause: error });
  }
}
