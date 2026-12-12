import { Pool } from 'pg';
import { ITransactionManager, QueryExecutor } from '../interfaces/database';

/**
 * Executes callbacks within a PostgreSQL transaction using a single PoolClient.
 */
export class PgTransactionManager implements ITransactionManager {
  constructor(private readonly _pool: Pool) {}

  async runInTransaction<T>(_fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
    void this._pool;
    throw new Error('Not implemented');
  }
}
