import { NextFunction, Request, Response } from 'express';
import { BookingService } from '../services/bookingService';

/**
 * HTTP controller for booking, cancellation, and seat management endpoints.
 */
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (_req: Request, _res: Response, next: NextFunction): Promise<void> => {
    void this.bookingService;
    next(new Error('Not implemented'));
  };
}
