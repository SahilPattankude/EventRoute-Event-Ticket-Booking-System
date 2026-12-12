import { NextFunction, Request, Response } from 'express';
import { BookingService } from '../services/bookingService';
import { AppError } from '../utils/errors';

/**
 * HTTP controller for booking, cancellation, and seat management endpoints.
 */
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
      }
      const booking = await this.bookingService.bookTickets(
        req.user.userId,
        String(req.params.id),
        req.body?.tickets
      );
      res.status(201).json(booking);
    } catch (error) {
      next(error);
    }
  };

  addSeats = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const updatedEvent = await this.bookingService.addSeats(
        String(req.params.id),
        req.body?.seats
      );
      res.status(200).json(updatedEvent);
    } catch (error) {
      next(error);
    }
  };

  myBookings = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
      }
      const bookings = await this.bookingService.getMyBookings(req.user.userId);
      res.status(200).json(bookings);
    } catch (error) {
      next(error);
    }
  };

  cancel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
      }
      const cancelled = await this.bookingService.cancelBooking(
        req.user.userId,
        String(req.params.id)
      );
      res.status(200).json(cancelled);
    } catch (error) {
      next(error);
    }
  };
}
