import { QueryResult, QueryResultRow } from 'pg';

/**
 * Minimal database query interface implemented by pg Pool and PoolClient.
 */
export interface QueryExecutor {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResult<T>>;
}

/**
 * Coordinates atomic database transactions over a single database client.
 */
export interface ITransactionManager {
  runInTransaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T>;
}
