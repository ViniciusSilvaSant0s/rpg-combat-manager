import type { Identity } from './profile.js';

export interface ParticipantInput {
  id: string;
  combatantId: string;
  currentHitPoints: number;
  additionalHitPoints: number | null;
  additionalArmorClass?: number;
  initiative: number | null;
  naturalInitiative: 1 | 20 | null;
  conditions: string[];
}
export interface CombatState {
  title: string;
  description: string | null;
  started: boolean;
  currentParticipantId: string | null;
  version: number;
  participants: ParticipantInput[];
}
export interface Combat extends CombatState { id: string }
export type CombatWriteResult = Combat | 'not-found' | 'conflict' | 'invalid-participant';
export interface Combats {
  list(identity: Identity): Promise<Combat[]>;
  get(identity: Identity, id: string): Promise<Combat | null>;
  create(identity: Identity, title: string, description: string | null): Promise<Combat>;
  update(identity: Identity, id: string, state: CombatState): Promise<CombatWriteResult>;
  delete(identity: Identity, id: string): Promise<boolean>;
}
