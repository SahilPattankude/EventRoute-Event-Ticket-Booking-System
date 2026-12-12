import { AuthTokenPayload, ITokenService } from '../interfaces/auth';

/**
 * JWT token signer and verifier.
 */
export class JwtTokenService implements ITokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string
  ) {}

  sign(_payload: AuthTokenPayload): string {
    void this.secret;
    void this.expiresIn;
    throw new Error('Not implemented');
  }

  verify(_token: string): AuthTokenPayload {
    void this.secret;
    throw new Error('Not implemented');
  }
}
