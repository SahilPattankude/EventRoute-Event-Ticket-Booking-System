import request from 'supertest';
import { createApp } from '../../src/app';
import { AuthService } from '../../src/services/authService';
import { BcryptPasswordHasher } from '../../src/utils/passwordHasher';
import { JwtTokenService } from '../../src/utils/jwtTokenService';
import { FakeClock, FakeUserRepository } from '../fakes/fakeRepositories';

describe('Auth REST Endpoints', () => {
  const jwtSecret = 'test-secret-key-that-is-at-least-32-characters-long';

  function buildTestApp(loginMax = 50) {
    const userRepo = new FakeUserRepository();
    const authService = new AuthService(
      userRepo,
      new BcryptPasswordHasher(4),
      new JwtTokenService(jwtSecret, '1h'),
      new FakeClock()
    );
    const app = createApp({
      corsOrigin: 'http://localhost:5173',
      loginRateLimit: { windowMs: 60_000, max: loginMax },
      authService,
    });
    return { app, userRepo, authService };
  }

  it('POST /api/auth/register creates a normal user even if role=admin is supplied', async () => {
    const { app } = buildTestApp();

    const response = await request(app)
      .post('/api/auth/register')
      .set('Origin', 'http://localhost:5173')
      .send({
        name: 'Jane Doe',
        email: 'jane@example.com',
        password: 'Password123!',
        role: 'admin',
      });

    expect(response.status).toBe(201);
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).toEqual({
      id: expect.any(String),
      name: 'Jane Doe',
      email: 'jane@example.com',
      role: 'user',
    });
    expect(response.body.user.passwordHash).toBeUndefined();
  });

  it('POST /api/auth/register validates input and returns standardized 400 error', async () => {
    const { app } = buildTestApp();

    const response = await request(app).post('/api/auth/register').send({
      name: '',
      email: 'not-an-email',
      password: 'short',
    });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: expect.any(String),
      },
    });
  });

  it('POST /api/auth/register returns 409 EMAIL_TAKEN for duplicate email', async () => {
    const { app } = buildTestApp();

    await request(app).post('/api/auth/register').send({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'Password123!',
    });

    const dup = await request(app).post('/api/auth/register').send({
      name: 'Jane Again',
      email: 'JANE@example.com',
      password: 'Password123!',
    });

    expect(dup.status).toBe(409);
    expect(dup.body).toEqual({
      error: {
        code: 'EMAIL_TAKEN',
        message: expect.any(String),
      },
    });
  });

  it('POST /api/auth/login succeeds and rejects invalid credentials with generic 401', async () => {
    const { app } = buildTestApp();

    await request(app).post('/api/auth/register').send({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'Password123!',
    });

    const ok = await request(app).post('/api/auth/login').send({
      email: 'jane@example.com',
      password: 'Password123!',
    });

    expect(ok.status).toBe(200);
    expect(ok.body.token).toEqual(expect.any(String));
    expect(ok.body.user.passwordHash).toBeUndefined();

    const bad = await request(app).post('/api/auth/login').send({
      email: 'jane@example.com',
      password: 'WrongPassword1',
    });

    expect(bad.status).toBe(401);
    expect(bad.body).toEqual({
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      },
    });
  });

  it('POST /api/auth/login enforces rate limiting with 429', async () => {
    const { app } = buildTestApp(2);

    await request(app).post('/api/auth/login').send({
      email: 'a@example.com',
      password: 'Password123!',
    });
    await request(app).post('/api/auth/login').send({
      email: 'a@example.com',
      password: 'Password123!',
    });
    const blocked = await request(app).post('/api/auth/login').send({
      email: 'a@example.com',
      password: 'Password123!',
    });

    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: expect.any(String),
      },
    });
  });
});
