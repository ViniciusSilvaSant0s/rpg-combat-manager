import CombatantTypeTag from '../components/CombatantTypeTag'
import { orderCombatants } from '../combatantOrder'
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { Combatant } from '../types/combatant'
import CombatIcon from '../components/CombatIcon'
import PixelCornerFrame from '../components/PixelCornerFrame'
import CharacterSprite from '../components/CharacterSprite'
import type { ConditionId } from '../conditions'
import ConditionList from '../components/ConditionDisplay'
import CombatConditionsDialog from '../components/CombatConditionsDialog'
import { ConditionDialog } from '../components/ConditionPickerDialog'

type CombatAction = 'attack' | 'heal'

type CombatHistoryEntry = {
  combatants: Combatant[]
  currentCombatantId: string
}

type HitPointChange = {
  id: string
  combatantId: string
  amount: number
}

type PendingHealing = {
  amount: number
  excess: number
}

type CombatScreenProps = {
  combatants: Combatant[]
  onCombatantsChange: (combatants: Combatant[]) => void
  initialCombatantId?: string | null
  onCurrentCombatantChange?: (id: string) => void
  onExit?: () => void
  saveStatus?: string
}

function HitPointChangeFeedback({ change }: { change: HitPointChange }) {
  const variant = change.amount < 0 ? 'damage' : change.amount > 0 ? 'healing' : 'zero'
  const value = change.amount < 0 ? `${change.amount}` : change.amount > 0 ? `+${change.amount}` : '0'
  const announcement = change.amount < 0
    ? `Dano de ${Math.abs(change.amount)}`
    : change.amount > 0
      ? `Cura de ${change.amount}`
      : 'Nenhuma alteração nos pontos de vida'

  return (
    <span
      aria-label={announcement}
      className={`hp-change-feedback hp-change-feedback--${variant}`}
      role="status"
    >
      {value}
    </span>
  )
}

function PagedConditions({ ids, onRemove }: { ids: ConditionId[]; onRemove: (id: ConditionId) => void }) {
  const [page, setPage] = useState(0)
  const pageCount = Math.ceil(ids.length / 3)
  const current = Math.min(page, Math.max(0, pageCount - 1))
  return <div><ConditionList compact conditionIds={ids.slice(current * 3, current * 3 + 3)} onRemove={onRemove} />{pageCount > 1 && <div className="flex justify-center gap-2 text-xs"><button type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>Condições anteriores</button><span>{current + 1}/{pageCount}</span><button type="button" disabled={current + 1 >= pageCount} onClick={() => setPage(current + 1)}>Próximas condições</button></div>}</div>
}

function CombatScreen({ combatants, onCombatantsChange, initialCombatantId, onCurrentCombatantChange, onExit, saveStatus }: CombatScreenProps) {
  const orderedCombatants = orderCombatants(combatants)
  const [currentCombatantId, setCurrentCombatantId] = useState(initialCombatantId ?? orderedCombatants[0]?.id ?? '')
  const [history, setHistory] = useState<CombatHistoryEntry[]>([])
  const [editingStatsId, setEditingStatsId] = useState<string | null>(null)
  const statsTriggerReference = useRef<HTMLElement | null>(null)
  const editingStats = combatants.find((combatant) => combatant.id === editingStatsId)
  const [isConditionFlowOpen, setIsConditionFlowOpen] = useState(false)
  const [pendingAction, setPendingAction] = useState<CombatAction | null>(null)
  const [pendingHealing, setPendingHealing] = useState<PendingHealing | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [selectingAmount, setSelectingAmount] = useState(false)
  const selectedCombatants = combatants.filter((combatant) => selectedIds.includes(combatant.id))
  const selectedCombatant = selectingAmount ? selectedCombatants[0] : null
  const [amountError, setAmountError] = useState<string | null>(null)
  const [hitPointChange, setHitPointChange] = useState<HitPointChange[]>([])
  const [targetPage, setTargetPage] = useState(0)
  const [targetPageCapacity, setTargetPageCapacity] = useState(1)
  const dialogReference = useRef<HTMLElement>(null)
  const triggerReference = useRef<HTMLElement | null>(null)
  const conditionTriggerReference = useRef<HTMLElement | null>(null)
  const targetGridReference = useRef<HTMLDivElement>(null)

  const currentCombatant = orderedCombatants.find((combatant) => combatant.id === currentCombatantId)
    ?? orderedCombatants[0]
  const currentIndex = orderedCombatants.findIndex((combatant) => combatant.id === currentCombatant?.id)
  const upcomingCombatants = currentIndex < 0
    ? []
    : Array.from({ length: Math.max(orderedCombatants.length - 1, 0) }, (_, index) => (
      orderedCombatants[(currentIndex + index + 1) % orderedCombatants.length]
    ))
  const isDialogOpen = pendingAction !== null

  useEffect(() => {
    if (!isDialogOpen) return

    dialogReference.current?.querySelector<HTMLElement>('button, input')?.focus()

    return () => triggerReference.current?.focus()
  }, [isDialogOpen, selectedCombatant, pendingHealing])

  useEffect(() => {
    if (!hitPointChange.length) return

    const timeout = window.setTimeout(() => setHitPointChange([]), 1400)
    return () => window.clearTimeout(timeout)
  }, [hitPointChange])

  useLayoutEffect(() => {
    if (!isDialogOpen || selectedCombatant) return

    function updateTargetPageCapacity() {
      const grid = targetGridReference.current
      if (!grid) return

      const gridStyle = window.getComputedStyle(grid)
      const columns = gridStyle.gridTemplateColumns.split(' ').filter(Boolean).length
      const cardHeight = Number.parseFloat(gridStyle.getPropertyValue('--combatant-target-card-height')) || 140
      const rowGap = Number.parseFloat(gridStyle.rowGap) || 0
      const rows = Math.max(1, Math.floor((grid.clientHeight + rowGap) / (cardHeight + rowGap)))
      const capacity = Math.max(1, columns * rows)

      setTargetPageCapacity((currentCapacity) => (
        currentCapacity === capacity ? currentCapacity : capacity
      ))
    }

    updateTargetPageCapacity()
    window.addEventListener('resize', updateTargetPageCapacity)
    return () => window.removeEventListener('resize', updateTargetPageCapacity)
  }, [isDialogOpen, selectedCombatant])

  function rememberCurrentState() {
    if (!currentCombatant) return
    setHistory((entries) => [...entries, { combatants, currentCombatantId: currentCombatant.id }])
  }

  function closeDialog() {
    setPendingAction(null)
    setPendingHealing(null)
    setSelectingAmount(false)
    setSelectedIds([])
    setAmountError(null)
  }

  function handleDialogKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      closeDialog()
      return
    }

    if (event.key !== 'Tab') return

    const focusableElements = Array.from(
      dialogReference.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)') ?? [],
    )
    const firstElement = focusableElements[0]
    const lastElement = focusableElements.at(-1)
    if (!firstElement || !lastElement) return

    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault()
      lastElement.focus()
    } else if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault()
      firstElement.focus()
    }
  }

  function advanceCombatant() {
    if (!currentCombatant || orderedCombatants.length === 0) return
    rememberCurrentState()
    const nextId = orderedCombatants[(currentIndex + 1) % orderedCombatants.length].id
    setCurrentCombatantId(nextId)
    onCurrentCombatantChange?.(nextId)
  }

  function openTargetSelection(action: CombatAction, trigger: HTMLElement) {
    triggerReference.current = trigger
    setTargetPage(0)
    setPendingAction(action)
  }

  function applyAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!pendingAction || !selectedCombatant) return

    const amount = Number(new FormData(event.currentTarget).get('amount'))
    if (!Number.isInteger(amount) || amount <= 0) {
      setAmountError('Informe um valor inteiro maior que zero.')
      return
    }

    if (pendingAction === 'heal') {
      const excess = Math.max(...selectedCombatants.map((combatant) => combatant.currentHitPoints + amount - combatant.maximumHitPoints))

      if (excess > 0) {
        setPendingHealing({ amount, excess })
        return
      }
    }

    commitAction(amount, false)
  }

  function commitAction(amount: number, convertHealingExcess: boolean) {
    if (!pendingAction || !selectedCombatant) return

    rememberCurrentState()
    const changes: HitPointChange[] = []
    onCombatantsChange(combatants.map((combatant) => {
      if (!selectedIds.includes(combatant.id)) return combatant
      let amountApplied = 0

      if (pendingAction === 'attack') {
        const currentAdditionalHitPoints = combatant.additionalHitPoints ?? 0
        const additionalDamage = Math.min(currentAdditionalHitPoints, amount)
        const additionalHitPoints = currentAdditionalHitPoints - additionalDamage
        const damageToCurrentHitPoints = amount - additionalDamage
        amountApplied = -amount
        changes.push({ id: crypto.randomUUID(), combatantId: combatant.id, amount: amountApplied })

        return {
          ...combatant,
          currentHitPoints: combatant.currentHitPoints - damageToCurrentHitPoints,
          additionalHitPoints: additionalHitPoints > 0 ? additionalHitPoints : null,
        }
      }

      const currentHitPoints = Math.min(
        combatant.currentHitPoints + amount,
        combatant.maximumHitPoints,
      )
      const restoredHitPoints = currentHitPoints - combatant.currentHitPoints
      const additionalHitPoints = convertHealingExcess && pendingHealing
        ? (combatant.additionalHitPoints ?? 0) + Math.max(0, combatant.currentHitPoints + amount - combatant.maximumHitPoints)
        : combatant.additionalHitPoints
      amountApplied = restoredHitPoints + (convertHealingExcess && pendingHealing ? Math.max(0, combatant.currentHitPoints + amount - combatant.maximumHitPoints) : 0)
      changes.push({ id: crypto.randomUUID(), combatantId: combatant.id, amount: amountApplied })

      return { ...combatant, currentHitPoints, additionalHitPoints }
    }))
    setHitPointChange(changes)
    closeDialog()
  }

  function undoLastAction() {
    const previousState = history.at(-1)
    if (!previousState) return
    setHitPointChange([])
    onCombatantsChange(previousState.combatants)
    setCurrentCombatantId(previousState.currentCombatantId)
    onCurrentCombatantChange?.(previousState.currentCombatantId)
    setHistory((entries) => entries.slice(0, -1))
  }

  function applyConditions(targetIds: string[], conditionIds: ConditionId[]) {
    const targets = new Set(targetIds)
    const hasChanges = combatants.some((combatant) => targets.has(combatant.id)
      && conditionIds.some((id) => !combatant.conditions.includes(id)))
    if (hasChanges) {
      rememberCurrentState()
      onCombatantsChange(combatants.map((combatant) => targets.has(combatant.id)
        ? { ...combatant, conditions: [...new Set([...combatant.conditions, ...conditionIds])] }
        : combatant))
    }
    setIsConditionFlowOpen(false)
  }

  function saveStats(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingStats) return
    const form = new FormData(event.currentTarget)
    const currentHitPoints = Number(form.get('currentHitPoints'))
    const additionalHitPoints = Number(form.get('additionalHitPoints'))
    const additionalArmorClass = Number(form.get('additionalArmorClass'))
    if (![currentHitPoints, additionalHitPoints, additionalArmorClass].every(Number.isSafeInteger)
      || currentHitPoints > editingStats.maximumHitPoints || Math.abs(currentHitPoints) > 9999999999
      || additionalHitPoints < 0 || additionalArmorClass < 0 || additionalArmorClass > 9999999999) return
    if (currentHitPoints !== editingStats.currentHitPoints || additionalHitPoints !== (editingStats.additionalHitPoints ?? 0) || additionalArmorClass !== (editingStats.additionalArmorClass ?? 0)) {
      rememberCurrentState()
      onCombatantsChange(combatants.map((combatant) => combatant.id === editingStats.id
        ? { ...combatant, currentHitPoints, additionalHitPoints: additionalHitPoints || null, additionalArmorClass }
        : combatant))
    }
    setEditingStatsId(null)
  }

  function openStats(combatant: Combatant, trigger: HTMLElement) {
    statsTriggerReference.current = trigger
    setEditingStatsId(combatant.id)
  }

  function removeCondition(combatantId: string, conditionId: ConditionId) {
    rememberCurrentState()
    onCombatantsChange(combatants.map((combatant) => combatant.id === combatantId
      ? { ...combatant, conditions: combatant.conditions.filter((id) => id !== conditionId) }
      : combatant))
  }

  if (!currentCombatant) return null

  const actionLabel = pendingAction === 'attack' ? 'ataque' : 'cura'
  const amountLabel = pendingAction === 'attack' ? 'Dano' : 'Cura'
  const targetPageCount = Math.max(1, Math.ceil(orderedCombatants.length / targetPageCapacity))
  const currentTargetPage = Math.min(targetPage, targetPageCount - 1)
  const pageCombatants = orderedCombatants.slice(
    currentTargetPage * targetPageCapacity,
    (currentTargetPage + 1) * targetPageCapacity,
  )

  return (
    <main aria-label="Combate em andamento" className={`${onExit ? 'saved-combat-screen' : ''} min-h-[100svh] bg-[#160f0a]`}>
      <div className="combat-content pb-24" inert={isDialogOpen || isConditionFlowOpen || !!editingStats} aria-hidden={isDialogOpen || isConditionFlowOpen || editingStats ? true : undefined}>
      <header className="combat-header border-b border-[rgba(199,154,78,0.5)] px-6 py-5 max-[620px]:px-4">
        {onExit && <div className="flex items-center justify-between gap-2"><button type="button" className="text-[#f5e4ba] underline" onClick={onExit}>← Gerenciar combate</button><span role="status" className="text-sm text-[#d7af66]">{saveStatus}</span></div>}
        <p className="m-0 font-[family-name:var(--font-ui)] text-xs font-bold tracking-[0.2em] text-[#d7af66] uppercase">Próximos combatentes</p>
        <div
          aria-label="Próximos combatentes"
          className="mt-2.5 flex gap-2.5 overflow-x-auto pb-2"
        >
          {upcomingCombatants.map((combatant) => (
            <article className={`combat-upcoming-card relative min-w-[260px] ${upcomingCombatants.length >= 4 ? 'flex-1' : 'flex-[0_0_260px]'} border bg-[rgba(30,21,14,0.78)] p-3 border-[#8a6a38]`} key={combatant.id}>
              <CharacterSprite characterId={combatant.characterId} label={`Personagem de ${combatant.name}`} className="mx-auto mb-2" />
              <CombatantTypeTag type={combatant.type} />
              <h2 className="m-0 font-[family-name:var(--font-display)] text-lg">{combatant.name}</h2>
              <div className="flow-root min-h-[44px]">
                {onExit ? <PagedConditions ids={combatant.conditions} onRemove={id => removeCondition(combatant.id, id)} /> : <ConditionList compact conditionIds={combatant.conditions} onRemove={(id) => removeCondition(combatant.id, id)} />}
              </div>
              <div className="combat-card-stats"><button type="button" aria-label={`Editar PV de ${combatant.name}`} onClick={(event) => openStats(combatant, event.currentTarget)} className="mt-1.5 mb-0 hover:underline focus-visible:outline-2"><CombatIcon name="heart" />PV: {combatant.currentHitPoints} / {combatant.maximumHitPoints}{combatant.additionalHitPoints && combatant.additionalHitPoints > 0 ? ` - ${combatant.additionalHitPoints}` : ''}</button>
              <button type="button" aria-label={`Editar CA de ${combatant.name}`} onClick={(event) => openStats(combatant, event.currentTarget)} className="mt-1.5 mb-0 hover:underline focus-visible:outline-2"><CombatIcon name="shield" />Defesa: {combatant.armorClass}{(combatant.additionalArmorClass ?? 0) > 0 ? ` + ${combatant.additionalArmorClass}` : ''}</button></div>
              <p className="mt-1.5 mb-0"><CombatIcon name="thunder" />Iniciativa: {combatant.initiative ?? '—'}</p>
              {hitPointChange.some((change) => change.combatantId === combatant.id) ? (
                <HitPointChangeFeedback change={hitPointChange.find((change) => change.combatantId === combatant.id)!} />
              ) : null}
            </article>
          ))}
        </div>
      </header>

      <section className="combat-turn flex flex-col items-center px-6 py-[clamp(28px,5vw,60px)] max-[620px]:px-4" aria-labelledby="combat-title">
        <p className="m-0 font-[family-name:var(--font-ui)] text-xs font-bold tracking-[0.2em] text-[#d7af66] uppercase">Turno atual</p>
        <h1 id="combat-title" className="combat-title mt-3 mb-6 text-center font-[family-name:var(--font-display)] text-3xl font-semibold text-[#f5e4ba]">Combate em andamento</h1>
        <article
          aria-label={`Combatente atual: ${currentCombatant.name}`}
          className={`combat-current-card relative w-full max-w-[460px] border bg-[rgba(30,21,14,0.86)] p-[clamp(28px,5vw,48px)] text-center shadow-[0_16px_38px_rgba(0,0,0,0.3)] border-[#8a6a38]`}
        >
          <CharacterSprite characterId={currentCombatant.characterId} label={`Personagem de ${currentCombatant.name}`} className="mx-auto mb-2" />
              <CombatantTypeTag type={currentCombatant.type} />
          <h2 className="m-0 font-[family-name:var(--font-display)] text-[clamp(2rem,5vw,3.2rem)]">{currentCombatant.name}</h2>
          <p className="mt-1.5 mb-0 text-[#d6c4a2]">{currentCombatant.type === 'player' ? 'Jogador' : 'NPC'}</p>
          <div className={`flow-root ${onExit ? 'min-h-[44px]' : 'min-h-[58px]'}`}>
            {onExit ? <PagedConditions ids={currentCombatant.conditions} onRemove={id => removeCondition(currentCombatant.id, id)} /> : <ConditionList conditionIds={currentCombatant.conditions} onRemove={(id) => removeCondition(currentCombatant.id, id)} />}
          </div>
          <div className="combat-card-stats combat-card-stats--current"><button type="button" aria-label={`Editar PV de ${currentCombatant.name}`} onClick={(event) => openStats(currentCombatant, event.currentTarget)} className="mt-1.5 mb-0 font-bold text-[#f08a8a] hover:underline focus-visible:outline-2"><CombatIcon name="heart" />PV: {currentCombatant.currentHitPoints} / {currentCombatant.maximumHitPoints}{currentCombatant.additionalHitPoints && currentCombatant.additionalHitPoints > 0 ? ` - ${currentCombatant.additionalHitPoints}` : ''}</button>
          <button type="button" aria-label={`Editar CA de ${currentCombatant.name}`} onClick={(event) => openStats(currentCombatant, event.currentTarget)} className="mt-1.5 mb-0 font-bold text-[#94bce9] hover:underline focus-visible:outline-2"><CombatIcon name="shield" />Defesa: {currentCombatant.armorClass}{(currentCombatant.additionalArmorClass ?? 0) > 0 ? ` + ${currentCombatant.additionalArmorClass}` : ''}</button></div>
          <p className="mt-1.5 mb-0"><CombatIcon name="thunder" />Iniciativa: {currentCombatant.initiative ?? '—'}</p>
          {hitPointChange.some((change) => change.combatantId === currentCombatant.id) ? (
            <HitPointChangeFeedback change={hitPointChange.find((change) => change.combatantId === currentCombatant.id)!} />
          ) : null}
        </article>
        <div className="combat-actions mt-[18px] grid w-full max-w-[460px] grid-cols-3 gap-2.5 max-[620px]:grid-cols-1" aria-label="Ações de combate">
          <PixelCornerFrame as="button" className="min-h-11 cursor-pointer border border-[rgba(211,173,103,0.62)] bg-[rgba(93,67,39,0.72)] px-[13px] py-2 font-[family-name:var(--font-ui)] font-bold text-[#f3dfb4] hover:border-[#e4bc6e] hover:bg-[rgba(124,91,51,0.85)] focus-visible:outline-3 focus-visible:outline-[#f8df9d] focus-visible:outline-offset-2" aria-label="Atacar" type="button" onClick={(event) => openTargetSelection('attack', event.currentTarget)}><CombatIcon name="sword" />Atacar</PixelCornerFrame>
          <PixelCornerFrame as="button" className="min-h-11 cursor-pointer border border-[rgba(211,173,103,0.62)] bg-[rgba(93,67,39,0.72)] px-[13px] py-2 font-[family-name:var(--font-ui)] font-bold text-[#f3dfb4] hover:border-[#e4bc6e] hover:bg-[rgba(124,91,51,0.85)] focus-visible:outline-3 focus-visible:outline-[#f8df9d] focus-visible:outline-offset-2" aria-label="Curar" type="button" onClick={(event) => openTargetSelection('heal', event.currentTarget)}>✚ Curar</PixelCornerFrame>
          <PixelCornerFrame as="button" className="min-h-11 cursor-pointer border border-[#f3d38a] bg-linear-to-br from-[#d5a951] to-[#a8742c] px-[13px] py-2 font-[family-name:var(--font-ui)] font-bold text-[#26180b] hover:from-[#e6bb61] hover:to-[#bd8637] focus-visible:outline-3 focus-visible:outline-[#f8df9d] focus-visible:outline-offset-2" aria-label="Próximo Combatente" type="button" onClick={advanceCombatant}><CombatIcon name="follow" />Próximo Combatente</PixelCornerFrame>
        </div>
        <PixelCornerFrame as="button" aria-label="Desfazer última ação" className="combat-undo mt-4 min-h-11 cursor-pointer border border-[rgba(211,173,103,0.62)] bg-[rgba(93,67,39,0.72)] px-[13px] py-2 font-[family-name:var(--font-ui)] font-bold text-[#f3dfb4] hover:border-[#e4bc6e] hover:bg-[rgba(124,91,51,0.85)] focus-visible:outline-3 focus-visible:outline-[#f8df9d] focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-55" disabled={history.length === 0} type="button" onClick={undoLastAction}>
          <CombatIcon name="reset" mirrored />Desfazer última ação
        </PixelCornerFrame>
      </section>

      <PixelCornerFrame as="button" className="condition-action condition-combat-trigger" type="button" onClick={(event) => {
        event.currentTarget.focus()
        conditionTriggerReference.current = event.currentTarget
        setIsConditionFlowOpen(true)
      }}>Adicionar Condição / Bônus</PixelCornerFrame>
      </div>

      {editingStats ? <ConditionDialog title={`Atributos de ${editingStats.name}`} onClose={() => setEditingStatsId(null)} returnFocusTo={statsTriggerReference.current}>
        <form className="grid gap-4" onSubmit={saveStats}>
          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className="mb-1.5 p-0 font-semibold text-[#f08a8a]"><CombatIcon name="heart" />PV (Pontos de Vida)</legend>
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
              <label className="grid min-w-0 gap-1 text-xs text-[#c2b69f]" htmlFor="stats-current-hp">Atual
                <input id="stats-current-hp" aria-label="PV atual" className="min-h-10 w-full min-w-0 border border-[#8a6a38] bg-[#100c09] px-2 text-base text-[#f5e4ba] focus-visible:outline-3 focus-visible:outline-[#f8df9d]" name="currentHitPoints" type="number" step="1" min="-9999999999" max={editingStats.maximumHitPoints} required defaultValue={editingStats.currentHitPoints} />
              </label>
              <span className="flex h-10 items-center self-end text-xl font-bold text-[#d7af66]" aria-hidden="true">/</span>
              <div className="grid min-w-0 gap-1 text-xs text-[#c2b69f]" aria-label={`PV máximo: ${editingStats.maximumHitPoints}`}>
                <span>Máximo (fixo)</span>
                <span className="flex min-h-10 items-center border border-[#66553c] bg-[#302a22] px-2 text-base">{editingStats.maximumHitPoints}</span>
              </div>
              <span className="flex h-10 items-center self-end text-xl font-bold text-[#d7af66]" aria-hidden="true">-</span>
              <label className="grid min-w-0 gap-1 text-xs text-[#c2b69f]" htmlFor="stats-additional-hp">Adicional
                <input id="stats-additional-hp" aria-label="PV adicional" className="min-h-10 w-full min-w-0 border border-[#8a6a38] bg-[#100c09] px-2 text-base text-[#f5e4ba] focus-visible:outline-3 focus-visible:outline-[#f8df9d]" name="additionalHitPoints" type="number" step="1" min="0" max="9007199254740991" required defaultValue={editingStats.additionalHitPoints ?? 0} />
              </label>
            </div>
          </fieldset>
          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className="mb-1.5 p-0 font-semibold text-[#94bce9]"><CombatIcon name="shield" />CA (Classe de Armadura)</legend>
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
              <label className="grid min-w-0 gap-1 text-xs text-[#c2b69f]" htmlFor="stats-base-ac">Base (fixa)
                <input id="stats-base-ac" aria-label="CA base" className="min-h-10 w-full min-w-0 border border-[#66553c] bg-[#302a22] px-2 text-base" type="number" value={editingStats.armorClass} readOnly />
              </label>
              <span className="flex h-10 items-center self-end text-xl font-bold text-[#d7af66]" aria-hidden="true">+</span>
              <label className="grid min-w-0 gap-1 text-xs text-[#c2b69f]" htmlFor="stats-additional-ac">Adicional
                <input id="stats-additional-ac" aria-label="CA adicional" className="min-h-10 w-full min-w-0 border border-[#8a6a38] bg-[#100c09] px-2 text-base text-[#f5e4ba] focus-visible:outline-3 focus-visible:outline-[#f8df9d]" name="additionalArmorClass" type="number" step="1" min="0" max="9999999999" required defaultValue={editingStats.additionalArmorClass ?? 0} />
              </label>
            </div>
          </fieldset>
          <div className="condition-dialog-actions"><PixelCornerFrame as="button" className="condition-action" type="button" onClick={() => setEditingStatsId(null)}>Cancelar</PixelCornerFrame><PixelCornerFrame as="button" className="condition-action condition-action--primary" type="submit">Salvar</PixelCornerFrame></div>
        </form>
      </ConditionDialog> : null}

      {isConditionFlowOpen ? <CombatConditionsDialog combatants={orderedCombatants}
        returnFocusTo={conditionTriggerReference.current}
        onConfirm={applyConditions} onClose={() => setIsConditionFlowOpen(false)} /> : null}

      {isDialogOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-6">
          <section
            aria-labelledby="combat-action-title"
            aria-modal="true"
            className={`border border-[#c79a4e] bg-[#21170f] text-[#f5e4ba] shadow-2xl ${selectedCombatant ? 'max-h-[calc(100svh-48px)] w-full max-w-[520px] overflow-y-auto p-7' : 'combat-target-dialog'}`}
            onKeyDown={handleDialogKeyDown}
            ref={dialogReference}
            role="dialog"
          >
            {selectedCombatant ? (
              pendingHealing ? (
                <div className="grid gap-4">
                  <h2 id="combat-action-title" className="mt-0 font-[family-name:var(--font-display)] text-2xl">Excedente de cura</h2>
                  <p className="m-0">A cura excede a vida máxima de pelo menos um alvo. Deseja adicionar o excedente de cada alvo à sua vida adicional?</p>
                  <div className="flex flex-wrap justify-end gap-3">
                    <PixelCornerFrame as="button" className="min-h-11 cursor-pointer border border-[rgba(211,173,103,0.62)] bg-[rgba(93,67,39,0.72)] px-4 py-2 font-bold text-[#f3dfb4] hover:border-[#e4bc6e] hover:bg-[rgba(124,91,51,0.85)] focus-visible:outline-3 focus-visible:outline-[#f8df9d] focus-visible:outline-offset-2" type="button" onClick={() => commitAction(pendingHealing.amount, false)}>Não, descartar excedente</PixelCornerFrame>
                    <PixelCornerFrame as="button" className="min-h-11 cursor-pointer border border-[#f3d38a] bg-linear-to-br from-[#d5a951] to-[#a8742c] px-4 py-2 font-bold text-[#26180b] hover:from-[#e6bb61] hover:to-[#bd8637] focus-visible:outline-3 focus-visible:outline-[#f8df9d] focus-visible:outline-offset-2" type="button" onClick={() => commitAction(pendingHealing.amount, true)}>Sim, adicionar à vida adicional</PixelCornerFrame>
                  </div>
                </div>
              ) : (
                <form className="grid gap-4" onSubmit={applyAction}>
                  <h2 id="combat-action-title" className="mt-0 font-[family-name:var(--font-display)] text-2xl">Aplicar {pendingAction === 'attack' ? 'dano' : 'cura'} em {selectedCombatants.length === 1 ? selectedCombatant.name : `${selectedCombatants.length} alvos`}</h2>
                  {amountError ? <p className="text-[#f08a8a]" role="alert">{amountError}</p> : null}
                  <label className="grid gap-1.5">
                    {amountLabel}
                    <input className="min-h-10 border border-[#8a6a38] bg-[#100c09] px-2 text-inherit focus-visible:outline-3 focus-visible:outline-[#f8df9d]" min="1" name="amount" required step="1" type="number" />
                  </label>
                  <div className="flex justify-end gap-3">
                    <PixelCornerFrame as="button" className="min-h-11 cursor-pointer border border-[rgba(211,173,103,0.62)] bg-[rgba(93,67,39,0.72)] px-4 py-2 font-bold text-[#f3dfb4] hover:border-[#e4bc6e] hover:bg-[rgba(124,91,51,0.85)] focus-visible:outline-3 focus-visible:outline-[#f8df9d] focus-visible:outline-offset-2" type="button" onClick={() => setSelectingAmount(false)}>Voltar</PixelCornerFrame>
                    <PixelCornerFrame as="button" className="min-h-11 cursor-pointer border border-[#f3d38a] bg-linear-to-br from-[#d5a951] to-[#a8742c] px-4 py-2 font-bold text-[#26180b] hover:from-[#e6bb61] hover:to-[#bd8637] focus-visible:outline-3 focus-visible:outline-[#f8df9d] focus-visible:outline-offset-2" type="submit">Confirmar {pendingAction === 'attack' ? 'dano' : 'cura'}</PixelCornerFrame>
                  </div>
                </form>
              )
            ) : (
              <>
                <h2 id="combat-action-title" className="mt-0 font-[family-name:var(--font-display)] text-2xl">Escolher alvos para {actionLabel}</h2>
                <div className={`combat-target-grid ${orderedCombatants.some((combatant) => combatant.characterId) ? 'combat-target-grid--characters' : ''}`} ref={targetGridReference}>
                  {pageCombatants.map((combatant) => (
                    <PixelCornerFrame
                      as="button"
                      className={`combat-target-card relative border bg-[rgba(30,21,14,0.78)] text-[#f3dfb4] hover:bg-[rgba(52,37,24,0.92)] focus-visible:outline-3 focus-visible:outline-[#f8df9d] border-[#8a6a38]`}
                      key={combatant.id}
                      type="button"
                      aria-pressed={selectedIds.includes(combatant.id)}
                      onClick={() => setSelectedIds((ids) => ids.includes(combatant.id) ? ids.filter((id) => id !== combatant.id) : [...ids, combatant.id])}
                    >
                      <CharacterSprite characterId={combatant.characterId} label={`Personagem de ${combatant.name}`} className="mx-auto" />
              <CombatantTypeTag type={combatant.type} />
                      <span className="combat-target-card__name">{combatant.name}</span>
                      <span className="combat-target-card__stat combat-target-card__stat--health"><CombatIcon name="heart" />PV: {combatant.currentHitPoints} / {combatant.maximumHitPoints}{combatant.additionalHitPoints && combatant.additionalHitPoints > 0 ? ` - ${combatant.additionalHitPoints}` : ''}</span>
                      <span className="combat-target-card__stat combat-target-card__stat--armor"><CombatIcon name="shield" />CA: {combatant.armorClass}{combatant.additionalArmorClass ? ` + ${combatant.additionalArmorClass}` : ''}</span>
                      <span aria-hidden="true">{selectedIds.includes(combatant.id) ? '✓ Selecionado' : 'Selecionar'}</span>
                    </PixelCornerFrame>
                  ))}
                </div>
                <div className="combat-target-pagination">
                  <div className="combat-target-pagination__controls">
                    <PixelCornerFrame
                      as="button"
                      className="min-h-11 cursor-pointer border border-[rgba(211,173,103,0.62)] bg-[rgba(93,67,39,0.72)] px-4 py-2 font-bold text-[#f3dfb4] disabled:cursor-not-allowed disabled:opacity-55 hover:border-[#e4bc6e] hover:bg-[rgba(124,91,51,0.85)] focus-visible:outline-3 focus-visible:outline-[#f8df9d] focus-visible:outline-offset-2"
                      disabled={currentTargetPage === 0}
                      type="button"
                      onClick={() => setTargetPage((page) => Math.max(page - 1, 0))}
                    >
                      Anterior
                    </PixelCornerFrame>
                    <span aria-live="polite">Página {currentTargetPage + 1} de {targetPageCount}</span>
                    <PixelCornerFrame
                      as="button"
                      className="min-h-11 cursor-pointer border border-[rgba(211,173,103,0.62)] bg-[rgba(93,67,39,0.72)] px-4 py-2 font-bold text-[#f3dfb4] disabled:cursor-not-allowed disabled:opacity-55 hover:border-[#e4bc6e] hover:bg-[rgba(124,91,51,0.85)] focus-visible:outline-3 focus-visible:outline-[#f8df9d] focus-visible:outline-offset-2"
                      disabled={currentTargetPage >= targetPageCount - 1}
                      type="button"
                      onClick={() => setTargetPage((page) => Math.min(page + 1, targetPageCount - 1))}
                    >
                      Próxima
                    </PixelCornerFrame>
                  </div>
                  <div className="condition-dialog-actions">
                    <span className="text-sm" role="status">{selectedIds.length} {selectedIds.length === 1 ? 'combatente selecionado' : 'combatentes selecionados'}</span>
                    <PixelCornerFrame as="button" className="condition-action" type="button" onClick={closeDialog}>Cancelar</PixelCornerFrame>
                    <PixelCornerFrame as="button" className="condition-action condition-action--primary" type="button" disabled={selectedIds.length === 0} onClick={() => setSelectingAmount(true)}>Continuar</PixelCornerFrame>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      ) : null}
    </main>
  )
}

export default CombatScreen
