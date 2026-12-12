import cors from 'cors';
import express, { Express, Request, Response } from 'express';
import helmet from 'helmet';
import { errorHandler } from './middleware/errorHandler';
import { createAuthRouter, LoginRateLimitOptions } from './routes/authRoutes';
import { createBookingRouter } from './routes/bookingRoutes';
import { createAdminEventRouter, createEventRouter } from './routes/eventRoutes';
import { AuthService } from './services/authService';
import { BookingService } from './services/bookingService';
import { EventService } from './services/eventService';
import { AppError } from './utils/errors';

export interface AppDependencies {
  corsOrigin?: string;
  loginRateLimit?: LoginRateLimitOptions;
  authService?: AuthService;
  eventService?: EventService;
  bookingService?: BookingService;
}

/**
 * Creates and configures the Express application instance without binding a port.
 */
export function createApp(deps: AppDependencies = {}): Express {
  const app = express();

  const allowedOrigins = (deps.corsOrigin ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    })
  );
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  if (deps.authService) {
    app.use('/api/auth', createAuthRouter(deps.authService, deps.loginRateLimit));
  }

  if (deps.eventService && deps.authService) {
    app.use(
      '/api/events',
      createEventRouter(deps.eventService, deps.authService, deps.bookingService)
    );
    app.use(
      '/api/admin/events',
      createAdminEventRouter(deps.eventService, deps.authService)
    );
  }

  if (deps.bookingService && deps.authService) {
    app.use('/api/bookings', createBookingRouter(deps.bookingService, deps.authService));
  }

  app.use((_req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'Endpoint not found'));
  });

  app.use(errorHandler);

  return app;
}
