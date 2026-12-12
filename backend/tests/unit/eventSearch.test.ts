import request from 'supertest';
import { createApp } from '../../src/app';
import { AuthService } from '../../src/services/authService';
import { EventService } from '../../src/services/eventService';
import { JwtTokenService } from '../../src/utils/jwtTokenService';
import { BcryptPasswordHasher } from '../../src/utils/passwordHasher';
import {
  FakeBookingRepository,
  FakeClock,
  FakeEventRepository,
  FakeUserRepository,
} from '../fakes/fakeRepositories';

describe('Event Listing and Search', () => {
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
    const app = createApp({ authService, eventService });

    const userToken = tokenService.sign({
      userId: 'u1',
      email: 'user@example.com',
      role: 'user',
    });

    await eventRepo.create({
      code: 'PAST-1',
      name: 'Past Show',
      venue: 'Old Hall',
      category: 'theatre',
      startsAt: new Date('2026-12-11T10:00:00.000Z'),
      ticketPrice: 50000,
      seatsAvailable: 20,
    });
    await eventRepo.create({
      code: 'NOW-1',
      name: 'Exact Start Show',
      venue: 'Main Hall',
      category: 'theatre',
      startsAt: new Date('2026-12-12T10:00:00.000Z'),
      ticketPrice: 50000,
      seatsAvailable: 20,
    });
    await eventRepo.create({
      code: 'UP-LATE',
      name: 'Rock Finale',
      venue: 'Mumbai Dome',
      category: 'concert',
      startsAt: new Date('2026-12-28T20:00:00.000Z'),
      ticketPrice: 120000,
      seatsAvailable: 100,
    });
    await eventRepo.create({
      code: 'UP-EARLY',
      name: 'Indie Rock Night',
      venue: 'Mumbai Club',
      category: 'concert',
      startsAt: new Date('2026-12-18T19:00:00.000Z'),
      ticketPrice: 80000,
      seatsAvailable: 50,
    });
    await eventRepo.create({
      code: 'CONF-1',
      name: 'TS Conf',
      venue: 'Bengaluru Hub',
      category: 'conference',
      startsAt: new Date('2026-12-20T09:00:00.000Z'),
      ticketPrice: 150000,
      seatsAvailable: 80,
    });

    return { app, userToken, eventService };
  }

  it('GET /api/events requires auth and returns only upcoming events sorted ascending', async () => {
    const { app, userToken } = await buildSut();

    const unauth = await request(app).get('/api/events');
    expect(unauth.status).toBe(401);

    const res = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.map((e: { code: string }) => e.code)).toEqual([
      'UP-EARLY',
      'CONF-1',
      'UP-LATE',
    ]);
  });

  it('GET /api/events/search filters upcoming events with combined criteria', async () => {
    const { app, userToken } = await buildSut();

    const res = await request(app)
      .get('/api/events/search')
      .query({
        q: 'rock',
        venue: 'mumbai',
        category: 'concert',
        from: '2026-12-15T00:00:00.000Z',
        to: '2026-12-30T00:00:00.000Z',
        minPrice: '70000',
        maxPrice: '100000',
      })
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.map((e: { code: string }) => e.code)).toEqual(['UP-EARLY']);

    const pastRange = await request(app)
      .get('/api/events/search')
      .query({
        from: '2026-12-01T00:00:00.000Z',
        to: '2026-12-11T23:59:59.000Z',
      })
      .set('Authorization', `Bearer ${userToken}`);

    expect(pastRange.status).toBe(200);
    expect(pastRange.body).toEqual([]);
  });

  it('GET /api/events/search rejects invalid date ranges, price ranges, and filter values', async () => {
    const { app, userToken } = await buildSut();

    const badDateRange = await request(app)
      .get('/api/events/search')
      .query({
        from: '2026-12-30T00:00:00.000Z',
        to: '2026-12-15T00:00:00.000Z',
      })
      .set('Authorization', `Bearer ${userToken}`);
    expect(badDateRange.status).toBe(400);

    const badPriceRange = await request(app)
      .get('/api/events/search')
      .query({
        minPrice: '200000',
        maxPrice: '100000',
      })
      .set('Authorization', `Bearer ${userToken}`);
    expect(badPriceRange.status).toBe(400);

    const negativePrice = await request(app)
      .get('/api/events/search')
      .query({ minPrice: '-10' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(negativePrice.status).toBe(400);

    const badCategory = await request(app)
      .get('/api/events/search')
      .query({ category: 'opera' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(badCategory.status).toBe(400);
  });
});
