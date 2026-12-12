import path from 'node:path';
import dotenv from 'dotenv';
import { Pool } from 'pg';
import request from 'supertest';
import { createApp } from '../../src/app';
import { validateTestDatabaseUrl } from '../../src/config/env';
import { runMigrations } from '../../src/database/migrator';
import { createPool } from '../../src/database/pool';
import { seedAdminUser } from '../../src/database/seeder';
import { PgTransactionManager } from '../../src/database/transaction';
import { PgBookingRepository } from '../../src/repositories/pgBookingRepository';
import { PgEventRepository } from '../../src/repositories/pgEventRepository';
import { PgUserRepository } from '../../src/repositories/pgUserRepository';
import { AuthService } from '../../src/services/authService';
import { BookingService } from '../../src/services/bookingService';
import { EventService } from '../../src/services/eventService';
import { SystemClock } from '../../src/utils/clock';
import { JwtTokenService } from '../../src/utils/jwtTokenService';
import { BcryptPasswordHasher } from '../../src/utils/passwordHasher';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const TEST_JWT_SECRET = 'integration-test-secret-minimum-32-chars!!';

function buildAppForPool(pool: Pool) {
  const clock = new SystemClock();
  const txManager = new PgTransactionManager(pool);
  const userRepo = new PgUserRepository(pool);
  const eventRepo = new PgEventRepository(pool);
  const bookingRepo = new PgBookingRepository(pool);

  const authService = new AuthService(
    userRepo,
    new BcryptPasswordHasher(4),
    new JwtTokenService(TEST_JWT_SECRET, '1h'),
    clock
  );
  const eventService = new EventService(eventRepo, bookingRepo, clock);
  const bookingService = new BookingService(eventRepo, bookingRepo, txManager, clock);

  return {
    app: createApp({
      corsOrigin: 'http://localhost:3000',
      loginRateLimit: { windowMs: 60_000, max: 100 },
      authService,
      eventService,
      bookingService,
    }),
    userRepo,
    eventRepo,
    bookingRepo,
    txManager,
    clock,
  };
}

describe('PostgreSQL End-to-End Integration & Concurrency Verification', () => {
  let testDbUrl: string;
  let pool: Pool;

  beforeAll(async () => {
    testDbUrl = validateTestDatabaseUrl(
      process.env.TEST_DATABASE_URL,
      process.env.DATABASE_URL
    );
    pool = createPool(testDbUrl, 10);
    const txManager = new PgTransactionManager(pool);
    await runMigrations(pool, txManager, path.resolve(__dirname, '../../migrations'));
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE TABLE bookings, events, users RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    if (pool) {
      await pool.end();
    }
  });

  it('enforces RLS on users, events, and bookings and performs idempotent admin seeding + registration', async () => {
    const rlsResult = await pool.query<{ tablename: string; rowsecurity: boolean }>(
      `SELECT tablename, rowsecurity
       FROM pg_tables
       WHERE schemaname = 'public' AND tablename IN ('users', 'events', 'bookings')
       ORDER BY tablename ASC`
    );

    expect(rlsResult.rows).toEqual([
      { tablename: 'bookings', rowsecurity: true },
      { tablename: 'events', rowsecurity: true },
      { tablename: 'users', rowsecurity: true },
    ]);

    const { app, userRepo } = buildAppForPool(pool);
    const hasher = new BcryptPasswordHasher(4);

    expect(
      await seedAdminUser(userRepo, hasher, 'admin@test.local', 'AdminPass123!')
    ).toBe('created');
    expect(
      await seedAdminUser(userRepo, hasher, 'ADMIN@test.local', 'AdminPass123!')
    ).toBe('exists');

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Alice Dev',
      email: 'Alice@Example.com',
      password: 'Password123!',
      role: 'admin',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.user.role).toBe('user');
    expect(regRes.body.user.email).toBe('alice@example.com');
    expect(regRes.body.user).not.toHaveProperty('passwordHash');
    expect(regRes.body.user).not.toHaveProperty('password_hash');

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Alice Duplicate',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('persists CRUD, enforces unique event codes, rejects delete with bookings (409), and preserves historical booking prices', async () => {
    const { app, userRepo } = buildAppForPool(pool);
    await seedAdminUser(userRepo, new BcryptPasswordHasher(4), 'admin@test.local', 'AdminPass123!');

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@test.local',
      password: 'AdminPass123!',
    });
    const adminToken = adminLogin.body.token as string;

    const userReg = await request(app).post('/api/auth/register').send({
      name: 'Customer',
      email: 'cust@example.com',
      password: 'Password123!',
    });
    const userToken = userReg.body.token as string;

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'MUM-FEST-01',
        name: 'Mumbai Music Fest',
        venue: 'Jio World Garden',
        category: 'concert',
        startsAt: '2099-12-25T18:30:00.000Z',
        ticketPrice: 150000,
        seatsAvailable: 20,
      });
    expect(createRes.status).toBe(201);
    const eventId = createRes.body.id as string;

    const dupCodeRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'MUM-FEST-01',
        name: 'Other Show',
        venue: 'Arena',
        category: 'concert',
        startsAt: '2099-12-26T18:30:00.000Z',
        ticketPrice: 50000,
        seatsAvailable: 10,
      });
    expect(dupCodeRes.status).toBe(409);
    expect(dupCodeRes.body.error.code).toBe('EVENT_CODE_TAKEN');

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.totalPrice).toBe(300000);

    // Admin increases event ticket price; original booking totalPrice must remain 300000
    const priceUpdateRes = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 250000 });
    expect(priceUpdateRes.status).toBe(200);

    const historyRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body[0].totalPrice).toBe(300000);

    // Deleting event with existing bookings must return 409 EVENT_HAS_BOOKINGS
    const deleteRes = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(409);
    expect(deleteRes.body.error.code).toBe('EVENT_HAS_BOOKINGS');
  });

  it('rolls back seat decrement inside PostgreSQL transaction when booking persistence fails', async () => {
    const { eventRepo, bookingRepo, txManager, clock } = buildAppForPool(pool);
    const createdUser = await new PgUserRepository(pool).create({
      name: 'Rollback User',
      email: 'rollback@example.com',
      passwordHash: 'hash',
      role: 'user',
    });
    const createdEvent = await eventRepo.create({
      code: 'RB-001',
      name: 'Rollback Concert',
      venue: 'Auditorium',
      category: 'theatre',
      startsAt: new Date('2099-12-20T18:00:00.000Z'),
      ticketPrice: 75000,
      seatsAvailable: 10,
    });

    const failingBookingRepo = Object.create(bookingRepo) as PgBookingRepository;
    failingBookingRepo.create = async () => {
      throw new Error('Simulated persistence failure');
    };

    const failingService = new BookingService(
      eventRepo,
      failingBookingRepo,
      txManager,
      clock
    );

    await expect(
      failingService.bookTickets(createdUser.id, createdEvent.id, 4)
    ).rejects.toThrow('Simulated persistence failure');

    const persistedEvent = await eventRepo.findById(createdEvent.id);
    expect(persistedEvent?.seatsAvailable).toBe(10);
  });

  it('prevents overselling seats across 10 parallel booking requests on competing pool connections for 5 available seats', async () => {
    const competingPools: Pool[] = [];

    try {
      const { app: adminApp, userRepo } = buildAppForPool(pool);
      await seedAdminUser(userRepo, new BcryptPasswordHasher(4), 'admin@test.local', 'AdminPass123!');

      const adminLogin = await request(adminApp).post('/api/auth/login').send({
        email: 'admin@test.local',
        password: 'AdminPass123!',
      });
      const adminToken = adminLogin.body.token as string;

      const eventRes = await request(adminApp)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: 'RACE-005',
          name: 'High Demand Keynote',
          venue: 'Main Hall',
          category: 'conference',
          startsAt: '2099-12-25T10:00:00.000Z',
          ticketPrice: 100000,
          seatsAvailable: 5,
        });
      const eventId = eventRes.body.id as string;

      const tokens: string[] = [];
      for (let i = 0; i < 10; i++) {
        const reg = await request(adminApp).post('/api/auth/register').send({
          name: `User ${i}`,
          email: `racer${i}@example.com`,
          password: 'Password123!',
        });
        tokens.push(reg.body.token as string);
      }

      const parallelRequests = tokens.map((token) => {
        const dedicatedPool = createPool(testDbUrl, 2);
        competingPools.push(dedicatedPool);
        const { app: isolatedApp } = buildAppForPool(dedicatedPool);

        return request(isolatedApp)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 1 });
      });

      const responses = await Promise.all(parallelRequests);
      const successes = responses.filter((r) => r.status === 201);
      const rejected = responses.filter(
        (r) => r.status === 400 && r.body?.error?.code === 'INSUFFICIENT_SEATS'
      );

      expect(successes).toHaveLength(5);
      expect(rejected).toHaveLength(5);

      const finalEvent = await pool.query<{ seats_available: number }>(
        'SELECT seats_available FROM events WHERE id = $1',
        [eventId]
      );
      expect(Number(finalEvent.rows[0].seats_available)).toBe(0);

      const bookingsCount = await pool.query<{ total: string }>(
        "SELECT COUNT(*) AS total FROM bookings WHERE event_id = $1 AND status = 'confirmed'",
        [eventId]
      );
      expect(Number(bookingsCount.rows[0].total)).toBe(5);
    } finally {
      await Promise.all(competingPools.map((p) => p.end()));
    }
  });

  it('restores seats exactly once under concurrent cancellation attempts across competing connections', async () => {
    const competingPools: Pool[] = [];

    try {
      const { app: setupApp, userRepo } = buildAppForPool(pool);
      await seedAdminUser(userRepo, new BcryptPasswordHasher(4), 'admin@test.local', 'AdminPass123!');

      const adminLogin = await request(setupApp).post('/api/auth/login').send({
        email: 'admin@test.local',
        password: 'AdminPass123!',
      });
      const adminToken = adminLogin.body.token as string;

      const eventRes = await request(setupApp)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: 'CANCEL-RACE',
          name: 'Symphony Night',
          venue: 'Concert Hall',
          category: 'concert',
          startsAt: '2099-12-25T19:00:00.000Z',
          ticketPrice: 90000,
          seatsAvailable: 10,
        });
      const eventId = eventRes.body.id as string;

      const userReg = await request(setupApp).post('/api/auth/register').send({
        name: 'Canceller',
        email: 'canceller@example.com',
        password: 'Password123!',
      });
      const userToken = userReg.body.token as string;

      const bookRes = await request(setupApp)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });
      expect(bookRes.status).toBe(201);
      const bookingId = bookRes.body.id as string;

      const cancelAttempts = Array.from({ length: 5 }).map(() => {
        const dedicatedPool = createPool(testDbUrl, 2);
        competingPools.push(dedicatedPool);
        const { app: isolatedApp } = buildAppForPool(dedicatedPool);

        return request(isolatedApp)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${userToken}`);
      });

      const cancelResponses = await Promise.all(cancelAttempts);
      const succeeded = cancelResponses.filter((r) => r.status === 200);
      const alreadyCancelled = cancelResponses.filter(
        (r) => r.status === 409 && r.body?.error?.code === 'BOOKING_ALREADY_CANCELLED'
      );

      expect(succeeded).toHaveLength(1);
      expect(alreadyCancelled).toHaveLength(4);

      const finalEvent = await pool.query<{ seats_available: number }>(
        'SELECT seats_available FROM events WHERE id = $1',
        [eventId]
      );
      expect(Number(finalEvent.rows[0].seats_available)).toBe(10);
    } finally {
      await Promise.all(competingPools.map((p) => p.end()));
    }
  });
});
