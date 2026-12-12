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
  });
});
