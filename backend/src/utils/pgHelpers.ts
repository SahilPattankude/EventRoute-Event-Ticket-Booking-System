/**
 * Normalizes an email address by trimming whitespace and lowercasing.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Checks whether an unknown error matches a PostgreSQL SQLSTATE error code.
 */
export function isPgErrorCode(error: unknown, expectedCode: string): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const pgErr = error as { code?: unknown };
  return pgErr.code === expectedCode;
}

/**
 * Escapes PostgreSQL LIKE/ILIKE wildcard characters (%, _, and \).
 */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}
