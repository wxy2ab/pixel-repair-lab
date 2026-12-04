import { drawingSymbol, drawingTile } from './warehouseDrawingTile'
import { canonicalValue } from './mapIdentityValue'
import { threeStepTemplate } from './cards'
import { mapScenarioAt } from './mapScenarios'
import type { CardDefinition, GridLevel, Position, Scenario } from './types'

const fullDirections = 'down,left,right,up'
const directionLiteral = /^(['"])(up|down|left|right)\1$/
const moveLiteral = /^move\(\s*(['"])(up|down|left|right)\1\s*\)$/

// Coordinates or directional shortcuts embedded in a custom card may depend on the
// original orientation. Recognize the four-way move and repeat cards used in pure warehouses.
function symmetricPalette(cards: CardDefinition[]): boolean {
  const moves = new Set<string>()
  for (const card of cards) {
    const template = card.template.trim()
    if (template === threeStepTemplate && card.parameters?.length === 3 && card.parameters.every(parameter =>
      parameter.choices.map(choice => directionLiteral.exec(choice.code)?.[2] ?? '').sort().join(',') === fullDirections)) continue
    const literal = moveLiteral.exec(template)
    if (literal) {
      moves.add(literal[2])
      continue
    }
    const loop = /^for [A-Za-z_]\w* in range\(\{\{([\w-]+)\}\}\):(.*)$/.exec(template)
    if (loop && !card.parameters?.find(p => p.name === loop[1])?.choices.every(choice => /^\d+$/.test(choice.code))) return false
    const action = loop ? loop[2].trim() : template
    if (loop && !action && card.block) continue
    const variable = /^move\(\{\{([\w-]+)\}\}\)$/.exec(action)
    const choices = variable && card.parameters?.find(p => p.name === variable[1])?.choices
    const directions = choices?.map(choice => directionLiteral.exec(choice.code)?.[2] ?? '').sort()
    if (directions?.join(',') !== fullDirections) return false
  }
  return moves.size === 0 || [...moves].sort().join(',') === fullDirections
}

function cardRule(card: CardDefinition) {
  // Placeholders identify menus internally; the available code depends on their
  // position in the template and the code emitted by each choice.
  const names: string[] = []
  const template = card.template.replace(/\{\{([\w-]+)\}\}/g, (_, name: string) => {
    if (!names.includes(name)) names.push(name)
    return '{{' + names.indexOf(name) + '}}'
  })
  return canonicalValue({
    template: template.trim().replace(/\r\n/g, '\n').replace(moveLiteral, 'move("$2")'),
    block: card.block ?? false,
    parameters: names.map(name => card.parameters?.find(parameter => parameter.name === name)?.choices
      .map(({ code }) => code.replace(directionLiteral, '"$2"')).sort()),
  })
}

// The same cell may contain a target and a crate (*) or the player (+).
export function boardMatrix(scenario: Pick<Scenario, 'tiles' | 'start' | 'warehouse'>): string[] {
  const board = scenario.tiles.map(row => Array.from(row, tile => tile === '.' ? ' ' : tile))
  for (const { x, y, color } of scenario.warehouse?.targets ?? []) board[y][x] = drawingSymbol({ bay: color ?? 'plain' })
  for (const { x, y, color, type } of scenario.warehouse?.boxes ?? []) {
    board[y][x] = drawingSymbol({ ...drawingTile(board[y][x]), crate: type ?? color ?? 'plain' })
  }
  const { x, y } = scenario.start
  board[y][x] = drawingSymbol({ ...drawingTile(board[y][x]), start: true })
  return board.map(row => row.join(''))
}

function trimWarehousePadding(board: string[]): string[] {
  // Bounding all floor cells removes only solid padding. Interior walls and empty corridors stay.
  const occupiedRows = board.filter(row => /[^#]/.test(row))
  const top = board.indexOf(occupiedRows[0])
  const bottom = board.lastIndexOf(occupiedRows[occupiedRows.length - 1])
  const left = Math.min(...occupiedRows.map(row => row.search(/[^#]/)))
  const right = Math.max(...occupiedRows.map(row => row.replace(/#+$/, '').length))
  return board.slice(top, bottom + 1).map(row => row.slice(left, right))
}

export function warehouseViews(rows: string[]): string[][] {
  const views: string[][] = []
  for (let rotation = 0; rotation < 4; rotation++) {
    views.push(rows, rows.map(row => [...row].reverse().join('')))
    rows = Array.from({ length: rows[0].length }, (_, x) => rows.map(row => row[x]).reverse().join(''))
  }
  return views
}

export function simpleWarehouse(scenario: Scenario): boolean {
  return !!scenario.warehouse && scenario.objectives.length === 1 && scenario.objectives[0].type === 'parkBoxes'
    && !scenario.enemies?.length && !scenario.devices?.length && !scenario.items?.length
    && scenario.input === undefined && !scenario.memory?.length && !scenario.instructions?.length
}

export function symmetricWarehouse(level: GridLevel, scenarios: Scenario[]): boolean {
  return !level.ferry && !level.laserTrial && !level.helpers?.length && level.allowedApi.includes('move')
    && scenarios.every(simpleWarehouse) && symmetricPalette(level.cards)
}

function byPosition(a: Position, b: Position) {
  return a.y - b.y || a.x - b.x
}

function scenarioRules(scenario: Scenario, ferryRace: boolean, movableMirrors: readonly string[]) {
  const items = [...(scenario.items ?? [])]
  // The ferry robot takes the first equally close item. Elsewhere only order on the same cell affects pick().
  if (!ferryRace) items.sort(byPosition)
  const devices = [...(scenario.devices ?? [])].sort(byPosition)
  // Switch/key names wire devices together. Only collected item and chest IDs are returned to Python.
  const locations = new Map(devices.map(device => [device.id, [device.x, device.y]]))
  return {
    turnLimit: scenario.turnLimit,
    // A program iterating the dictionary returned by scan() can observe its insertion order.
    input: JSON.stringify(scenario.input), memory: scenario.memory ?? [], instructions: scenario.instructions ?? [],
    enemies: (scenario.enemies ?? []).map(enemy => canonicalValue(enemy.path)).sort(),
    devices: devices.map(device => ({
      ...device, id: device.kind === 'chest' ? device.id : undefined,
      keyId: 'keyId' in device && device.keyId ? locations.get(device.keyId) : undefined,
      switchId: 'switchId' in device && device.switchId ? locations.get(device.switchId) : undefined,
      phase: device.kind === 'cannon' ? device.phase ?? 0 : undefined,
      movable: device.kind === 'mirror' && movableMirrors.includes(device.id),
    })),
    items,
    // The interpreter consumes submit goals in declaration order.
    objectives: scenario.objectives.map(goal => goal.type === 'collect' ? { ...goal, itemIds: [...goal.itemIds].sort() } : goal),
  }
}

export function gridMapIdentity(level: GridLevel): string {
  if (level.warehouse?.enhanced) {
    return canonicalValue({ enhanced: level.warehouse.enhanced.design.replace(/\r\n/g, '\n').trimEnd(), turnLimit: level.turnLimit })
  }
  const scenarios = [level, ...(level.variants ?? []).map((_, i) => mapScenarioAt(level, i + 1))]
  const { ferry, laserTrial } = level
  const symmetric = symmetricWarehouse(level, scenarios)
  const views = scenarios.map(boardMatrix).map(board => (symmetric ? warehouseViews(trimWarehousePadding(board)) : [board]).map(rows => rows.join('\n')))
  // One program plays every variant, so all boards rotate or reflect together.
  const layout = views[0].map((_, direction) => views.map(board => board[direction]).join('\0')).sort()[0]
  return canonicalValue({
    layout, scenarios: scenarios.map(scenario => scenarioRules(scenario, ferry?.kind === 'race',
      laserTrial?.kind === 'race' ? laserTrial.mirrorIds : [])),
    allowedApi: [...level.allowedApi].sort(), helpers: [...(level.helpers ?? [])].sort(), cards: level.cards.map(cardRule).sort(),
    ferry: ferry?.kind === 'race' ? { kind: ferry.kind, wall: ferry.wall }
      : ferry && { kind: ferry.kind, carryFrom: ferry.carryFrom },
    laserTrial: laserTrial?.kind === 'race' ? { kind: laserTrial.kind }
      : laserTrial && { kind: laserTrial.kind, carryFrom: laserTrial.carryFrom },
  })
}
