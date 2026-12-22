import { useState } from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import SavedCombatsScreen from './screens/SavedCombatsScreen'
import CombatScreen from './screens/CombatScreen'

vi.mock('./services/combats', () => ({ CombatConflict: class extends Error {}, combatsService: { list: vi.fn(), page: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), get: vi.fn() } }))
vi.mock('./services/combatants', () => ({ combatantsService: { list: vi.fn(), page: vi.fn(), forCombat: vi.fn() } }))
import { combatsService, CombatConflict } from './services/combats'
import { combatantsService } from './services/combatants'

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(combatsService.list).mockResolvedValue([])
  vi.mocked(combatantsService.list).mockResolvedValue([])
  vi.mocked(combatsService.page).mockImplementation(async (page, search = '') => {
    const matches = (await combatsService.list()).filter(item =>
      item.title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(search))
    return {
      total: matches.length,
      items: matches.slice((page - 1) * 30, page * 30).map(({ id, title, description, started, participants }) =>
        ({ id, title, description, started, participantCount: participants.length })),
    }
  })
  vi.mocked(combatsService.get).mockImplementation(async id => (await combatsService.list()).find(item => item.id === id)!)
  vi.mocked(combatantsService.page).mockImplementation(async () => {
    const items = await combatantsService.list()
    return { items, total: items.length }
  })
  vi.mocked(combatantsService.forCombat).mockImplementation(() => combatantsService.list())
})
it('shows all upcoming combatants in the same horizontal list as quick combat', () => {
  const combatants = Array.from({ length: 6 }, (_, index) => ({ id: String(index), name: `Combatente ${index}`, type: 'npc' as const, characterId: null, currentHitPoints: 5, maximumHitPoints: 5, additionalHitPoints: null, armorClass: 10, initiative: 20 - index, conditions: [] }))
  render(<CombatScreen combatants={combatants} onCombatantsChange={() => {}} onExit={() => {}} />)
  const upcoming = screen.getByLabelText('Próximos combatentes')
  expect(within(upcoming).getAllByRole('article')).toHaveLength(5)
  expect(within(upcoming).getAllByLabelText('NPC')).toHaveLength(5)
  expect(upcoming).toHaveClass('overflow-x-auto')
  expect(screen.queryByRole('button', { name: 'Próximos →' })).not.toBeInTheDocument()
})
it('creates a titled combat and opens its preparation', async () => {
  vi.mocked(combatsService.create).mockResolvedValue({ id: '00000000-0000-4000-8000-000000000001', title: 'Floresta', description: null, started: false, version: 1, currentParticipantId: null, participants: [] })
  render(<SavedCombatsScreen onBack={() => {}} />)
  fireEvent.click(await screen.findByRole('button', { name: /criar combate/i }))
  fireEvent.change(screen.getByLabelText(/título/i), { target: { value: 'Floresta' } })
  fireEvent.click(screen.getByRole('button', { name: /salvar combate/i }))
  await waitFor(() => expect(screen.getByText('Preparar combate')).toBeInTheDocument())
})
it('closes the creation dialog with Escape and returns focus to its trigger', async () => {
  render(<SavedCombatsScreen onBack={() => {}} />)
  const trigger = await screen.findByRole('button', { name: /criar combate/i })
  fireEvent.click(trigger)
  const dialog = screen.getByRole('dialog', { name: 'Criar combate' })
  expect(dialog).toHaveAttribute('aria-modal', 'true')
  fireEvent.keyDown(dialog, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(trigger).toHaveFocus()
})
it('adds repeated combatants with independent full health and saves changes', async () => {
  const combat = { id: '00000000-0000-4000-8000-000000000001', title: 'Floresta', description: null, started: false, version: 1, currentParticipantId: null, participants: [] }
  vi.mocked(combatsService.list).mockResolvedValue([combat])
  vi.mocked(combatantsService.list).mockResolvedValue([{ id: '00000000-0000-4000-8000-000000000004', name: 'Goblin', type: 'npc', characterId: null, maximumHitPoints: 7, armorClass: 13 }])
  vi.mocked(combatsService.update).mockImplementation(async item => ({ ...item, version: item.version + 1 }))
  render(<SavedCombatsScreen onBack={() => {}} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir' }))
  fireEvent.click(await screen.findByRole('button', { name: /adicionar combatente/i }))
  fireEvent.click(await screen.findByRole('button', { name: /Goblin · PV 7/i }))
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar selecionados' }))
  await waitFor(() => expect(combatsService.update).toHaveBeenCalledTimes(1))
  fireEvent.click(await screen.findByRole('button', { name: /adicionar combatente/i }))
  fireEvent.click(await screen.findByRole('button', { name: /Goblin · PV 7/i }))
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar selecionados' }))
  await waitFor(() => expect(combatsService.update).toHaveBeenCalledTimes(2))
  expect(screen.getByText('Goblin 1')).toBeInTheDocument()
  expect(screen.getByText('Goblin 2')).toBeInTheDocument()
  const saved = vi.mocked(combatsService.update).mock.calls[1][0]
  expect(saved.version).toBe(2)
  expect(saved.participants.map(p => [p.currentHitPoints, p.conditions])).toEqual([[7, []], [7, []]])
  expect(saved.participants[0].id).not.toBe(saved.participants[1].id)
})
it('shows each selectable combatant as a card with its character and stat icons', async () => {
  vi.mocked(combatsService.list).mockResolvedValue([{ id: '00000000-0000-4000-8000-000000000001', title: 'Floresta', description: null, started: false, version: 1, currentParticipantId: null, participants: [] }])
  vi.mocked(combatantsService.list).mockResolvedValue([{ id: '00000000-0000-4000-8000-000000000004', name: 'Aria', type: 'player', characterId: 'character-1', maximumHitPoints: 20, armorClass: 15 }])
  render(<SavedCombatsScreen onBack={() => {}} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir' }))
  fireEvent.click(await screen.findByRole('button', { name: /adicionar combatente/i }))
  const card = await screen.findByRole('button', { name: /Aria · PV 20 · CA 15/i })
  expect(within(card).getByRole('img', { name: 'Personagem de Aria' })).toBeInTheDocument()
  expect(card.querySelectorAll('.combat-icon')).toHaveLength(2)
  expect(card).toHaveTextContent('Jogador')
})
it('selects multiple combatants, allows deselection, and adds them together', async () => {
  vi.mocked(combatsService.list).mockResolvedValue([{ id: '00000000-0000-4000-8000-000000000001', title: 'Floresta', description: null, started: false, version: 1, currentParticipantId: null, participants: [] }])
  vi.mocked(combatantsService.list).mockResolvedValue([
    { id: '00000000-0000-4000-8000-000000000004', name: 'Aria', type: 'player', characterId: null, maximumHitPoints: 20, armorClass: 15 },
    { id: '00000000-0000-4000-8000-000000000005', name: 'Goblin', type: 'npc', characterId: null, maximumHitPoints: 7, armorClass: 13 },
  ])
  vi.mocked(combatsService.update).mockImplementation(async item => ({ ...item, version: item.version + 1 }))
  render(<SavedCombatsScreen onBack={() => {}} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir' }))
  fireEvent.click(await screen.findByRole('button', { name: /adicionar combatente/i }))
  const dialog = screen.getByRole('dialog', { name: 'Adicionar combatente' })
  const confirm = within(dialog).getByRole('button', { name: 'Adicionar selecionados' })
  expect(confirm).toBeDisabled()
  const aria = await within(dialog).findByRole('button', { name: /Aria · PV 20/i })
  const goblin = await within(dialog).findByRole('button', { name: /Goblin · PV 7/i })
  fireEvent.click(aria)
  fireEvent.click(goblin)
  fireEvent.click(aria)
  expect(aria).toHaveAttribute('aria-pressed', 'false')
  fireEvent.click(aria)
  expect(aria).toHaveAttribute('aria-pressed', 'true')
  expect(combatsService.update).not.toHaveBeenCalled()
  fireEvent.click(confirm)
  await waitFor(() => expect(combatsService.update).toHaveBeenCalledTimes(1))
  expect(vi.mocked(combatsService.update).mock.calls[0][0].participants.map(p => [p.combatantId, p.currentHitPoints, p.conditions])).toEqual([['00000000-0000-4000-8000-000000000005', 7, []], ['00000000-0000-4000-8000-000000000004', 20, []]])
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
it('discards selections on cancel and starts the next selection empty', async () => {
  vi.mocked(combatsService.list).mockResolvedValue([{ id: '00000000-0000-4000-8000-000000000001', title: 'Floresta', description: null, started: false, version: 1, currentParticipantId: null, participants: [] }])
  vi.mocked(combatantsService.list).mockResolvedValue([{ id: '00000000-0000-4000-8000-000000000004', name: 'Aria', type: 'player', characterId: null, maximumHitPoints: 20, armorClass: 15 }])
  render(<SavedCombatsScreen onBack={() => {}} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir' }))
  fireEvent.click(await screen.findByRole('button', { name: /adicionar combatente/i }))
  fireEvent.click(await screen.findByRole('button', { name: /Aria · PV 20/i }))
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
  expect(combatsService.update).not.toHaveBeenCalled()
  fireEvent.click(await screen.findByRole('button', { name: /adicionar combatente/i }))
  expect(await screen.findByRole('button', { name: /Aria · PV 20/i })).toHaveAttribute('aria-pressed', 'false')
  expect(screen.getByRole('button', { name: 'Adicionar selecionados' })).toBeDisabled()
})
it('stops saving on a conflict and offers to reload the saved state', async () => {
  const combat = { id: '00000000-0000-4000-8000-000000000001', title: 'Floresta', description: null, started: false, version: 1, currentParticipantId: null, participants: [] }
  vi.mocked(combatsService.list).mockResolvedValue([combat])
  vi.mocked(combatantsService.list).mockResolvedValue([{ id: '00000000-0000-4000-8000-000000000004', name: 'Goblin', type: 'npc', characterId: null, maximumHitPoints: 7, armorClass: 13 }])
  vi.mocked(combatsService.update).mockRejectedValue(new CombatConflict())
  vi.mocked(combatsService.get).mockResolvedValue({ ...combat, title: 'Atualizado', version: 2 })
  render(<SavedCombatsScreen onBack={() => {}} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir' }))
  fireEvent.click(await screen.findByRole('button', { name: /adicionar combatente/i }))
  fireEvent.click(await screen.findByRole('button', { name: /Goblin · PV 7/i }))
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar selecionados' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('outra sessão')
  fireEvent.click(screen.getByRole('button', { name: /carregar versão salva/i }))
  await waitFor(() => expect(combatsService.get).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000001'))
  await waitFor(() => expect(screen.getByLabelText(/título/i)).toHaveValue('Atualizado'))
})
it('restores the current turn after leaving and reopening a started combat', async () => {
  let combat: import('./services/combats').SavedCombat = { id: '00000000-0000-4000-8000-000000000001', title: 'Floresta', description: null, started: true, version: 1, currentParticipantId: '00000000-0000-4000-8000-000000000010', participants: [
    { id: '00000000-0000-4000-8000-000000000010', combatantId: '00000000-0000-4000-8000-000000000004', currentHitPoints: 5, additionalHitPoints: null, initiative: 15, naturalInitiative: null, conditions: [] },
    { id: '00000000-0000-4000-8000-000000000011', combatantId: '00000000-0000-4000-8000-000000000005', currentHitPoints: 6, additionalHitPoints: null, initiative: 10, naturalInitiative: null, conditions: [] },
  ] }
  vi.mocked(combatsService.list).mockImplementation(async () => [combat])
  vi.mocked(combatsService.update).mockImplementation(async item => { combat = { ...item, version: item.version + 1 }; return combat })
  vi.mocked(combatantsService.list).mockResolvedValue([{ id: '00000000-0000-4000-8000-000000000004', name: 'Aria', type: 'player', characterId: null, maximumHitPoints: 10, armorClass: 15 }, { id: '00000000-0000-4000-8000-000000000005', name: 'Goblin', type: 'npc', characterId: null, maximumHitPoints: 7, armorClass: 13 }])
  render(<SavedCombatsScreen onBack={() => {}} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Retomar combate' }))
  expect(screen.getByRole('article', { name: 'Combatente atual: Aria' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Atacar' }))
  fireEvent.click(screen.getByText('Aria', { selector: '.combat-target-card__name' }).closest('button')!)
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  fireEvent.change(screen.getByLabelText('Dano'), { target: { value: '2' } })
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar dano' }))
  await waitFor(() => expect(combat.participants[0].currentHitPoints).toBe(3))
  fireEvent.click(screen.getByRole('button', { name: 'Próximo Combatente' }))
  await waitFor(() => expect(combat.currentParticipantId).toBe('00000000-0000-4000-8000-000000000011'))
  fireEvent.click(screen.getByRole('button', { name: /gerenciar combate/i }))
  fireEvent.click(screen.getByRole('button', { name: /meus combates/i }))
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Retomar combate' }))
  expect(screen.getByRole('article', { name: 'Combatente atual: Goblin' })).toBeInTheDocument()
  expect(screen.getByLabelText('Próximos combatentes')).toHaveTextContent('PV: 3 / 10')
})
it('paginates conditions on the current combatant', async () => {
  const combat: import('./services/combats').SavedCombat = { id: '00000000-0000-4000-8000-000000000001', title: 'Floresta', description: null, started: true, version: 1, currentParticipantId: '00000000-0000-4000-8000-000000000010', participants: [{ id: '00000000-0000-4000-8000-000000000010', combatantId: '00000000-0000-4000-8000-000000000004', currentHitPoints: 5, additionalHitPoints: null, initiative: 15, naturalInitiative: null, conditions: ['blinded', 'poisoned', 'prone', 'stunned'] }] }
  vi.mocked(combatsService.list).mockResolvedValue([combat])
  vi.mocked(combatantsService.list).mockResolvedValue([{ id: '00000000-0000-4000-8000-000000000004', name: 'Aria', type: 'player', characterId: null, maximumHitPoints: 10, armorClass: 15 }])
  render(<SavedCombatsScreen onBack={() => {}} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Retomar combate' }))
  expect(screen.queryByRole('button', { name: /remover Atordoado/i })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Próximas condições' }))
  expect(screen.getByRole('button', { name: /remover Atordoado/i })).toBeInTheDocument()
})
it('serializes rapid edits with the version returned by the previous save', async () => {
  const combat: import('./services/combats').SavedCombat = { id: '00000000-0000-4000-8000-000000000001', title: 'Floresta', description: null, started: false, version: 1, currentParticipantId: null, participants: [] }
  vi.mocked(combatsService.list).mockResolvedValue([combat])
  let finishFirst: ((value: typeof combat) => void) | undefined
  vi.mocked(combatsService.update).mockImplementationOnce(() => new Promise(resolve => { finishFirst = resolve })).mockImplementation(async item => ({ ...item, version: item.version + 1 }))
  render(<SavedCombatsScreen onBack={() => {}} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir' }))
  fireEvent.change(await screen.findByLabelText(/título/i), { target: { value: 'Primeiro' } })
  fireEvent.change(screen.getByLabelText(/título/i), { target: { value: 'Segundo' } })
  expect(combatsService.update).toHaveBeenCalledTimes(1)
  finishFirst?.({ ...combat, title: 'Primeiro', version: 2 })
  await waitFor(() => expect(combatsService.update).toHaveBeenCalledTimes(2))
  expect(vi.mocked(combatsService.update).mock.calls[1][0]).toMatchObject({ title: 'Segundo', version: 2 })
})


it('heals multiple selected targets with individual excess and undoes the whole action', () => {
  const initial = [
    { id: 'a', name: 'Bruxa', type: 'npc' as const, currentHitPoints: 31, maximumHitPoints: 38, additionalHitPoints: null, armorClass: 10, initiative: 20, conditions: [] },
    { id: 'b', name: 'Aria', type: 'player' as const, currentHitPoints: 18, maximumHitPoints: 24, additionalHitPoints: null, armorClass: 10, initiative: 10, conditions: [] },
  ]
  function Combat() {
    const [combatants, setCombatants] = useState<typeof initial>(initial)
    return <CombatScreen combatants={combatants} onCombatantsChange={setCombatants as (value: import('./types/combatant').Combatant[]) => void} />
  }
  render(<Combat />)
  fireEvent.click(screen.getByRole('button', { name: 'Curar' }))
  fireEvent.click(screen.getByText('Bruxa', { selector: '.combat-target-card__name' }).closest('button')!)
  fireEvent.click(screen.getByRole('button', { name: 'Próxima' }))
  fireEvent.click(screen.getByText('Aria', { selector: '.combat-target-card__name' }).closest('button')!)
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  fireEvent.change(screen.getByLabelText('Cura'), { target: { value: '10' } })
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar cura' }))
  fireEvent.click(screen.getByRole('button', { name: 'Sim, adicionar à vida adicional' }))
  expect(screen.getByRole('article', { name: 'Combatente atual: Bruxa' })).toHaveTextContent('PV: 38 / 38 - 3')
  expect(screen.getByLabelText('Próximos combatentes')).toHaveTextContent('PV: 24 / 24 - 4')
  fireEvent.click(screen.getByRole('button', { name: 'Desfazer última ação' }))
  expect(screen.getByRole('article', { name: 'Combatente atual: Bruxa' })).toHaveTextContent('PV: 31 / 38')
  expect(screen.getByLabelText('Próximos combatentes')).toHaveTextContent('PV: 18 / 24')
})


it('edits combat attributes and undoes the change', () => {
  const initial: import('./types/combatant').Combatant[] = [{ id: 'a', name: 'Aria', type: 'player', currentHitPoints: 8, maximumHitPoints: 12, additionalHitPoints: null, armorClass: 15, initiative: 10, conditions: [] }]
  function Combat() {
    const [combatants, setCombatants] = useState(initial)
    return <CombatScreen combatants={combatants} onCombatantsChange={setCombatants} />
  }
  render(<Combat />)
  fireEvent.click(screen.getByRole('button', { name: 'Editar CA de Aria' }))
  expect(screen.getByLabelText('PV máximo: 12')).toHaveTextContent('Máximo (fixo)')
  expect(screen.getByLabelText('CA base')).toHaveValue(15)
  fireEvent.change(screen.getByLabelText('PV atual'), { target: { value: '5' } })
  fireEvent.change(screen.getByLabelText('PV adicional'), { target: { value: '4' } })
  fireEvent.change(screen.getByLabelText('CA adicional'), { target: { value: '2' } })
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  expect(screen.getByRole('button', { name: 'Editar PV de Aria' })).toHaveTextContent('PV: 5 / 12 - 4')
  expect(screen.getByRole('button', { name: 'Editar CA de Aria' })).toHaveTextContent('Defesa: 15 + 2')
  fireEvent.click(screen.getByRole('button', { name: 'Desfazer última ação' }))
  expect(screen.getByRole('button', { name: 'Editar PV de Aria' })).toHaveTextContent('PV: 8 / 12')
  expect(screen.getByRole('button', { name: 'Editar CA de Aria' })).toHaveTextContent('Defesa: 15')
  fireEvent.click(screen.getByRole('button', { name: 'Editar PV de Aria' }))
  expect(screen.getByLabelText('CA adicional')).toHaveValue(0)
})


it('filters combats by name and paginates results in groups of 30', async () => {
  vi.mocked(combatsService.list).mockResolvedValue(Array.from({ length: 32 }, (_, index) => ({ id: String(index), title: index === 31 ? 'Floresta Élfica' : `Combate ${index + 1}`, description: null, started: false, version: 1, currentParticipantId: null, participants: [] })))
  render(<SavedCombatsScreen onBack={() => {}} />)
  await screen.findByText('Combate 1')
  expect(screen.getAllByRole('article')).toHaveLength(30)
  fireEvent.click(screen.getByRole('button', { name: 'Próxima' }))
  expect(await screen.findByText('Floresta Élfica')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Nome do combate'), { target: { value: 'elfica' } })
  expect(await screen.findByText('Floresta Élfica')).toBeInTheDocument()
  expect(screen.queryByRole('navigation', { name: 'Paginação de combates' })).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Nome do combate'), { target: { value: 'inexistente' } })
  expect(await screen.findByText(/Nenhum combate encontrado/)).toBeInTheDocument()
})
