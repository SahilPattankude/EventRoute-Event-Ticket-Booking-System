import { Pool } from 'pg';
import { ITransactionManager, QueryExecutor } from '../interfaces/database';

/**
 * Executes callbacks within a PostgreSQL transaction using a single PoolClient.
 */
export class PgTransactionManager implements ITransactionManager {
  constructor(private readonly pool: Pool) {}

  async runInTransaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // Preserve original error if rollback fails due to broken connection.
      }
      throw error;
    } finally {
      client.release();
    }
  }
}
