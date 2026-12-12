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

/**
 * Parses and validates application environment variables.
 */
export function parseEnv(_rawEnv: Record<string, string | undefined>): AppConfig {
  throw new Error('Not implemented');
}

/**
 * Validates that TEST_DATABASE_URL is configured and safe for destructive test runs.
 */
export function validateTestDatabaseUrl(
  _testDatabaseUrl: string | undefined,
  _appDatabaseUrl?: string
): string {
  throw new Error('Not implemented');
}
