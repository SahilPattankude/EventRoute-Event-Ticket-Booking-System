import jwt, { SignOptions } from 'jsonwebtoken';
import { AuthTokenPayload, ITokenService } from '../interfaces/auth';
import { UserRole } from '../types/domain';
import { AppError } from './errors';

interface RawJwtPayload {
  userId?: unknown;
  email?: unknown;
  role?: unknown;
}

function isUserRole(value: unknown): value is UserRole {
  return value === 'user' || value === 'admin';
}

/**
 * JWT token signer and verifier.
 */
export class JwtTokenService implements ITokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string
  ) {}

  sign(payload: AuthTokenPayload): string {
    const options: SignOptions = {
      expiresIn: this.expiresIn as SignOptions['expiresIn'],
    };
    return jwt.sign(payload, this.secret, options);
  }

  verify(token: string): AuthTokenPayload {
    try {
      const decoded = jwt.verify(token, this.secret);
      if (typeof decoded !== 'object' || decoded === null) {
        throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token');
      }

      const raw = decoded as RawJwtPayload;
      if (
        typeof raw.userId !== 'string' ||
        typeof raw.email !== 'string' ||
        !isUserRole(raw.role)
      ) {
        throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token');
      }

      return {
        userId: raw.userId,
        email: raw.email,
        role: raw.role,
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token');
    }
  }
}
