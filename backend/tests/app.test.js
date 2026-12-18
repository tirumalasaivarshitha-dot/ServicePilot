import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('ServicePilot API', () => {
  it('returns a healthy status', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });

  it('rejects protected auth access without a bearer token', async () => {
    const response = await request(app).get('/api/auth/me');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects ticket access without authentication', async () => {
    const response = await request(app).get('/api/tickets');
    expect(response.status).toBe(401);
  });
});
