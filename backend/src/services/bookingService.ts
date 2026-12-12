import { ITransactionManager } from '../interfaces/database';
import { IBookingRepository, IEventRepository } from '../interfaces/repositories';
import { Booking, BookingWithEvent, Clock, Event } from '../types/domain';
import { AppError } from '../utils/errors';
import { seatsCountSchema, ticketsCountSchema } from '../validators/bookingValidators';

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

  /**
   * Books tickets atomically inside a transaction with row-level locking and exact error precedence.
   */
  async bookTickets(
    userId: string,
    eventId: string,
    ticketsInput: unknown
  ): Promise<Booking> {
    return this.txManager.runInTransaction(async (tx) => {
      const event = await this.eventRepo.findByIdForUpdate(eventId, tx);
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

      const decremented = await this.eventRepo.decrementSeatsIfAvailable(
        eventId,
        tickets,
        now,
        tx
      );
      if (!decremented) {
        throw new AppError(
          400,
          'INSUFFICIENT_SEATS',
          'Requested tickets exceed available seats'
        );
      }

      const totalPrice = event.ticketPrice * tickets;
      return this.bookingRepo.create(
        {
          userId,
          eventId,
          tickets,
          totalPrice,
          bookedAt: now,
        },
        tx
      );
    });
  }

  async addSeats(eventId: string, seatsInput: unknown): Promise<Event> {
    const existing = await this.eventRepo.findById(eventId);
    if (!existing) {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
    }

    const parsedSeats = seatsCountSchema.safeParse(seatsInput);
    if (!parsedSeats.success) {
      throw new AppError(
        400,
        'INVALID_SEATS_COUNT',
        'Seats must be a whole number of at least 1'
      );
    }

    const updated = await this.eventRepo.addSeats(
      eventId,
      parsedSeats.data,
      this.clock.now()
    );
    if (!updated) {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
    }

    return updated;
  }

  async getMyBookings(userId: string): Promise<BookingWithEvent[]> {
    return this.bookingRepo.findByUserIdWithEvent(userId);
  }

  async cancelBooking(userId: string, bookingId: string): Promise<Booking> {
    return this.txManager.runInTransaction(async (tx) => {
      const booking = await this.bookingRepo.findByIdForUpdate(bookingId, tx);
      if (!booking) {
        throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
      }

      if (booking.userId !== userId) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You can only cancel your own bookings'
        );
      }

      if (booking.status === 'cancelled') {
        throw new AppError(
          409,
          'BOOKING_ALREADY_CANCELLED',
          'Booking has already been cancelled'
        );
      }

      const event = await this.eventRepo.findByIdForUpdate(booking.eventId, tx);
      if (!event) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      const now = this.clock.now();
      if (event.startsAt.getTime() <= now.getTime()) {
        throw new AppError(
          400,
          'EVENT_ALREADY_STARTED',
          'Cannot cancel booking for an event that has already started'
        );
      }

      const cancelled = await this.bookingRepo.cancelIfConfirmed(
        bookingId,
        now,
        tx
      );
      if (!cancelled) {
        throw new AppError(
          409,
          'BOOKING_ALREADY_CANCELLED',
          'Booking has already been cancelled'
        );
      }

      await this.eventRepo.incrementSeats(booking.eventId, booking.tickets, now, tx);
      return cancelled;
    });
  }
}
