import request from 'supertest';
import { createApp } from '../../src/app';

describe('Express Application Health & Security Baseline', () => {
  it('returns 200 ok on GET /api/health with helmet security headers', async () => {
    const app = createApp();
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('supports comma-separated CORS_ORIGIN values for multi-environment Vercel deployment', async () => {
    const app = createApp({
      corsOrigin: 'http://localhost:3000, https://eventroute.vercel.app',
    });

    const allowed = await request(app)
      .get('/api/health')
      .set('Origin', 'https://eventroute.vercel.app');
    expect(allowed.headers['access-control-allow-origin']).toBe(
      'https://eventroute.vercel.app'
    );

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('returns standardized JSON 404 NOT_FOUND for unknown routes', async () => {
    const app = createApp();
    const response = await request(app).get('/api/unknown-route');

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(/application\/json/i);
    expect(response.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Endpoint not found',
      },
    });
  });
});
