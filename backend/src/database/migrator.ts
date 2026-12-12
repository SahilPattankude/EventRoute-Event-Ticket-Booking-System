import { ITransactionManager, QueryExecutor } from '../interfaces/database';

/**
 * Applies pending SQL migration files in order and tracks applied filenames.
 */
export async function runMigrations(
  _executor: QueryExecutor,
  _txManager: ITransactionManager,
  _migrationsDir: string
): Promise<string[]> {
  throw new Error('Not implemented');
}
