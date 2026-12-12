import { AuthResult, AuthTokenPayload, IPasswordHasher, ITokenService } from '../interfaces/auth';
import { IUserRepository } from '../interfaces/repositories';
import { Clock } from '../types/domain';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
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

  async register(_input: RegisterInput): Promise<AuthResult> {
    void this.userRepo;
    void this.passwordHasher;
    void this.tokenService;
    void this.clock;
    throw new Error('Not implemented');
  }

  async login(_input: LoginInput): Promise<AuthResult> {
    throw new Error('Not implemented');
  }

  verifyToken(_token: string): AuthTokenPayload {
    throw new Error('Not implemented');
  }
}
