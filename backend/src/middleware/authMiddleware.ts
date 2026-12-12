import { NextFunction, Request, Response } from 'express';
import { AuthService } from '../services/authService';
import { UserRole } from '../types/domain';
import { AppError } from '../utils/errors';

/**
 * Verifies the Bearer JWT token and attaches the authenticated user to req.user.
 */
export function authenticate(authService: AuthService) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication token is required'));
      return;
    }

    const match = /^Bearer\s+(\S+)$/i.exec(authHeader.trim());
    if (!match) {
      next(
        new AppError(401, 'UNAUTHORIZED', 'Invalid authorization header format')
      );
      return;
    }

    try {
      req.user = authService.verifyToken(match[1]);
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Restricts route access to users possessing one of the allowed roles.
 */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          'FORBIDDEN',
          'You do not have permission to perform this action'
        )
      );
      return;
    }

    next();
  };
}
