import express from 'express';
import request from 'supertest';
import { errorHandler } from '../../src/middleware/errorHandler';
import { AppError } from '../../src/utils/errors';

describe('Centralized Error Handler', () => {
  function buildApp() {
    const app = express();
    app.use(express.json());

    app.get('/app-error', (_req, _res, next) => {
      next(new AppError(409, 'EVENT_CODE_TAKEN', 'Code taken'));
    });

    app.post('/echo', (req, res) => {
      res.status(200).json(req.body);
    });

    app.get('/unexpected', (_req, _res, next) => {
      next(new Error('SELECT * FROM users password_hash secret-leak'));
    });

    app.use(errorHandler);
    return app;
  }

  it('formats AppError cleanly with expected HTTP status and code', async () => {
    const res = await request(buildApp()).get('/app-error');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: { code: 'EVENT_CODE_TAKEN', message: 'Code taken' },
    });
  });

  it('returns 400 INVALID_JSON on malformed JSON payload', async () => {
    const res = await request(buildApp())
      .post('/echo')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: { code: 'INVALID_JSON', message: 'Malformed JSON request body' },
    });
  });

  it('returns 413 PAYLOAD_TOO_LARGE on oversized JSON payload', async () => {
    const res = await request(buildApp())
      .post('/echo')
      .send({ data: 'x'.repeat(150 * 1024) });

    expect(res.status).toBe(413);
    expect(res.body).toEqual({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request payload is too large' },
    });
  });

  it('hides internal error messages and stack traces on unexpected errors', async () => {
    const res = await request(buildApp()).get('/unexpected');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
    });
    expect(JSON.stringify(res.body)).not.toContain('password_hash');
  });
});
