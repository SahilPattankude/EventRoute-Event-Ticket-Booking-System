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

export function buildPoolConfig(
  connectionString: string,
  max = 10,
  _sslCaPath?: string
): PoolConfig {
  return {
    connectionString,
    max,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  };
}

/**
 * Creates a PostgreSQL connection pool compatible with Supabase Session Pooler and local Postgres.
 */
export function createPool(connectionString: string, max = 10): Pool {
  const config = buildPoolConfig(connectionString, max);

  if (!isLocalDatabaseUrl(connectionString)) {
    config.ssl = { rejectUnauthorized: true };
  }

  return new Pool(config);
}
