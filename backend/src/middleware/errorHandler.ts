import { NextFunction, Request, Response } from 'express';

/**
 * Centralized Express error handler returning uniform JSON error payloads.
 */
export function errorHandler(
  _err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  res.status(500).json({ error: { code: 'NOT_IMPLEMENTED', message: 'Not implemented' } });
}
