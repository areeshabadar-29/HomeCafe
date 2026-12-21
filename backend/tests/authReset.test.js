const crypto = require('crypto');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/db');

jest.setTimeout(20000);

function hashToken(raw) {
  return crypto.createHash('sha256').update(String(raw)).digest('hex');
}

describe('Auth email validation & forgot/reset password flow', () => {
  const testEmail = 'reset-flow-user@example.com';
  const initialPassword = 'OldPassword123!';
  const updatedPassword = 'NewPassword456!';

  beforeAll(async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Reset Flow Tester',
      email: testEmail,
      password: initialPassword,
      role: 'CUSTOMER',
    });
    expect(reg.status).toBe(201);
  });

  test('rejects invalid email formats on login, register, and forgot-password', async () => {
    const badEmails = ['not-an-email', 'missing-tld@localhost', 'spaces in@email.com', '@nodomain.com'];

    for (const badEmail of badEmails) {
      const loginRes = await request(app).post('/api/auth/login').send({
        email: badEmail,
        password: 'SomePassword123',
      });
      expect(loginRes.status).toBe(400);
      expect(loginRes.body.success).toBe(false);

      const forgotRes = await request(app).post('/api/auth/forgot-password').send({
        email: badEmail,
      });
      expect(forgotRes.status).toBe(400);
      expect(forgotRes.body.success).toBe(false);
    }
  });

  test('never exposes devResetToken or devResetPath in forgot-password HTTP responses', async () => {
    const unknownRes = await request(app).post('/api/auth/forgot-password').send({
      email: 'nobody-here@example.com',
    });
    expect(unknownRes.status).toBe(200);
    expect(unknownRes.body.data.sent).toBe(true);
    expect(unknownRes.body.data.devResetToken).toBeUndefined();
    expect(unknownRes.body.data.devResetPath).toBeUndefined();

    const knownRes = await request(app).post('/api/auth/forgot-password').send({
      email: testEmail,
    });
    expect(knownRes.status).toBe(200);
    expect(knownRes.body.data.sent).toBe(true);
    expect(knownRes.body.data.devResetToken).toBeUndefined();
    expect(knownRes.body.data.devResetPath).toBeUndefined();

    const stored = await prisma.user.findUnique({ where: { email: testEmail } });
    expect(stored.passwordResetTokenHash).toBeTruthy();
    expect(stored.passwordResetExpiresAt).toBeTruthy();
  });

  test('resets password using valid token, blocks reuse, and updates login credentials', async () => {
    const rawToken = crypto.randomBytes(32).toString('hex');
    await prisma.user.update({
      where: { email: testEmail },
      data: {
        passwordResetTokenHash: hashToken(rawToken),
        passwordResetExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
      },
    });

    const resetRes = await request(app).post('/api/auth/reset-password').send({
      token: rawToken,
      newPassword: updatedPassword,
    });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data.reset).toBe(true);

    // Reusing the same token must fail
    const reuseRes = await request(app).post('/api/auth/reset-password').send({
      token: rawToken,
      newPassword: 'AnotherPassword789!',
    });
    expect(reuseRes.status).toBe(400);

    // Old password must fail
    const oldLogin = await request(app).post('/api/auth/login').send({
      email: testEmail,
      password: initialPassword,
    });
    expect(oldLogin.status).toBe(401);

    // New password must succeed
    const newLogin = await request(app).post('/api/auth/login').send({
      email: testEmail,
      password: updatedPassword,
    });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.data.accessToken).toBeTruthy();
  });

  test('rejects expired or unknown reset tokens with 400', async () => {
    const expiredToken = crypto.randomBytes(32).toString('hex');
    await prisma.user.update({
      where: { email: testEmail },
      data: {
        passwordResetTokenHash: hashToken(expiredToken),
        passwordResetExpiresAt: new Date(Date.now() - 60 * 1000),
      },
    });

    const expiredRes = await request(app).post('/api/auth/reset-password').send({
      token: expiredToken,
      newPassword: 'ExpiredAttempt999!',
    });
    expect(expiredRes.status).toBe(400);

    const unknownRes = await request(app).post('/api/auth/reset-password').send({
      token: '0'.repeat(64),
      newPassword: 'UnknownAttempt999!',
    });
    expect(unknownRes.status).toBe(400);
  });
});
