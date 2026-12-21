import { database, writeTransaction } from '../database.js';
import type { Combatant as Row } from '../generated/prisma/client.js';
import type { Combatant, Combatants } from '../models/combatant.js';

function combatant(row: Row): Combatant {
  const { id, name, type, characterId, maximumHitPoints, armorClass } = row;
  return { id, name, type, characterId, maximumHitPoints: Number(maximumHitPoints), armorClass: Number(armorClass) };
}

function initiativeRank(value: number | null) {
  return value === 20 ? 0 : value === 1 ? 2 : 1;
}

export const combatants: Combatants = {
  async list(identity) {
    const row = await database().appUser.findUnique({
      where: { id: identity.uid },
      select: { combatants: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] } },
    });
    return row ? row.combatants.map(combatant) : null;
  },
  async countCombats(identity, id) {
    const row = await database().combatant.findUnique({
      where: { id, userId: identity.uid },
      select: { participants: { distinct: ['combatId'], select: { combatId: true } } },
    });
    return row?.participants.length ?? null;
  },
  async hasProfile(identity) {
    return Boolean(await database().appUser.findUnique({ where: { id: identity.uid }, select: { id: true } }));
  },
  async create(identity, input) {
    return combatant(await database().combatant.create({ data: { ...input, userId: identity.uid } }));
  },
  async update(identity, id, input) {
    return writeTransaction(async tx => {
      const { count } = await tx.combatant.updateMany({ where: { id, userId: identity.uid }, data: input });
      if (!count) return null;
      await tx.combat.updateMany({
        where: { userId: identity.uid, participants: { some: { combatantId: id } } },
        data: { version: { increment: 1 } },
      });
      // Prisma updates cannot compute a value from two columns of the same row.
      await tx.$executeRaw`
        UPDATE combat_participants
        SET additional_hit_points = LEAST(9007199254740991, COALESCE(additional_hit_points, 0) + current_hit_points - ${input.maximumHitPoints}::bigint),
            current_hit_points = ${input.maximumHitPoints}::bigint
        WHERE combatant_id = ${id}::uuid AND current_hit_points > ${input.maximumHitPoints}::bigint
      `;
      return { id, ...input };
    });
  },
  async delete(identity, id) {
    return writeTransaction(async tx => {
      const where = { id, userId: identity.uid };
      if (!await tx.combatant.findUnique({ where, select: { id: true } })) return false;

      const affected = await tx.combat.findMany({
        where: { userId: identity.uid, participants: { some: { combatantId: id } } },
        include: { participants: { orderBy: [{ initiative: { sort: 'desc', nulls: 'last' } }, { position: 'asc' }, { id: 'asc' }] } },
      });
      for (const row of affected) {
        const participants = row.participants.sort((a, b) => initiativeRank(a.naturalInitiative) - initiativeRank(b.naturalInitiative));
        const index = participants.findIndex(p => p.id === row.currentParticipantId);
        let next = row.currentParticipantId;
        if (participants[index]?.combatantId === id) {
          const wrapped = [...participants.slice(index + 1), ...participants.slice(0, index)];
          next = wrapped.find(p => p.combatantId !== id)?.id ?? null;
        }
        await tx.combat.update({
          where: { id: row.id },
          data: { currentParticipantId: next, version: { increment: 1 } },
        });
      }
      await tx.combatParticipant.deleteMany({ where: { combatantId: id } });
      await tx.combatant.delete({ where });
      return true;
    });
  },
};
