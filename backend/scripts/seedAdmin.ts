import dotenv from 'dotenv';
import { createPool } from '../src/database/pool';
import { seedAdminUser } from '../src/database/seeder';
import { PgUserRepository } from '../src/repositories/pgUserRepository';
import { BcryptPasswordHasher } from '../src/utils/passwordHasher';

dotenv.config();

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  const pool = createPool(databaseUrl);
  try {
    const userRepo = new PgUserRepository(pool);
    const hasher = new BcryptPasswordHasher(10);
    const status = await seedAdminUser(
      userRepo,
      hasher,
      process.env.ADMIN_EMAIL,
      process.env.ADMIN_PASSWORD
    );
    console.log(
      status === 'created'
        ? 'Admin user seeded successfully.'
        : 'Admin user already exists; skipped.'
    );
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('Admin seed failed:', error);
  process.exit(1);
});
