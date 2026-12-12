import { QueryExecutor } from '../../src/interfaces/database';
import { PgBookingRepository } from '../../src/repositories/pgBookingRepository';
import { PgEventRepository } from '../../src/repositories/pgEventRepository';
import { PgUserRepository } from '../../src/repositories/pgUserRepository';
import { AppError } from '../../src/utils/errors';

describe('PostgreSQL Repositories', () => {
  describe('PgUserRepository', () => {
    it('normalizes email before storage and lookup and maps rows to domain User', async () => {
      const now = new Date('2026-12-12T10:00:00.000Z');
      const queryMock = jest
        .fn()
        .mockResolvedValueOnce({
          rows: [
            {
              id: 'u1',
              name: 'Alice',
              email: 'alice@example.com',
              password_hash: 'hashed',
              role: 'user',
              created_at: now,
            },
          ],
          rowCount: 1,
        })
        .mockResolvedValueOnce({
          rows: [],
          rowCount: 0,
        });

      const executor: QueryExecutor = { query: queryMock };
      const repo = new PgUserRepository(executor);

      const created = await repo.create({
        name: 'Alice',
        email: '  Alice@Example.COM  ',
        passwordHash: 'hashed',
        role: 'user',
      });

      expect(created).toEqual({
        id: 'u1',
        name: 'Alice',
        email: 'alice@example.com',
        passwordHash: 'hashed',
        role: 'user',
        createdAt: now,
      });
      expect(queryMock.mock.calls[0][1]).toEqual([
        'Alice',
        'alice@example.com',
        'hashed',
        'user',
      ]);

      const found = await repo.findByEmail('  ALICE@EXAMPLE.COM ');
      expect(found).toBeNull();
      expect(queryMock.mock.calls[1][1]).toEqual(['alice@example.com']);
    });

    it('maps PostgreSQL unique violation 23505 to 409 EMAIL_TAKEN', async () => {
      const pgError = Object.assign(new Error('duplicate key'), { code: '23505' });
      const executor: QueryExecutor = {
        query: jest.fn().mockRejectedValue(pgError),
      };
      const repo = new PgUserRepository(executor);

      await expect(
        repo.create({
          name: 'Alice',
          email: 'alice@example.com',
          passwordHash: 'hashed',
          role: 'user',
        })
      ).rejects.toMatchObject({
        statusCode: 409,
        code: 'EMAIL_TAKEN',
      });
    });
  });

  describe('PgEventRepository', () => {
    it('maps Postgres unique violation 23505 to 409 EVENT_CODE_TAKEN', async () => {
      const pgError = Object.assign(new Error('duplicate code'), { code: '23505' });
      const executor: QueryExecutor = {
        query: jest.fn().mockRejectedValue(pgError),
      };
      const repo = new PgEventRepository(executor);

      await expect(
        repo.create({
          code: 'EVT-001',
          name: 'Concert',
          venue: 'Arena',
          category: 'concert',
          startsAt: new Date('2026-12-20T18:00:00.000Z'),
          ticketPrice: 50000,
          seatsAvailable: 100,
        })
      ).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_CODE_TAKEN',
      });
    });

    it('maps Postgres foreign key violation 23503 on delete to 409 EVENT_HAS_BOOKINGS', async () => {
      const pgError = Object.assign(new Error('fk violation'), { code: '23503' });
      const executor: QueryExecutor = {
        query: jest.fn().mockRejectedValue(pgError),
      };
      const repo = new PgEventRepository(executor);

      await expect(repo.delete('e1')).rejects.toEqual(
        new AppError(
          409,
          'EVENT_HAS_BOOKINGS',
          'Cannot delete an event that has existing bookings'
        )
      );
    });

    it('builds parameterized search query for upcoming events with combined filters', async () => {
      const now = new Date('2026-12-12T10:00:00.000Z');
      const queryMock = jest.fn().mockResolvedValue({ rows: [], rowCount: 0 });
      const executor: QueryExecutor = { query: queryMock };
      const repo = new PgEventRepository(executor);

      await repo.searchUpcoming(now, {
        q: 'Rock',
        venue: 'Mumbai',
        category: 'concert',
        from: new Date('2026-12-15T00:00:00.000Z'),
        to: new Date('2026-12-31T23:59:59.000Z'),
        minPrice: 10000,
        maxPrice: 100000,
      });

      const [sql, params] = queryMock.mock.calls[0] as [string, unknown[]];
      expect(sql).toMatch(/starts_at\s*>\s*\$1/i);
      expect(sql).toMatch(/ILIKE/i);
      expect(sql).toMatch(/ORDER BY\s+starts_at\s+ASC/i);
      expect(params).toContain(now);
      expect(params).toContain('%Rock%');
      expect(params).toContain('%Mumbai%');
      expect(params).toContain('concert');
      expect(params).toContain(10000);
      expect(params).toContain(100000);
    });

    it('escapes SQL wildcard characters (%, _, \\) in q and venue filters with ESCAPE clause', async () => {
      const now = new Date('2026-12-12T10:00:00.000Z');
      const queryMock = jest.fn().mockResolvedValue({ rows: [], rowCount: 0 });
      const executor: QueryExecutor = { query: queryMock };
      const repo = new PgEventRepository(executor);

      await repo.searchUpcoming(now, {
        q: '50%_off\\vip',
        venue: 'Hall_A%',
      });

      const [sql, params] = queryMock.mock.calls[0] as [string, unknown[]];
      expect(sql).toMatch(/name ILIKE \$2 ESCAPE '\\\\'/i);
      expect(sql).toMatch(/venue ILIKE \$3 ESCAPE '\\\\'/i);
      expect(params).toContain('%50\\%\\_off\\\\vip%');
      expect(params).toContain('%Hall\\_A\\%%');
    });
  });

  describe('PgBookingRepository', () => {
    it('maps joined booking rows with event details sorted newest first', async () => {
      const bookedAt = new Date('2026-12-12T11:00:00.000Z');
      const startsAt = new Date('2026-12-25T18:00:00.000Z');
      const queryMock = jest.fn().mockResolvedValue({
        rows: [
          {
            id: 'b1',
            user_id: 'u1',
            event_id: 'e1',
            tickets: 2,
            total_price: 100000,
            booked_at: bookedAt,
            status: 'confirmed',
            cancelled_at: null,
            event_code: 'EVT-1',
            event_name: 'Rock Night',
            event_venue: 'Stadium',
            event_category: 'concert',
            event_starts_at: startsAt,
            event_ticket_price: 60000,
          },
        ],
        rowCount: 1,
      });

      const executor: QueryExecutor = { query: queryMock };
      const repo = new PgBookingRepository(executor);
      const bookings = await repo.findByUserIdWithEvent('u1');

      expect(queryMock.mock.calls[0][0]).toMatch(/ORDER BY\s+b\.booked_at\s+DESC/i);
      expect(bookings).toEqual([
        {
          id: 'b1',
          userId: 'u1',
          eventId: 'e1',
          tickets: 2,
          totalPrice: 100000,
          bookedAt,
          status: 'confirmed',
          cancelledAt: null,
          event: {
            id: 'e1',
            code: 'EVT-1',
            name: 'Rock Night',
            venue: 'Stadium',
            category: 'concert',
            startsAt,
            ticketPrice: 60000,
          },
        },
      ]);
    });

    it('supports create, findById, findByIdForUpdate, hasBookingsForEvent, and cancelIfConfirmed', async () => {
      const bookedAt = new Date('2026-12-12T10:00:00.000Z');
      const cancelledAt = new Date('2026-12-12T12:00:00.000Z');
      const bookingRow = {
        id: 'b1',
        user_id: 'u1',
        event_id: 'e1',
        tickets: 3,
        total_price: 150000,
        booked_at: bookedAt.toISOString(),
        status: 'confirmed',
        cancelled_at: null,
      };
      const cancelledRow = {
        ...bookingRow,
        status: 'cancelled',
        cancelled_at: cancelledAt.toISOString(),
      };

      const queryMock = jest
        .fn()
        .mockResolvedValueOnce({ rows: [bookingRow], rowCount: 1 })
        .mockResolvedValueOnce({ rows: [bookingRow], rowCount: 1 })
        .mockResolvedValueOnce({ rows: [], rowCount: 0 })
        .mockResolvedValueOnce({ rows: [{ has_bookings: true }], rowCount: 1 })
        .mockResolvedValueOnce({ rows: [cancelledRow], rowCount: 1 })
        .mockResolvedValueOnce({ rows: [], rowCount: 0 });

      const executor: QueryExecutor = { query: queryMock };
      const repo = new PgBookingRepository(executor);

      const created = await repo.create(
        {
          userId: 'u1',
          eventId: 'e1',
          tickets: 3,
          totalPrice: 150000,
          bookedAt,
        },
        executor
      );
      expect(created.tickets).toBe(3);

      expect(await repo.findById('b1')).toMatchObject({ id: 'b1' });
      expect(await repo.findByIdForUpdate('missing', executor)).toBeNull();
      expect(await repo.hasBookingsForEvent('e1')).toBe(true);

      const cancelled = await repo.cancelIfConfirmed('b1', cancelledAt, executor);
      expect(cancelled).toMatchObject({ status: 'cancelled', cancelledAt });
      expect(await repo.cancelIfConfirmed('b1', cancelledAt, executor)).toBeNull();
    });
  });

  describe('PgUserRepository lookup by ID and non-23505 errors', () => {
    it('finds user by id and rethrows non-unique-violation errors', async () => {
      const now = new Date('2026-12-12T10:00:00.000Z');
      const queryMock = jest
        .fn()
        .mockResolvedValueOnce({
          rows: [
            {
              id: 'u1',
              name: 'Alice',
              email: 'alice@example.com',
              password_hash: 'h',
              role: 'admin',
              created_at: now.toISOString(),
            },
          ],
          rowCount: 1,
        })
        .mockResolvedValueOnce({ rows: [], rowCount: 0 })
        .mockRejectedValueOnce(new Error('connection reset'));

      const repo = new PgUserRepository({ query: queryMock });
      expect(await repo.findById('u1')).toMatchObject({ role: 'admin', createdAt: now });
      expect(await repo.findById('missing')).toBeNull();
      await expect(
        repo.create({
          name: 'Bob',
          email: 'bob@example.com',
          passwordHash: 'h',
          role: 'user',
        })
      ).rejects.toThrow('connection reset');
    });
  });

  describe('PgEventRepository remaining queries', () => {
    it('executes create, lookups, upcoming, findAll, update, addSeats, and atomic seat updates', async () => {
      const startsAt = new Date('2099-12-25T18:00:00.000Z');
      const ts = new Date('2026-12-12T10:00:00.000Z');
      const eventRow = {
        id: 'e1',
        code: 'EVT-1',
        name: 'Show',
        venue: 'Hall',
        category: 'theatre',
        starts_at: startsAt.toISOString(),
        ticket_price: 50000,
        seats_available: 10,
        created_at: ts.toISOString(),
        updated_at: ts.toISOString(),
      };

      const queryMock = jest
        .fn()
        .mockResolvedValueOnce({ rows: [eventRow], rowCount: 1 }) // create
        .mockResolvedValueOnce({ rows: [eventRow], rowCount: 1 }) // findById
        .mockResolvedValueOnce({ rows: [], rowCount: 0 }) // findByIdForUpdate null
        .mockResolvedValueOnce({ rows: [eventRow], rowCount: 1 }) // findByCode
        .mockResolvedValueOnce({ rows: [eventRow], rowCount: 1 }) // findUpcoming
        .mockResolvedValueOnce({ rows: [eventRow], rowCount: 1 }) // findAll
        .mockResolvedValueOnce({ rows: [eventRow], rowCount: 1 }) // update
        .mockResolvedValueOnce({ rows: [eventRow], rowCount: 1 }) // addSeats
        .mockResolvedValueOnce({ rows: [], rowCount: 0 }) // decrementSeats null
        .mockResolvedValueOnce({ rows: [], rowCount: 0 }); // delete false

      const executor: QueryExecutor = { query: queryMock };
      const repo = new PgEventRepository(executor);

      expect(
        (
          await repo.create({
            code: 'EVT-1',
            name: 'Show',
            venue: 'Hall',
            category: 'theatre',
            startsAt,
            ticketPrice: 50000,
            seatsAvailable: 10,
          })
        ).id
      ).toBe('e1');

      expect(await repo.findById('e1')).toMatchObject({ code: 'EVT-1' });
      expect(await repo.findByIdForUpdate('e1', executor)).toBeNull();
      expect(await repo.findByCode('EVT-1')).toMatchObject({ id: 'e1' });
      expect(await repo.findUpcoming(ts)).toHaveLength(1);
      expect(await repo.findAll()).toHaveLength(1);
      expect(
        await repo.update('e1', {
          code: 'EVT-1',
          name: 'Show',
          venue: 'Hall',
          category: 'theatre',
          startsAt,
          ticketPrice: 50000,
          seatsAvailable: 10,
          updatedAt: ts,
        })
      ).toMatchObject({ id: 'e1' });
      expect(await repo.addSeats('e1', 5, ts)).toMatchObject({ id: 'e1' });
      expect(await repo.decrementSeatsIfAvailable('e1', 2, ts, executor)).toBeNull();
      expect(await repo.delete('missing')).toBe(false);
    });

    it('maps 23505 on update and rethrows unexpected repository errors', async () => {
      const dupErr = Object.assign(new Error('dup'), { code: '23505' });
      const repo = new PgEventRepository({
        query: jest
          .fn()
          .mockRejectedValueOnce(dupErr)
          .mockRejectedValueOnce(new Error('db down'))
          .mockRejectedValueOnce(new Error('db down')),
      });

      await expect(
        repo.update('e1', { code: 'DUP', updatedAt: new Date() })
      ).rejects.toMatchObject({ statusCode: 409, code: 'EVENT_CODE_TAKEN' });

      await expect(
        repo.create({
          code: 'X',
          name: 'Y',
          venue: 'Z',
          category: 'sports',
          startsAt: new Date(),
          ticketPrice: 100,
          seatsAvailable: 1,
        })
      ).rejects.toThrow('db down');

      await expect(repo.delete('e1')).rejects.toThrow('db down');
    });
  });
});
