import { QueryExecutor } from './database';
import {
  Booking,
  BookingWithEvent,
  Event,
  EventCategory,
  EventSearchFilters,
  User,
  UserRole,
} from '../types/domain';

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export interface IUserRepository {
  create(input: CreateUserInput, executor?: QueryExecutor): Promise<User>;
  findByEmail(email: string, executor?: QueryExecutor): Promise<User | null>;
  findById(id: string, executor?: QueryExecutor): Promise<User | null>;
}

export interface CreateEventInput {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface UpdateEventInput {
  code?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  startsAt?: Date;
  ticketPrice?: number;
  seatsAvailable?: number;
  updatedAt: Date;
}

export interface IEventRepository {
  create(input: CreateEventInput, executor?: QueryExecutor): Promise<Event>;
  findById(id: string, executor?: QueryExecutor): Promise<Event | null>;
  findByIdForUpdate(id: string, executor: QueryExecutor): Promise<Event | null>;
  findByCode(code: string, executor?: QueryExecutor): Promise<Event | null>;
  findUpcoming(now: Date, executor?: QueryExecutor): Promise<Event[]>;
  searchUpcoming(
    now: Date,
    filters: EventSearchFilters,
    executor?: QueryExecutor
  ): Promise<Event[]>;
  findAll(executor?: QueryExecutor): Promise<Event[]>;
  update(
    id: string,
    input: UpdateEventInput,
    executor?: QueryExecutor
  ): Promise<Event | null>;
  delete(id: string, executor?: QueryExecutor): Promise<boolean>;
  addSeats(
    id: string,
    seats: number,
    updatedAt: Date,
    executor?: QueryExecutor
  ): Promise<Event | null>;
  decrementSeatsIfAvailable(
    id: string,
    tickets: number,
    updatedAt: Date,
    executor: QueryExecutor
  ): Promise<Event | null>;
  incrementSeats(
    id: string,
    seats: number,
    updatedAt: Date,
    executor: QueryExecutor
  ): Promise<Event | null>;
}

export interface CreateBookingInput {
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: Date;
}

export interface IBookingRepository {
  create(input: CreateBookingInput, executor: QueryExecutor): Promise<Booking>;
  findById(id: string, executor?: QueryExecutor): Promise<Booking | null>;
  findByIdForUpdate(id: string, executor: QueryExecutor): Promise<Booking | null>;
  findByUserIdWithEvent(
    userId: string,
    executor?: QueryExecutor
  ): Promise<BookingWithEvent[]>;
  hasBookingsForEvent(eventId: string, executor?: QueryExecutor): Promise<boolean>;
  cancelIfConfirmed(
    id: string,
    cancelledAt: Date,
    executor: QueryExecutor
  ): Promise<Booking | null>;
}
