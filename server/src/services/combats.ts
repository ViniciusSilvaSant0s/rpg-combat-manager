import { isUuid, parseUuid } from '../models/uuid.js';
import type { CombatState, Combats, ParticipantInput } from '../models/combat.js';
import type { Identity } from '../models/profile.js';

const validVersion = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) > 0;
const int = (n: unknown): n is number => Number.isSafeInteger(n) && Math.abs(n as number) <= 9999999999;
function metadata(value: any): { title: string; description: string | null } | null {
  if (!value || typeof value.title !== 'string' || !value.title.trim() || value.title.trim().length > 255 || !(value.description == null || (typeof value.description === 'string' && value.description.length <= 4000))) return null;
  return { title: value.title.trim(), description: value.description || null };
}
function state(value: any): CombatState | null {
  const meta = metadata(value);
  if (!meta || typeof value.started !== 'boolean' || !validVersion(value.version) || !(value.currentParticipantId === null || isUuid(value.currentParticipantId)) || !Array.isArray(value.participants)) return null;
  if (!value.participants.every((p: ParticipantInput) => p && isUuid(p.id) && isUuid(p.combatantId) && int(p.currentHitPoints) && (p.additionalHitPoints === null || (Number.isSafeInteger(p.additionalHitPoints) && p.additionalHitPoints >= 0)) && (p.additionalArmorClass === undefined || (int(p.additionalArmorClass) && p.additionalArmorClass >= 0)) && (p.initiative === null || int(p.initiative)) && (p.naturalInitiative === null || p.naturalInitiative === 1 || p.naturalInitiative === 20) && Array.isArray(p.conditions) && p.conditions.every(c => typeof c === 'string' && /^[a-z0-9-]{1,64}$/.test(c)) && new Set(p.conditions).size === p.conditions.length)) return null;
  const participants = value.participants.map((p: ParticipantInput) => ({
    ...p, additionalArmorClass: p.additionalArmorClass ?? 0, id: p.id.toLowerCase(), combatantId: p.combatantId.toLowerCase(),
  })) as ParticipantInput[];
  const currentParticipantId = value.currentParticipantId?.toLowerCase() ?? null;
  if (new Set(participants.map(p => p.id)).size !== participants.length || (currentParticipantId !== null && !participants.some(p => p.id === currentParticipantId))) return null;
  return { ...meta, started: value.started, version: value.version, currentParticipantId, participants };
}

export function listCombats(combats: Combats, identity: Identity) {
  return combats.list(identity);
}

export async function getCombat(combats: Combats, identity: Identity, rawId: unknown) {
  const id = parseUuid(rawId);
  if (id === null) return null;
  return combats.get(identity, id);
}

export async function createCombat(combats: Combats, identity: Identity, body: unknown) {
  const input = metadata(body);
  if (!input) return 'invalid-input' as const;
  return combats.create(identity, input.title, input.description);
}

export async function updateCombat(combats: Combats, identity: Identity, rawId: unknown, body: unknown) {
  const id = parseUuid(rawId);
  if (id === null) return 'not-found' as const;
  const input = state(body);
  if (!input) return 'invalid-input' as const;
  return combats.update(identity, id, input);
}

export async function removeCombat(combats: Combats, identity: Identity, rawId: unknown) {
  const id = parseUuid(rawId);
  if (id === null) return false;
  return combats.delete(identity, id);
}
