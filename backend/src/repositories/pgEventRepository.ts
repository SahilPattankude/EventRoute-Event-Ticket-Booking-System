import { QueryExecutor } from '../interfaces/database';
import {
  CreateEventInput,
  IEventRepository,
  UpdateEventInput,
} from '../interfaces/repositories';
import { Event, EventSearchFilters } from '../types/domain';

/**
 * PostgreSQL-backed event repository.
 */
export class PgEventRepository implements IEventRepository {
  constructor(private readonly defaultExecutor: QueryExecutor) {}

  async create(_input: CreateEventInput, _executor?: QueryExecutor): Promise<Event> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async findById(_id: string, _executor?: QueryExecutor): Promise<Event | null> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async findByIdForUpdate(_id: string, _executor: QueryExecutor): Promise<Event | null> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async findByCode(_code: string, _executor?: QueryExecutor): Promise<Event | null> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async findUpcoming(_now: Date, _executor?: QueryExecutor): Promise<Event[]> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async searchUpcoming(
    _now: Date,
    _filters: EventSearchFilters,
    _executor?: QueryExecutor
  ): Promise<Event[]> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async findAll(_executor?: QueryExecutor): Promise<Event[]> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async update(
    _id: string,
    _input: UpdateEventInput,
    _executor?: QueryExecutor
  ): Promise<Event | null> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async delete(_id: string, _executor?: QueryExecutor): Promise<boolean> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async addSeats(
    _id: string,
    _seats: number,
    _updatedAt: Date,
    _executor?: QueryExecutor
  ): Promise<Event | null> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async decrementSeatsIfAvailable(
    _id: string,
    _tickets: number,
    _updatedAt: Date,
    _executor: QueryExecutor
  ): Promise<Event | null> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async incrementSeats(
    _id: string,
    _seats: number,
    _updatedAt: Date,
    _executor: QueryExecutor
  ): Promise<Event | null> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }
}
