import { Router } from 'express';
import { BookingController } from '../controllers/bookingController';
import { authenticate } from '../middleware/authMiddleware';
import { AuthService } from '../services/authService';
import { BookingService } from '../services/bookingService';

/**
 * Creates Express router for /api/bookings endpoints.
 */
export function createBookingRouter(
  bookingService: BookingService,
  authService: AuthService
): Router {
  const router = Router();
  const controller = new BookingController(bookingService);

  router.get('/me', authenticate(authService), controller.myBookings);

  return router;
}
