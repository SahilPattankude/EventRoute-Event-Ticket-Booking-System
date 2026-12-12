import { Router } from 'express';
import { EventController } from '../controllers/eventController';
import { AuthService } from '../services/authService';
import { EventService } from '../services/eventService';

/**
 * Creates Express router for /api/events endpoints.
 */
export function createEventRouter(
  eventService: EventService,
  _authService: AuthService
): Router {
  const router = Router();
  const controller = new EventController(eventService);

  router.post('/', controller.create);
  router.put('/:id', controller.update);
  router.delete('/:id', controller.delete);

  return router;
}

/**
 * Creates Express router for /api/admin/events endpoints.
 */
export function createAdminEventRouter(
  eventService: EventService,
  _authService: AuthService
): Router {
  const router = Router();
  const controller = new EventController(eventService);

  router.get('/', controller.listAllForAdmin);

  return router;
}
