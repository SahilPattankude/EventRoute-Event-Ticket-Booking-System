import {
  AuthResult,
  AuthTokenPayload,
  IPasswordHasher,
  ITokenService,
} from '../interfaces/auth';
import { IUserRepository } from '../interfaces/repositories';
import { Clock, PublicUser, User } from '../types/domain';
import { AppError } from '../utils/errors';
import { normalizeEmail } from '../utils/pgHelpers';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

/**
 * Handles user registration, authentication, and token verification.
 */
export class AuthService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly tokenService: ITokenService,
    private readonly clock: Clock
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    const existing = await this.userRepo.findByEmail(email);
    if (existing) {
      throw new AppError(
        409,
        'EMAIL_TAKEN',
        'An account with this email already exists'
      );
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    // Registration always assigns the standard 'user' role to prevent self-escalation.
    const user = await this.userRepo.create({
      name: input.name.trim(),
      email,
      passwordHash,
      role: 'user',
    });

    return this.buildAuthResult(user);
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    const user = await this.userRepo.findByEmail(email);

    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const matches = await this.passwordHasher.compare(
      input.password,
      user.passwordHash
    );
    if (!matches) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    return this.buildAuthResult(user);
  }

  verifyToken(token: string): AuthTokenPayload {
    return this.tokenService.verify(token);
  }

  private buildAuthResult(user: User): AuthResult {
    void this.clock.now();
    const token = this.tokenService.sign({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      token,
      user: toPublicUser(user),
    };
  }
}
