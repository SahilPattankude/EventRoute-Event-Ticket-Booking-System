import { ITransactionManager } from '../interfaces/database';
import { IBookingRepository, IEventRepository } from '../interfaces/repositories';
import { Booking, Clock } from '../types/domain';

/**
 * Coordinates ticket booking, seat additions, user booking history, and cancellations.
 */
export class BookingService {
  constructor(
    private readonly eventRepo: IEventRepository,
    private readonly bookingRepo: IBookingRepository,
    private readonly txManager: ITransactionManager,
    private readonly clock: Clock
  ) {}

  async bookTickets(
    _userId: string,
    _eventId: string,
    _ticketsInput: unknown
  ): Promise<Booking> {
    void this.eventRepo;
    void this.bookingRepo;
    void this.txManager;
    void this.clock;
    throw new Error('Not implemented');
  }
}
