const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/db');
const env = require('../src/config/env');
const authenticate = require('../src/middleware/authenticate');
const { containsCI } = require('../src/utils/prismaSearch');
const { SEED_IDS, authHeaderForUserId } = require('./helpers/testFixtures');

describe('Full-stack security hardening (Headers, Sanitization, DoS Limits, Secrets & Suspension)', () => {
  test('sets strict security headers and strips X-Powered-By', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(res.headers['permissions-policy']).toContain('camera=()');
    expect(res.headers['x-permitted-cross-domain-policies']).toBe('none');
  });

  test('sets Cache-Control: no-store on private and authenticated API endpoints', async () => {
    const customerAuth = await authHeaderForUserId(SEED_IDS.customerId);
    const res = await request(app).get('/api/auth/me').set('Authorization', customerAuth);

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.headers['pragma']).toBe('no-cache');
  });

  test('strips prototype-pollution keys and handles HTTP Parameter Pollution safely', async () => {
    // Send duplicate query keys (HPP) and verify clean response
    const hppRes = await request(app).get('/api/cafes?page=1&page=2&sort=newest&sort=nearest');
    expect(hppRes.status).toBe(200);

    // Attempt prototype-pollution payload in JSON body
    const pollRes = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"__proto__":{"polluted":true},"email":"not-valid","password":"short"}');
    expect(pollRes.status).toBe(400);
    expect(({}).polluted).toBeUndefined();
  });

  test('rejects malformed JSON with clean 400 and oversized payload (>100kb) with 413', async () => {
    const malformed = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken-json"');
    expect(malformed.status).toBe(400);
    expect(malformed.body.message).toMatch(/malformed json/i);
    expect(malformed.body.stack).toBeUndefined();

    const oversizedPayload = { email: 'a@b.com', password: 'x'.repeat(120 * 1024) };
    const tooLarge = await request(app).post('/api/auth/login').send(oversizedPayload);
    expect(tooLarge.status).toBe(413);
  });

  test('blocks suspended/inactive users immediately once auth cache is invalidated', async () => {
    const userEmail = `suspended-${Date.now()}@homecafe.local`;
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Temp Account',
      email: userEmail,
      password: 'ValidPassword!2026',
      role: 'CUSTOMER',
    });
    expect(reg.status).toBe(201);
    const { user, accessToken } = reg.body.data;

    // Works while active
    const okRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(okRes.status).toBe(200);

    // Admin suspends user & invalidates cache -> next request blocked immediately with 403
    await prisma.user.update({ where: { id: user.id }, data: { isActive: false } });
    authenticate.invalidateUserAuthCache(user.id);

    const blockedRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(blockedRes.status).toBe(403);
  });

  test('fails closed on startup when production JWT secrets are missing, weak, or identical', () => {
    expect(() =>
      env.validateProductionSecrets({
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: 'short',
        JWT_REFRESH_SECRET: 'another-valid-secret-that-is-32-chars-long',
      })
    ).toThrow(/JWT_ACCESS_SECRET/);

    expect(() =>
      env.validateProductionSecrets({
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: 'replace-with-a-long-random-secret',
        JWT_REFRESH_SECRET: 'another-valid-secret-that-is-32-chars-long',
      })
    ).toThrow(/JWT_ACCESS_SECRET/);

    const sameSecret = 'a-very-long-identical-secret-string-32chars';
    expect(() =>
      env.validateProductionSecrets({
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: sameSecret,
        JWT_REFRESH_SECRET: sameSecret,
      })
    ).toThrow(/distinct/);

    expect(() =>
      env.validateProductionSecrets({
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: 'strong-production-access-secret-key-2026',
        JWT_REFRESH_SECRET: 'strong-production-refresh-secret-key-2026',
      })
    ).not.toThrow();
  });

  test('applies mode: insensitive for PostgreSQL search while preserving SQL Server compatibility', () => {
    expect(containsCI('biryani', 'postgresql://user:pass@ep-demo.neon.tech/neondb')).toEqual({
      contains: 'biryani',
      mode: 'insensitive',
    });
    expect(containsCI('biryani', 'sqlserver://localhost:1433;database=homecafe')).toEqual({
      contains: 'biryani',
    });
  });

  test('rejects NoSQL operator injection payload on /api/auth/login with clean 400 (not 500) and zero stack trace', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send({
        email: { $ne: null },
        password: { $ne: null },
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.stack).toBeUndefined();
  });

  test('enforces strict Address IDOR ownership (returns 403 when another user edits or deletes)', async () => {
    const ownerAuth = await authHeaderForUserId(SEED_IDS.ownerId);
    const customerAuth = await authHeaderForUserId(SEED_IDS.customerId);

    // Customer creates a saved address
    const created = await request(app)
      .post('/api/addresses')
      .set('Authorization', customerAuth)
      .send({
        label: 'HOME',
        addressText: 'House 77, Gulberg III, Lahore',
        lat: 31.5102,
        lng: 74.3441,
      });
    expect(created.status).toBe(201);
    const addressId = created.body.data.address.id;

    // Different user tries to update, set default, or delete it -> strictly 403 Forbidden
    const patchRes = await request(app)
      .patch(`/api/addresses/${addressId}`)
      .set('Authorization', ownerAuth)
      .send({ addressText: 'Tampered Address 999' });
    expect(patchRes.status).toBe(403);

    const defRes = await request(app)
      .patch(`/api/addresses/${addressId}/default`)
      .set('Authorization', ownerAuth);
    expect(defRes.status).toBe(403);

    const delRes = await request(app)
      .delete(`/api/addresses/${addressId}`)
      .set('Authorization', ownerAuth);
    expect(delRes.status).toBe(403);

    // Original owner can still delete their own address
    const ownDelRes = await request(app)
      .delete(`/api/addresses/${addressId}`)
      .set('Authorization', customerAuth);
    expect(ownDelRes.status).toBe(200);
  });
});
