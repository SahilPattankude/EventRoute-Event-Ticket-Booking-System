import path from 'node:path';
import dotenv from 'dotenv';
import { validateTestDatabaseUrl } from '../src/config/env';
import { createPool } from '../src/database/pool';
import { PgTransactionManager } from '../src/database/transaction';
import { runMigrations } from '../src/database/migrator';

dotenv.config();

async function main(): Promise<void> {
  const useTestDb = process.argv.includes('--test');
  const connectionString = useTestDb
    ? validateTestDatabaseUrl(process.env.TEST_DATABASE_URL, process.env.DATABASE_URL)
    : process.env.DATABASE_URL?.trim();

  if (!connectionString) {
    throw new Error('DATABASE_URL is required to run migrations');
  }

  const pool = createPool(connectionString);
  const txManager = new PgTransactionManager(pool);
  const migrationsDir = path.resolve(__dirname, '../migrations');

  try {
    const applied = await runMigrations(pool, txManager, migrationsDir);
    if (applied.length === 0) {
      console.log('No pending migrations.');
    } else {
      console.log(`Applied migrations: ${applied.join(', ')}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('Migration failed:', error);
  process.exit(1);
});
