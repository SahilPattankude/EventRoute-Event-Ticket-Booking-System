import express, { Request, Response } from 'express';
import request from 'supertest';
import { authenticate, requireRole } from '../../src/middleware/authMiddleware';
import { errorHandler } from '../../src/middleware/errorHandler';
import { AuthService } from '../../src/services/authService';
import { JwtTokenService } from '../../src/utils/jwtTokenService';
import { BcryptPasswordHasher } from '../../src/utils/passwordHasher';
import { FakeClock, FakeUserRepository } from '../fakes/fakeRepositories';

describe('Authentication & Authorization Middleware', () => {
  const jwtSecret = 'test-secret-key-that-is-at-least-32-characters-long';

  function buildSut(expiresIn = '1h') {
    const userRepo = new FakeUserRepository();
    const tokenService = new JwtTokenService(jwtSecret, expiresIn);
    const authService = new AuthService(
      userRepo,
      new BcryptPasswordHasher(4),
      tokenService,
      new FakeClock()
    );

    const app = express();
    app.get('/protected', authenticate(authService), (req: Request, res: Response) => {
      res.status(200).json({ user: req.user });
    });
    app.post(
      '/admin-only',
      authenticate(authService),
      requireRole('admin'),
      (_req: Request, res: Response) => {
        res.status(200).json({ ok: true });
      }
    );
    app.use(errorHandler);

    return { app, tokenService };
  }

  it('rejects missing, malformed, invalid, or expired Bearer tokens with 401', async () => {
    const { app } = buildSut();

    const missing = await request(app).get('/protected');
    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe('UNAUTHORIZED');

    const basic = await request(app)
      .get('/protected')
      .set('Authorization', 'Basic abc123');
    expect(basic.status).toBe(401);

    const emptyBearer = await request(app)
      .get('/protected')
      .set('Authorization', 'Bearer   ');
    expect(emptyBearer.status).toBe(401);

    const invalid = await request(app)
      .get('/protected')
      .set('Authorization', 'Bearer invalid.token.value');
    expect(invalid.status).toBe(401);

    const { app: expiredApp, tokenService: expiredTokens } = buildSut('0s');
    const expiredToken = expiredTokens.sign({
      userId: 'u1',
      email: 'u1@example.com',
      role: 'user',
    });
    const expired = await request(expiredApp)
      .get('/protected')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expired.status).toBe(401);
  });

  it('attaches authenticated user payload on valid Bearer token', async () => {
    const { app, tokenService } = buildSut();
    const token = tokenService.sign({
      userId: 'u1',
      email: 'user@example.com',
      role: 'user',
    });

    const response = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      userId: 'u1',
      email: 'user@example.com',
      role: 'user',
    });
  });

  it('rejects non-admin user with 403 FORBIDDEN and allows admin on requireRole("admin")', async () => {
    const { app, tokenService } = buildSut();
    const userToken = tokenService.sign({
      userId: 'u1',
      email: 'user@example.com',
      role: 'user',
    });
    const adminToken = tokenService.sign({
      userId: 'a1',
      email: 'admin@example.com',
      role: 'admin',
    });

    const forbidden = await request(app)
      .post('/admin-only')
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');

    const allowed = await request(app)
      .post('/admin-only')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body).toEqual({ ok: true });
  });
});
