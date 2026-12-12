import {
  CreateEventInput,
  IBookingRepository,
  IEventRepository,
} from '../interfaces/repositories';
import { Clock, Event, EventCategory, EventSearchFilters } from '../types/domain';
import { AppError } from '../utils/errors';

export interface UpdateEventRequest {
  code?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  startsAt?: Date;
  ticketPrice?: number;
  seatsAvailable?: number;
}

/**
 * Manages event creation, updates, deletion, listing, and search.
 */
export class EventService {
  constructor(
    private readonly eventRepo: IEventRepository,
    private readonly bookingRepo: IBookingRepository,
    private readonly clock: Clock
  ) {}

  async createEvent(input: CreateEventInput): Promise<Event> {
    const existing = await this.eventRepo.findByCode(input.code);
    if (existing) {
      throw new AppError(409, 'EVENT_CODE_TAKEN', 'Event code already exists');
    }
    return this.eventRepo.create(input);
  }

  async updateEvent(id: string, input: UpdateEventRequest): Promise<Event> {
    const existing = await this.eventRepo.findById(id);
    if (!existing) {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
    }

    if (input.code !== undefined) {
      const withCode = await this.eventRepo.findByCode(input.code);
      if (withCode && withCode.id !== id) {
        throw new AppError(409, 'EVENT_CODE_TAKEN', 'Event code already exists');
      }
    }

    const updated = await this.eventRepo.update(id, {
      ...input,
      updatedAt: this.clock.now(),
    });
    if (!updated) {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
    }
    return updated;
  }

  async deleteEvent(id: string): Promise<void> {
    const existing = await this.eventRepo.findById(id);
    if (!existing) {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
    }

    const hasBookings = await this.bookingRepo.hasBookingsForEvent(id);
    if (hasBookings) {
      throw new AppError(
        409,
        'EVENT_HAS_BOOKINGS',
        'Cannot delete an event that has existing bookings'
      );
    }

    const deleted = await this.eventRepo.delete(id);
    if (!deleted) {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
    }
  }

  async listAllEvents(): Promise<Event[]> {
    return this.eventRepo.findAll();
  }

  async listUpcomingEvents(): Promise<Event[]> {
    return this.eventRepo.findUpcoming(this.clock.now());
  }

  async searchUpcomingEvents(filters: EventSearchFilters): Promise<Event[]> {
    return this.eventRepo.searchUpcoming(this.clock.now(), filters);
  }
}
