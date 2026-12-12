import crypto from 'node:crypto';
import {
  CreateBookingInput,
  CreateEventInput,
  CreateUserInput,
  IBookingRepository,
  IEventRepository,
  IUserRepository,
  UpdateEventInput,
} from '../../src/interfaces/repositories';
import {
  Booking,
  BookingWithEvent,
  Clock,
  Event,
  EventSearchFilters,
  User,
} from '../../src/types/domain';
import { AppError } from '../../src/utils/errors';
import { normalizeEmail } from '../../src/utils/pgHelpers';

export class FakeClock implements Clock {
  private current: Date;

  constructor(initial: Date = new Date('2026-12-12T10:00:00.000Z')) {
    this.current = new Date(initial.getTime());
  }

  now(): Date {
    return new Date(this.current.getTime());
  }

  setNow(date: Date): void {
    this.current = new Date(date.getTime());
  }
}

export class FakeUserRepository implements IUserRepository {
  private readonly users: User[] = [];

  async create(input: CreateUserInput): Promise<User> {
    const email = normalizeEmail(input.email);
    if (this.users.some((u) => u.email === email)) {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    }

    const user: User = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      email,
      passwordHash: input.passwordHash,
      role: input.role,
      createdAt: new Date(),
    };
    this.users.push(user);
    return { ...user };
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = normalizeEmail(email);
    const found = this.users.find((u) => u.email === normalized);
    return found ? { ...found } : null;
  }

  async findById(id: string): Promise<User | null> {
    const found = this.users.find((u) => u.id === id);
    return found ? { ...found } : null;
  }

  seed(user: User): void {
    this.users.push({ ...user, email: normalizeEmail(user.email) });
  }
}

export class FakeEventRepository implements IEventRepository {
  private readonly events: Event[] = [];

  async create(input: CreateEventInput): Promise<Event> {
    const code = input.code.trim();
    if (this.events.some((e) => e.code === code)) {
      throw new AppError(409, 'EVENT_CODE_TAKEN', 'Event code already exists');
    }
    const now = new Date();
    const event: Event = {
      id: crypto.randomUUID(),
      code,
      name: input.name.trim(),
      venue: input.venue.trim(),
      category: input.category,
      startsAt: new Date(input.startsAt.getTime()),
      ticketPrice: input.ticketPrice,
      seatsAvailable: input.seatsAvailable,
      createdAt: now,
      updatedAt: now,
    };
    this.events.push(event);
    return { ...event };
  }

  async findById(id: string): Promise<Event | null> {
    const found = this.events.find((e) => e.id === id);
    return found ? { ...found } : null;
  }

  async findByIdForUpdate(id: string): Promise<Event | null> {
    return this.findById(id);
  }

  async findByCode(code: string): Promise<Event | null> {
    const found = this.events.find((e) => e.code === code.trim());
    return found ? { ...found } : null;
  }

  async findUpcoming(now: Date): Promise<Event[]> {
    return this.events
      .filter((e) => e.startsAt.getTime() > now.getTime())
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
      .map((e) => ({ ...e }));
  }

  async searchUpcoming(now: Date, filters: EventSearchFilters): Promise<Event[]> {
    return this.events
      .filter((e) => {
        if (e.startsAt.getTime() <= now.getTime()) return false;
        if (
          filters.q &&
          !e.name.toLowerCase().includes(filters.q.trim().toLowerCase())
        ) {
          return false;
        }
        if (
          filters.venue &&
          !e.venue.toLowerCase().includes(filters.venue.trim().toLowerCase())
        ) {
          return false;
        }
        if (filters.category && e.category !== filters.category) return false;
        if (filters.from && e.startsAt.getTime() < filters.from.getTime()) return false;
        if (filters.to && e.startsAt.getTime() > filters.to.getTime()) return false;
        if (filters.minPrice !== undefined && e.ticketPrice < filters.minPrice) {
          return false;
        }
        if (filters.maxPrice !== undefined && e.ticketPrice > filters.maxPrice) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
      .map((e) => ({ ...e }));
  }

  async findAll(): Promise<Event[]> {
    return [...this.events]
      .sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime())
      .map((e) => ({ ...e }));
  }

  async update(id: string, input: UpdateEventInput): Promise<Event | null> {
    const index = this.events.findIndex((e) => e.id === id);
    if (index === -1) return null;

    const current = this.events[index];
    const nextCode = input.code !== undefined ? input.code.trim() : current.code;
    if (this.events.some((e) => e.id !== id && e.code === nextCode)) {
      throw new AppError(409, 'EVENT_CODE_TAKEN', 'Event code already exists');
    }

    const updated: Event = {
      ...current,
      code: nextCode,
      name: input.name !== undefined ? input.name.trim() : current.name,
      venue: input.venue !== undefined ? input.venue.trim() : current.venue,
      category: input.category ?? current.category,
      startsAt: input.startsAt ? new Date(input.startsAt.getTime()) : current.startsAt,
      ticketPrice: input.ticketPrice ?? current.ticketPrice,
      seatsAvailable: input.seatsAvailable ?? current.seatsAvailable,
      updatedAt: input.updatedAt,
    };
    this.events[index] = updated;
    return { ...updated };
  }

  async delete(id: string): Promise<boolean> {
    const index = this.events.findIndex((e) => e.id === id);
    if (index === -1) return false;
    this.events.splice(index, 1);
    return true;
  }

  async addSeats(id: string, seats: number, updatedAt: Date): Promise<Event | null> {
    return this.incrementSeats(id, seats, updatedAt);
  }

  async decrementSeatsIfAvailable(
    id: string,
    tickets: number,
    updatedAt: Date
  ): Promise<Event | null> {
    const index = this.events.findIndex((e) => e.id === id);
    if (index === -1) return null;
    if (this.events[index].seatsAvailable < tickets) return null;

    const updated = {
      ...this.events[index],
      seatsAvailable: this.events[index].seatsAvailable - tickets,
      updatedAt,
    };
    this.events[index] = updated;
    return { ...updated };
  }

  async incrementSeats(
    id: string,
    seats: number,
    updatedAt: Date
  ): Promise<Event | null> {
    const index = this.events.findIndex((e) => e.id === id);
    if (index === -1) return null;

    const updated = {
      ...this.events[index],
      seatsAvailable: this.events[index].seatsAvailable + seats,
      updatedAt,
    };
    this.events[index] = updated;
    return { ...updated };
  }
}

export class FakeBookingRepository implements IBookingRepository {
  private readonly bookings: Booking[] = [];

  constructor(private readonly eventRepo: IEventRepository) {}

  async create(input: CreateBookingInput): Promise<Booking> {
    const booking: Booking = {
      id: crypto.randomUUID(),
      userId: input.userId,
      eventId: input.eventId,
      tickets: input.tickets,
      totalPrice: input.totalPrice,
      bookedAt: new Date(input.bookedAt.getTime()),
      status: 'confirmed',
      cancelledAt: null,
    };
    this.bookings.push(booking);
    return { ...booking };
  }

  async findById(id: string): Promise<Booking | null> {
    const found = this.bookings.find((b) => b.id === id);
    return found ? { ...found } : null;
  }

  async findByIdForUpdate(id: string): Promise<Booking | null> {
    return this.findById(id);
  }

  async findByUserIdWithEvent(userId: string): Promise<BookingWithEvent[]> {
    const userBookings = this.bookings
      .filter((b) => b.userId === userId)
      .sort((a, b) => b.bookedAt.getTime() - a.bookedAt.getTime());

    const results: BookingWithEvent[] = [];
    for (const booking of userBookings) {
      const event = await this.eventRepo.findById(booking.eventId);
      if (!event) continue;
      results.push({
        ...booking,
        event: {
          id: event.id,
          code: event.code,
          name: event.name,
          venue: event.venue,
          category: event.category,
          startsAt: event.startsAt,
          ticketPrice: event.ticketPrice,
        },
      });
    }
    return results;
  }

  async hasBookingsForEvent(eventId: string): Promise<boolean> {
    return this.bookings.some((b) => b.eventId === eventId);
  }

  async cancelIfConfirmed(id: string, cancelledAt: Date): Promise<Booking | null> {
    const index = this.bookings.findIndex((b) => b.id === id);
    if (index === -1 || this.bookings[index].status !== 'confirmed') {
      return null;
    }
    const updated: Booking = {
      ...this.bookings[index],
      status: 'cancelled',
      cancelledAt,
    };
    this.bookings[index] = updated;
    return { ...updated };
  }

  seed(booking: Booking): void {
    this.bookings.push({ ...booking });
  }
}
