const request = require('supertest');
const app = require('../src/app');
const { SEED_IDS, authHeaderForUserId } = require('./helpers/testFixtures');
const { detectImageMimeFromMagicBytes } = require('../src/middleware/upload');

jest.setTimeout(25000);

function extractRefreshCookie(res) {
  const setCookies = res.headers['set-cookie'] || [];
  const raw = setCookies.find((c) => c.startsWith('hc_refresh='));
  return raw ? raw.split(';')[0] : null;
}

describe('Security hardening (Tokens, Super Admin, Helmet, CORS, Magic Bytes, Login Rate Limit)', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env.NODE_ENV = originalEnv.NODE_ENV;
    process.env.CLIENT_URL = originalEnv.CLIENT_URL;
    if (originalEnv.SUPER_ADMIN_SETUP_SECRET === undefined) {
      delete process.env.SUPER_ADMIN_SETUP_SECRET;
    } else {
      process.env.SUPER_ADMIN_SETUP_SECRET = originalEnv.SUPER_ADMIN_SETUP_SECRET;
    }
  });

  test('rotates refresh token on /auth/refresh, blocks replayed old token, and revokes on logout', async () => {
    const email = 'refresh-security-tester@example.com';
    const password = 'SecurePassword123!';

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Refresh Tester',
      email,
      password,
      role: 'CUSTOMER',
    });
    expect(reg.status).toBe(201);
    const firstCookie = extractRefreshCookie(reg);
    expect(firstCookie).toBeTruthy();

    // Refresh rotates the token
    const refresh1 = await request(app).post('/api/auth/refresh').set('Cookie', firstCookie);
    expect(refresh1.status).toBe(200);
    expect(refresh1.body.data.accessToken).toBeTruthy();
    const secondCookie = extractRefreshCookie(refresh1);
    expect(secondCookie).toBeTruthy();
    expect(secondCookie).not.toBe(firstCookie);

    // Replaying the old rotated cookie must fail with 401
    const replay = await request(app).post('/api/auth/refresh').set('Cookie', firstCookie);
    expect(replay.status).toBe(401);

    // Log in again and verify logout revokes refresh token permanently
    const login = await request(app).post('/api/auth/login').send({ email, password });
    expect(login.status).toBe(200);
    const activeCookie = extractRefreshCookie(login);
    expect(activeCookie).toBeTruthy();

    const logoutRes = await request(app).post('/api/auth/logout').set('Cookie', activeCookie);
    expect(logoutRes.status).toBe(200);

    const refreshAfterLogout = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', activeCookie);
    expect(refreshAfterLogout.status).toBe(401);
  });

  test('blocks /auth/super-admin/claim without valid setupSecret and permanently disables once claimed', async () => {
    delete process.env.SUPER_ADMIN_SETUP_SECRET;
    const blockedNoSecret = await request(app).post('/api/auth/super-admin/claim').send({
      name: 'Attempt Admin',
      email: 'admin-attempt1@example.com',
      password: 'AdminPassword123!',
    });
    expect(blockedNoSecret.status).toBe(403);

    process.env.SUPER_ADMIN_SETUP_SECRET = 'top-secret-bootstrap-2026';
    const blockedWrongSecret = await request(app).post('/api/auth/super-admin/claim').send({
      name: 'Attempt Admin',
      email: 'admin-attempt2@example.com',
      password: 'AdminPassword123!',
      setupSecret: 'wrong-secret',
    });
    expect(blockedWrongSecret.status).toBe(403);

    const claimed = await request(app).post('/api/auth/super-admin/claim').send({
      name: 'Legit Super Admin',
      email: 'real-superadmin@example.com',
      password: 'AdminPassword123!',
      setupSecret: 'top-secret-bootstrap-2026',
    });
    expect(claimed.status).toBe(201);
    expect(claimed.body.data.user.role).toBe('SUPER_ADMIN');

    // Second claim must be permanently blocked even with the correct secret
    const secondClaim = await request(app).post('/api/auth/super-admin/claim').send({
      name: 'Second Admin',
      email: 'second-superadmin@example.com',
      password: 'AdminPassword123!',
      setupSecret: 'top-secret-bootstrap-2026',
    });
    expect(secondClaim.status).toBe(403);
  });

  test('sets Helmet Content-Security-Policy (allowing Leaflet tiles) and X-Frame-Options: DENY', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['content-security-policy']).toContain('tile.openstreetmap.org');
  });

  test('fails closed on CORS in production when CLIENT_URL is empty', async () => {
    process.env.NODE_ENV = 'production';
    process.env.CLIENT_URL = '';

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();

    process.env.CLIENT_URL = 'https://homecafe.example.com';
    const allowed = await request(app)
      .get('/api/health')
      .set('Origin', 'https://homecafe.example.com');
    expect(allowed.headers['access-control-allow-origin']).toBe('https://homecafe.example.com');
  });

  test('validates binary image magic bytes and rejects spoofed PNG uploads with 400', async () => {
    expect(detectImageMimeFromMagicBytes(Buffer.from('not an image at all'))).toBeNull();
    expect(
      detectImageMimeFromMagicBytes(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d])
      )
    ).toBe('image/png');
    expect(
      detectImageMimeFromMagicBytes(
        Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01])
      )
    ).toBe('image/jpeg');

    const ownerAuth = await authHeaderForUserId(SEED_IDS.ownerId);
    const spoofedRes = await request(app)
      .post(`/api/cafes/${SEED_IDS.cafeId}/foods`)
      .set('Authorization', ownerAuth)
      .field('name', 'Spoofed Image Dish')
      .field('price', '350')
      .attach('image', Buffer.from('<html><script>alert(1)</script></html>'), {
        filename: 'fake.png',
        contentType: 'image/png',
      });

    expect(spoofedRes.status).toBe(400);
    expect(spoofedRes.body.message).toMatch(/magic|valid JPEG, PNG, or WebP/i);
  });

  test('enforces strict login rate limit (10 failed attempts / 15 min per IP+email)', async () => {
    const email = 'bruteforce-target@example.com';
    for (let i = 0; i < 10; i++) {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email, password: 'WrongPassword!' });
      expect(res.status).toBe(401);
    }

    const eleventh = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'WrongPassword!' });
    expect(eleventh.status).toBe(429);
  });
});
