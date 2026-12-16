const request = require('supertest');
const app = require('../src/app');
const { SEED_IDS, authHeaderForUserId } = require('./helpers/testFixtures');

describe('Phase 10: Student Tiffin Pass, Follow/Favorite, and Hall of Taste Leaderboard', () => {
  let customerAuth;

  beforeAll(async () => {
    customerAuth = await authHeaderForUserId(SEED_IDS.customerId);
  });

  test('activates Weekly 5-Day Student Tiffin Pass, skips tomorrow without losing credits, and redeems a meal', async () => {
    const createRes = await request(app)
      .post('/api/community/tiffin-passes')
      .set('Authorization', customerAuth)
      .send({
        cafeId: SEED_IDS.cafeId,
        planType: 'WEEKLY_5',
        mealSlot: 'LUNCH',
      });

    expect(createRes.status).toBe(201);
    const pass = createRes.body.data.pass;
    expect(pass.totalMeals).toBe(5);
    expect(pass.remainingMeals).toBe(5);
    expect(pass.discountPercent).toBe(10);
    expect(pass.status).toBe('ACTIVE');

    // Skip tomorrow -> remainingMeals stays 5 (credit rolled forward)
    const skipRes = await request(app)
      .post(`/api/community/tiffin-passes/${pass.id}/skip-tomorrow`)
      .set('Authorization', customerAuth);

    expect(skipRes.status).toBe(200);
    expect(skipRes.body.data.pass.remainingMeals).toBe(5);
    expect(skipRes.body.data.pass.isTomorrowSkipped).toBe(true);

    // Redeem 1 meal credit -> remainingMeals becomes 4
    const redeemRes = await request(app)
      .post(`/api/community/tiffin-passes/${pass.id}/redeem`)
      .set('Authorization', customerAuth);

    expect(redeemRes.status).toBe(200);
    expect(redeemRes.body.data.pass.remainingMeals).toBe(4);

    // Pause and resume pass
    const pauseRes = await request(app)
      .patch(`/api/community/tiffin-passes/${pass.id}/status`)
      .set('Authorization', customerAuth)
      .send({ status: 'PAUSED' });

    expect(pauseRes.status).toBe(200);
    expect(pauseRes.body.data.pass.status).toBe('PAUSED');

    // List my passes
    const listRes = await request(app)
      .get('/api/community/tiffin-passes/me')
      .set('Authorization', customerAuth);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.passes.some((p) => p.id === pass.id)).toBe(true);
  });

  test('toggles kitchen follow and favorite and surfaces data on Hall of Taste leaderboard', async () => {
    const followOn = await request(app)
      .post(`/api/community/cafes/${SEED_IDS.cafeId}/follow`)
      .set('Authorization', customerAuth);
    expect(followOn.status).toBe(200);
    expect(followOn.body.data.following).toBe(true);
    expect(followOn.body.data.followerCount).toBeGreaterThanOrEqual(1);

    const favOn = await request(app)
      .post(`/api/community/cafes/${SEED_IDS.cafeId}/favorite`)
      .set('Authorization', customerAuth);
    expect(favOn.status).toBe(200);
    expect(favOn.body.data.favorited).toBe(true);

    const lbRes = await request(app)
      .get('/api/community/leaderboard')
      .set('Authorization', customerAuth);
    expect(lbRes.status).toBe(200);
    expect(Array.isArray(lbRes.body.data.bestChefs)).toBe(true);
    expect(Array.isArray(lbRes.body.data.mostReordered)).toBe(true);
    expect(Array.isArray(lbRes.body.data.topRiders)).toBe(true);
    expect(lbRes.body.data.myFollowingIds).toContain(SEED_IDS.cafeId);
    expect(lbRes.body.data.myFavoriteIds).toContain(SEED_IDS.cafeId);

    // Toggle follow off cleanly
    const followOff = await request(app)
      .post(`/api/community/cafes/${SEED_IDS.cafeId}/follow`)
      .set('Authorization', customerAuth);
    expect(followOff.status).toBe(200);
    expect(followOff.body.data.following).toBe(false);
  });
});
