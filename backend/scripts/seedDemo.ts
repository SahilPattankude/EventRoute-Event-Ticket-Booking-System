import dotenv from 'dotenv';
import { createPool } from '../src/database/pool';
import { seedDemoEvents } from '../src/database/seeder';
import { PgEventRepository } from '../src/repositories/pgEventRepository';
import { SystemClock } from '../src/utils/clock';

dotenv.config();

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('seed:demo refuses to run when NODE_ENV=production');
  }

  const pool = createPool(databaseUrl);
  try {
    const eventRepo = new PgEventRepository(pool);
    const created = await seedDemoEvents(
      eventRepo,
      new SystemClock(),
      process.env.NODE_ENV
    );
    console.log(`Seeded ${created} demo upcoming event(s).`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('Demo seed failed:', error);
  process.exit(1);
});
