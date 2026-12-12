import { Router } from 'express';
import { AuthController } from '../controllers/authController';
import { AuthService } from '../services/authService';

export interface LoginRateLimitOptions {
  windowMs?: number;
  max?: number;
}

/**
 * Creates Express router for public authentication endpoints.
 */
export function createAuthRouter(
  authService: AuthService,
  _rateLimitOptions?: LoginRateLimitOptions
): Router {
  const router = Router();
  const controller = new AuthController(authService);
  router.post('/register', controller.register);
  router.post('/login', controller.login);
  return router;
}
