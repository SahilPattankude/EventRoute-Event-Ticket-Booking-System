import cors from 'cors';
import express, { Express, Request, Response } from 'express';
import helmet from 'helmet';
import { errorHandler } from './middleware/errorHandler';
import { createAuthRouter, LoginRateLimitOptions } from './routes/authRoutes';
import { AuthService } from './services/authService';

export interface AppDependencies {
  corsOrigin?: string;
  loginRateLimit?: LoginRateLimitOptions;
  authService?: AuthService;
}

/**
 * Creates and configures the Express application instance without binding a port.
 */
export function createApp(deps: AppDependencies = {}): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: deps.corsOrigin ?? 'http://localhost:5173',
    })
  );
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  if (deps.authService) {
    app.use('/api/auth', createAuthRouter(deps.authService, deps.loginRateLimit));
  }

  app.use(errorHandler);

  return app;
}
