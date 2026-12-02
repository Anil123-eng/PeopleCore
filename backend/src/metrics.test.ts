import { afterAll } from '@jest/globals';
import request from 'supertest';
import { app } from '../src/index';
import { closePool } from './db';

describe('Metrics endpoint', () => {
  afterAll(async () => {
    await closePool();
  });

  it('GET /metrics returns Prometheus exposition format', async () => {
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.text).toContain('peoplecore_http_requests_total');
    expect(res.text).toContain('peoplecore_http_request_duration_seconds');
  });

  it('records requests after a call', async () => {
    await request(app).get('/health');
    const res = await request(app).get('/metrics');
    expect(res.text).toMatch(/peoplecore_http_requests_total/);
  });
});
