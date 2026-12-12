import { QueryExecutor } from '../interfaces/database';
import {
  CreateEventInput,
  IEventRepository,
  UpdateEventInput,
} from '../interfaces/repositories';
import { Event, EventCategory, EventSearchFilters } from '../types/domain';
import { AppError } from '../utils/errors';
import { escapeLikePattern, isPgErrorCode } from '../utils/pgHelpers';

interface EventRow {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  starts_at: Date | string;
  ticket_price: number;
  seats_available: number;
  created_at: Date | string;
  updated_at: Date | string;
}

const EVENT_COLUMNS =
  'id, code, name, venue, category, starts_at, ticket_price, seats_available, created_at, updated_at';

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function mapEventRow(row: EventRow): Event {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    startsAt: toDate(row.starts_at),
    ticketPrice: Number(row.ticket_price),
    seatsAvailable: Number(row.seats_available),
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

/**
 * PostgreSQL-backed event repository.
 */
export class PgEventRepository implements IEventRepository {
  constructor(private readonly defaultExecutor: QueryExecutor) {}

  async create(input: CreateEventInput, executor?: QueryExecutor): Promise<Event> {
    const db = executor ?? this.defaultExecutor;

    try {
      const result = await db.query<EventRow>(
        `INSERT INTO events (code, name, venue, category, starts_at, ticket_price, seats_available)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING ${EVENT_COLUMNS}`,
        [
          input.code.trim(),
          input.name.trim(),
          input.venue.trim(),
          input.category,
          input.startsAt,
          input.ticketPrice,
          input.seatsAvailable,
        ]
      );
      return mapEventRow(result.rows[0]);
    } catch (error) {
      if (isPgErrorCode(error, '23505')) {
        throw new AppError(409, 'EVENT_CODE_TAKEN', 'Event code already exists');
      }
      throw error;
    }
  }

  async findById(id: string, executor?: QueryExecutor): Promise<Event | null> {
    const db = executor ?? this.defaultExecutor;
    const result = await db.query<EventRow>(
      `SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1`,
      [id]
    );
    return result.rows[0] ? mapEventRow(result.rows[0]) : null;
  }

  async findByIdForUpdate(id: string, executor: QueryExecutor): Promise<Event | null> {
    const result = await executor.query<EventRow>(
      `SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1 FOR UPDATE`,
      [id]
    );
    return result.rows[0] ? mapEventRow(result.rows[0]) : null;
  }

  async findByCode(code: string, executor?: QueryExecutor): Promise<Event | null> {
    const db = executor ?? this.defaultExecutor;
    const result = await db.query<EventRow>(
      `SELECT ${EVENT_COLUMNS} FROM events WHERE code = $1`,
      [code.trim()]
    );
    return result.rows[0] ? mapEventRow(result.rows[0]) : null;
  }

  async findUpcoming(now: Date, executor?: QueryExecutor): Promise<Event[]> {
    const db = executor ?? this.defaultExecutor;
    const result = await db.query<EventRow>(
      `SELECT ${EVENT_COLUMNS}
       FROM events
       WHERE starts_at > $1
       ORDER BY starts_at ASC`,
      [now]
    );
    return result.rows.map(mapEventRow);
  }

  async searchUpcoming(
    now: Date,
    filters: EventSearchFilters,
    executor?: QueryExecutor
  ): Promise<Event[]> {
    const db = executor ?? this.defaultExecutor;
    const conditions: string[] = ['starts_at > $1'];
    const params: unknown[] = [now];

    if (filters.q) {
      params.push(`%${escapeLikePattern(filters.q.trim())}%`);
      conditions.push(`name ILIKE $${params.length} ESCAPE '\\'`);
    }
    if (filters.venue) {
      params.push(`%${escapeLikePattern(filters.venue.trim())}%`);
      conditions.push(`venue ILIKE $${params.length} ESCAPE '\\'`);
    }
    if (filters.category) {
      params.push(filters.category);
      conditions.push(`category = $${params.length}`);
    }
    if (filters.from) {
      params.push(filters.from);
      conditions.push(`starts_at >= $${params.length}`);
    }
    if (filters.to) {
      params.push(filters.to);
      conditions.push(`starts_at <= $${params.length}`);
    }
    if (filters.minPrice !== undefined) {
      params.push(filters.minPrice);
      conditions.push(`ticket_price >= $${params.length}`);
    }
    if (filters.maxPrice !== undefined) {
      params.push(filters.maxPrice);
      conditions.push(`ticket_price <= $${params.length}`);
    }

    const sql = `
      SELECT ${EVENT_COLUMNS}
      FROM events
      WHERE ${conditions.join(' AND ')}
      ORDER BY starts_at ASC
    `;

    const result = await db.query<EventRow>(sql, params);
    return result.rows.map(mapEventRow);
  }

  async findAll(executor?: QueryExecutor): Promise<Event[]> {
    const db = executor ?? this.defaultExecutor;
    const result = await db.query<EventRow>(
      `SELECT ${EVENT_COLUMNS} FROM events ORDER BY starts_at DESC`
    );
    return result.rows.map(mapEventRow);
  }

  async update(
    id: string,
    input: UpdateEventInput,
    executor?: QueryExecutor
  ): Promise<Event | null> {
    const db = executor ?? this.defaultExecutor;
    const setClauses: string[] = [];
    const params: unknown[] = [];

    const pushField = (column: string, value: unknown): void => {
      params.push(value);
      setClauses.push(`${column} = $${params.length}`);
    };

    if (input.code !== undefined) pushField('code', input.code.trim());
    if (input.name !== undefined) pushField('name', input.name.trim());
    if (input.venue !== undefined) pushField('venue', input.venue.trim());
    if (input.category !== undefined) pushField('category', input.category);
    if (input.startsAt !== undefined) pushField('starts_at', input.startsAt);
    if (input.ticketPrice !== undefined) pushField('ticket_price', input.ticketPrice);
    if (input.seatsAvailable !== undefined) {
      pushField('seats_available', input.seatsAvailable);
    }
    pushField('updated_at', input.updatedAt);

    params.push(id);
    const idParam = `$${params.length}`;

    try {
      const result = await db.query<EventRow>(
        `UPDATE events
         SET ${setClauses.join(', ')}
         WHERE id = ${idParam}
         RETURNING ${EVENT_COLUMNS}`,
        params
      );
      return result.rows[0] ? mapEventRow(result.rows[0]) : null;
    } catch (error) {
      if (isPgErrorCode(error, '23505')) {
        throw new AppError(409, 'EVENT_CODE_TAKEN', 'Event code already exists');
      }
      throw error;
    }
  }

  async delete(id: string, executor?: QueryExecutor): Promise<boolean> {
    const db = executor ?? this.defaultExecutor;

    try {
      const result = await db.query('DELETE FROM events WHERE id = $1', [id]);
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      if (isPgErrorCode(error, '23503')) {
        throw new AppError(
          409,
          'EVENT_HAS_BOOKINGS',
          'Cannot delete an event that has existing bookings'
        );
      }
      throw error;
    }
  }

  async addSeats(
    id: string,
    seats: number,
    updatedAt: Date,
    executor?: QueryExecutor
  ): Promise<Event | null> {
    const db = executor ?? this.defaultExecutor;
    return this.incrementSeats(id, seats, updatedAt, db);
  }

  async decrementSeatsIfAvailable(
    id: string,
    tickets: number,
    updatedAt: Date,
    executor: QueryExecutor
  ): Promise<Event | null> {
    const result = await executor.query<EventRow>(
      `UPDATE events
       SET seats_available = seats_available - $2,
           updated_at = $3
       WHERE id = $1 AND seats_available >= $2
       RETURNING ${EVENT_COLUMNS}`,
      [id, tickets, updatedAt]
    );
    return result.rows[0] ? mapEventRow(result.rows[0]) : null;
  }

  async incrementSeats(
    id: string,
    seats: number,
    updatedAt: Date,
    executor: QueryExecutor
  ): Promise<Event | null> {
    const result = await executor.query<EventRow>(
      `UPDATE events
       SET seats_available = seats_available + $2,
           updated_at = $3
       WHERE id = $1
       RETURNING ${EVENT_COLUMNS}`,
      [id, seats, updatedAt]
    );
    return result.rows[0] ? mapEventRow(result.rows[0]) : null;
  }
}
