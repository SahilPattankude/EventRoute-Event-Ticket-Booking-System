import { QueryExecutor } from '../interfaces/database';
import { CreateBookingInput, IBookingRepository } from '../interfaces/repositories';
import {
  Booking,
  BookingStatus,
  BookingWithEvent,
  EventCategory,
} from '../types/domain';

interface BookingRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  total_price: number;
  booked_at: Date | string;
  status: BookingStatus;
  cancelled_at: Date | string | null;
}

interface BookingWithEventRow extends BookingRow {
  event_code: string;
  event_name: string;
  event_venue: string;
  event_category: EventCategory;
  event_starts_at: Date | string;
  event_ticket_price: number;
}

const BOOKING_COLUMNS =
  'id, user_id, event_id, tickets, total_price, booked_at, status, cancelled_at';

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function mapBookingRow(row: BookingRow): Booking {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: Number(row.tickets),
    totalPrice: Number(row.total_price),
    bookedAt: toDate(row.booked_at),
    status: row.status,
    cancelledAt: row.cancelled_at ? toDate(row.cancelled_at) : null,
  };
}

/**
 * PostgreSQL-backed booking repository.
 */
export class PgBookingRepository implements IBookingRepository {
  constructor(private readonly defaultExecutor: QueryExecutor) {}

  async create(input: CreateBookingInput, executor: QueryExecutor): Promise<Booking> {
    const result = await executor.query<BookingRow>(
      `INSERT INTO bookings (user_id, event_id, tickets, total_price, booked_at, status)
       VALUES ($1, $2, $3, $4, $5, 'confirmed')
       RETURNING ${BOOKING_COLUMNS}`,
      [input.userId, input.eventId, input.tickets, input.totalPrice, input.bookedAt]
    );
    return mapBookingRow(result.rows[0]);
  }

  async findById(id: string, executor?: QueryExecutor): Promise<Booking | null> {
    const db = executor ?? this.defaultExecutor;
    const result = await db.query<BookingRow>(
      `SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = $1`,
      [id]
    );
    return result.rows[0] ? mapBookingRow(result.rows[0]) : null;
  }

  async findByIdForUpdate(id: string, executor: QueryExecutor): Promise<Booking | null> {
    const result = await executor.query<BookingRow>(
      `SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = $1 FOR UPDATE`,
      [id]
    );
    return result.rows[0] ? mapBookingRow(result.rows[0]) : null;
  }

  async findByUserIdWithEvent(
    userId: string,
    executor?: QueryExecutor
  ): Promise<BookingWithEvent[]> {
    const db = executor ?? this.defaultExecutor;
    const result = await db.query<BookingWithEventRow>(
      `SELECT
         b.id,
         b.user_id,
         b.event_id,
         b.tickets,
         b.total_price,
         b.booked_at,
         b.status,
         b.cancelled_at,
         e.code AS event_code,
         e.name AS event_name,
         e.venue AS event_venue,
         e.category AS event_category,
         e.starts_at AS event_starts_at,
         e.ticket_price AS event_ticket_price
       FROM bookings b
       INNER JOIN events e ON e.id = b.event_id
       WHERE b.user_id = $1
       ORDER BY b.booked_at DESC`,
      [userId]
    );

    return result.rows.map((row) => ({
      ...mapBookingRow(row),
      event: {
        id: row.event_id,
        code: row.event_code,
        name: row.event_name,
        venue: row.event_venue,
        category: row.event_category,
        startsAt: toDate(row.event_starts_at),
        ticketPrice: Number(row.event_ticket_price),
      },
    }));
  }

  async hasBookingsForEvent(
    eventId: string,
    executor?: QueryExecutor
  ): Promise<boolean> {
    const db = executor ?? this.defaultExecutor;
    const result = await db.query<{ has_bookings: boolean }>(
      `SELECT EXISTS(SELECT 1 FROM bookings WHERE event_id = $1) AS has_bookings`,
      [eventId]
    );
    return Boolean(result.rows[0]?.has_bookings);
  }

  async cancelIfConfirmed(
    id: string,
    cancelledAt: Date,
    executor: QueryExecutor
  ): Promise<Booking | null> {
    const result = await executor.query<BookingRow>(
      `UPDATE bookings
       SET status = 'cancelled',
           cancelled_at = $2
       WHERE id = $1 AND status = 'confirmed'
       RETURNING ${BOOKING_COLUMNS}`,
      [id, cancelledAt]
    );
    return result.rows[0] ? mapBookingRow(result.rows[0]) : null;
  }
}
