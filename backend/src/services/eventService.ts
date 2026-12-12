import {
  CreateEventInput,
  IBookingRepository,
  IEventRepository,
} from '../interfaces/repositories';
import { Clock, Event, EventCategory } from '../types/domain';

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

  async createEvent(_input: CreateEventInput): Promise<Event> {
    void this.eventRepo;
    void this.bookingRepo;
    void this.clock;
    throw new Error('Not implemented');
  }

  async updateEvent(_id: string, _input: UpdateEventRequest): Promise<Event> {
    throw new Error('Not implemented');
  }

  async deleteEvent(_id: string): Promise<void> {
    throw new Error('Not implemented');
  }

  async listAllEvents(): Promise<Event[]> {
    throw new Error('Not implemented');
  }
}
