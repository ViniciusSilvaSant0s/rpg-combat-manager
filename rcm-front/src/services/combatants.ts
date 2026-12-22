import { firebaseAuth } from '../auth/firebase'
import type { SavedCombatant } from '../combatantsContext'
import { api } from './api'

export type CombatantInput = Omit<SavedCombatant, 'id'>

async function token() {
  const user = firebaseAuth().currentUser
  if (!user) throw new Error('Sessão encerrada')
  return user.getIdToken()
}

async function read<T>(response: Response): Promise<T> {
  if (!response.ok) throw new Error('Não foi possível concluir. Tente novamente.')
  return response.json() as Promise<T>
}

export const combatantsService = {
  async forCombat(id: string): Promise<SavedCombatant[]> {
    return read(await api.get(`/pages/combat/${id}/sources`, await token()))
  },
  async page(page: number, search = '', type = 'all'): Promise<{ items: SavedCombatant[]; total: number }> {
    const query = new URLSearchParams({ page: String(page), search, type })
    return read(await api.get(`/pages/combatants?${query}`, await token()))
  },
  async share(id: string): Promise<string> {
    return (await read<{ code: string }>(await api.post(`/combatants/${id}/share`, {}, await token()))).code
  },
  async unshare(id: string): Promise<void> {
    const response = await api.delete(`/combatants/${id}/share`, await token())
    if (!response.ok) throw new Error('Não foi possível desativar.')
  },
  async preview(code: string): Promise<CombatantInput> {
    return read(await api.post('/combatants/shared/preview', { code }, await token()))
  },
  async importShared(code: string): Promise<SavedCombatant> {
    return read(await api.post('/combatants/shared/import', { code }, await token()))
  },
  async countCombats(id: string): Promise<number> {
    const result = await read<{ count: number }>(await api.get(`/combatants/${id}/combats/count`, await token()))
    return result.count
  },
  async list(): Promise<SavedCombatant[]> {
    return read(await api.get('/combatants', await token()))
  },
  async create(input: CombatantInput): Promise<SavedCombatant> {
    return read(await api.post('/combatants', input, await token()))
  },
  async update(id: string, input: CombatantInput): Promise<SavedCombatant> {
    return read(await api.put(`/combatants/${id}`, input, await token()))
  },
  async remove(id: string): Promise<void> {
    const response = await api.delete(`/combatants/${id}`, await token())
    if (!response.ok) throw new Error('Não foi possível concluir. Tente novamente.')
  },
}
