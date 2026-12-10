// src/middleware/errors.ts
import type { NextFunction, Request, Response } from 'express';

/**
 * Last-resort error handler: always answers with JSON and never includes a
 * stack trace. Without it, Express's default handler replies with an HTML page
 * that shows the stack whenever NODE_ENV isn't "production".
 *
 * Errors raised by express.json() (malformed JSON, a top-level value that
 * isn't an object or array, a body over the size limit) carry a 4xx `status`
 * and `type`, and are reported to the caller. Anything else is a 500 with a
 * generic message; the details go to the server log only.
 */
export function jsonErrorHandler(err: unknown, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(err);

  const e = (err ?? {}) as { status?: unknown; statusCode?: unknown; type?: unknown };
  const status = typeof e.status === 'number' ? e.status : typeof e.statusCode === 'number' ? e.statusCode : 500;

  if (status >= 400 && status < 500) {
    const messages: Record<string, string> = {
      'entity.parse.failed': 'Request body must be valid JSON',
      'entity.too.large': 'Request body is too large',
      'encoding.unsupported': 'Unsupported content encoding',
      'charset.unsupported': 'Unsupported charset',
    };
    const message = (typeof e.type === 'string' && messages[e.type]) || 'Bad request';
    return res.status(status).json({ error: message });
  }

  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
}
