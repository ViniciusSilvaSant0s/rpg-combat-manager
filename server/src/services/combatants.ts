import type { Identity } from '../models/profile.js';
import type { CombatantInput, Combatants } from '../models/combatant.js';

function validateCombatant(value: unknown): CombatantInput | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const integer = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 9999999999;
  if (typeof v.name !== 'string' || !v.name.trim() || v.name.trim().length > 255 || (v.type !== 'player' && v.type !== 'npc') || !(v.characterId === null || (typeof v.characterId === 'string' && /^character-(1|2|3|4|5|7|8|9|10)$/.test(v.characterId))) || !integer(v.maximumHitPoints) || !integer(v.armorClass)) return null;
  return { name: v.name.trim(), type: v.type, characterId: v.characterId as string | null, maximumHitPoints: v.maximumHitPoints as number, armorClass: v.armorClass as number };
}

function parseId(value: unknown) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function listCombatants(combatants: Combatants, identity: Identity) {
  return combatants.list(identity);
}

export function hasProfile(combatants: Combatants, identity: Identity) {
  return combatants.hasProfile(identity);
}

export function countCombatantCombats(combatants: Combatants, identity: Identity, rawId: unknown) {
  const id = parseId(rawId);
  if (id === null) return null;
  return combatants.countCombats(identity, id);
}

export async function createCombatant(combatants: Combatants, identity: Identity, body: unknown) {
  const input = validateCombatant(body);
  if (!input) return 'invalid-input' as const;
  return combatants.create(identity, input);
}

export async function updateCombatant(combatants: Combatants, identity: Identity, rawId: unknown, body: unknown) {
  const input = validateCombatant(body);
  if (!input) return 'invalid-input' as const;
  const id = parseId(rawId);
  if (id === null) return null;
  return combatants.update(identity, id, input);
}

export function removeCombatant(combatants: Combatants, identity: Identity, rawId: unknown) {
  const id = parseId(rawId);
  if (id === null) return false;
  return combatants.delete(identity, id);
}
