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

function resolveCaCertificate(sslCaPath?: string): string | undefined {
  if (sslCaPath?.trim() && fs.existsSync(sslCaPath.trim())) {
    return fs.readFileSync(sslCaPath.trim(), 'utf-8');
  }

  const inlineCa = process.env.DATABASE_SSL_CA?.trim();
  if (inlineCa) {
    return inlineCa.replace(/\\n/g, '\n');
  }

  const envCaPath = process.env.DATABASE_SSL_CA_PATH?.trim();
  if (envCaPath && fs.existsSync(envCaPath)) {
    return fs.readFileSync(envCaPath, 'utf-8');
  }

  const defaultCaPath = path.resolve(__dirname, '../../certs/prod-ca-2021.crt');
  if (fs.existsSync(defaultCaPath)) {
    return fs.readFileSync(defaultCaPath, 'utf-8');
  }

  return undefined;
}

/**
 * Builds PostgreSQL pool configuration with strict TLS verification for remote hosts,
 * optionally loading Supabase's Root CA certificate from path or DATABASE_SSL_CA.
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
    const ca = resolveCaCertificate(sslCaPath);
    config.ssl = ca ? { rejectUnauthorized: true, ca } : { rejectUnauthorized: true };
  }

  return config;
}

/**
 * Creates a PostgreSQL connection pool compatible with Supabase Session Pooler and local Postgres.
 */
export function createPool(connectionString: string, max = 10): Pool {
  return new Pool(buildPoolConfig(connectionString, max));
}
