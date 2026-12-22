import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

describe('feedback and pagination layers', () => {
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
