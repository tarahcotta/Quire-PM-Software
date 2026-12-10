// src/middleware/validate.ts
// Minimal request-body validation for the /api routes. Kept dependency-free on purpose.
import type { Request, Response, NextFunction } from 'express';

type FieldRule = {
  required: boolean;
  maxLength: number;
  /** Extra check for string values, e.g. date parsing. Returns an error message or null. */
  check?: (value: string) => string | null;
};

export type Schema = Record<string, FieldRule>;

const isoDate = (value: string) =>
  Number.isNaN(Date.parse(value)) ? 'must be a valid ISO 8601 date' : null;

const req = (maxLength: number, check?: FieldRule['check']): FieldRule => ({ required: true, maxLength, check });
const opt = (maxLength: number, check?: FieldRule['check']): FieldRule => ({ required: false, maxLength, check });

export const workspaceSchema: Schema = {
  id: req(128),
  name: req(200),
  description: opt(2000),
  region: req(64),
  createdAt: req(64, isoDate),
};

export const documentSchema: Schema = {
  id: req(128),
  title: req(300),
  folderId: opt(128),
  content: req(500_000),
  author: opt(320),
  updatedAt: req(64, isoDate),
};

export const calendarEventSchema: Schema = {
  id: req(128),
  title: req(300),
  startTime: req(64, isoDate),
  endTime: req(64, isoDate),
  provider: req(64),
  location: opt(500),
};

/**
 * Checks req.body against a schema. Unknown fields are dropped, so only the
 * fields the schema names reach the database layer.
 */
export function validateBody(schema: Schema) {
  return (req: Request, res: Response, next: NextFunction) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ error: 'Request body must be a JSON object' });
    }

    const errors: string[] = [];
    const clean: Record<string, string> = {};

    for (const [field, rule] of Object.entries(schema)) {
      const value = body[field];
      if (value === undefined || value === null || value === '') {
        if (rule.required) errors.push(`${field} is required`);
        continue;
      }
      if (typeof value !== 'string') {
        errors.push(`${field} must be a string`);
        continue;
      }
      if (rule.required && value.trim() === '') {
        errors.push(`${field} must not be blank`);
        continue;
      }
      if (value.length > rule.maxLength) {
        errors.push(`${field} must be at most ${rule.maxLength} characters`);
        continue;
      }
      const problem = rule.check?.(value);
      if (problem) {
        errors.push(`${field} ${problem}`);
        continue;
      }
      clean[field] = value;
    }

    if (errors.length) {
      return res.status(400).json({ error: 'Invalid request body', details: errors });
    }

    req.body = clean;
    next();
  };
}

/** Rejects calendar events whose end is before their start. Run after validateBody(calendarEventSchema). */
export function checkEventRange(req: Request, res: Response, next: NextFunction) {
  const { startTime, endTime } = req.body as { startTime: string; endTime: string };
  if (Date.parse(endTime) < Date.parse(startTime)) {
    return res.status(400).json({ error: 'Invalid request body', details: ['endTime must not be before startTime'] });
  }
  next();
}
