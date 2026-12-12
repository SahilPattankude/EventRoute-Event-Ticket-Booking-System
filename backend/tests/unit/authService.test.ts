import { AuthService } from '../../src/services/authService';
import { BcryptPasswordHasher } from '../../src/utils/passwordHasher';
import { JwtTokenService } from '../../src/utils/jwtTokenService';
import { FakeClock, FakeUserRepository } from '../fakes/fakeRepositories';

describe('AuthService', () => {
  const jwtSecret = 'test-secret-key-that-is-at-least-32-characters-long';

  function createSut() {
    const userRepo = new FakeUserRepository();
    const passwordHasher = new BcryptPasswordHasher(4);
    const tokenService = new JwtTokenService(jwtSecret, '1h');
    const clock = new FakeClock(new Date('2026-12-12T10:00:00.000Z'));
    const authService = new AuthService(userRepo, passwordHasher, tokenService, clock);
    return { userRepo, passwordHasher, tokenService, clock, authService };
  }

  it('registers a normal user, hashes password, and returns JWT without passwordHash', async () => {
    const { authService, userRepo } = createSut();

    const result = await authService.register({
      name: 'Alice',
      email: '  Alice@Example.com ',
      password: 'Password123!',
    });

    expect(result.token).toBeTruthy();
    expect(result.user).toEqual({
      id: expect.any(String),
      name: 'Alice',
      email: 'alice@example.com',
      role: 'user',
    });
    expect((result.user as unknown as Record<string, unknown>).passwordHash).toBeUndefined();

    const stored = await userRepo.findByEmail('alice@example.com');
    expect(stored).not.toBeNull();
    expect(stored!.passwordHash).not.toBe('Password123!');
  });

  it('rejects duplicate email registration regardless of casing', async () => {
    const { authService } = createSut();

    await authService.register({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    await expect(
      authService.register({
        name: 'Alice 2',
        email: 'ALICE@example.com',
        password: 'Password456!',
      })
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'EMAIL_TAKEN',
    });
  });

  it('authenticates existing user and returns generic error for wrong email or password', async () => {
    const { authService } = createSut();

    await authService.register({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'SecretPassword1',
    });

    const loginResult = await authService.login({
      email: 'BOB@example.com',
      password: 'SecretPassword1',
    });

    expect(loginResult.token).toBeTruthy();
    expect(loginResult.user.email).toBe('bob@example.com');
    expect((loginResult.user as unknown as Record<string, unknown>).passwordHash).toBeUndefined();

    await expect(
      authService.login({
        email: 'unknown@example.com',
        password: 'SecretPassword1',
      })
    ).rejects.toMatchObject({
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password',
    });

    await expect(
      authService.login({
        email: 'bob@example.com',
        password: 'WrongPassword',
      })
    ).rejects.toMatchObject({
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password',
    });
  });

  it('verifies valid JWT tokens and rejects invalid or expired tokens', async () => {
    const { authService, userRepo, passwordHasher, clock } = createSut();

    const registered = await authService.register({
      name: 'Charlie',
      email: 'charlie@example.com',
      password: 'Password123!',
    });

    const payload = authService.verifyToken(registered.token);
    expect(payload).toMatchObject({
      userId: registered.user.id,
      email: 'charlie@example.com',
      role: 'user',
    });

    expect(() => authService.verifyToken('invalid.jwt.token')).toThrow(/Invalid or expired/i);

    const expiredService = new AuthService(
      userRepo,
      passwordHasher,
      new JwtTokenService(jwtSecret, '0s'),
      clock
    );
    const expiredLogin = await expiredService.login({
      email: 'charlie@example.com',
      password: 'Password123!',
    });
    expect(() => expiredService.verifyToken(expiredLogin.token)).toThrow(
      /Invalid or expired/i
    );
  });
});
