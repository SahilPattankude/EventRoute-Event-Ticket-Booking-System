import express, { Express, Request, Response } from 'express';
import helmet from 'helmet';

/**
 * Creates and configures the Express application instance without binding a port.
 */
export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  return app;
}
