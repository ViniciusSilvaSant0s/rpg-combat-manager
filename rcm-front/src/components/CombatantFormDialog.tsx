import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import type { Combatant, CombatantInput, CombatantType } from '../types/combatant'
import CombatIcon from './CombatIcon'
import PixelCornerFrame from './PixelCornerFrame'
import { findCharacter } from '../characters'
import CharacterSprite from './CharacterSprite'
import CharacterPickerDialog from './CharacterPickerDialog'
import type { ConditionId } from '../conditions'
import ConditionList from './ConditionDisplay'
import ConditionPickerDialog from './ConditionPickerDialog'

type CombatantFormDialogProps = {
  combatant?: Combatant
  onClose: () => void
  onSave: (combatant: CombatantInput) => void
  returnFocusTo: HTMLElement | null
  temporaryOnly?: boolean
}

function CombatantFormDialog({ combatant, onClose, onSave, returnFocusTo, temporaryOnly = false }: CombatantFormDialogProps) {
  const [initiative, setInitiative] = useState(String(combatant?.initiative ?? ''))
  const [naturalInitiative, setNaturalInitiative] = useState<1 | 20 | null>(combatant?.naturalInitiative ?? null)
  const [type, setType] = useState<CombatantType>(combatant?.type ?? 'player')
  const [characterId, setCharacterId] = useState<string | null>(combatant?.characterId ?? null)
  const [isCharacterPickerOpen, setIsCharacterPickerOpen] = useState(false)
  const [conditionIds, setConditionIds] = useState<ConditionId[]>(combatant?.conditions ?? [])
  const [isConditionPickerOpen, setIsConditionPickerOpen] = useState(false)
  const isPickerOpen = isCharacterPickerOpen || isConditionPickerOpen
  const [error, setError] = useState<string | null>(null)
  const dialogReference = useRef<HTMLElement>(null)
  const triggerReference = useRef<HTMLElement | null>(null)
  const conditionTriggerReference = useRef<HTMLElement | null>(null)
  const isEditing = combatant !== undefined

  useEffect(() => {
    triggerReference.current = returnFocusTo
    dialogReference.current?.querySelector<HTMLElement>('[role="radio"], input, button')?.focus()

    return () => {
      triggerReference.current?.focus()
    }
  }, [returnFocusTo])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const formData = new FormData(event.currentTarget)
    const name = String(formData.get('name') ?? '').trim()
    const initiativeValue = String(formData.get('initiative') ?? '').trim()
    const currentHitPoints = Number(formData.get('currentHitPoints'))
    const maximumHitPoints = Number(formData.get('maximumHitPoints'))
    const additionalHitPointsValue = String(formData.get('additionalHitPoints') ?? '').trim()

    if (!name) {
      setError('Informe um nome.')
      return
    }

    if (currentHitPoints > maximumHitPoints) {
      setError('A vida atual não pode ser maior que a vida máxima.')
      return
    }

    const additionalHitPoints = additionalHitPointsValue === ''
      ? null
      : Number(additionalHitPointsValue)

    if (additionalHitPoints !== null
      && (!Number.isInteger(additionalHitPoints) || additionalHitPoints < 0)) {
      setError('A vida adicional deve ser um inteiro igual ou maior que zero.')
      return
    }

    onSave({
      type,
      name,
      characterId,
      conditions: conditionIds,
      currentHitPoints,
      maximumHitPoints,
      additionalHitPoints,
      ...(temporaryOnly ? { additionalArmorClass: Number(formData.get('additionalArmorClass')) } : {}),
      armorClass: Number(formData.get('armorClass')),
      naturalInitiative,
      initiative: initiativeValue === '' ? null : Number(initiativeValue),
    })
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      onClose()
      return
    }

    if (event.key !== 'Tab') {
      return
    }

    const focusableElements = Array.from(
      dialogReference.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled)',
      ) ?? [],
    )
    const firstElement = focusableElements[0]
    const lastElement = focusableElements.at(-1)

    if (!firstElement || !lastElement) {
      return
    }

    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault()
      lastElement.focus()
    } else if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault()
      firstElement.focus()
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-6">
      <section
        aria-labelledby="combatant-form-title"
        aria-modal={isPickerOpen ? undefined : true}
        aria-hidden={isPickerOpen ? true : undefined}
        inert={isPickerOpen}
        className="max-h-[calc(100svh-48px)] w-full max-w-[520px] overflow-y-auto border border-[#c79a4e] bg-[#21170f] p-7 text-[#f5e4ba] shadow-2xl"
        onKeyDown={handleKeyDown}
        ref={dialogReference}
        role="dialog"
      >
        <form className="grid gap-4" onSubmit={handleSubmit}>
          <h2 id="combatant-form-title" className="mt-0 mb-1 font-[family-name:var(--font-display)] text-2xl">
            {isEditing ? 'Editar Combatente' : 'Criar Combatente'}
          </h2>
          {error ? <p className="m-0 text-[#f08a8a]" role="alert">{error}</p> : null}

          <div aria-label="Tipo" className={temporaryOnly ? 'hidden' : 'grid grid-cols-2'} role="radiogroup">
            <button
              aria-checked={type === 'player'}
              className={`min-h-11 border border-[rgba(211,173,103,0.55)] bg-[rgba(58,42,27,0.8)] px-3 py-2 font-bold text-[#d6c4a2] transition focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-[#f8df9d] ${type === 'player' ? 'rounded-l-sm border-[#f3d38a] bg-linear-to-br from-[#d5a951] to-[#a8742c] text-[#26180b]' : 'rounded-l-sm'}`}
              onClick={() => setType('player')}
              role="radio"
              tabIndex={type === 'player' ? 0 : -1}
              type="button"
            >
              Jogador
            </button>
            <button
              aria-checked={type === 'npc'}
              className={`-ml-px min-h-11 border border-[rgba(211,173,103,0.55)] bg-[rgba(58,42,27,0.8)] px-3 py-2 font-bold text-[#d6c4a2] transition focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-[#f8df9d] ${type === 'npc' ? 'rounded-r-sm border-[#f3d38a] bg-linear-to-br from-[#d5a951] to-[#a8742c] text-[#26180b]' : 'rounded-r-sm'}`}
              onClick={() => setType('npc')}
              role="radio"
              tabIndex={type === 'npc' ? 0 : -1}
              type="button"
            >
              NPC
            </button>
          </div>
          <label className="grid gap-1.5 text-sm font-semibold">
            Nome
            <input className="min-h-10 border border-[#8a6a38] bg-[#100c09] px-2 font-normal text-inherit focus-visible:outline-3 focus-visible:outline-[#f8df9d]" defaultValue={combatant?.name} name="name" readOnly={temporaryOnly} required type="text" />
          </label>
          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className="mb-1.5 p-0 font-semibold"><CombatIcon name="heart" />PV (Pontos de Vida)</legend>
            <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-2">
              <label className="grid min-w-0 gap-1 text-xs text-[#c2b69f]" htmlFor="current-hit-points">
                Atual
              <input
                aria-label="Vida atual"
                className="min-h-10 w-full min-w-0 border border-[#8a6a38] bg-[#100c09] px-2 text-base text-[#f5e4ba] focus-visible:outline-3 focus-visible:outline-[#f8df9d]"
                defaultValue={combatant?.currentHitPoints}
                id="current-hit-points"
                name="currentHitPoints"
                placeholder="vida atual"
                required
                step="1"
                type="number"
              />
              </label>
              <span className="flex h-10 items-center self-end text-xl font-bold text-[#d7af66]" aria-hidden="true">/</span>
              <label className="grid min-w-0 gap-1 text-xs text-[#c2b69f]" htmlFor="maximum-hit-points">
                {temporaryOnly ? 'Máximo (fixo)' : 'Máximo'}
              <input
                aria-label="Vida máxima"
                className={`min-h-10 w-full min-w-0 border px-2 text-base focus-visible:outline-3 focus-visible:outline-[#f8df9d] ${temporaryOnly ? 'border-[#66553c] bg-[#302a22] text-[#c2b69f]' : 'border-[#8a6a38] bg-[#100c09] text-[#f5e4ba]'}`}
                defaultValue={combatant?.maximumHitPoints}
                id="maximum-hit-points"
                name="maximumHitPoints"
                readOnly={temporaryOnly}
                placeholder="vida máxima"
                required
                step="1"
                type="number"
              />
              </label>
              <span className="flex h-10 items-center self-end text-xl font-bold text-[#d7af66]" aria-hidden="true">-</span>
              <label className="grid min-w-0 gap-1 text-xs text-[#c2b69f]" htmlFor="additional-hit-points">
                Adicional
              <input
                aria-label="Vida adicional"
                className="min-h-10 w-full min-w-0 border border-[#8a6a38] bg-[#100c09] px-2 text-base text-[#f5e4ba] focus-visible:outline-3 focus-visible:outline-[#f8df9d]"
                defaultValue={combatant?.additionalHitPoints ?? ''}
                id="additional-hit-points"
                min="0"
                name="additionalHitPoints"
                placeholder="vida adicional"
                step="1"
                type="number"
              />
              </label>
            </div>
          </fieldset>
          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className="mb-1.5 p-0 text-sm font-semibold"><CombatIcon name="shield" />CA (Classe de Armadura)</legend>
            <div className={temporaryOnly ? "grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2" : "grid"}>
            <label className="grid min-w-0 gap-1 text-xs text-[#c2b69f]">{temporaryOnly ? 'Base (fixa)' : 'Base'}
            <input
              aria-label="CA (Classe de Armadura)"
              className={`min-h-10 w-full min-w-0 border px-2 text-base font-normal focus-visible:outline-3 focus-visible:outline-[#f8df9d] ${temporaryOnly ? 'border-[#66553c] bg-[#302a22] text-[#c2b69f]' : 'border-[#8a6a38] bg-[#100c09] text-[#f5e4ba]'}`}
              defaultValue={combatant?.armorClass}
              min="0"
              name="armorClass"
              readOnly={temporaryOnly}
              required
              step="1"
              type="number"
            />
            </label>
            {temporaryOnly && <><span className="flex h-10 items-center text-xl font-bold text-[#d7af66]" aria-hidden="true">+</span><label className="grid min-w-0 gap-1 text-xs text-[#c2b69f]">Adicional<input aria-label="CA adicional" className="min-h-10 w-full min-w-0 border border-[#8a6a38] bg-[#100c09] px-2 text-base text-[#f5e4ba] focus-visible:outline-3 focus-visible:outline-[#f8df9d]" name="additionalArmorClass" type="number" min="0" max="9999999999" step="1" required defaultValue={combatant?.additionalArmorClass ?? 0} /></label></>}
            </div>
          </fieldset>
          <div className="flex flex-wrap items-end gap-4">
            <label className="grid w-24 shrink-0 gap-1.5 text-sm font-semibold">
              <span><CombatIcon name="thunder" />Iniciativa</span>
              <input
                className="min-h-10 w-full min-w-0 border border-[#8a6a38] bg-[#100c09] px-2 font-normal text-inherit focus-visible:outline-3 focus-visible:outline-[#f8df9d]"
                value={initiative}
                onChange={(event) => setInitiative(event.target.value)}
                name="initiative"
                step="1"
                type="number"
              />
            </label>
            <div className="flex min-h-10 flex-wrap items-center gap-4">
              {([1, 20] as const).map((natural) => (
                <label key={natural} className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-sm font-semibold">
                  <input type="checkbox"
                    className="size-4 accent-[#d5a951] focus-visible:outline-3 focus-visible:outline-[#f8df9d]"
                    checked={naturalInitiative === natural}
                    onChange={(event) => {
                      setNaturalInitiative(event.target.checked ? natural : null)
                      if (event.target.checked) setInitiative(String(natural))
                    }}
                  />
                  {natural} Natural
                </label>
              ))}
            </div>
          </div>
          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className="mb-1.5 font-semibold">Condição / Bônus</legend>
            <PixelCornerFrame as="button" className="condition-action" type="button" onClick={(event) => {
              event.currentTarget.focus()
              conditionTriggerReference.current = event.currentTarget
              setIsConditionPickerOpen(true)
            }}>Adicionar Condição / Bônus</PixelCornerFrame>
            <ConditionList conditionIds={conditionIds} onRemove={(id) => setConditionIds((ids) => ids.filter((entry) => entry !== id))} />
          </fieldset>
          <fieldset className={temporaryOnly ? 'hidden' : 'm-0 min-w-0 border-0 p-0'}>
            <legend className="mb-1.5 font-semibold">Personagem</legend>
            <PixelCornerFrame as="button" className="min-h-11 cursor-pointer border border-[rgba(211,173,103,0.62)] bg-[rgba(93,67,39,0.72)] px-4 py-2 font-bold text-[#f3dfb4] hover:border-[#e4bc6e] hover:bg-[rgba(124,91,51,0.85)] focus-visible:outline-3 focus-visible:outline-[#f8df9d] focus-visible:outline-offset-2" onClick={(event) => {
              event.currentTarget.focus()
              setIsCharacterPickerOpen(true)
            }} type="button">
              {characterId ? 'Mudar personagem' : 'Escolher personagem'}
            </PixelCornerFrame>
            {characterId ? (
              <div className="mt-3">
                <CharacterSprite characterId={characterId} label={findCharacter(characterId)?.name ?? 'Personagem selecionado'} />
              </div>
            ) : null}
            {characterId ? (
              <PixelCornerFrame as="button" className="mt-2 min-h-11 cursor-pointer border border-[rgba(211,173,103,0.62)] bg-[rgba(93,67,39,0.72)] px-4 py-2 font-bold text-[#f3dfb4] hover:border-[#e4bc6e] hover:bg-[rgba(124,91,51,0.85)] focus-visible:outline-3 focus-visible:outline-[#f8df9d] focus-visible:outline-offset-2" onClick={() => setCharacterId(null)} type="button">
                Remover personagem
              </PixelCornerFrame>
            ) : null}
          </fieldset>
          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <PixelCornerFrame as="button" className="min-h-11 cursor-pointer border border-[rgba(211,173,103,0.62)] bg-[rgba(93,67,39,0.72)] px-4 py-2 font-bold text-[#f3dfb4] hover:border-[#e4bc6e] hover:bg-[rgba(124,91,51,0.85)] focus-visible:outline-3 focus-visible:outline-[#f8df9d] focus-visible:outline-offset-2" type="button" onClick={onClose}>
              Cancelar
            </PixelCornerFrame>
            <PixelCornerFrame as="button" className="min-h-11 cursor-pointer border border-[#f3d38a] bg-linear-to-br from-[#d5a951] to-[#a8742c] px-4 py-2 font-bold text-[#26180b] hover:from-[#e6bb61] hover:to-[#bd8637] focus-visible:outline-3 focus-visible:outline-[#f8df9d] focus-visible:outline-offset-2" type="submit">
              {isEditing ? 'Salvar alterações' : 'Salvar combatente'}
            </PixelCornerFrame>
          </div>
        </form>
      </section>
      {isCharacterPickerOpen ? (
        <CharacterPickerDialog
          selectedCharacterId={characterId}
          onClose={() => setIsCharacterPickerOpen(false)}
          onSelect={(selectedId) => {
            setCharacterId(selectedId)
            setIsCharacterPickerOpen(false)
          }}
        />
      ) : null}
      {isConditionPickerOpen ? <ConditionPickerDialog selectedIds={conditionIds}
        returnFocusTo={conditionTriggerReference.current}
        onClose={() => setIsConditionPickerOpen(false)} onConfirm={(ids) => {
          setConditionIds(ids)
          setIsConditionPickerOpen(false)
        }} /> : null}
    </div>
  )
}

export default CombatantFormDialog
