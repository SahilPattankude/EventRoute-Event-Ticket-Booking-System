import crypto from 'node:crypto';
import { CreateUserInput, IUserRepository } from '../../src/interfaces/repositories';
import { Clock, User } from '../../src/types/domain';
import { AppError } from '../../src/utils/errors';
import { normalizeEmail } from '../../src/utils/pgHelpers';

export class FakeClock implements Clock {
  private current: Date;

  constructor(initial: Date = new Date('2026-12-12T10:00:00.000Z')) {
    this.current = new Date(initial.getTime());
  }

  now(): Date {
    return new Date(this.current.getTime());
  }

  setNow(date: Date): void {
    this.current = new Date(date.getTime());
  }
}

export class FakeUserRepository implements IUserRepository {
  private readonly users: User[] = [];

  async create(input: CreateUserInput): Promise<User> {
    const email = normalizeEmail(input.email);
    if (this.users.some((u) => u.email === email)) {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    }

    const user: User = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      email,
      passwordHash: input.passwordHash,
      role: input.role,
      createdAt: new Date(),
    };
    this.users.push(user);
    return { ...user };
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = normalizeEmail(email);
    const found = this.users.find((u) => u.email === normalized);
    return found ? { ...found } : null;
  }

  async findById(id: string): Promise<User | null> {
    const found = this.users.find((u) => u.id === id);
    return found ? { ...found } : null;
  }

  seed(user: User): void {
    this.users.push({ ...user, email: normalizeEmail(user.email) });
  }
}
