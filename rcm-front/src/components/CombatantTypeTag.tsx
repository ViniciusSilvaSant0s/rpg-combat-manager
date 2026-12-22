import type { CombatantType } from '../types/combatant'

export default function CombatantTypeTag({ type }: { type: CombatantType }) {
  return <span aria-label={type === 'player' ? 'Jogador' : 'NPC'} className={`combatant-type-tag ${type === 'player' ? 'combatant-type-tag--player' : 'combatant-type-tag--npc'}`}>
    {type === 'player' ? 'P' : 'NPC'}
  </span>
}
