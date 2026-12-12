import { Pool, PoolConfig } from 'pg';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', 'postgres-test']);

function isLocalDatabaseUrl(connectionString: string): boolean {
  try {
    const parsed = new URL(connectionString);
    return LOCAL_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Creates a PostgreSQL connection pool compatible with Supabase Session Pooler and local Postgres.
 */
export function createPool(connectionString: string, max = 10): Pool {
  const config: PoolConfig = {
    connectionString,
    max,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  };

  if (!isLocalDatabaseUrl(connectionString)) {
    config.ssl = { rejectUnauthorized: true };
  }

  return new Pool(config);
}
