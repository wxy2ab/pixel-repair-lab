import { challengeZoneId } from '../shared/coursePrerequisites'
import { threeStepTemplate } from '../shared/cards'
import { maxGridActions, maxProgramCards } from '../shared/gridLimits'
import type { WarehouseSolverBoard } from '../shared/warehouseSolver'
import type { CardDefinition, CardInstance, ChallengeDifficulty, Direction, GridLevel, Localized } from '../shared/types'

const directions: Record<Direction, Localized> = {
  up: { zh: '向上', en: 'Move up' }, right: { zh: '向右', en: 'Move right' },
  down: { zh: '向下', en: 'Move down' }, left: { zh: '向左', en: 'Move left' },
}

export type WarehouseWork = { id: string; order: number; title: Localized }

export function manualWarehouseLevel(board: WarehouseSolverBoard, moves: Direction[], work: WarehouseWork, difficulty: ChallengeDifficulty): GridLevel | undefined {
  if (!moves.length || moves.length > maxGridActions) return
  const cards: CardDefinition[] = Object.entries(directions).map(([id, label]) => ({ id, label, template: 'move("' + id + '")' }))
  const solutionCards: CardInstance[] = []
  if (moves.length <= maxProgramCards) {
    for (const cardId of moves) solutionCards.push({ cardId })
  } else {
    // Three independently selectable moves fit any playable route in the card editor.
    const choices = Object.entries(directions).map(([id, label]) => ({ id, label, code: '"' + id + '"' }))
    cards.push({
      id: 'three-steps', label: { zh: '走三步', en: 'Walk three steps' },
      template: threeStepTemplate,
      parameters: ['first', 'second', 'third'].map((name, i) => ({
        name, choices, label: { zh: '第 ' + (i + 1) + ' 步', en: 'Step ' + (i + 1) },
      })),
    })
    for (let i = 0; i < moves.length;) {
      if (i + 2 < moves.length) {
        solutionCards.push({ cardId: 'three-steps', values: { first: moves[i], second: moves[i + 1], third: moves[i + 2] } })
        i += 3
      } else solutionCards.push({ cardId: moves[i++] })
    }
  }
  return {
    ...work, ...board, kind: 'grid', version: 1, stage: 'challenge', difficulty,
    unit: { id: challengeZoneId, order: 90, title: { zh: '挑战场', en: 'Challenge Arena' } },
    prerequisites: [{ unit: 'foundations', topic: 'sequence' }],
    brief: board.warehouse.boxes.some(box => box.color) ? {
      zh: '把每只箱子推到同色货位。普通箱子要放在普通货位上。每次只能推一个箱子。',
      en: 'Push each crate onto a bay of its own color. Plain crates go on plain bays. Push one crate at a time.',
    } : { zh: '把所有箱子推到货位上。每次只能推一个箱子。', en: 'Park every crate on a bay. Push one crate at a time.' },
    concept: { zh: '推箱子', en: 'Sokoban' }, hints: [], allowedApi: ['move', 'read_map'],
    objectives: [{ type: 'parkBoxes' }], cards, solutionCards,
  }
}
