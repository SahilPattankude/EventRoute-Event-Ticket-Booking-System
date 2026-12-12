import { NextFunction, Request, Response } from 'express';
import { EventService } from '../services/eventService';

/**
 * HTTP controller for event management endpoints.
 */
export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.eventService.createEvent(req.body);
      res.status(201).json(event);
    } catch (error) {
      next(error);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.eventService.updateEvent(String(req.params.id), req.body);
      res.status(200).json(event);
    } catch (error) {
      next(error);
    }
  };

  delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.eventService.deleteEvent(String(req.params.id));
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };

  listAllForAdmin = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const events = await this.eventService.listAllEvents();
      res.status(200).json(events);
    } catch (error) {
      next(error);
    }
  };
}
