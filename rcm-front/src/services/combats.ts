import { firebaseAuth } from '../auth/firebase'
import type { ConditionId } from '../conditions'
import { api } from './api'

export type Participant = { id: string; combatantId: string; currentHitPoints: number; additionalHitPoints: number | null; additionalArmorClass?: number; initiative: number | null; naturalInitiative: 1 | 20 | null; conditions: ConditionId[] }
export type SavedCombat = { id: string; title: string; description: string | null; started: boolean; currentParticipantId: string | null; version: number; participants: Participant[] }
export type CombatSummary = Pick<SavedCombat, 'id' | 'title' | 'description' | 'started'> & { participantCount: number }
export class CombatConflict extends Error {}
async function token() { const user = firebaseAuth().currentUser; if (!user) throw new Error('Sessão encerrada'); return user.getIdToken() }
async function read<T>(response: Response): Promise<T> { if (response.status === 409) throw new CombatConflict(); if (!response.ok) throw new Error('Não foi possível concluir.'); return response.json() as Promise<T> }
export const combatsService = {
  async page(page: number, search = '') { const query = new URLSearchParams({ page: String(page), search }); return read<{ items: CombatSummary[]; total: number }>(await api.get(`/pages/combats?${query}`, await token())) },
  async list() { return read<SavedCombat[]>(await api.get('/combats', await token())) },
  async get(id: string) { return read<SavedCombat>(await api.get(`/combats/${id}`, await token())) },
  async create(title: string, description: string | null) { return read<SavedCombat>(await api.post('/combats', { title, description }, await token())) },
  async update(combat: SavedCombat) { return read<SavedCombat>(await api.put(`/combats/${combat.id}`, combat, await token())) },
  async remove(id: string) { const response = await api.delete(`/combats/${id}`, await token()); if (!response.ok) throw new Error('Não foi possível excluir.') },
}
