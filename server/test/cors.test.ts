import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import type { Profiles } from '../src/models/profile.js';

const app = createApp({
  verify: async uid => ({ uid }),
  profiles: {} as Profiles,
  corsOrigin: 'https://rpg-combat-manager.com.br',
});

describe('CORS', () => {
  it('permite preflight da origem configurada', async () => {
    const response = await request(app).options('/profile')
      .set('Origin', 'https://rpg-combat-manager.com.br')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization,content-type');
    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe('https://rpg-combat-manager.com.br');
    expect(response.headers['access-control-allow-headers'].toLowerCase()).toContain('authorization');
  });

  it('não autoriza uma origem diferente', async () => {
    const response = await request(app).get('/health').set('Origin', 'https://example.com');
    expect(response.headers['access-control-allow-origin']).not.toBe('https://example.com');
  });
});
