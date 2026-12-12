import { EventService } from '../../src/services/eventService';
import {
  FakeBookingRepository,
  FakeClock,
  FakeEventRepository,
} from '../fakes/fakeRepositories';

describe('EventService CRUD & Unique Code', () => {
  function createSut() {
    const eventRepo = new FakeEventRepository();
    const bookingRepo = new FakeBookingRepository(eventRepo);
    const clock = new FakeClock(new Date('2026-12-12T10:00:00.000Z'));
    const service = new EventService(eventRepo, bookingRepo, clock);
    return { eventRepo, bookingRepo, clock, service };
  }

  const baseEvent = {
    code: 'CONF-2026',
    name: 'Tech Summit',
    venue: 'Bengaluru Convention Center',
    category: 'conference' as const,
    startsAt: new Date('2026-12-20T09:00:00.000Z'),
    ticketPrice: 150000,
    seatsAvailable: 200,
  };

  it('creates an event and rejects duplicate event codes with 409 EVENT_CODE_TAKEN', async () => {
    const { service } = createSut();

    const created = await service.createEvent(baseEvent);
    expect(created.code).toBe('CONF-2026');
    expect(created.ticketPrice).toBe(150000);

    await expect(service.createEvent(baseEvent)).rejects.toMatchObject({
      statusCode: 409,
      code: 'EVENT_CODE_TAKEN',
    });
  });

  it('supports partial updates, allows retaining own code, and rejects colliding code', async () => {
    const { service } = createSut();
    const first = await service.createEvent(baseEvent);
    await service.createEvent({
      ...baseEvent,
      code: 'CONCERT-2026',
      name: 'Live Band',
      category: 'concert',
    });

    const updatedSameCode = await service.updateEvent(first.id, {
      code: 'CONF-2026',
      ticketPrice: 200000,
    });
    expect(updatedSameCode.ticketPrice).toBe(200000);
    expect(updatedSameCode.name).toBe('Tech Summit');

    await expect(
      service.updateEvent(first.id, { code: 'CONCERT-2026' })
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'EVENT_CODE_TAKEN',
    });

    await expect(
      service.updateEvent('00000000-0000-0000-0000-000000000000', { name: 'Missing' })
    ).rejects.toMatchObject({
      statusCode: 404,
      code: 'EVENT_NOT_FOUND',
    });
  });

  it('deletes event without bookings, rejects missing event, and rejects event with bookings', async () => {
    const { service, bookingRepo } = createSut();
    const deletable = await service.createEvent(baseEvent);
    const booked = await service.createEvent({
      ...baseEvent,
      code: 'BOOKED-1',
    });

    await bookingRepo.create({
      userId: 'u1',
      eventId: booked.id,
      tickets: 2,
      totalPrice: 300000,
      bookedAt: new Date('2026-12-12T10:00:00.000Z'),
    });

    await service.deleteEvent(deletable.id);
    await expect(service.deleteEvent(deletable.id)).rejects.toMatchObject({
      statusCode: 404,
      code: 'EVENT_NOT_FOUND',
    });

    await expect(service.deleteEvent(booked.id)).rejects.toMatchObject({
      statusCode: 409,
      code: 'EVENT_HAS_BOOKINGS',
    });
  });

  it('lists all events including past events for admin management', async () => {
    const { service } = createSut();
    await service.createEvent({
      ...baseEvent,
      code: 'PAST-1',
      startsAt: new Date('2026-12-01T10:00:00.000Z'),
    });
    await service.createEvent(baseEvent);

    const all = await service.listAllEvents();
    expect(all).toHaveLength(2);
  });
});
