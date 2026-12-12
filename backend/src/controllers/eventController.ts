import { NextFunction, Request, Response } from 'express';
import { EventService } from '../services/eventService';

/**
 * HTTP controller for event management endpoints.
 */
export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (_req: Request, _res: Response, next: NextFunction): Promise<void> => {
    void this.eventService;
    next(new Error('Not implemented'));
  };

  update = async (_req: Request, _res: Response, next: NextFunction): Promise<void> => {
    void this.eventService;
    next(new Error('Not implemented'));
  };

  delete = async (_req: Request, _res: Response, next: NextFunction): Promise<void> => {
    void this.eventService;
    next(new Error('Not implemented'));
  };

  listAllForAdmin = async (
    _req: Request,
    _res: Response,
    next: NextFunction
  ): Promise<void> => {
    void this.eventService;
    next(new Error('Not implemented'));
  };
}
