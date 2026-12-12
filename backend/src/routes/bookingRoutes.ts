import { Router } from 'express';
import { BookingController } from '../controllers/bookingController';
import { authenticate } from '../middleware/authMiddleware';
import { validateParams } from '../middleware/validate';
import { AuthService } from '../services/authService';
import { BookingService } from '../services/bookingService';
import { uuidParamSchema } from '../validators/commonValidators';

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
  router.post(
    '/:id/cancel',
    authenticate(authService),
    validateParams(uuidParamSchema),
    controller.cancel
  );

  return router;
}
