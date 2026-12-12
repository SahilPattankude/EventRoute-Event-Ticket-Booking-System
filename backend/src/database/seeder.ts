import { IPasswordHasher } from '../interfaces/auth';
import {
  CreateEventInput,
  IEventRepository,
  IUserRepository,
} from '../interfaces/repositories';
import { Clock } from '../types/domain';
import { normalizeEmail } from '../utils/pgHelpers';

/**
 * Idempotently seeds the admin user account from configured credentials.
 */
export async function seedAdminUser(
  userRepo: IUserRepository,
  passwordHasher: IPasswordHasher,
  email: string | undefined,
  password: string | undefined
): Promise<'created' | 'exists'> {
  const normalized = email ? normalizeEmail(email) : '';
  if (!normalized) {
    throw new Error('ADMIN_EMAIL is required to seed admin user');
  }
  if (!password || password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters');
  }

  const existing = await userRepo.findByEmail(normalized);
  if (existing) {
    return 'exists';
  }

  const passwordHash = await passwordHasher.hash(password);
  await userRepo.create({
    name: 'System Admin',
    email: normalized,
    passwordHash,
    role: 'admin',
  });

  return 'created';
}

/**
 * Idempotently seeds realistic upcoming demo events in non-production environments.
 */
export async function seedDemoEvents(
  eventRepo: IEventRepository,
  clock: Clock,
  nodeEnv: string | undefined
): Promise<number> {
  if (nodeEnv === 'production') {
    throw new Error('seed:demo refuses to run when NODE_ENV=production');
  }

  const baseTime = clock.now().getTime();
  const dayMs = 24 * 60 * 60 * 1000;

  const samples: CreateEventInput[] = [
    {
      code: 'MUM-SYMPH-2026',
      name: 'Mumbai Philharmonic Monsoon Gala',
      venue: 'NCPA Jamshed Bhabha Theatre, Mumbai',
      category: 'concert',
      startsAt: new Date(baseTime + 7 * dayMs),
      ticketPrice: 149900,
      seatsAvailable: 120,
    },
    {
      code: 'BLR-TSCONF-2026',
      name: 'India TypeScript & Systems Summit',
      venue: 'BIEC Convention Hall, Bengaluru',
      category: 'conference',
      startsAt: new Date(baseTime + 14 * dayMs),
      ticketPrice: 249900,
      seatsAvailable: 250,
    },
    {
      code: 'DEL-CRICKET-2026',
      name: 'Capital T20 Floodlight Clash',
      venue: 'Arun Jaitley Stadium, New Delhi',
      category: 'sports',
      startsAt: new Date(baseTime + 21 * dayMs),
      ticketPrice: 99900,
      seatsAvailable: 300,
    },
    {
      code: 'PNQ-THEATRE-2026',
      name: 'Midnight Stage: Classic Drama Showcase',
      venue: 'Bal Gandharva Rang Mandir, Pune',
      category: 'theatre',
      startsAt: new Date(baseTime + 28 * dayMs),
      ticketPrice: 75000,
      seatsAvailable: 80,
    },
    {
      code: 'HYD-INDIE-2026',
      name: 'Deccan Indie Acoustic Night',
      venue: 'Shilpakala Vedika, Hyderabad',
      category: 'concert',
      startsAt: new Date(baseTime + 35 * dayMs),
      ticketPrice: 129900,
      seatsAvailable: 45,
    },
  ];

  let createdCount = 0;
  for (const sample of samples) {
    const existing = await eventRepo.findByCode(sample.code);
    if (existing) {
      continue;
    }
    await eventRepo.create(sample);
    createdCount += 1;
  }

  return createdCount;
}
