import { database, isDatabaseError, writeTransaction } from '../database.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { Combat, Combats } from '../models/combat.js';

const details = {
  participants: {
    orderBy: { position: 'asc' },
    include: { conditions: { orderBy: { conditionId: 'asc' } } },
  },
} satisfies Prisma.CombatInclude;

function combat(row: Prisma.CombatGetPayload<{ include: typeof details }>): Combat {
  const { id, title, description, started, currentParticipantId, version } = row;
  return {
    id, title, description, started, currentParticipantId, version: Number(version),
    participants: row.participants.map(p => ({
      id: p.id,
      combatantId: p.combatantId,
      currentHitPoints: Number(p.currentHitPoints),
      additionalHitPoints: p.additionalHitPoints === null ? null : Number(p.additionalHitPoints),
      additionalArmorClass: Number(p.additionalArmorClass),
      initiative: p.initiative === null ? null : Number(p.initiative),
      naturalInitiative: p.naturalInitiative === 1 || p.naturalInitiative === 20 ? p.naturalInitiative : null,
      conditions: p.conditions.map(c => c.conditionId),
    })),
  };
}

export const combats: Combats = {
  async list(identity) {
    return database().$transaction(async tx => {
      const rows = await tx.combat.findMany({
        where: { userId: identity.uid }, include: details, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });
      return rows.map(combat);
    }, { isolationLevel: 'RepeatableRead' });
  },
  async get(identity, id) {
    return database().$transaction(async tx => {
      const row = await tx.combat.findUnique({ where: { id, userId: identity.uid }, include: details });
      return row && combat(row);
    }, { isolationLevel: 'RepeatableRead' });
  },
  async create(identity, title, description) {
    return combat(await database().combat.create({ data: { userId: identity.uid, title, description }, include: details }));
  },
  async update(identity, id, input) {
    try {
      return await writeTransaction(async tx => {
        const where = { id, userId: identity.uid };
        const current = await tx.combat.findUnique({ where, select: { version: true } });
        if (!current) return 'not-found';
        if (current.version !== BigInt(input.version)) return 'conflict';

        const sources = await tx.combatant.findMany({
          where: { userId: identity.uid, id: { in: input.participants.map(p => p.combatantId) } },
          select: { id: true, maximumHitPoints: true },
        });
        const limits = new Map(sources.map(p => [p.id, Number(p.maximumHitPoints)]));
        if (input.participants.some(p => p.currentHitPoints > (limits.get(p.combatantId) ?? -Infinity))) {
          return 'invalid-participant';
        }

        await tx.combat.update({ where, data: { currentParticipantId: null } });
        await tx.combatParticipant.deleteMany({ where: { combatId: id } });
        for (const [position, p] of input.participants.entries()) {
          await tx.combatParticipant.create({
            data: {
              id: p.id, combatId: id, combatantId: p.combatantId, position,
              currentHitPoints: p.currentHitPoints, additionalHitPoints: p.additionalHitPoints, additionalArmorClass: p.additionalArmorClass ?? 0,
              initiative: p.initiative, naturalInitiative: p.naturalInitiative,
              conditions: { create: p.conditions.map(conditionId => ({ conditionId })) },
            },
          });
        }
        await tx.combat.update({
          where,
          data: {
            title: input.title, description: input.description, started: input.started,
            currentParticipantId: input.currentParticipantId, version: { increment: 1 },
          },
        });
        return { ...input, id, version: input.version + 1 };
      });
    } catch (error) {
      if (isDatabaseError(error, 'P2002')) return 'invalid-participant';
      throw error;
    }
  },
  async delete(identity, id) {
    return writeTransaction(async tx => {
      const where = { id, userId: identity.uid };
      await tx.combat.updateMany({ where, data: { currentParticipantId: null } });
      const { count } = await tx.combat.deleteMany({ where });
      return count > 0;
    });
  },
};
