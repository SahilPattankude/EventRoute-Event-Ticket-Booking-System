import { IPasswordHasher } from '../interfaces/auth';
import { IEventRepository, IUserRepository } from '../interfaces/repositories';
import { Clock } from '../types/domain';

/**
 * Idempotently seeds the admin user account from configured credentials.
 */
export async function seedAdminUser(
  _userRepo: IUserRepository,
  _passwordHasher: IPasswordHasher,
  _email: string | undefined,
  _password: string | undefined
): Promise<'created' | 'exists'> {
  throw new Error('Not implemented');
}

/**
 * Idempotently seeds realistic upcoming demo events in non-production environments.
 */
export async function seedDemoEvents(
  _eventRepo: IEventRepository,
  _clock: Clock,
  _nodeEnv: string | undefined
): Promise<number> {
  throw new Error('Not implemented');
}
