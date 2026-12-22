import type { Combatant } from './combatant.js';
import type { Identity } from './profile.js';
export type PageKind = 'combatants' | 'combats';
export interface CombatSummary {
  id: string;
  title: string;
  description: string | null;
  started: boolean;
  participantCount: number;
}
export interface Page<T> {
  items: T[];
  total: number;
}
export interface Pagination {
  page(
    identity: Identity,
    kind: PageKind,
    page: number,
    search: string,
    type: string,
  ): Promise<Page<Combatant> | Page<CombatSummary>>;
  sources(identity: Identity, id: string): Promise<Combatant[] | null>;
}
