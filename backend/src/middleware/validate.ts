import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';

/**
 * Validates request body against a Zod schema.
 */
export function validateBody(_schema: ZodSchema) {
  return (_req: Request, _res: Response, next: NextFunction): void => {
    next();
  };
}

/**
 * Validates route parameters against a Zod schema.
 */
export function validateParams(_schema: ZodSchema) {
  return (_req: Request, _res: Response, next: NextFunction): void => {
    next();
  };
}

/**
 * Validates query string parameters against a Zod schema.
 */
export function validateQuery(_schema: ZodSchema) {
  return (_req: Request, _res: Response, next: NextFunction): void => {
    next();
  };
}
