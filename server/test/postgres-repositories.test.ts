import { randomUUID } from 'node:crypto';
import { afterAll, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { profiles } from '../src/repositories/profiles.js';
import { closeDatabase, database } from '../src/database.js';

const url = process.env.TEST_DATABASE_URL;
const integration = it.runIf(Boolean(url));

integration('persists profiles and combats, isolates ownership, and updates the turn atomically', async () => {
  process.env.DATABASE_URL = url!;
  const alice = randomUUID();
  const bob = randomUUID();
  const app = createApp({ verify: async uid => ({ uid }), profiles });
  const api = request(app);
  const token = (uid: string) => `Bearer ${uid}`;
  const nickname = `Hero_${alice.slice(0, 8)}`;
  const birthDate = '2000-01-01';

  try {
    const profile = await api.post('/profile').set('Authorization', token(alice)).send({ nickname, birthDate }).expect(201);
    expect(profile.body).toMatchObject({ id: alice, birthDate });
    await api.post('/profile').set('Authorization', token(bob)).send({ nickname: nickname.toUpperCase(), birthDate }).expect(409);
    await api.post('/profile').set('Authorization', token(bob)).send({ nickname: `${nickname}_2`, birthDate }).expect(201);
    await api.patch('/profile').set('Authorization', token(alice)).send({ birthDate: '2001-02-03' }).expect(200);

    const stats = { name: 'Aria', type: 'player', characterId: null, maximumHitPoints: 5_000_000_000, armorClass: 15 };
    const aria = (await api.post('/combatants').set('Authorization', token(alice)).send(stats).expect(201)).body;
    const goblin = (await api.post('/combatants').set('Authorization', token(alice)).send({ ...stats, name: 'Goblin' }).expect(201)).body;
    const combat = (await api.post('/combats').set('Authorization', token(alice)).send({ title: 'Floresta' }).expect(201)).body;
    expect(aria.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(combat.id).toMatch(/^[0-9a-f-]{36}$/);
    await api.get(`/combats/${combat.id}`).set('Authorization', token(bob)).expect(404);
    await api.delete(`/combatants/${aria.id}`).set('Authorization', token(bob)).expect(404);

    const first = randomUUID();
    const second = randomUUID();
    const participant = { currentHitPoints: 4_000_000_000, additionalHitPoints: 6_000_000_000, initiative: null, naturalInitiative: null, conditions: ['prone'] };
    const state = { ...combat, started: true, currentParticipantId: first, participants: [
      { ...participant, id: first, combatantId: aria.id },
      { ...participant, id: second, combatantId: goblin.id },
    ] };
    const save = () => api.put(`/combats/${combat.id}`).set('Authorization', token(alice)).send(state);
    const results = await Promise.all([save(), save()]);
    expect(results.map(r => r.status).sort()).toEqual([200, 409]);

    const saved = await api.get(`/combats/${combat.id}`).set('Authorization', token(alice)).expect(200);
    expect(saved.body.participants).toEqual(state.participants);
    const count = await api.get(`/combatants/${aria.id}/combats/count`).set('Authorization', token(alice)).expect(200);
    expect(count.body.count).toBe(1);
    await api.put(`/combatants/${aria.id}`).set('Authorization', token(alice)).send({ ...stats, maximumHitPoints: 10 }).expect(200);
    const reduced = await api.get(`/combats/${combat.id}`).set('Authorization', token(alice)).expect(200);
    expect(reduced.body.participants[0]).toMatchObject({ currentHitPoints: 10, additionalHitPoints: 9_999_999_990 });
    await api.delete(`/combatants/${aria.id}`).set('Authorization', token(alice)).expect(204);
    const remaining = await api.get(`/combats/${combat.id}`).set('Authorization', token(alice)).expect(200);
    expect(remaining.body).toMatchObject({ currentParticipantId: second, version: 4, participants: [state.participants[1]] });
    await api.delete(`/combats/${combat.id}`).set('Authorization', token(alice)).expect(204);
  } finally {
    await database().$transaction(async tx => {
      const userId = { in: [alice, bob] };
      await tx.combat.updateMany({ where: { userId }, data: { currentParticipantId: null } });
      await tx.combat.deleteMany({ where: { userId } });
      await tx.combatant.deleteMany({ where: { userId } });
      await tx.appUser.deleteMany({ where: { id: userId } });
    });
  }
});

afterAll(closeDatabase);
