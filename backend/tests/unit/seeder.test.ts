import { seedAdminUser, seedDemoEvents } from '../../src/database/seeder';
import { BcryptPasswordHasher } from '../../src/utils/passwordHasher';
import {
  FakeClock,
  FakeEventRepository,
  FakeUserRepository,
} from '../fakes/fakeRepositories';

describe('Admin & Demo Seeders', () => {
  it('seedAdminUser creates admin idempotently and rejects missing credentials', async () => {
    const userRepo = new FakeUserRepository();
    const hasher = new BcryptPasswordHasher(4);

    await expect(seedAdminUser(userRepo, hasher, undefined, 'Password123!')).rejects.toThrow(
      /ADMIN_EMAIL/i
    );

    const first = await seedAdminUser(
      userRepo,
      hasher,
      'Admin@Example.com',
      'AdminSecret123!'
    );
    expect(first).toBe('created');

    const admin = await userRepo.findByEmail('admin@example.com');
    expect(admin?.role).toBe('admin');

    const second = await seedAdminUser(
      userRepo,
      hasher,
      'admin@example.com',
      'AdminSecret123!'
    );
    expect(second).toBe('exists');
  });

  it('seedDemoEvents refuses production environment and creates upcoming events idempotently', async () => {
    const eventRepo = new FakeEventRepository();
    const clock = new FakeClock(new Date('2026-12-12T10:00:00.000Z'));

    await expect(seedDemoEvents(eventRepo, clock, 'production')).rejects.toThrow(
      /production/i
    );

    const createdCount = await seedDemoEvents(eventRepo, clock, 'development');
    expect(createdCount).toBeGreaterThanOrEqual(4);

    const secondCount = await seedDemoEvents(eventRepo, clock, 'development');
    expect(secondCount).toBe(0);

    const upcoming = await eventRepo.findUpcoming(clock.now());
    expect(upcoming.length).toBe(createdCount);
  });
});
