import { parseEnv, validateTestDatabaseUrl } from '../../src/config/env';

describe('Environment Configuration & Safety Guards', () => {
  const validEnv: Record<string, string | undefined> = {
    DATABASE_URL: 'postgresql://postgres.ref:pass@aws-0-ap-south-1.pooler.supabase.com:5432/postgres',
    JWT_SECRET: 'a-very-secure-secret-key-that-is-at-least-32-chars',
  };

  describe('parseEnv', () => {
    it('parses valid required variables and applies defaults', () => {
      const config = parseEnv(validEnv);

      expect(config.port).toBe(5000);
      expect(config.nodeEnv).toBe('development');
      expect(config.databaseUrl).toBe(validEnv.DATABASE_URL);
      expect(config.jwtSecret).toBe(validEnv.JWT_SECRET);
      expect(config.jwtExpiresIn).toBe('24h');
      expect(config.corsOrigin).toBe('http://localhost:3000');
    });

    it('rejects missing DATABASE_URL', () => {
      expect(() =>
        parseEnv({
          JWT_SECRET: validEnv.JWT_SECRET,
        })
      ).toThrow(/DATABASE_URL/i);
    });

    it('rejects JWT_SECRET shorter than 32 characters', () => {
      expect(() =>
        parseEnv({
          DATABASE_URL: validEnv.DATABASE_URL,
          JWT_SECRET: 'too-short',
        })
      ).toThrow(/JWT_SECRET/i);
    });

    it('rejects invalid PORT or NODE_ENV', () => {
      expect(() =>
        parseEnv({
          ...validEnv,
          PORT: 'not-a-number',
        })
      ).toThrow(/PORT/i);

      expect(() =>
        parseEnv({
          ...validEnv,
          NODE_ENV: 'staging',
        })
      ).toThrow(/NODE_ENV/i);
    });
  });

  describe('validateTestDatabaseUrl', () => {
    it('accepts local test database URL', () => {
      const url = 'postgresql://postgres:postgres@localhost:5433/event_booking_test';
      expect(validateTestDatabaseUrl(url, validEnv.DATABASE_URL)).toBe(url);
    });

    it('rejects missing TEST_DATABASE_URL', () => {
      expect(() => validateTestDatabaseUrl(undefined, validEnv.DATABASE_URL)).toThrow(
        /TEST_DATABASE_URL/i
      );
    });

    it('rejects TEST_DATABASE_URL matching DATABASE_URL', () => {
      expect(() =>
        validateTestDatabaseUrl(validEnv.DATABASE_URL, validEnv.DATABASE_URL)
      ).toThrow(/DATABASE_URL/i);
    });

    it('rejects remote or non-test database URLs', () => {
      expect(() =>
        validateTestDatabaseUrl(
          'postgresql://postgres:pass@aws-0-ap-south-1.pooler.supabase.com:5432/postgres',
          validEnv.DATABASE_URL
        )
      ).toThrow(/local|test/i);

      expect(() =>
        validateTestDatabaseUrl(
          'postgresql://postgres:postgres@localhost:5432/production_db',
          validEnv.DATABASE_URL
        )
      ).toThrow(/test/i);
    });
  });
});
