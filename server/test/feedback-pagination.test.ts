import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

describe('feedback and pagination layers', () => {
  it('checks revocation only for authorized administrative reads and fails closed', async () => {
    const verify = vi.fn(async (token: string, checkRevoked?: boolean) => {
      if (checkRevoked && token === 'revoked') throw { code: 'auth/id-token-revoked' };
      if (checkRevoked && token === 'unavailable') throw { code: 'auth/internal-error' };
      return { uid: token };
    });
    const feedback = {
      isAdmin: vi.fn(async (identity: { uid: string }) => identity.uid !== 'member'),
      create: vi.fn(async () => true),
      list: vi.fn(async () => ({ items: [], total: 0 })),
      get: vi.fn(async () => null),
    };
    const api = request(createApp({ verify, profiles: {} as never, feedback }));
    await api.get('/feedback').set('Authorization', 'Bearer member').expect(403);
    expect(verify).not.toHaveBeenCalledWith('member', true);
    await api.get('/feedback').set('Authorization', 'Bearer revoked').expect(401);
    await api.get('/feedback/550e8400-e29b-41d4-a716-446655440000')
      .set('Authorization', 'Bearer revoked').expect(401);
    await api.get('/feedback').set('Authorization', 'Bearer unavailable').expect(503);
    expect(feedback.list).not.toHaveBeenCalled();
    expect(feedback.get).not.toHaveBeenCalled();
    await api.get('/feedback').set('Authorization', 'Bearer admin').expect(200);
    expect(verify).toHaveBeenCalledWith('admin', true);
  });

  it('limits writes per account and all API requests per client IP', async () => {
    const feedback = {
      isAdmin: vi.fn(async () => false),
      create: vi.fn(async () => true),
      list: vi.fn(async () => ({ items: [], total: 0 })),
      get: vi.fn(async () => null),
    };
    const api = request(createApp({
      verify: async token => ({ uid: token }), profiles: {} as never, feedback, behindCaddy: true,
    }));
    const post = (token: string, ip: string) => api.post('/feedback')
      .set('X-Forwarded-For', ip)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Erro', description: 'Detalhes', type: 'bug' });

    for (let count = 0; count < 90; count++) await post('alice', '192.0.2.1').expect(201);
    await post('alice', '192.0.2.2').expect('Retry-After', /^\d+$/).expect(429);
    await post('bob', '192.0.2.1').expect(201);
    expect(feedback.create).toHaveBeenCalledTimes(91);

    for (let count = 91; count < 300; count++) {
      await api.get('/profile').set('X-Forwarded-For', '192.0.2.1').expect(401);
    }
    await api.get('/profile').set('X-Forwarded-For', '192.0.2.1').expect('Retry-After', /^\d+$/).expect(429);
    await api.get('/profile').set('X-Forwarded-For', '192.0.2.2').expect(401);
  });

  it('authorizes every administrative request and validates feedback input', async () => {
    let admin = false;
    const feedback = {
      isAdmin: vi.fn(async () => admin),
      create: vi.fn(async () => true),
      list: vi.fn(async () => ({ items: [], total: 0 })),
      get: vi.fn(async () => null),
    };
    const app = createApp({
      verify: async (token) => ({ uid: token }),
      profiles: {} as never,
      feedback,
    });
    expect((await request(app).get('/feedback')).status).toBe(401);
    expect(
      (
        await request(app)
          .post('/feedback')
          .set('Authorization', 'Bearer alice')
          .send({ title: ' ', description: 'texto', type: 'bug' })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .post('/feedback')
          .set('Authorization', 'Bearer alice')
          .send({ title: 'Erro', description: 'Detalhes', type: 'bug' })
      ).status,
    ).toBe(201);
    expect(feedback.create).toHaveBeenCalledWith(
      { uid: 'alice' },
      { title: 'Erro', description: 'Detalhes', type: 'bug' },
    );
    expect((await request(app).get('/feedback').set('Authorization', 'Bearer alice')).status).toBe(
      403,
    );
    admin = true;
    expect(
      (
        await request(app)
          .get('/feedback?page=1&size=20&type=bug')
          .set('Authorization', 'Bearer alice')
      ).status,
    ).toBe(200);
    expect(feedback.list).toHaveBeenCalledWith(1, 20, 'bug');
    expect(
      (await request(app).get('/feedback?size=13').set('Authorization', 'Bearer alice')).status,
    ).toBe(400);
    admin = false;
    expect((await request(app).get('/feedback').set('Authorization', 'Bearer alice')).status).toBe(
      403,
    );
  });
  it('passes validated pagination and authenticated identity to the repository', async () => {
    const pagination = {
      page: vi.fn(async () => ({ items: [], total: 0 })),
      sources: vi.fn(async () => null),
    };
    const app = createApp({
      verify: async (token) => ({ uid: token }),
      profiles: {} as never,
      pagination,
    });
    expect(
      (
        await request(app)
          .get('/pages/combatants?page=2&search=%C3%81ria&type=player')
          .set('Authorization', 'Bearer alice')
      ).status,
    ).toBe(200);
    expect(pagination.page).toHaveBeenCalledWith(
      { uid: 'alice' },
      'combatants',
      2,
      'aria',
      'player',
    );
    expect(
      (await request(app).get('/pages/combatants?page=0').set('Authorization', 'Bearer alice'))
        .status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .get('/pages/combat/not-uuid/sources')
          .set('Authorization', 'Bearer alice')
      ).status,
    ).toBe(404);
  });
});
