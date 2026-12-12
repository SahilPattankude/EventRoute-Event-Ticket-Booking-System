import { NextFunction, Request, Response } from 'express';
import { AuthService } from '../services/authService';
import { UserRole } from '../types/domain';

/**
 * Verifies the Bearer JWT token and attaches the authenticated user to req.user.
 */
export function authenticate(_authService: AuthService) {
  return (_req: Request, _res: Response, next: NextFunction): void => {
    next(new Error('Not implemented'));
  };
}

/**
 * Restricts route access to users possessing one of the allowed roles.
 */
export function requireRole(..._roles: UserRole[]) {
  return (_req: Request, _res: Response, next: NextFunction): void => {
    next(new Error('Not implemented'));
  };
}
