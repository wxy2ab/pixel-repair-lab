import { challengeZoneId } from '../shared/coursePrerequisites'
import { threeStepTemplate } from '../shared/cards'
import { maxGridActions, maxProgramCards } from '../shared/gridLimits'
import type { WarehouseSolverBoard } from '../shared/warehouseSolver'
import type { CardDefinition, CardInstance, ChallengeDifficulty, Direction, GridLevel, Localized, Warehouse } from '../shared/types'

const directions: Record<Direction, Localized> = {
  up: { zh: '向上', en: 'Move up' }, right: { zh: '向右', en: 'Move right' },
  down: { zh: '向下', en: 'Move down' }, left: { zh: '向左', en: 'Move left' },
}

export type WarehouseWork = { id: string; order: number; title: Localized }

export function warehouseDeliveryBrief({ boxes }: Warehouse): Localized {
  const colored = boxes.some(box => box.color)
  const blocker = boxes.some(box => box.type === 'blocker')
  return {
    zh: (colored ? '把货箱推到同色货位。普通货箱放在普通货位上。' : '把货箱推到货位上。')
      + (blocker ? '灰色问号箱可以推开，停在哪里都可以。' : '') + '每次只能推一箱。',
    en: (colored ? 'Push cargo onto matching bays. Plain cargo goes on plain bays.' : 'Push the cargo onto the bays.')
      + (blocker ? ' Push gray question-mark crates out of the way and leave them anywhere.' : '') + ' Push one crate at a time.',
  }
}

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
    brief: warehouseDeliveryBrief(board.warehouse),
    concept: { zh: '推箱子', en: 'Sokoban' }, hints: [], allowedApi: ['move', 'read_map'],
    objectives: [{ type: 'parkBoxes' }], cards, solutionCards,
  }
}
