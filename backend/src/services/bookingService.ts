import { ITransactionManager } from '../interfaces/database';
import { IBookingRepository, IEventRepository } from '../interfaces/repositories';
import { Booking, Clock } from '../types/domain';
import { AppError } from '../utils/errors';
import { ticketsCountSchema } from '../validators/bookingValidators';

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
    eventId: string,
    ticketsInput: unknown
  ): Promise<Booking> {
    const event = await this.eventRepo.findById(eventId);
    if (!event) {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
    }

    const now = this.clock.now();
    if (event.startsAt.getTime() <= now.getTime()) {
      throw new AppError(
        400,
        'EVENT_ALREADY_STARTED',
        'Cannot book tickets for an event that has already started'
      );
    }

    const parsedTickets = ticketsCountSchema.safeParse(ticketsInput);
    if (!parsedTickets.success) {
      throw new AppError(
        400,
        'INVALID_TICKET_COUNT',
        'Tickets must be a whole number of at least 1'
      );
    }

    const tickets = parsedTickets.data;
    if (tickets > event.seatsAvailable) {
      throw new AppError(
        400,
        'INSUFFICIENT_SEATS',
        'Requested tickets exceed available seats'
      );
    }

    void this.bookingRepo;
    void this.txManager;
    throw new Error('Not implemented');
  }
}
