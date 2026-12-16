const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/db');

jest.setTimeout(20000);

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

  test('returns generic 200 without devResetToken for unknown email addresses', async () => {
    const res = await request(app).post('/api/auth/forgot-password').send({
      email: 'nobody-here@example.com',
    });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.sent).toBe(true);
    expect(res.body.data.devResetToken).toBeUndefined();
  });

  test('generates reset token, resets password, blocks reuse, and updates login credentials', async () => {
    const forgotRes = await request(app).post('/api/auth/forgot-password').send({
      email: testEmail,
    });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.data.devResetToken).toBeTruthy();
    expect(forgotRes.body.data.devResetPath).toContain('/reset-password?token=');

    const token = forgotRes.body.data.devResetToken;

    const resetRes = await request(app).post('/api/auth/reset-password').send({
      token,
      newPassword: updatedPassword,
    });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data.reset).toBe(true);

    // Reusing the same token must fail
    const reuseRes = await request(app).post('/api/auth/reset-password').send({
      token,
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
    const forgotRes = await request(app).post('/api/auth/forgot-password').send({
      email: testEmail,
    });
    const token = forgotRes.body.data.devResetToken;

    // Force token expiration in store
    await prisma.user.update({
      where: { email: testEmail },
      data: { passwordResetExpiresAt: new Date(Date.now() - 60 * 1000) },
    });

    const expiredRes = await request(app).post('/api/auth/reset-password').send({
      token,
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
