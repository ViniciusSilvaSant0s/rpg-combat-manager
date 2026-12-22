import type { Identity } from './profile.js';

export interface CombatantInput { name: string; type: 'player' | 'npc'; characterId: string | null; maximumHitPoints: number; armorClass: number }
export interface Combatant extends CombatantInput { id: string }
export interface Combatants {
  share?(identity: Identity, id: string): Promise<string | null>;
  unshare?(identity: Identity, id: string): Promise<boolean>;
  preview?(code: string): Promise<CombatantInput | null>;
  importShared?(identity: Identity, code: string): Promise<Combatant | null>;
  list(identity: Identity): Promise<Combatant[] | null>;
  hasProfile(identity: Identity): Promise<boolean>;
  countCombats(identity: Identity, id: string): Promise<number | null>;
  create(identity: Identity, input: CombatantInput): Promise<Combatant>;
  update(identity: Identity, id: string, input: CombatantInput): Promise<Combatant | null>;
  delete(identity: Identity, id: string): Promise<boolean>;
}
