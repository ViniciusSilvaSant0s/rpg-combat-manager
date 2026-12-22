import { Prisma } from '../generated/prisma/client.js';
import type { CombatSummary } from '../models/pagination.js';
import { database } from '../database.js';
import type { Pagination } from '../models/pagination.js';
const accented = 'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ';
const folded = 'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC';
export const pagination: Pagination = {
  async sources(identity, id) {
    const combat = await database().combat.findFirst({
      where: { id, userId: identity.uid },
      select: {
        participants: {
          select: {
            combatant: {
              select: {
                id: true,
                name: true,
                type: true,
                characterId: true,
                maximumHitPoints: true,
                armorClass: true,
              },
            },
          },
        },
      },
    });
    if (!combat) return null;
    return [
      ...new Map(
        combat.participants.map(({ combatant }) => [
          combatant.id,
          {
            ...combatant,
            maximumHitPoints: Number(combatant.maximumHitPoints),
            armorClass: Number(combatant.armorClass),
          },
        ]),
      ).values(),
    ];
  },
  async page(identity, kind, page, search, type) {
    const pattern = '%' + search.replace(/[\\%_]/g, '\\$&') + '%';
    const offset = (page - 1) * 30;
    const db = database();
    if (kind === 'combatants') {
      const filter = Prisma.sql`FROM combatants WHERE user_id = ${identity.uid}
        AND (${type === 'all'} OR type::text = ${type})
        AND lower(translate(name, ${accented}, ${folded})) LIKE ${pattern}`;
      const [counts, rows] = await db.$transaction([
        db.$queryRaw<{ total: bigint }[]>`SELECT count(*) AS total ${filter}`,
        db.$queryRaw<{
          id: string;
          name: string;
          type: 'player' | 'npc';
          character_id: string | null;
          maximum_hit_points: bigint;
          armor_class: bigint;
        }[]>`SELECT id, name, type, character_id, maximum_hit_points, armor_class
          ${filter} ORDER BY created_at, id LIMIT 30 OFFSET ${offset}`,
      ], { isolationLevel: 'RepeatableRead' });
      return {
        items: rows.map(row => ({
          id: row.id,
          name: row.name,
          type: row.type,
          characterId: row.character_id,
          maximumHitPoints: Number(row.maximum_hit_points),
          armorClass: Number(row.armor_class),
        })),
        total: Number(counts[0].total),
      };
    }

    const filter = Prisma.sql`FROM combats WHERE user_id = ${identity.uid}
      AND lower(translate(title, ${accented}, ${folded})) LIKE ${pattern}`;
    type SummaryRow = Omit<CombatSummary, 'participantCount'> & { participantCount: bigint };
    const [counts, rows] = await db.$transaction([
      db.$queryRaw<{ total: bigint }[]>`SELECT count(*) AS total ${filter}`,
      db.$queryRaw<SummaryRow[]>`
        SELECT entry.id, entry.title, entry.description, entry.started,
          (SELECT count(*) FROM combat_participants WHERE combat_id = entry.id) AS "participantCount"
        FROM (SELECT id, title, description, started, created_at ${filter}
          ORDER BY created_at, id LIMIT 30 OFFSET ${offset}) entry
        ORDER BY entry.created_at, entry.id`,
    ], { isolationLevel: 'RepeatableRead' });
    return {
      items: rows.map(row => ({ ...row, participantCount: Number(row.participantCount) })),
      total: Number(counts[0].total),
    };
  },
};
