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

describe('Booking Cancellation (POST /api/bookings/:id/cancel)', () => {
  const jwtSecret = 'test-secret-key-that-is-at-least-32-characters-long';
  const now = new Date('2026-12-12T10:00:00.000Z');

  async function buildSut() {
    const clock = new FakeClock(now);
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

    const ownerId = '11111111-1111-4111-8111-111111111111';
    const otherId = '22222222-2222-4222-8222-222222222222';
    const ownerToken = tokenService.sign({ userId: ownerId, email: 'owner@example.com', role: 'user' });
    const otherToken = tokenService.sign({ userId: otherId, email: 'other@example.com', role: 'user' });

    const upcomingEvent = await eventRepo.create({
      code: 'EVT-UP',
      name: 'Upcoming Show',
      venue: 'Hall',
      category: 'theatre',
      startsAt: new Date('2026-12-20T18:00:00.000Z'),
      ticketPrice: 50000,
      seatsAvailable: 10,
    });

    const booking = await bookingService.bookTickets(ownerId, upcomingEvent.id, 3);

    return {
      app,
      clock,
      ownerId,
      otherId,
      ownerToken,
      otherToken,
      upcomingEvent,
      booking,
      eventRepo,
      bookingRepo,
      bookingService,
    };
  }

  it('enforces precedence: 401 -> 404 BOOKING_NOT_FOUND -> 403 FORBIDDEN -> 409 BOOKING_ALREADY_CANCELLED -> 400 EVENT_ALREADY_STARTED', async () => {
    const { app, clock, ownerToken, otherToken, booking, upcomingEvent, eventRepo } =
      await buildSut();
    const missingId = '99999999-9999-4999-8999-999999999999';

    expect((await request(app).post(`/api/bookings/${booking.id}/cancel`)).status).toBe(401);

    const notFound = await request(app)
      .post(`/api/bookings/${missingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(notFound.status).toBe(404);
    expect(notFound.body.error.code).toBe('BOOKING_NOT_FOUND');

    // Move clock past start time and verify non-owner still receives 403 before 400
    clock.setNow(new Date('2026-12-20T18:00:00.000Z'));
    const nonOwner = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(nonOwner.status).toBe(403);
    expect(nonOwner.body.error.code).toBe('FORBIDDEN');

    // Exact boundary / past event returns 400 EVENT_ALREADY_STARTED for owner
    const started = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(started.status).toBe(400);
    expect(started.body.error.code).toBe('EVENT_ALREADY_STARTED');

    // Restore clock before event start, cancel once, then verify 409 wins even after start
    clock.setNow(now);
    const cancelled = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe('cancelled');
    expect(cancelled.body.cancelledAt).toBeTruthy();

    clock.setNow(new Date('2026-12-21T00:00:00.000Z'));
    const doubleCancel = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(doubleCancel.status).toBe(409);
    expect(doubleCancel.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');

    const refreshedEvent = await eventRepo.findById(upcomingEvent.id);
    expect(refreshedEvent?.seatsAvailable).toBe(10);
  });

  it('restores seats once, keeps cancelled booking in history, and does not restore seats twice', async () => {
    const { app, ownerToken, booking, upcomingEvent, eventRepo } = await buildSut();

    expect((await eventRepo.findById(upcomingEvent.id))?.seatsAvailable).toBe(7);

    const firstCancel = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(firstCancel.status).toBe(200);
    expect((await eventRepo.findById(upcomingEvent.id))?.seatsAvailable).toBe(10);

    const secondCancel = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(secondCancel.status).toBe(409);
    expect((await eventRepo.findById(upcomingEvent.id))?.seatsAvailable).toBe(10);

    const history = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(history.status).toBe(200);
    expect(history.body).toHaveLength(1);
    expect(history.body[0].status).toBe('cancelled');
  });
});
