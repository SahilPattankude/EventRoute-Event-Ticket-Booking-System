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
});
