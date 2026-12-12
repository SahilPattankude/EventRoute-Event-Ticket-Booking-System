import { Express } from 'express';
import { Pool } from 'pg';
import { createApp } from './app';
import { AppConfig, loadConfig } from './config/env';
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

export interface ConfiguredAppRuntime {
  app: Express;
  pool: Pool;
  config: AppConfig;
}

/**
 * Wires database repositories, services, and Express middleware without binding a listening port.
 */
export function createConfiguredApp(): ConfiguredAppRuntime {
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

  return { app, pool, config };
}
