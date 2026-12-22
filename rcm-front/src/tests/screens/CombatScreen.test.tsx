import { fireEvent, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { Combatant } from '../../types/combatant'
import { beginCombat } from './helpers'

function openActionForAria(action: 'attack' | 'heal', amount: number) {
  fireEvent.click(screen.getByRole('button', { name: action === 'attack' ? 'Atacar' : 'Curar' }))
  fireEvent.click(screen.getByRole('button', { name: 'Próxima' }))
  fireEvent.click(screen.getByText('Aria', { selector: '.combat-target-card__name' }).closest('button')!)
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  fireEvent.change(screen.getByLabelText(action === 'attack' ? 'Dano' : 'Cura'), { target: { value: String(amount) } })
  fireEvent.click(screen.getByRole('button', { name: action === 'attack' ? 'Confirmar dano' : 'Confirmar cura' }))
}

const witch: Combatant = {
  id: 'witch', type: 'npc', name: 'Bruxa', currentHitPoints: 31,
  maximumHitPoints: 38, additionalHitPoints: null, conditions: [], armorClass: 14, initiative: 20,
}
const aria: Combatant = {
  id: 'aria', type: 'player', name: 'Aria', currentHitPoints: 18,
  maximumHitPoints: 24, additionalHitPoints: null, conditions: [], armorClass: 15, initiative: 18,
}

test('shows each selected character above the information in current, upcoming and target cards', () => {
  beginCombat([{ ...witch, characterId: 'character-1' }, { ...aria, characterId: 'character-1' }])
  const currentCard = screen.getByRole('article', { name: 'Combatente atual: Bruxa' })
  const upcomingCard = within(screen.getByLabelText('Próximos combatentes')).getByRole('article')
  expect(currentCard.firstElementChild).toBe(within(currentCard).getByRole('img', { name: 'Personagem de Bruxa' }))
  expect(upcomingCard.firstElementChild).toBe(within(upcomingCard).getByRole('img', { name: 'Personagem de Aria' }))

  fireEvent.click(screen.getByRole('button', { name: 'Atacar' }))
  const target = screen.getByText('Bruxa', { selector: '.combat-target-card__name' }).closest('button')!
  const sprite = within(target).getByRole('img', { name: 'Personagem de Bruxa' })
  expect(target.firstElementChild).toBe(sprite)
  expect(sprite).toHaveStyle({ width: '128px', height: '128px' })
  expect(sprite.firstElementChild).toHaveStyle({ width: '64px', height: '64px', backgroundPosition: '0 0', transform: 'scale(2)' })
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
  fireEvent.click(screen.getByRole('button', { name: 'Próximo Combatente' }))
  expect(within(screen.getByRole('article', { name: 'Combatente atual: Aria' })).getByRole('img', { name: 'Personagem de Aria' })).toBeInTheDocument()
})

test('starts with the highest initiative and shows the remaining combatants in order', () => {
  beginCombat([
    witch,
    aria,
    { id: 'goblin', type: 'npc', name: 'Goblin', currentHitPoints: 7, maximumHitPoints: 7, additionalHitPoints: null, conditions: [], armorClass: 13, initiative: 14 },
  ])

  expect(screen.getByRole('heading', { name: 'Combate em andamento' })).toBeInTheDocument()
  expect(screen.getByRole('article', { name: 'Combatente atual: Bruxa' })).toHaveTextContent('PV: 31 / 38')
  expect(screen.getByLabelText('Próximos combatentes')).toHaveTextContent('Aria')
  expect(screen.getByLabelText('Próximos combatentes')).toHaveTextContent('Goblin')
  expect(screen.getByLabelText('Próximos combatentes')).not.toHaveTextContent('Bruxa')
})

test('shows positive additional hit points on combat cards and hides null or zero values', () => {
  const witchWithAdditionalHitPoints = { ...witch, additionalHitPoints: 5 }
  const ariaWithoutAdditionalHitPoints = { ...aria, additionalHitPoints: 0 }
  beginCombat([witchWithAdditionalHitPoints, ariaWithoutAdditionalHitPoints])

  expect(screen.getByRole('article', { name: 'Combatente atual: Bruxa' })).toHaveTextContent('PV: 31 / 38 - 5')
  expect(screen.getByLabelText('Próximos combatentes')).toHaveTextContent('PV: 18 / 24')
  expect(screen.getByLabelText('Próximos combatentes')).not.toHaveTextContent('PV: 18 / 24 - 0')

  fireEvent.click(screen.getByRole('button', { name: 'Atacar' }))
  expect(screen.getByText('Bruxa', { selector: '.combat-target-card__name' }).closest('button'))
    .toHaveTextContent('PV: 31 / 38 - 5')
  fireEvent.click(screen.getByRole('button', { name: 'Próxima' }))
  expect(screen.getByText('Aria', { selector: '.combat-target-card__name' }).closest('button'))
    .toHaveTextContent('PV: 18 / 24')
})

test('applies damage to a chosen combatant and undoes the last combat action', () => {
  beginCombat([witch, aria])
  fireEvent.click(screen.getByRole('button', { name: 'Atacar' }))
  fireEvent.click(screen.getByRole('button', { name: 'Próxima' }))
  fireEvent.click(screen.getByText('Aria', { selector: '.combat-target-card__name' }).closest('button')!)
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  fireEvent.change(screen.getByLabelText('Dano'), { target: { value: '21' } })
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar dano' }))

  expect(screen.getByLabelText('Próximos combatentes')).toHaveTextContent('PV: -3 / 24')
  expect(screen.getByRole('button', { name: 'Desfazer última ação' })).toBeEnabled()
  fireEvent.click(screen.getByRole('button', { name: 'Desfazer última ação' }))
  expect(screen.getByLabelText('Próximos combatentes')).toHaveTextContent('PV: 18 / 24')
})

test.each([
  [3, 'PV: 18 / 24 - 2'],
  [5, 'PV: 18 / 24'],
  [8, 'PV: 15 / 24'],
])('damage of %i consumes additional hit points before current hit points', (amount, expectedHitPoints) => {
  beginCombat([witch, { ...aria, additionalHitPoints: 5 }])
  openActionForAria('attack', amount)

  expect(screen.getByLabelText('Próximos combatentes')).toHaveTextContent(expectedHitPoints)
  expect(screen.getByRole('status', { name: `Dano de ${amount}` })).toBeInTheDocument()
})

test('undoing damage restores additional and current hit points', () => {
  beginCombat([witch, { ...aria, additionalHitPoints: 5 }])
  openActionForAria('attack', 3)

  expect(screen.getByLabelText('Próximos combatentes')).toHaveTextContent('PV: 18 / 24 - 2')
  fireEvent.click(screen.getByRole('button', { name: 'Desfazer última ação' }))
  expect(screen.getByLabelText('Próximos combatentes')).toHaveTextContent('PV: 18 / 24 - 5')
})

test('heals a chosen combatant only up to maximum hit points', () => {
  beginCombat([witch, aria])
  fireEvent.click(screen.getByRole('button', { name: 'Curar' }))
  fireEvent.click(screen.getByRole('button', { name: 'Próxima' }))
  fireEvent.click(screen.getByText('Aria', { selector: '.combat-target-card__name' }).closest('button')!)
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  fireEvent.change(screen.getByLabelText('Cura'), { target: { value: '6' } })
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar cura' }))

  expect(screen.queryByRole('dialog', { name: 'Excedente de cura' })).not.toBeInTheDocument()
  expect(screen.getByLabelText('Próximos combatentes')).toHaveTextContent('PV: 24 / 24')
})

test('asks to convert healing above maximum into additional hit points and undo restores both values', () => {
  beginCombat([witch, { ...aria, additionalHitPoints: 4 }])
  openActionForAria('heal', 20)

  expect(screen.getByRole('dialog', { name: 'Excedente de cura' }))
    .toHaveTextContent('A cura excede a vida máxima de pelo menos um alvo.')
  expect(screen.getByLabelText('Próximos combatentes')).toHaveTextContent('PV: 18 / 24 - 4')
  fireEvent.click(screen.getByRole('button', { name: 'Sim, adicionar à vida adicional' }))

  expect(screen.getByLabelText('Próximos combatentes')).toHaveTextContent('PV: 24 / 24 - 18')
  fireEvent.click(screen.getByRole('button', { name: 'Desfazer última ação' }))
  expect(screen.getByLabelText('Próximos combatentes')).toHaveTextContent('PV: 18 / 24 - 4')
})

test('declining excess healing restores only up to maximum and preserves additional hit points', () => {
  beginCombat([witch, { ...aria, additionalHitPoints: 3 }])
  openActionForAria('heal', 20)

  fireEvent.click(screen.getByRole('button', { name: 'Não, descartar excedente' }))

  expect(screen.getByLabelText('Próximos combatentes')).toHaveTextContent('PV: 24 / 24 - 3')
})

test('advances to the next combatant and restores the turn when undoing', () => {
  beginCombat([witch, aria])
  fireEvent.click(screen.getByRole('button', { name: 'Próximo Combatente' }))

  expect(screen.getByRole('article', { name: 'Combatente atual: Aria' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Desfazer última ação' }))
  expect(screen.getByRole('article', { name: 'Combatente atual: Bruxa' })).toBeInTheDocument()
})

test('keeps registration order on initiative ties, puts missing initiatives last, and wraps turns', () => {
  beginCombat([
    witch,
    aria,
    { id: 'kael', type: 'player', name: 'Kael', currentHitPoints: 22, maximumHitPoints: 22, additionalHitPoints: null, conditions: [], armorClass: 16, initiative: 18 },
    { id: 'goblin', type: 'npc', name: 'Goblin', currentHitPoints: 7, maximumHitPoints: 7, additionalHitPoints: null, conditions: [], armorClass: 13, initiative: null },
  ])

  expect(within(screen.getByLabelText('Próximos combatentes')).getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
    'Aria', 'Kael', 'Goblin',
  ])
  for (let turn = 0; turn < 4; turn += 1) {
    fireEvent.click(screen.getByRole('button', { name: 'Próximo Combatente' }))
  }

  expect(screen.getByRole('article', { name: 'Combatente atual: Bruxa' })).toBeInTheDocument()
})

test('closes the target dialog with Escape without changing combat state', () => {
  beginCombat([witch])
  const attackButton = screen.getByRole('button', { name: 'Atacar' })
  attackButton.focus()
  fireEvent.click(attackButton)

  expect(screen.getByText('Bruxa', { selector: '.combat-target-card__name' }).closest('button')).toHaveFocus()
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(attackButton).toHaveFocus()
  expect(screen.getByRole('article', { name: 'Combatente atual: Bruxa' })).toHaveTextContent('PV: 31 / 38')
})


test('applies healing to multiple targets across pages and undoes both', () => {
  beginCombat([witch, aria])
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
