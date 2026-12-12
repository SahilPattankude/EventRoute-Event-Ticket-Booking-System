import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AuthController } from '../controllers/authController';
import { validateBody } from '../middleware/validate';
import { AuthService } from '../services/authService';
import { loginSchema, registerSchema } from '../validators/authValidators';

export interface LoginRateLimitOptions {
  windowMs?: number;
  max?: number;
}

/**
 * Creates Express router for public authentication endpoints.
 */
export function createAuthRouter(
  authService: AuthService,
  rateLimitOptions: LoginRateLimitOptions = {}
): Router {
  const router = Router();
  const controller = new AuthController(authService);

  const loginLimiter = rateLimit({
    windowMs: rateLimitOptions.windowMs ?? 15 * 60 * 1000,
    max: rateLimitOptions.max ?? 20,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many login attempts. Please try again later.',
        },
      });
    },
  });

  router.post('/register', validateBody(registerSchema), controller.register);
  router.post('/login', loginLimiter, validateBody(loginSchema), controller.login);

  return router;
}
