import { NextFunction, Request, Response } from 'express';
import { ZodError, ZodSchema } from 'zod';
import { AppError } from '../utils/errors';

function formatZodError(error: ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.join('.');
      return path ? `${path}: ${issue.message}` : issue.message;
    })
    .join('; ');
}

/**
 * Validates request body against a Zod schema and replaces req.body with parsed data.
 */
export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(new AppError(400, 'VALIDATION_ERROR', formatZodError(result.error)));
      return;
    }
    req.body = result.data;
    next();
  };
}

/**
 * Validates route parameters against a Zod schema.
 */
export function validateParams<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      next(new AppError(400, 'VALIDATION_ERROR', formatZodError(result.error)));
      return;
    }
    req.params = result.data as Record<string, string>;
    next();
  };
}

/**
 * Validates query parameters against a Zod schema and stores parsed values in res.locals.validatedQuery.
 */
export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(new AppError(400, 'VALIDATION_ERROR', formatZodError(result.error)));
      return;
    }
    res.locals.validatedQuery = result.data;
    next();
  };
}
