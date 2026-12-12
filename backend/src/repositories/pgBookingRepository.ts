import { QueryExecutor } from '../interfaces/database';
import { CreateBookingInput, IBookingRepository } from '../interfaces/repositories';
import { Booking, BookingWithEvent } from '../types/domain';

/**
 * PostgreSQL-backed booking repository.
 */
export class PgBookingRepository implements IBookingRepository {
  constructor(private readonly defaultExecutor: QueryExecutor) {}

  async create(_input: CreateBookingInput, _executor: QueryExecutor): Promise<Booking> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async findById(_id: string, _executor?: QueryExecutor): Promise<Booking | null> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async findByIdForUpdate(_id: string, _executor: QueryExecutor): Promise<Booking | null> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async findByUserIdWithEvent(
    _userId: string,
    _executor?: QueryExecutor
  ): Promise<BookingWithEvent[]> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async hasBookingsForEvent(
    _eventId: string,
    _executor?: QueryExecutor
  ): Promise<boolean> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async cancelIfConfirmed(
    _id: string,
    _cancelledAt: Date,
    _executor: QueryExecutor
  ): Promise<Booking | null> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }
}
