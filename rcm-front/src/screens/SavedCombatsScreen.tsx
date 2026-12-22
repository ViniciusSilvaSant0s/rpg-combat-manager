import CombatantTypeTag from '../components/CombatantTypeTag'
import EmptyState from '../components/EmptyState'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { combatsService, CombatConflict, type CombatSummary, type Participant, type SavedCombat } from '../services/combats'
import { combatantsService } from '../services/combatants'
import type { SavedCombatant } from '../combatantsContext'
import type { Combatant, CombatantInput } from '../types/combatant'
import { orderCombatants } from '../combatantOrder'
import CharacterSprite from '../components/CharacterSprite'
import CombatIcon from '../components/CombatIcon'
import ConditionList from '../components/ConditionDisplay'
import CombatantFormDialog from '../components/CombatantFormDialog'
import { ConditionDialog } from '../components/ConditionPickerDialog'
import CombatScreen from './CombatScreen'

const button = 'min-h-11 cursor-pointer border border-[#a87939] bg-[#49331e] px-4 py-2 font-bold text-[#f5e4ba] hover:bg-[#604528] focus-visible:outline-3 focus-visible:outline-[#f8df9d] disabled:opacity-50'
const field = 'min-h-11 w-full border border-[#8a6a38] bg-[#100c09] px-3 text-[#f5e4ba]'
const primary = `${button} border-[#f3d38a] bg-[#c89943] text-[#26180b]`
function toCombatant(p: Participant, source: SavedCombatant): Combatant { return { ...source, id: p.id, currentHitPoints: p.currentHitPoints, additionalHitPoints: p.additionalHitPoints, additionalArmorClass: p.additionalArmorClass ?? 0, initiative: p.initiative, naturalInitiative: p.naturalInitiative, conditions: p.conditions } }

type RouteProps = { id?: string; running: boolean; navigate: (path: string, options?: { replace?: boolean }) => void; setUnsafe: (unsafe: boolean) => void }

export default function SavedCombatsScreen({ onBack, route }: { onBack: () => void; route?: RouteProps }) {
  const routeRef = useRef(route)
  routeRef.current = route
  const [items, setItems] = useState<CombatSummary[]>([])
  const [view, setView] = useState<'cards' | 'list'>('cards')
  const [nameFilter, setNameFilter] = useState('')
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)
  const [listRevision, setListRevision] = useState(0)
  const pageCount = Math.max(1, Math.ceil(total / 30))
  const currentPage = page
  const visibleItems = items
  const [selectionPage, setSelectionPage] = useState(0)
  const [selectionSearch, setSelectionSearch] = useState('')
  const [selectionLoading, setSelectionLoading] = useState(false)
  const [selectionError, setSelectionError] = useState('')
  const [selectionTotal, setSelectionTotal] = useState(0)
  const [selectionItems, setSelectionItems] = useState<SavedCombatant[]>([])
  const [sources, setSources] = useState<SavedCombatant[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [active, setActive] = useState<SavedCombat | null>(null)
  const [running, setRunning] = useState(false)
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [editing, setEditing] = useState<Combatant | null>(null)
  const [selecting, setSelecting] = useState(false)
  const [selectedCombatantIds, setSelectedCombatantIds] = useState<string[]>([])
  const [deleting, setDeleting] = useState<CombatSummary | null>(null)
  const [pending, setPending] = useState(false)
  const [formGeneration, setFormGeneration] = useState(0)
  const latest = useRef<SavedCombat | null>(null)
  const confirmed = useRef<SavedCombat | null>(null)
  const inFlight = useRef(false)
  const blocked = useRef(false)
  const dirty = useRef(false)
  const dialogTrigger = useRef<HTMLElement | null>(null)

  async function refresh() { setListRevision(value => value + 1) }
  useEffect(() => {
    if (route?.id) return
    let live = true
    setLoading(true)
    const timer = window.setTimeout(() => {
      combatsService.page(page + 1, nameFilter).then(data => {
        if (!live) return
        if (page >= Math.max(1, Math.ceil(data.total / 30))) { setPage(Math.max(0, Math.ceil(data.total / 30) - 1)); return }
        setItems(data.items); setTotal(data.total)
      }).catch(() => { if (live) setError('Não foi possível carregar seus combates.') }).finally(() => { if (live) setLoading(false) })
    }, 200)
    return () => { live = false; window.clearTimeout(timer) }
  }, [page, nameFilter, listRevision, route?.id])
  useEffect(() => {
    if (!selecting) return
    let live = true
    setSelectionLoading(true)
    setSelectionError('')
    setSelectionItems([])
    const timer = window.setTimeout(() => {
      combatantsService.page(selectionPage + 1, selectionSearch).then(data => {
        if (!live) return
        setSelectionItems(data.items); setSelectionTotal(data.total)
        setSources(current => [...new Map([...current, ...data.items].map(item => [item.id, item])).values()])
      }).catch(() => { if (live) setSelectionError('Não foi possível carregar combatentes.') })
        .finally(() => { if (live) setSelectionLoading(false) })
    }, 200)
    return () => { live = false; window.clearTimeout(timer) }
  }, [selecting, selectionPage, selectionSearch])
  useEffect(() => {
    if (!route) return
    if (!route.id) { setActive(null); setRunning(false); setError(''); return }
    if (active?.id === route.id.toLowerCase()) return
    setActive(null)
    let cancelled = false
    setLoading(true); setError('')
    const id = route.id.toLowerCase()
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) {
      setLoading(false)
      setError('Combate não encontrado.')
      return
    }
    Promise.all([combatsService.get(id), combatantsService.forCombat(id)]).then(([combat, combatants]) => {
      if (cancelled) return
      setSources(combatants); open(combat)
      if (routeRef.current?.running) {
        if (combat.started && combat.participants.some(p => combatants.some(c => c.id === p.combatantId))) setRunning(true)
        else { setError('Inicie o combate com participantes antes de continuar.'); routeRef.current?.navigate(`/combates/${id}`, { replace: true }) }
      }
    }).catch(() => { if (!cancelled) setError('Não foi possível carregar o combate.') }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [route?.id])
  useEffect(() => {
    if (!route?.id || !active) return
    if (route.running && (!active.started || !active.participants.some(p => sources.some(c => c.id === p.combatantId)))) {
      setRunning(false)
      setError('Inicie o combate com participantes antes de continuar.')
      route.navigate(`/combates/${route.id}`, { replace: true })
    } else setRunning(route.running)
  }, [route?.running])
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (inFlight.current || dirty.current) { event.preventDefault(); event.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])
  function open(combat: SavedCombat) { routeRef.current?.setUnsafe(false); latest.current = combat; confirmed.current = combat; blocked.current = false; dirty.current = false; setFormGeneration(value => value + 1); setActive(combat); setStatus('Alterações salvas'); setError(''); setRunning(false) }
  async function flush() {
    if (inFlight.current || blocked.current || !dirty.current || !latest.current || !confirmed.current) return
    inFlight.current = true; dirty.current = false; route?.setUnsafe(true); setStatus('Salvando…')
    const snapshot = { ...latest.current, version: confirmed.current.version }
    try {
      const saved = await combatsService.update(snapshot)
      confirmed.current = saved
      if (latest.current) { latest.current = { ...latest.current, version: saved.version }; setActive(latest.current) }
      if (!dirty.current) setStatus('Alterações salvas')
    } catch (reason) {
      blocked.current = true; dirty.current = true
      setRunning(false)
      if (route?.id) route.navigate(`/combates/${route.id}`, { replace: true })
      setStatus('Não salvo')
      setError(reason instanceof CombatConflict ? 'Este combate foi alterado em outra sessão. Carregue a versão mais recente.' : 'Não foi possível salvar as alterações. Tente novamente ou carregue a versão salva.')
    } finally { inFlight.current = false; if (dirty.current && !blocked.current) void flush(); else route?.setUnsafe(dirty.current || blocked.current) }
  }
  function change(update: (current: SavedCombat) => SavedCombat) {
    if (!latest.current || blocked.current) return
    const next = update(latest.current); latest.current = next; setActive(next); dirty.current = true; void flush()
  }
  async function reload() {
    if (!latest.current) return
    try { const [combat, combatants] = await Promise.all([combatsService.get(latest.current.id), combatantsService.forCombat(latest.current.id)]); setSources(combatants); open(combat) }
    catch { setError('Não foi possível carregar a versão salva.') }
  }
  async function create(event: FormEvent) {
    event.preventDefault(); if (!title.trim() || pending) return
    setPending(true); setError('')
    try { const combat = await combatsService.create(title.trim(), description.trim() || null); setCreating(false); setTitle(''); setDescription(''); open(combat); route?.navigate(`/combates/${combat.id}`) }
    catch { setError('Não foi possível criar o combate.') } finally { setPending(false) }
  }
  async function remove() {
    if (!deleting || pending) return
    setPending(true)
    try { await combatsService.remove(deleting.id); setItems(current => current.filter(item => item.id !== deleting.id)); setDeleting(null); void refresh() }
    catch { setError('Não foi possível excluir o combate.') } finally { setPending(false) }
  }
  function leave() { if (inFlight.current || dirty.current) { setError('Aguarde o salvamento ou resolva a falha antes de sair.'); return }; setActive(null); setRunning(false); if (route) route.navigate('/combates'); void refresh() }
  const sourceById = new Map(sources.map(item => [item.id, item]))
  const combatants = active ? active.participants.flatMap(p => { const source = sourceById.get(p.combatantId); if (!source) return []; const same = active.participants.filter(entry => entry.combatantId === p.combatantId); const item = toCombatant(p, source); return [{ ...item, name: same.length > 1 ? `${item.name} ${same.findIndex(entry => entry.id === p.id) + 1}` : item.name }] }) : []
  const ordered = orderCombatants(combatants)
  function addSelected() {
    const participants: Participant[] = selectedCombatantIds.flatMap(id => {
      const source = sourceById.get(id)
      return source ? [{ id: crypto.randomUUID(), combatantId: source.id, currentHitPoints: source.maximumHitPoints, additionalHitPoints: null, initiative: null, naturalInitiative: null, conditions: [] }] : []
    })
    if (!participants.length) return
    change(current => ({ ...current, participants: [...current.participants, ...participants], currentParticipantId: current.started && current.currentParticipantId === null ? participants[0].id : current.currentParticipantId }))
    setSelectedCombatantIds([])
    setSelecting(false)
  }
  function removeParticipant(id: string) {
    const index = ordered.findIndex(p => p.id === id)
    const next = ordered.length > 1 ? ordered[(index + 1) % ordered.length] : null
    change(current => ({ ...current, currentParticipantId: current.currentParticipantId === id ? (next ? next.id : null) : current.currentParticipantId, participants: current.participants.filter(p => p.id !== id) }))
  }
  function editParticipant(input: CombatantInput) {
    if (!editing) return
    change(current => ({ ...current, participants: current.participants.map(p => p.id === editing.id ? { ...p, currentHitPoints: input.currentHitPoints, additionalHitPoints: input.additionalHitPoints, additionalArmorClass: input.additionalArmorClass ?? p.additionalArmorClass ?? 0, initiative: input.initiative, naturalInitiative: input.naturalInitiative ?? null, conditions: input.conditions } : p) }))
    setEditing(null)
  }
  if (active && running && combatants.length) return <CombatScreen combatants={combatants} initialCombatantId={active.currentParticipantId} onExit={() => { setRunning(false); if (route && active) route.navigate(`/combates/${active.id}`) }} saveStatus={status} onCurrentCombatantChange={id => change(current => ({ ...current, currentParticipantId: id }))} onCombatantsChange={updated => change(current => ({ ...current, participants: current.participants.map(p => { const item = updated.find(c => c.id === p.id); return item ? { ...p, currentHitPoints: item.currentHitPoints, additionalHitPoints: item.additionalHitPoints, additionalArmorClass: item.additionalArmorClass ?? 0, initiative: item.initiative, naturalInitiative: item.naturalInitiative ?? null, conditions: item.conditions } : p }) }))} />
  return <main className="min-h-screen bg-[#160f0a] px-5 py-10 text-[#f5e4ba]"><div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl flex-col">
    <button className={`${button} self-start`} onClick={active ? leave : route?.id ? () => route.navigate('/combates') : onBack}>← {active || route?.id ? 'Meus combates' : 'Home'}</button>
    {error && <div role="alert" className="mt-4 text-[#ffaaa1]">{error} {active && blocked.current && <><button className={button} onClick={() => { blocked.current = false; setError(''); void flush() }}>Tentar novamente</button> <button className={button} onClick={() => void reload()}>Carregar versão salva</button></>}</div>}
    {route?.id && !active ? <p>{loading ? 'Carregando combate…' : 'Volte para a lista de combates.'}</p> : !active ? <><div className="mt-8 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl text-[#f2d184]">Meus combates</h1><p className="mt-2 text-[#cbb995]">Seus encontros para novas aventuras.</p></div><button className={primary} onClick={event => { dialogTrigger.current = event.currentTarget; setCreating(true) }}>+ Criar combate</button></div>
      <label className="mt-7 block w-48">Visualização<select className={field} value={view} onChange={e => setView(e.target.value as 'cards' | 'list')}><option value="cards">Cards</option><option value="list">Lista</option></select></label>
      <label className="mt-5 block w-full max-w-sm">Nome do combate<input className={field} type="search" value={nameFilter} onChange={e => { setNameFilter(e.target.value); setPage(0) }} placeholder="Buscar por nome" /></label>
      {loading ? <p>Carregando combates…</p> : items.length === 0 && !nameFilter && !error ? <EmptyState icon="sword" title="Você ainda não tem combates." description="Crie um combate para preparar seu próximo encontro." /> : <div className={view === 'cards' ? "mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "mt-6 grid gap-3"}>{visibleItems.map(item => <article key={item.id} className={`border border-[#806037] bg-[#2a1d13] p-5 ${view === 'list' ? 'flex flex-wrap items-center justify-between gap-4' : ''}`}><p className="text-xs text-[#d7af66]">{item.started ? 'Em andamento' : 'Em preparação'}</p><h2 className="text-xl text-[#f2d184]">{item.title}</h2><p>{item.description}</p><p>{item.participantCount} combatentes</p><div className="mt-4 flex flex-wrap gap-2"><button className={primary} onClick={async () => { try { const [combat, sources] = await Promise.all([combatsService.get(item.id), combatantsService.forCombat(item.id)]); setSources(sources); open(combat); route?.navigate(`/combates/${item.id}`) } catch { setError('Não foi possível carregar os participantes.') } }}>Abrir</button><button className={button} onClick={event => { dialogTrigger.current = event.currentTarget; setDeleting(item) }}>Excluir</button></div></article>)}</div>}
      {!loading && !error && (total === 0 && !!nameFilter ? <p role="status" className="mt-6">Nenhum combate encontrado para esse filtro.</p> : pageCount > 1 ? <nav aria-label="Paginação de combates" className="mt-6 flex flex-wrap items-center gap-3"><button className={button} type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Anterior</button><span aria-live="polite">Página {currentPage + 1} de {pageCount} · {total} {total === 1 ? 'combate' : 'combates'}</span><button className={button} type="button" disabled={currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)}>Próxima</button></nav> : null)}
      {creating && <ConditionDialog title="Criar combate" returnFocusTo={dialogTrigger.current} onClose={() => setCreating(false)}><form onSubmit={create} className="grid w-full max-w-lg gap-4"><label>Título *<input autoFocus className={field} value={title} onChange={e => setTitle(e.target.value)} required maxLength={255} /></label><label>Descrição<textarea className={field} value={description} onChange={e => setDescription(e.target.value)} maxLength={4000} /></label><div className="flex gap-2"><button className={button} type="button" onClick={() => setCreating(false)}>Cancelar</button><button className={primary} disabled={pending || !title.trim()}>Salvar combate</button></div></form></ConditionDialog>}
      {deleting && <ConditionDialog title={`Excluir ${deleting.title}?`} returnFocusTo={dialogTrigger.current} onClose={() => setDeleting(null)}><p>O combate e seus dados serão excluídos.</p><div className="mt-4 flex gap-2"><button className={button} onClick={() => setDeleting(null)}>Cancelar</button><button className={button} disabled={pending} onClick={() => void remove()}>Confirmar exclusão</button></div></ConditionDialog>}
    </> : <><div className="mt-8 flex flex-wrap justify-between gap-3"><h1 className="text-3xl text-[#f2d184]">Preparar combate</h1><span role="status">{status}</span></div><label className="mt-4 block">Título *<input key={`title-${formGeneration}`} className={field} defaultValue={active.title} maxLength={255} onChange={e => { const value = e.target.value; if (value.trim()) { setError(''); change(current => ({ ...current, title: value })) } else setError('O título é obrigatório.') }} onBlur={e => { if (!e.target.value.trim()) e.target.value = latest.current?.title ?? '' }} /></label><label className="mt-4 block">Descrição<textarea key={`description-${formGeneration}`} className={field} defaultValue={active.description ?? ''} maxLength={4000} onChange={e => { const value = e.target.value; change(current => ({ ...current, description: value || null })) }} /></label><div className="mt-6 flex flex-wrap gap-2"><button className={button} onClick={event => { dialogTrigger.current = event.currentTarget; setSelectedCombatantIds([]); setSelectionPage(0); setSelectionSearch(''); setSelecting(true) }}>+ Adicionar combatente</button><button className={primary} disabled={!ordered.length || blocked.current} onClick={() => { if (!active.started) change(current => ({ ...current, started: true, currentParticipantId: ordered[0].id })); setRunning(true); route?.navigate(`/combates/${active.id}/combate`) }}>{active.started ? 'Retomar combate' : 'Iniciar combate'}</button></div>
      <div className={`mt-6 grid gap-3 ${!ordered.length ? "flex-1" : ""}`}>{!ordered.length && <EmptyState icon="character" title="Nenhum combatente neste combate." description="Adicione combatentes para iniciar o encontro." />}{ordered.map(item => <article key={item.id} className={`relative flex items-center gap-4 border bg-[#1e150e] p-4 pt-8 border-[#8a6a38]`}><CombatantTypeTag type={item.type} /><CharacterSprite characterId={item.characterId} label={`Personagem de ${item.name}`} size={96} /><div><h2 className="text-2xl">{item.name}</h2><p>{item.type === 'player' ? 'Jogador' : 'NPC'}</p><p><CombatIcon name="heart" /> PV: {item.currentHitPoints} / {item.maximumHitPoints}{item.additionalHitPoints ? ` - ${item.additionalHitPoints}` : ''}</p><p><CombatIcon name="shield" /> CA: {item.armorClass}</p><p><CombatIcon name="thunder" /> Iniciativa: {item.initiative ?? '—'}</p><ConditionList conditionIds={item.conditions} /><div className="mt-3 flex gap-2"><button className={button} onClick={event => { dialogTrigger.current = event.currentTarget; setEditing(item) }}>Editar</button><button className={button} onClick={() => removeParticipant(item.id)}>Remover</button></div></div></article>)}</div>
      {selecting && <ConditionDialog title="Adicionar combatente" returnFocusTo={dialogTrigger.current} onClose={() => setSelecting(false)}>{<><label>Buscar combatente<input className={field} value={selectionSearch} onChange={e => { setSelectionSearch(e.target.value); setSelectionPage(0) }} /></label><div className="grid gap-3 sm:grid-cols-2">{selectionItems.map(source => <button key={source.id} type="button" aria-label={`Selecionar ${source.name} · PV ${source.maximumHitPoints} · CA ${source.armorClass}`} aria-pressed={selectedCombatantIds.includes(source.id)} className={`relative flex w-full cursor-pointer items-center gap-3 border bg-[#2a1d13] p-4 pt-8 text-left text-[#f5e4ba] hover:bg-[#49331e] focus-visible:outline-3 focus-visible:outline-[#f8df9d] ${selectedCombatantIds.includes(source.id) ? "ring-2 ring-[#f3d38a] bg-[#49331e]" : ""} border-[#8a6a38]`} onClick={() => setSelectedCombatantIds(ids => ids.includes(source.id) ? ids.filter(id => id !== source.id) : [...ids, source.id])}><CombatantTypeTag type={source.type} /><CharacterSprite characterId={source.characterId} label={`Personagem de ${source.name}`} size={72} /><span className="min-w-0"><strong className="block break-words text-xl text-[#f2d184]">{source.name} {selectedCombatantIds.includes(source.id) && <span aria-hidden="true">✓</span>}</strong><span className="block text-sm text-[#d6c4a2]">{source.type === 'player' ? 'Jogador' : 'NPC'}</span><span className="mt-1 block text-sm text-[#f08a8a]"><CombatIcon name="heart" /> PV: {source.maximumHitPoints}</span><span className="mt-1 block text-sm text-[#94bce9]"><CombatIcon name="shield" /> CA: {source.armorClass}</span></span></button>)}</div>{selectionLoading ? <p role="status">Carregando combatentes…</p> : selectionError ? <p role="alert">{selectionError}</p> : selectionTotal === 0 && <p>Nenhum combatente encontrado.</p>}{selectionTotal > 30 && <nav className="flex gap-3 items-center" aria-label="Paginação de seleção"><button type="button" className={button} disabled={selectionPage === 0} onClick={() => setSelectionPage(page => page - 1)}>Anterior</button><span>Página {selectionPage + 1} de {Math.ceil(selectionTotal / 30)}</span><button type="button" className={button} disabled={(selectionPage + 1) * 30 >= selectionTotal} onClick={() => setSelectionPage(page => page + 1)}>Próxima</button></nav>}</>}<p className="mt-4 text-sm" role="status">{selectedCombatantIds.length} {selectedCombatantIds.length === 1 ? "combatente selecionado" : "combatentes selecionados"}</p><div className="mt-4 flex flex-wrap gap-2"><button className={button} onClick={() => setSelecting(false)}>Cancelar</button><button className={primary} type="button" disabled={!selectedCombatantIds.length || blocked.current} onClick={addSelected}>Adicionar selecionados</button></div></ConditionDialog>}
      {editing && <CombatantFormDialog combatant={editing} temporaryOnly returnFocusTo={dialogTrigger.current} onClose={() => setEditing(null)} onSave={editParticipant} />}
    </>}
  </div></main>
}
