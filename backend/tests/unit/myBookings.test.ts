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

describe('My Bookings (GET /api/bookings/me)', () => {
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

    const userA = '11111111-1111-4111-8111-111111111111';
    const userB = '22222222-2222-4222-8222-222222222222';
    const tokenA = tokenService.sign({ userId: userA, email: 'a@example.com', role: 'user' });
    const tokenB = tokenService.sign({ userId: userB, email: 'b@example.com', role: 'user' });

    const event1 = await eventRepo.create({
      code: 'EVT-1',
      name: 'First Concert',
      venue: 'Hall A',
      category: 'concert',
      startsAt: new Date('2026-12-20T18:00:00.000Z'),
      ticketPrice: 50000,
      seatsAvailable: 20,
    });
    const event2 = await eventRepo.create({
      code: 'EVT-2',
      name: 'Second Conf',
      venue: 'Hall B',
      category: 'conference',
      startsAt: new Date('2026-12-22T09:00:00.000Z'),
      ticketPrice: 80000,
      seatsAvailable: 20,
    });

    return {
      app,
      clock,
      userA,
      userB,
      tokenA,
      tokenB,
      event1,
      event2,
      bookingRepo,
      eventService,
      bookingService,
    };
  }

  it('requires authentication and isolates bookings per user sorted newest first with preserved price and status', async () => {
    const {
      app,
      clock,
      userA,
      userB,
      tokenA,
      tokenB,
      event1,
      event2,
      bookingRepo,
      eventService,
      bookingService,
    } = await buildSut();

    expect((await request(app).get('/api/bookings/me')).status).toBe(401);

    // User A older booking (confirmed, later price of event1 changes)
    clock.setNow(new Date('2026-12-12T10:00:00.000Z'));
    const olderBooking = await bookingService.bookTickets(userA, event1.id, 2);

    // Price changes after booking
    await eventService.updateEvent(event1.id, { ticketPrice: 99900 });

    // User B booking (must not leak to User A)
    clock.setNow(new Date('2026-12-12T10:30:00.000Z'));
    await bookingService.bookTickets(userB, event2.id, 1);

    // User A newer booking (cancelled)
    clock.setNow(new Date('2026-12-12T11:00:00.000Z'));
    const newerBooking = await bookingService.bookTickets(userA, event2.id, 1);
    await bookingRepo.cancelIfConfirmed(
      newerBooking.id,
      new Date('2026-12-12T11:05:00.000Z')
    );

    const resA = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(resA.status).toBe(200);
    expect(resA.body).toHaveLength(2);
    expect(resA.body[0].id).toBe(newerBooking.id);
    expect(resA.body[0].status).toBe('cancelled');
    expect(resA.body[0].event.code).toBe('EVT-2');

    expect(resA.body[1].id).toBe(olderBooking.id);
    expect(resA.body[1].status).toBe('confirmed');
    expect(resA.body[1].totalPrice).toBe(100000);
    expect(resA.body[1].event.code).toBe('EVT-1');

    const resB = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(resB.status).toBe(200);
    expect(resB.body).toHaveLength(1);
    expect(resB.body[0].userId).toBe(userB);
  });
});
