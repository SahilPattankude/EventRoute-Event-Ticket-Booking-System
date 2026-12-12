import fs from 'node:fs';
import path from 'node:path';
import { Pool, PoolClient } from 'pg';
import { PgTransactionManager } from '../../src/database/transaction';
import { runMigrations } from '../../src/database/migrator';
import { ITransactionManager, QueryExecutor } from '../../src/interfaces/database';

describe('PgTransactionManager', () => {
  it('runs BEGIN, callback on same client, COMMIT, and releases client on success', async () => {
    const queryMock = jest.fn().mockResolvedValue({ rows: [], rowCount: 0 });
    const releaseMock = jest.fn();
    const fakeClient = {
      query: queryMock,
      release: releaseMock,
    } as unknown as PoolClient;

    const fakePool = {
      connect: jest.fn().mockResolvedValue(fakeClient),
    } as unknown as Pool;

    const txManager = new PgTransactionManager(fakePool);
    const result = await txManager.runInTransaction(async (tx) => {
      await tx.query('SELECT 1', []);
      return 'ok';
    });

    expect(result).toBe('ok');
    expect(queryMock.mock.calls.map((call) => call[0])).toEqual([
      'BEGIN',
      'SELECT 1',
      'COMMIT',
    ]);
    expect(releaseMock).toHaveBeenCalledTimes(1);
  });

  it('runs ROLLBACK and releases client when callback throws', async () => {
    const queryMock = jest.fn().mockResolvedValue({ rows: [], rowCount: 0 });
    const releaseMock = jest.fn();
    const fakeClient = {
      query: queryMock,
      release: releaseMock,
    } as unknown as PoolClient;

    const fakePool = {
      connect: jest.fn().mockResolvedValue(fakeClient),
    } as unknown as Pool;

    const txManager = new PgTransactionManager(fakePool);

    await expect(
      txManager.runInTransaction(async () => {
        throw new Error('boom');
      })
    ).rejects.toThrow('boom');

    expect(queryMock.mock.calls.map((call) => call[0])).toEqual(['BEGIN', 'ROLLBACK']);
    expect(releaseMock).toHaveBeenCalledTimes(1);
  });
});

describe('SQL Migrator & Initial Schema', () => {
  it('applies only unapplied .sql migrations in sorted order and skips applied ones', async () => {
    const tempDir = fs.mkdtempSync(path.join(__dirname, 'tmp-migrations-'));
    try {
      fs.writeFileSync(path.join(tempDir, '001_first.sql'), 'CREATE TABLE a (id INT);');
      fs.writeFileSync(path.join(tempDir, '002_second.sql'), 'CREATE TABLE b (id INT);');
      fs.writeFileSync(path.join(tempDir, 'README.txt'), 'ignore me');

      const executedQueries: Array<{ text: string; params?: unknown[] }> = [];
      const fakeExecutor: QueryExecutor = {
        query: jest.fn(async (text: string, params?: unknown[]) => {
          executedQueries.push({ text, params });
          if (text.includes('SELECT filename FROM schema_migrations')) {
            return { rows: [{ filename: '001_first.sql' }], rowCount: 1 } as never;
          }
          return { rows: [], rowCount: 0 } as never;
        }),
      };

      const fakeTxManager: ITransactionManager = {
        runInTransaction: async (fn) => fn(fakeExecutor),
      };

      const applied = await runMigrations(fakeExecutor, fakeTxManager, tempDir);

      expect(applied).toEqual(['002_second.sql']);
      expect(
        executedQueries.some((q) => q.text.includes('CREATE TABLE b (id INT);'))
      ).toBe(true);
      expect(
        executedQueries.some((q) => q.text.includes('CREATE TABLE a (id INT);'))
      ).toBe(false);
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('001_initial_schema.sql enables RLS on users, events, and bookings tables', () => {
    const migrationPath = path.resolve(
      __dirname,
      '../../migrations/001_initial_schema.sql'
    );
    const sql = fs.readFileSync(migrationPath, 'utf-8');

    expect(sql).toMatch(/CREATE TABLE\s+users/i);
    expect(sql).toMatch(/CREATE TABLE\s+events/i);
    expect(sql).toMatch(/CREATE TABLE\s+bookings/i);
    expect(sql).toMatch(/ALTER TABLE\s+users\s+ENABLE ROW LEVEL SECURITY/i);
    expect(sql).toMatch(/ALTER TABLE\s+events\s+ENABLE ROW LEVEL SECURITY/i);
    expect(sql).toMatch(/ALTER TABLE\s+bookings\s+ENABLE ROW LEVEL SECURITY/i);
  });
});

import { buildPoolConfig } from '../../src/database/pool';

describe('buildPoolConfig TLS configuration', () => {
  it('enforces rejectUnauthorized: true for remote hosts and loads custom CA certificate when present', () => {
    const tempDir = fs.mkdtempSync(path.join(__dirname, 'tmp-cert-'));
    const certPath = path.join(tempDir, 'supabase-ca.crt');
    fs.writeFileSync(certPath, '-----BEGIN CERTIFICATE-----\nFAKE_CA\n-----END CERTIFICATE-----\n');

    try {
      const remoteConfig = buildPoolConfig(
        'postgresql://postgres.ref:pass@aws-0-ap-south-1.pooler.supabase.com:5432/postgres',
        10,
        certPath
      );
      expect(remoteConfig.ssl).toEqual({
        rejectUnauthorized: true,
        ca: '-----BEGIN CERTIFICATE-----\nFAKE_CA\n-----END CERTIFICATE-----\n',
      });

      const localConfig = buildPoolConfig(
        'postgresql://postgres:postgres@localhost:5433/event_booking_test',
        5,
        certPath
      );
      expect(localConfig.ssl).toBeUndefined();
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('loads inline PEM certificate from DATABASE_SSL_CA environment variable when set', () => {
    const prev = process.env.DATABASE_SSL_CA;
    process.env.DATABASE_SSL_CA =
      '-----BEGIN CERTIFICATE-----\\nINLINE_ENV_CA\\n-----END CERTIFICATE-----';

    try {
      const config = buildPoolConfig(
        'postgresql://postgres.ref:pass@aws-0-ap-south-1.pooler.supabase.com:5432/postgres',
        5
      );
      expect(config.ssl).toEqual({
        rejectUnauthorized: true,
        ca: '-----BEGIN CERTIFICATE-----\nINLINE_ENV_CA\n-----END CERTIFICATE-----',
      });
    } finally {
      if (prev === undefined) delete process.env.DATABASE_SSL_CA;
      else process.env.DATABASE_SSL_CA = prev;
    }
  });
});
