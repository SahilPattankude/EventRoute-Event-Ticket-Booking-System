import fs from 'node:fs';
import path from 'node:path';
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
 * Builds PostgreSQL pool configuration with strict TLS verification for remote hosts,
 * optionally loading Supabase's Root CA certificate when present on disk.
 */
export function buildPoolConfig(
  connectionString: string,
  max = 10,
  sslCaPath?: string
): PoolConfig {
  const config: PoolConfig = {
    connectionString,
    max,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  };

  if (!isLocalDatabaseUrl(connectionString)) {
    const resolvedCaPath =
      sslCaPath?.trim() ||
      process.env.DATABASE_SSL_CA_PATH?.trim() ||
      path.resolve(__dirname, '../../certs/prod-ca-2021.crt');

    if (fs.existsSync(resolvedCaPath)) {
      config.ssl = {
        rejectUnauthorized: true,
        ca: fs.readFileSync(resolvedCaPath, 'utf-8'),
      };
    } else {
      config.ssl = { rejectUnauthorized: true };
    }
  }

  return config;
}

/**
 * Creates a PostgreSQL connection pool compatible with Supabase Session Pooler and local Postgres.
 */
export function createPool(connectionString: string, max = 10): Pool {
  return new Pool(buildPoolConfig(connectionString, max));
}
