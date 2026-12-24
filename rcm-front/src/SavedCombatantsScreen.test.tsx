import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { useState } from 'react'
import SavedCombatantsScreen from './screens/SavedCombatantsScreen'
import { CombatantsProvider } from './combatantsContext'

vi.mock('./auth/firebase', () => ({ firebaseAuth: () => ({ currentUser: { getIdToken: async () => 'token' } }) }))
afterEach(() => vi.unstubAllGlobals())

test('creates a reusable sheet and displays it in both layouts', async () => {
  const item = { id: '00000000-0000-4000-8000-000000000001', name: 'Aria', type: 'player', characterId: null, maximumHitPoints: 12, armorClass: 15 }
  let created = false
  const fetchMock = vi.fn(async (_url, init) => {
    if (init?.method === 'POST') {
      created = true
      return { ok: true, status: 201, json: async () => item }
    }
    return { ok: true, status: 200, json: async () => ({ items: created ? [item] : [], total: Number(created) }) }
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<CombatantsProvider><SavedCombatantsScreen onBack={() => {}} /></CombatantsProvider>)
  expect(await screen.findByText(/ainda não tem combatentes/i)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /criar combatente/i }))
  const dialog = screen.getByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText('Nome'), { target: { value: 'Aria' } })
  fireEvent.change(within(dialog).getByLabelText('Vida máxima'), { target: { value: '12' } })
  fireEvent.change(within(dialog).getByLabelText(/classe de armadura/i), { target: { value: '15' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar combatente' }))
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Aria' })).toBeInTheDocument())
  fireEvent.change(screen.getByLabelText('Visualização'), { target: { value: 'list' } })
  expect(await screen.findByText('Aria')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Excluir' }))
  expect(screen.getByText('Excluir Aria?')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
  await waitFor(() => expect(screen.getByText('Aria')).toBeInTheDocument())
})

test('keeps the edit form open when saving fails', async () => {
  const item = { id: '00000000-0000-4000-8000-000000000002', name: 'Orin', type: 'npc', characterId: null, maximumHitPoints: 10, armorClass: 12 }
  vi.stubGlobal('fetch', vi.fn(async (_url, init) => init?.method === 'PUT' ? { ok: false, status: 500 } : { ok: true, status: 200, json: async () => ({items: [item], total: 1}) }))
  render(<CombatantsProvider><SavedCombatantsScreen onBack={() => {}} /></CombatantsProvider>)
  await screen.findByText('Orin')
  fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
  const dialog = screen.getByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText('Nome'), { target: { value: 'Orin alterado' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Não foi possível salvar')
  expect(within(dialog).getByLabelText('Nome')).toHaveValue('Orin alterado')
})

test('explains health changes and counts linked combats before deletion', async () => {
  const item = { id: '00000000-0000-4000-8000-000000000002', name: 'Orin', type: 'npc', characterId: null, maximumHitPoints: 10, armorClass: 12 }
  vi.stubGlobal('fetch', vi.fn(async (url) => ({ ok: true, status: 200, json: async () => String(url).endsWith('/combats/count') ? { count: 2 } : {items: [item], total: 1} })))
  render(<CombatantsProvider><SavedCombatantsScreen onBack={() => {}} /></CombatantsProvider>)
  await screen.findByText('Orin')
  fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
  fireEvent.change(screen.getByLabelText('Vida máxima'), { target: { value: '8' } })
  expect(screen.getByText(/exceder o novo máximo será somada à vida adicional/i)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
  fireEvent.click(screen.getByRole('button', { name: 'Excluir' }))
  expect(await screen.findByText(/está em 2 combates/i)).toBeInTheDocument()
})

test('revalidates the first server page when returning to the screen', async () => {
  const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ total: 1, items: [{ id: '00000000-0000-4000-8000-000000000001', name: 'Aria', type: 'player', characterId: null, maximumHitPoints: 12, armorClass: 15 }] }) }))
  vi.stubGlobal('fetch', fetchMock)
  function Navigation() {
    const [open, setOpen] = useState(true)
    return open ? <SavedCombatantsScreen onBack={() => setOpen(false)} /> : <button onClick={() => setOpen(true)}>Voltar aos combatentes</button>
  }
  render(<CombatantsProvider><Navigation /></CombatantsProvider>)
  await screen.findByText('Aria')
  fireEvent.click(screen.getByRole('button', { name: /home/i }))
  fireEvent.click(screen.getByRole('button', { name: /voltar aos combatentes/i }))
  await screen.findByText('Aria')
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(screen.queryByRole('button', { name: 'Atualizar' })).not.toBeInTheDocument()
})


test('filters by type and name, paginates, and returns to the first page when filters change', async () => {
  const items = Array.from({ length: 32 }, (_, index) => ({ id: String(index), name: index === 31 ? 'Ária' : `Combatente ${index + 1}`, type: index % 2 ? 'npc' : 'player', characterId: null, maximumHitPoints: 10, armorClass: 12 }))
  vi.stubGlobal('fetch', vi.fn(async url => {
    const { searchParams } = new URL(String(url), 'http://localhost')
    const page = Number(searchParams.get('page'))
    const search = searchParams.get('search') ?? ''
    const type = searchParams.get('type')
    const matches = items.filter(item => (type === 'all' || item.type === type) &&
      item.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(search))
    return { ok: true, status: 200, json: async () => ({ items: matches.slice((page - 1) * 30, page * 30), total: matches.length }) }
  }))
  render(<CombatantsProvider><SavedCombatantsScreen onBack={() => {}} /></CombatantsProvider>)
  await screen.findByText('Combatente 1')
  expect(screen.getAllByRole('article')).toHaveLength(30)
  fireEvent.click(screen.getByRole('button', { name: 'Próxima' }))
  expect(await screen.findByText('Ária')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Nome do combatente'), { target: { value: 'aria' } })
  expect(await screen.findByText('Ária')).toBeInTheDocument()
  expect(screen.queryByRole('navigation', { name: 'Paginação de combatentes' })).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'player' } })
  expect(await screen.findByText(/Nenhum combatente encontrado/)).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'npc' } })
  expect(await screen.findByText('Ária')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Visualização'), { target: { value: 'list' } })
  expect(await screen.findByText('Ária')).toBeInTheDocument()
})


test('previews and imports a shared combatant', async () => {
  const original = { name: 'Aria', type: 'player', characterId: null, maximumHitPoints: 12, armorClass: 15 }
  let imported = false
  const fetchMock = vi.fn(async (url) => {
    if (String(url).endsWith('/shared/preview')) return { ok: true, status: 200, json: async () => original }
    if (String(url).endsWith('/shared/import')) {
      imported = true
      return { ok: true, status: 201, json: async () => ({ ...original, id: 'copy' }) }
    }
    return { ok: true, status: 200, json: async () => ({ items: imported ? [{ ...original, id: 'copy' }] : [], total: Number(imported) }) }
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<CombatantsProvider><SavedCombatantsScreen onBack={() => {}} /></CombatantsProvider>)
  await screen.findByText(/ainda não tem combatentes/i)
  fireEvent.click(screen.getByRole('button', { name: 'Importar combatente' }))
  fireEvent.change(screen.getByLabelText('Código do combatente'), { target: { value: 'codigo' } })
  fireEvent.click(screen.getByRole('button', { name: 'Buscar combatente' }))
  expect(await screen.findByText('Aria')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar importação' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4))
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Aria' })).toBeInTheDocument())
})
