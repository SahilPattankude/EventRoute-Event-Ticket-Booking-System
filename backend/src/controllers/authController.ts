import { NextFunction, Request, Response } from 'express';
import { AuthService } from '../services/authService';

/**
 * HTTP controller for authentication endpoints.
 */
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (_req: Request, _res: Response, next: NextFunction): Promise<void> => {
    void this.authService;
    next(new Error('Not implemented'));
  };

  login = async (_req: Request, _res: Response, next: NextFunction): Promise<void> => {
    void this.authService;
    next(new Error('Not implemented'));
  };
}
