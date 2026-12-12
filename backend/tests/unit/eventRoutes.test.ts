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

describe('Event CRUD & Admin Routes', () => {
  const jwtSecret = 'test-secret-key-that-is-at-least-32-characters-long';

  function buildSut() {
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
    const app = createApp({ authService, eventService });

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

    return { app, adminToken, userToken, bookingRepo };
  }

  const validPayload = {
    code: 'MUM-CON-1',
    name: 'Indie Music Night',
    venue: 'NSCI Dome Mumbai',
    category: 'concert',
    startsAt: '2026-12-25T19:00:00.000Z',
    ticketPrice: 125000,
    seatsAvailable: 150,
  };

  it('rejects unauthenticated and non-admin requests on every admin event endpoint', async () => {
    const { app, userToken } = buildSut();
    const fakeId = '11111111-1111-4111-8111-111111111111';

    expect((await request(app).post('/api/events').send(validPayload)).status).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${userToken}`)
          .send(validPayload)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .put(`/api/events/${fakeId}`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ name: 'New' })
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .delete(`/api/events/${fakeId}`)
          .set('Authorization', `Bearer ${userToken}`)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .get('/api/admin/events')
          .set('Authorization', `Bearer ${userToken}`)
      ).status
    ).toBe(403);
  });

  it('allows admin to create, validate fields, and enforces unique event codes', async () => {
    const { app, adminToken } = buildSut();

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validPayload);

    expect(created.status).toBe(201);
    expect(created.body.code).toBe('MUM-CON-1');
    expect(created.body.ticketPrice).toBe(125000);

    const duplicate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validPayload);

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('EVENT_CODE_TAKEN');

    const invalid = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ...validPayload,
        code: 'BAD-1',
        category: 'festival',
        ticketPrice: -100,
      });

    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('allows partial update, rejects empty update body, invalid UUID, and unknown event', async () => {
    const { app, adminToken } = buildSut();

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validPayload);
    const id = created.body.id;

    const emptyUpdate = await request(app)
      .put(`/api/events/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(emptyUpdate.status).toBe(400);

    const invalidUuid = await request(app)
      .put('/api/events/not-a-uuid')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Updated' });
    expect(invalidUuid.status).toBe(400);

    const partial = await request(app)
      .put(`/api/events/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'MUM-CON-1', ticketPrice: 150000 });
    expect(partial.status).toBe(200);
    expect(partial.body.ticketPrice).toBe(150000);

    const missing = await request(app)
      .put('/api/events/11111111-1111-4111-8111-111111111111')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Ghost' });
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('allows admin to delete event without bookings, rejects delete with bookings, and lists all events', async () => {
    const { app, adminToken, bookingRepo } = buildSut();

    const first = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validPayload);

    const second = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ...validPayload,
        code: 'PAST-EVT',
        startsAt: '2026-12-01T10:00:00.000Z',
      });

    await bookingRepo.create({
      userId: 'u1',
      eventId: second.body.id,
      tickets: 1,
      totalPrice: 125000,
      bookedAt: new Date('2026-12-12T10:00:00.000Z'),
    });

    const adminList = await request(app)
      .get('/api/admin/events')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body).toHaveLength(2);

    const delOk = await request(app)
      .delete(`/api/events/${first.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delOk.status).toBe(204);

    const delBlocked = await request(app)
      .delete(`/api/events/${second.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delBlocked.status).toBe(409);
    expect(delBlocked.body.error.code).toBe('EVENT_HAS_BOOKINGS');
  });
});
