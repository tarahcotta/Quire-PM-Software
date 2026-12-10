import { relations } from 'drizzle-orm';
import { boolean, index, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

// Users table (Firebase Auth integration)
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  name: text('name'),
  role: text('role').default('Enterprise Member'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Workspaces table
export const workspaces = pgTable('workspaces', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  region: text('region').notNull(),
  createdAt: text('created_at').notNull(),
  // Firebase uid of the creator, taken from the verified ID token. Null only on
  // rows that existed before ownership was added; nobody can edit those via the API.
  ownerUid: text('owner_uid'),
}, (t) => [index('workspaces_owner_uid_idx').on(t.ownerUid)]);

// Documents table
export const documents = pgTable('documents', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  folderId: text('folder_id'),
  content: text('content').notNull(),
  author: text('author'),
  updatedAt: text('updated_at').notNull(),
  ownerUid: text('owner_uid'), // see workspaces.ownerUid
}, (t) => [index('documents_owner_uid_idx').on(t.ownerUid)]);

// Calendar Events table
export const calendarEvents = pgTable('calendar_events', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  provider: text('provider').notNull(),
  location: text('location'),
  ownerUid: text('owner_uid'), // see workspaces.ownerUid
}, (t) => [index('calendar_events_owner_uid_idx').on(t.ownerUid)]);

// Workflows table
export const workflows = pgTable('workflows', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  active: boolean('active').default(true).notNull(),
  runCount: integer('run_count').default(0).notNull(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  documents: many(documents),
}));

export const documentsRelations = relations(documents, ({ one }) => ({
  authorUser: one(users, {
    fields: [documents.author],
    references: [users.email],
  }),
}));
