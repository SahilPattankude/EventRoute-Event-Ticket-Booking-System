import fs from 'node:fs';
import path from 'node:path';
import { ITransactionManager, QueryExecutor } from '../interfaces/database';

interface MigrationRow {
  filename: string;
}

/**
 * Applies pending SQL migration files in lexicographical order inside transactions.
 */
export async function runMigrations(
  executor: QueryExecutor,
  txManager: ITransactionManager,
  migrationsDir: string
): Promise<string[]> {
  await executor.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY;
  `);

  const appliedResult = await executor.query<MigrationRow>(
    'SELECT filename FROM schema_migrations'
  );
  const appliedSet = new Set(appliedResult.rows.map((row) => row.filename));

  const migrationFiles = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  const newlyApplied: string[] = [];

  for (const filename of migrationFiles) {
    if (appliedSet.has(filename)) {
      continue;
    }

    const sql = fs.readFileSync(path.join(migrationsDir, filename), 'utf-8');
    await txManager.runInTransaction(async (tx) => {
      await tx.query(sql);
      await tx.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [
        filename,
      ]);
    });

    newlyApplied.push(filename);
  }

  return newlyApplied;
}
