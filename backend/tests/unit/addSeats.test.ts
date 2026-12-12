import request from 'supertest';
import { createApp } from '../../src/app';
import { ITransactionManager, QueryExecutor } from '../../src/interfaces/database';
import { AuthService } from '../../src/services/authService';
import { BookingService } from '../../src/services/bookingService';
import { EventService } from '../../src/services/eventService';
import { JwtTokenService } from '../../src/utils/jwtTokenService';
import { BcryptPasswordHasher } from '../../src/utils/passwordHasher';
import {
  FakeBookingRepository,
  FakeClock,
  FakeEventRepository,
  FakeUserRepository,
} from '../fakes/fakeRepositories';

class FakeTxManager implements ITransactionManager {
  async runInTransaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
    return fn({} as QueryExecutor);
  }
}

describe('Add Seats (Admin Only)', () => {
  const jwtSecret = 'test-secret-key-that-is-at-least-32-characters-long';

  async function buildSut() {
    const clock = new FakeClock(new Date('2026-12-12T10:00:00.000Z'));
    const userRepo = new FakeUserRepository();
    const eventRepo = new FakeEventRepository();
    const bookingRepo = new FakeBookingRepository(eventRepo);
    const tokenService = new JwtTokenService(jwtSecret, '1h');
    const authService = new AuthService(
      userRepo,
      new BcryptPasswordHasher(4),
      tokenService,
      clock
    );
    const eventService = new EventService(eventRepo, bookingRepo, clock);
    const bookingService = new BookingService(
      eventRepo,
      bookingRepo,
      new FakeTxManager(),
      clock
    );
    const app = createApp({ authService, eventService, bookingService });

    const adminToken = tokenService.sign({
      userId: 'a1',
      email: 'admin@example.com',
      role: 'admin',
    });
    const userToken = tokenService.sign({
      userId: 'u1',
      email: 'user@example.com',
      role: 'user',
    });

    const event = await eventRepo.create({
      code: 'EVT-SEATS',
      name: 'Big Show',
      venue: 'Stadium',
      category: 'sports',
      startsAt: new Date('2026-12-28T15:00:00.000Z'),
      ticketPrice: 40000,
      seatsAvailable: 25,
    });

    return { app, adminToken, userToken, event, eventRepo };
  }

  it('enforces precedence 401/403 -> 404 EVENT_NOT_FOUND -> 400 invalid seats', async () => {
    const { app, adminToken, userToken, event } = await buildSut();
    const missingId = '99999999-9999-4999-8999-999999999999';

    expect(
      (await request(app).post(`/api/events/${event.id}/add-seats`).send({ seats: 10 }))
        .status
    ).toBe(401);

    expect(
      (
        await request(app)
          .post(`/api/events/${missingId}/add-seats`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ seats: 0 })
      ).status
    ).toBe(403);

    const notFound = await request(app)
      .post(`/api/events/${missingId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 0 });
    expect(notFound.status).toBe(404);
    expect(notFound.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('adds seats atomically and rejects invalid seat counts without mutating availability', async () => {
    const { app, adminToken, event, eventRepo } = await buildSut();

    for (const invalidSeats of [0, -10, 2.5, '10', null]) {
      const bad = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: invalidSeats });
      expect(bad.status).toBe(400);
      expect(bad.body.error.code).toBe('INVALID_SEATS_COUNT');
    }

    const unchanged = await eventRepo.findById(event.id);
    expect(unchanged?.seatsAvailable).toBe(25);

    const ok = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });
    expect(ok.status).toBe(200);
    expect(ok.body.seatsAvailable).toBe(75);
  });
});
