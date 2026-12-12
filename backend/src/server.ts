import { createConfiguredApp } from './createConfiguredApp';

function startServer(): void {
  const { app, pool, config } = createConfiguredApp();

  const server = app.listen(config.port, () => {
    console.log(`Event Ticket Booking API listening on port ${config.port}`);
  });

  const shutdown = (): void => {
    server.close(() => {
      void pool.end();
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer();
