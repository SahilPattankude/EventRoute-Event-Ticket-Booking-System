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

class FakeTransactionManager implements ITransactionManager {
  private readonly executor = {} as QueryExecutor;
  async runInTransaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
    return fn(this.executor);
  }
}

describe('Booking Validation & Error Precedence', () => {
  const jwtSecret = 'test-secret-key-that-is-at-least-32-characters-long';
  const now = new Date('2026-12-12T10:00:00.000Z');

  async function buildSut() {
    const clock = new FakeClock(now);
    const userRepo = new FakeUserRepository();
    const eventRepo = new FakeEventRepository();
    const bookingRepo = new FakeBookingRepository(eventRepo);
    const txManager = new FakeTransactionManager();
    const tokenService = new JwtTokenService(jwtSecret, '1h');
    const authService = new AuthService(
      userRepo,
      new BcryptPasswordHasher(4),
      tokenService,
      clock
    );
    const eventService = new EventService(eventRepo, bookingRepo, clock);
    const bookingService = new BookingService(eventRepo, bookingRepo, txManager, clock);
    const app = createApp({ authService, eventService, bookingService });

    const userToken = tokenService.sign({
      userId: '11111111-1111-4111-8111-111111111111',
      email: 'user@example.com',
      role: 'user',
    });

    const upcoming = await eventRepo.create({
      code: 'UP-1',
      name: 'Upcoming Event',
      venue: 'Arena',
      category: 'concert',
      startsAt: new Date('2026-12-20T18:00:00.000Z'),
      ticketPrice: 50000,
      seatsAvailable: 5,
    });
    const past = await eventRepo.create({
      code: 'PAST-1',
      name: 'Past Event',
      venue: 'Arena',
      category: 'concert',
      startsAt: new Date('2026-12-11T18:00:00.000Z'),
      ticketPrice: 50000,
      seatsAvailable: 5,
    });
    const exactNow = await eventRepo.create({
      code: 'NOW-1',
      name: 'Starting Now Event',
      venue: 'Arena',
      category: 'concert',
      startsAt: new Date(now.getTime()),
      ticketPrice: 50000,
      seatsAvailable: 5,
    });

    return { app, userToken, eventRepo, bookingRepo, upcoming, past, exactNow };
  }

  it('enforces book error precedence: 404 EVENT_NOT_FOUND -> 400 EVENT_ALREADY_STARTED -> 400 invalid ticket count -> 400 INSUFFICIENT_SEATS', async () => {
    const { app, userToken, upcoming, past, exactNow } = await buildSut();
    const missingId = '99999999-9999-4999-8999-999999999999';

    // 1. Unknown event wins even when tickets payload is invalid
    const notFound = await request(app)
      .post(`/api/events/${missingId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 0 });
    expect(notFound.status).toBe(404);
    expect(notFound.body.error.code).toBe('EVENT_NOT_FOUND');

    // 2. Already-started event wins over invalid ticket count (past and exact boundary)
    const pastRes = await request(app)
      .post(`/api/events/${past.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: -5 });
    expect(pastRes.status).toBe(400);
    expect(pastRes.body.error.code).toBe('EVENT_ALREADY_STARTED');

    const boundaryRes = await request(app)
      .post(`/api/events/${exactNow.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(boundaryRes.status).toBe(400);
    expect(boundaryRes.body.error.code).toBe('EVENT_ALREADY_STARTED');

    // 3. Invalid ticket count on upcoming event
    for (const badTickets of [0, -2, 1.5, '2', null]) {
      const badRes = await request(app)
        .post(`/api/events/${upcoming.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: badTickets });
      expect(badRes.status).toBe(400);
      expect(badRes.body.error.code).toBe('INVALID_TICKET_COUNT');
    }

    // 4. Exceeding available seats returns INSUFFICIENT_SEATS
    const tooMany = await request(app)
      .post(`/api/events/${upcoming.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 6 });
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error.code).toBe('INSUFFICIENT_SEATS');
  });

  it('leaves seats_available unchanged and creates no booking after invalid attempts', async () => {
    const { app, userToken, eventRepo, bookingRepo, upcoming } = await buildSut();

    await request(app)
      .post(`/api/events/${upcoming.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 0 });
    await request(app)
      .post(`/api/events/${upcoming.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 10 });

    const refreshed = await eventRepo.findById(upcoming.id);
    expect(refreshed?.seatsAvailable).toBe(5);
    expect(
      await bookingRepo.hasBookingsForEvent(upcoming.id)
    ).toBe(false);
  });
});
