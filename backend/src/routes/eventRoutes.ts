import { Router } from 'express';
import { BookingController } from '../controllers/bookingController';
import { EventController } from '../controllers/eventController';
import { authenticate, requireRole } from '../middleware/authMiddleware';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import { AuthService } from '../services/authService';
import { BookingService } from '../services/bookingService';
import { EventService } from '../services/eventService';
import { uuidParamSchema } from '../validators/commonValidators';
import {
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/eventValidators';

/**
 * Creates Express router for /api/events endpoints.
 * Registers /search before /:id parameterized routes.
 */
export function createEventRouter(
  eventService: EventService,
  authService: AuthService,
  bookingService?: BookingService
): Router {
  const router = Router();
  const controller = new EventController(eventService);

  router.get('/', authenticate(authService), controller.listUpcoming);
  router.get(
    '/search',
    authenticate(authService),
    validateQuery(searchEventsQuerySchema),
    controller.searchUpcoming
  );

  router.post(
    '/',
    authenticate(authService),
    requireRole('admin'),
    validateBody(createEventSchema),
    controller.create
  );
  router.put(
    '/:id',
    authenticate(authService),
    requireRole('admin'),
    validateParams(uuidParamSchema),
    validateBody(updateEventSchema),
    controller.update
  );
  router.delete(
    '/:id',
    authenticate(authService),
    requireRole('admin'),
    validateParams(uuidParamSchema),
    controller.delete
  );

  if (bookingService) {
    const bookingController = new BookingController(bookingService);
    router.post(
      '/:id/book',
      authenticate(authService),
      validateParams(uuidParamSchema),
      bookingController.book
    );
    router.post(
      '/:id/add-seats',
      authenticate(authService),
      requireRole('admin'),
      validateParams(uuidParamSchema),
      bookingController.addSeats
    );
  }

  return router;
}

/**
 * Creates Express router for /api/admin/events endpoints.
 */
export function createAdminEventRouter(
  eventService: EventService,
  authService: AuthService
): Router {
  const router = Router();
  const controller = new EventController(eventService);

  router.get(
    '/',
    authenticate(authService),
    requireRole('admin'),
    controller.listAllForAdmin
  );

  return router;
}
