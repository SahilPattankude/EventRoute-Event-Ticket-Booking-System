import { createApp } from './app';
import { loadConfig } from './config/env';
import { createPool } from './database/pool';
import { PgTransactionManager } from './database/transaction';
import { PgBookingRepository } from './repositories/pgBookingRepository';
import { PgEventRepository } from './repositories/pgEventRepository';
import { PgUserRepository } from './repositories/pgUserRepository';
import { AuthService } from './services/authService';
import { BookingService } from './services/bookingService';
import { EventService } from './services/eventService';
import { SystemClock } from './utils/clock';
import { JwtTokenService } from './utils/jwtTokenService';
import { BcryptPasswordHasher } from './utils/passwordHasher';

function startServer(): void {
  const config = loadConfig();
  const pool = createPool(config.databaseUrl);
  const txManager = new PgTransactionManager(pool);
  const clock = new SystemClock();

  const userRepo = new PgUserRepository(pool);
  const eventRepo = new PgEventRepository(pool);
  const bookingRepo = new PgBookingRepository(pool);

  const authService = new AuthService(
    userRepo,
    new BcryptPasswordHasher(10),
    new JwtTokenService(config.jwtSecret, config.jwtExpiresIn),
    clock
  );
  const eventService = new EventService(eventRepo, bookingRepo, clock);
  const bookingService = new BookingService(eventRepo, bookingRepo, txManager, clock);

  const app = createApp({
    corsOrigin: config.corsOrigin,
    authService,
    eventService,
    bookingService,
  });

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
