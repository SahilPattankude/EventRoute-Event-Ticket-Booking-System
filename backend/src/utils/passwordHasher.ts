import { IPasswordHasher } from '../interfaces/auth';

/**
 * Password hasher backed by bcrypt.
 */
export class BcryptPasswordHasher implements IPasswordHasher {
  constructor(private readonly saltRounds = 10) {}

  async hash(_plainText: string): Promise<string> {
    void this.saltRounds;
    throw new Error('Not implemented');
  }

  async compare(_plainText: string, _hash: string): Promise<boolean> {
    throw new Error('Not implemented');
  }
}
