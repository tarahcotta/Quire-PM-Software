// src/db/repository.ts
//
// Every read and write here is scoped to one owner: the Firebase uid from the
// caller's verified ID token (never a value from the request body).
//
// Writes are upserts keyed on the client-chosen id. A new id creates a row owned
// by the caller. An existing id is only updated when the caller owns that row;
// otherwise nothing is written and the function returns null, which the route
// turns into a 403. Rows created before ownership existed have a null owner, so
// they match nobody and can't be changed through the API until an admin assigns
// an owner (see drizzle/README.md).
import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { workspaces, documents, calendarEvents } from './schema.ts';

export async function fetchAllWorkspaces(ownerUid: string) {
  try {
    return await db.select().from(workspaces).where(eq(workspaces.ownerUid, ownerUid));
  } catch (error) {
    console.error('Failed to query workspaces from Cloud SQL:', error);
    throw new Error('Database query for workspaces failed.', { cause: error });
  }
}

/** Returns the saved row, or null when the id belongs to another owner. */
export async function upsertWorkspace(
  ownerUid: string,
  data: {
    id: string;
    name: string;
    description?: string;
    region: string;
    createdAt: string;
  },
) {
  try {
    const rows = await db
      .insert(workspaces)
      .values({
        id: data.id,
        name: data.name,
        description: data.description || null,
        region: data.region,
        createdAt: data.createdAt,
        ownerUid,
      })
      .onConflictDoUpdate({
        target: workspaces.id,
        set: {
          name: data.name,
          description: data.description || null,
          region: data.region,
        },
        setWhere: eq(workspaces.ownerUid, ownerUid),
      })
      .returning();
    return rows[0] ?? null;
  } catch (error) {
    console.error('Failed to save workspace to Cloud SQL:', error);
    throw new Error('Database insert for workspace failed.', { cause: error });
  }
}

export async function fetchAllDocuments(ownerUid: string) {
  try {
    return await db.select().from(documents).where(eq(documents.ownerUid, ownerUid));
  } catch (error) {
    console.error('Failed to query documents from Cloud SQL:', error);
    throw new Error('Database query for documents failed.', { cause: error });
  }
}

/** Returns the saved row, or null when the id belongs to another owner. */
export async function upsertDocument(
  ownerUid: string,
  data: {
    id: string;
    title: string;
    folderId?: string;
    content: string;
    author?: string;
    updatedAt: string;
  },
) {
  try {
    const rows = await db
      .insert(documents)
      .values({
        id: data.id,
        title: data.title,
        folderId: data.folderId || null,
        content: data.content,
        author: data.author || null,
        updatedAt: data.updatedAt,
        ownerUid,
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
        setWhere: eq(documents.ownerUid, ownerUid),
      })
      .returning();
    return rows[0] ?? null;
  } catch (error) {
    console.error('Failed to save document to Cloud SQL:', error);
    throw new Error('Database insert for document failed.', { cause: error });
  }
}

export async function fetchAllCalendarEvents(ownerUid: string) {
  try {
    return await db.select().from(calendarEvents).where(eq(calendarEvents.ownerUid, ownerUid));
  } catch (error) {
    console.error('Failed to query calendar events from Cloud SQL:', error);
    throw new Error('Database query for calendar events failed.', { cause: error });
  }
}

/** Returns the saved row, or null when the id belongs to another owner. */
export async function upsertCalendarEvent(
  ownerUid: string,
  data: {
    id: string;
    title: string;
    startTime: string;
    endTime: string;
    provider: string;
    location?: string;
  },
) {
  try {
    const rows = await db
      .insert(calendarEvents)
      .values({
        id: data.id,
        title: data.title,
        startTime: data.startTime,
        endTime: data.endTime,
        provider: data.provider,
        location: data.location || null,
        ownerUid,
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
        setWhere: eq(calendarEvents.ownerUid, ownerUid),
      })
      .returning();
    return rows[0] ?? null;
  } catch (error) {
    console.error('Failed to save calendar event to Cloud SQL:', error);
    throw new Error('Database insert for calendar event failed.', { cause: error });
  }
}
