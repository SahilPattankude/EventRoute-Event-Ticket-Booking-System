import express, { Express } from 'express';

/**
 * Creates and configures the Express application instance without binding a port.
 */
export function createApp(): Express {
  const app = express();
  return app;
}
