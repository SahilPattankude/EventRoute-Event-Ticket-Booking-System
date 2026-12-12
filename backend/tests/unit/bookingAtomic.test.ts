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

class RollbackAwareTransactionManager implements ITransactionManager {
  private readonly executor = {} as QueryExecutor;
  public beganCount = 0;
  public committedCount = 0;
  public rolledBackCount = 0;

  constructor(private readonly onRollback?: () => void) {}

  async runInTransaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
    this.beganCount += 1;
    try {
      const result = await fn(this.executor);
      this.committedCount += 1;
      return result;
    } catch (error) {
      this.rolledBackCount += 1;
      this.onRollback?.();
      throw error;
    }
  }
}

describe('Atomic Booking & Transaction Rollback', () => {
  const jwtSecret = 'test-secret-key-that-is-at-least-32-characters-long';
  const now = new Date('2026-12-12T10:00:00.000Z');

  async function buildSut() {
    const clock = new FakeClock(now);
    const userRepo = new FakeUserRepository();
    const eventRepo = new FakeEventRepository();
    const bookingRepo = new FakeBookingRepository(eventRepo);
    const txManager = new RollbackAwareTransactionManager();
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

    const userId = '11111111-1111-4111-8111-111111111111';
    const userToken = tokenService.sign({
      userId,
      email: 'user@example.com',
      role: 'user',
    });

    const event = await eventRepo.create({
      code: 'CON-1',
      name: 'Live Symphony',
      venue: 'Music Academy',
      category: 'concert',
      startsAt: new Date('2026-12-25T19:00:00.000Z'),
      ticketPrice: 75000,
      seatsAvailable: 10,
    });

    return {
      app,
      userId,
      userToken,
      event,
      eventRepo,
      bookingRepo,
      eventService,
      bookingService,
      txManager,
    };
  }

  it('books tickets atomically, snapshots totalPrice, and decrements seatsAvailable', async () => {
    const { app, userId, userToken, event, eventRepo, eventService, txManager } =
      await buildSut();

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      userId,
      eventId: event.id,
      tickets: 3,
      totalPrice: 225000,
      status: 'confirmed',
      cancelledAt: null,
    });
    expect(txManager.beganCount).toBe(1);
    expect(txManager.committedCount).toBe(1);

    const updatedEvent = await eventRepo.findById(event.id);
    expect(updatedEvent?.seatsAvailable).toBe(7);

    // Update event ticketPrice later and verify historical booking preserves 225000
    await eventService.updateEvent(event.id, { ticketPrice: 90000 });
    expect(response.body.totalPrice).toBe(225000);
  });

  it('rolls back transaction when booking persistence fails', async () => {
    const clock = new FakeClock(now);
    const eventRepo = new FakeEventRepository();
    const bookingRepo = new FakeBookingRepository(eventRepo);

    const event = await eventRepo.create({
      code: 'CON-ROLLBACK',
      name: 'Rollback Concert',
      venue: 'Hall',
      category: 'concert',
      startsAt: new Date('2026-12-25T19:00:00.000Z'),
      ticketPrice: 50000,
      seatsAvailable: 5,
    });

    let snapshotSeats = 5;
    const txManager = new RollbackAwareTransactionManager(async () => {
      await eventRepo.update(event.id, {
        seatsAvailable: snapshotSeats,
        updatedAt: clock.now(),
      });
    });

    jest.spyOn(bookingRepo, 'create').mockRejectedValueOnce(new Error('DB write failure'));

    const service = new BookingService(eventRepo, bookingRepo, txManager, clock);
    snapshotSeats = 5;

    await expect(service.bookTickets('u1', event.id, 2)).rejects.toThrow(
      'DB write failure'
    );

    expect(txManager.rolledBackCount).toBe(1);
    expect(txManager.committedCount).toBe(0);
    const afterFailure = await eventRepo.findById(event.id);
    expect(afterFailure?.seatsAvailable).toBe(5);
  });
});
