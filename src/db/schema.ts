import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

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
});

// Documents table
export const documents = pgTable('documents', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  folderId: text('folder_id'),
  content: text('content').notNull(),
  author: text('author'),
  updatedAt: text('updated_at').notNull(),
});

// Calendar Events table
export const calendarEvents = pgTable('calendar_events', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  provider: text('provider').notNull(),
  location: text('location'),
});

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
