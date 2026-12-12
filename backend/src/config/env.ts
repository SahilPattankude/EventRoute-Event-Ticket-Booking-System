import dotenv from 'dotenv';
import { z } from 'zod';

export type NodeEnv = 'development' | 'test' | 'production';

export interface AppConfig {
  port: number;
  nodeEnv: NodeEnv;
  databaseUrl: string;
  testDatabaseUrl?: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  adminEmail?: string;
  adminPassword?: string;
  corsOrigin: string;
}

const envSchema = z.object({
  PORT: z.coerce
    .number({ invalid_type_error: 'PORT must be a valid integer' })
    .int('PORT must be an integer')
    .min(1, 'PORT must be between 1 and 65535')
    .max(65535, 'PORT must be between 1 and 65535')
    .default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().trim().min(1, 'DATABASE_URL is required'),
  TEST_DATABASE_URL: z.string().trim().optional(),
  JWT_SECRET: z
    .string()
    .trim()
    .min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN: z.string().trim().min(1).default('24h'),
  ADMIN_EMAIL: z.string().trim().optional(),
  ADMIN_PASSWORD: z.string().optional(),
  CORS_ORIGIN: z.string().trim().min(1).default('http://localhost:5173'),
});

const ALLOWED_LOCAL_TEST_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '::1',
  'postgres-test',
]);

/**
 * Parses and validates application environment variables.
 */
export function parseEnv(rawEnv: Record<string, string | undefined>): AppConfig {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const data = result.data;
  return {
    port: data.PORT,
    nodeEnv: data.NODE_ENV,
    databaseUrl: data.DATABASE_URL,
    testDatabaseUrl: data.TEST_DATABASE_URL || undefined,
    jwtSecret: data.JWT_SECRET,
    jwtExpiresIn: data.JWT_EXPIRES_IN,
    adminEmail: data.ADMIN_EMAIL || undefined,
    adminPassword: data.ADMIN_PASSWORD || undefined,
    corsOrigin: data.CORS_ORIGIN,
  };
}

/**
 * Validates that TEST_DATABASE_URL is configured and safe for destructive test runs.
 * Refuses if it equals DATABASE_URL or points to a non-local or non-test database.
 */
export function validateTestDatabaseUrl(
  testDatabaseUrl: string | undefined,
  appDatabaseUrl?: string
): string {
  const trimmed = testDatabaseUrl?.trim();
  if (!trimmed) {
    throw new Error('TEST_DATABASE_URL is required for integration tests');
  }

  if (appDatabaseUrl && trimmed === appDatabaseUrl.trim()) {
    throw new Error(
      'TEST_DATABASE_URL must not be equal to DATABASE_URL (refusing to test against application database)'
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('TEST_DATABASE_URL must be a valid PostgreSQL connection URL');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_LOCAL_TEST_HOSTS.has(hostname)) {
    throw new Error(
      `TEST_DATABASE_URL host "${hostname}" is not a local test host; refusing destructive test run`
    );
  }

  const dbName = parsed.pathname.replace(/^\//, '').toLowerCase();
  if (!dbName.includes('test')) {
    throw new Error(
      `TEST_DATABASE_URL database "${dbName}" must be a dedicated test database`
    );
  }

  return trimmed;
}

/**
 * Loads `.env` from disk and returns validated application configuration.
 */
export function loadConfig(): AppConfig {
  dotenv.config();
  return parseEnv(process.env);
}
