import { runProgram } from '../engine/run'
import { ProgramError } from '../engine/python'
import { compileTowerPolicy, createTowerState, runTowerProgram, stepTowerDefense } from '../engine/towerDefense'
import { MAX_COLLECTION } from '../engine/values'
import { cardsToPython } from '../shared/cards'
import { maxGridActions } from '../shared/gridLimits'
import type { ArenaLevel } from '../shared/advanced'
import { availableTowerKinds, type TowerDefenseLevel } from '../shared/towerDefense'
import type { CardInstance, ChallengeDifficulty, GridLevel, Level, Locale, RunnerLevel } from '../shared/types'
import { warehouseDeliveryBrief } from './manualWarehouseDesign'
import { buildEnhancedWarehouseLevel } from '../shared/enhancedWarehouseImport'
import { enhancedEntrance, enhancedStartingDesigns } from './enhancedWarehouseDesign'

export const creatorKinds = ['warehouse', 'warehouse-enhanced', 'tower-defense', 'runner', 'arena'] as const
export type CreatorKind = typeof creatorKinds[number]
export type CreativeLevel = GridLevel | TowerDefenseLevel | RunnerLevel | ArenaLevel

export function creatorKind(level: Level): CreatorKind | undefined {
  if (level.kind === 'grid' && level.warehouse) return level.warehouse.collection === 'enhanced' ? 'warehouse-enhanced' : 'warehouse'
  if (level.kind === 'tower-defense' || level.kind === 'runner' || level.kind === 'arena') return level.kind
}

export function templateDetail(level: CreativeLevel, locale: Locale) {
  const zh = locale === 'zh'
  if (level.kind === 'grid') {
    if (level.warehouse?.enhanced) {
      const layout = level.warehouse.enhanced.design.split(/\r?\n/)
      const cells = layout.flatMap(row => row.match(/.{4}/g) ?? [])
      const groups: [RegExp, string, string][] = [
        [/^t/, '传送门', 'Portals'], [/^c/, '磁铁', 'Magnets'], [/^[deb]/, '压板与栅栏', 'Plates and gates'],
        [/^[<>|^v-]/, '轨道', 'Rails'], [/^(?:~~|i)/, '冰面', 'Ice'], [/^w/, '单向地板', 'One-way floors'],
        [/^(?:00|OO)/, '易碎地板与坑洞', 'Fragile floors and pits'], [/^x|ob$/, '爆破', 'Blasts'],
      ]
      return [layout[0].length / 4 + ' × ' + layout.length, ...(cells.some(c => c.endsWith('@2')) ? [zh ? '双人' : 'Two players'] : []),
        ...groups.filter(([pattern]) => cells.some(c => pattern.test(c))).slice(0, 3).map(([, ch, en]) => zh ? ch : en)].join(' · ')
    }
    const { boxes } = level.warehouse!
    const blockers = boxes.filter(box => box.type === 'blocker').length
    return level.tiles[0].length + ' × ' + level.tiles.length + (zh ? ' · 货箱 ' : ' · Cargo ') + (boxes.length - blockers)
      + (blockers ? (zh ? ' · 障碍箱 ' : ' · Blockers ') + blockers : '')
      + (boxes.some(box => box.color) ? (zh ? ' · 同色配对' : ' · Color matching') : '')
  }
  if (level.kind === 'tower-defense') {
    const towers = availableTowerKinds(level.defense)
    return level.defense.waves.length + (zh ? ' 波 · ' : ' waves · ') + towers.length + (zh ? ' 种塔' : ' towers')
  }
  if (level.kind === 'runner') {
    const track = level.tracks[0]
    const kinds = [...new Set(track.obstacles.map(o => o.kind))]
    const names = { crate: '矮箱', gap: '断桥', beam: '横梁' }
    return (track.orientation === 'vertical' ? zh ? '纵向' : 'Lanes' : zh ? '横向' : 'Side view')
      + ' · ' + kinds.map(k => zh ? names[k] : k).join(' / ')
  }
  const goals = { eliminate: ['击退', 'Eliminate'], collect: ['收集', 'Collect'], escape: ['撤离', 'Escape'], score: ['竞分', 'Score'] }
  return goals[level.objective.kind][zh ? 0 : 1] + ' · ' + level.opponents.length + (zh ? ' 台对手' : ' rivals')
}

function countCards(cards: CardInstance[]): number {
  return cards.reduce((total, card) => total + 1 + (card.children ? countCards(card.children) : 0), 0)
}

export function creatorTemplates(catalog: Level[], kind: CreatorKind, difficulty: ChallengeDifficulty) {
  if (kind === 'warehouse-enhanced') {
    const entries = catalog.filter((l): l is GridLevel => l.kind === 'grid' && l.difficulty === difficulty
      && !!l.warehouse?.enhanced?.solution && (l.turnLimit === undefined || l.turnLimit < maxGridActions)
      && !!enhancedEntrance(l.warehouse.enhanced.design))
    return [...enhancedStartingDesigns(difficulty), ...entries.sort((a, b) => a.order - b.order).slice(0, 2)]
  }
  const matches = catalog.filter((level): level is CreativeLevel =>
    level.unit?.id === 'challenge-zone' && level.difficulty === difficulty && creatorKind(level) === kind
    && (level.kind !== 'grid' || (!level.variants?.length && !level.devices?.length && !level.enemies?.length && !level.items?.length
      && level.objectives.every(o => o.type === 'parkBoxes') && level.cards.every(c => ['left','right','up','down','repeat','stride'].includes(c.id))
      && countCards(level.solutionCards) < 100 && (level.turnLimit ?? 0) < 240 && warehouseEntrance(level)))
    && (level.kind !== 'arena' || (level.objective.kind !== 'score' && level.maxTurns < 60)))
    .sort((a,b) => a.order - b.order)
  // Show a mix of course orientations or mission goals before variations of the same one.
  const profile = (l: CreativeLevel) => l.kind === 'arena' ? l.objective.kind : l.kind === 'runner'
    ? l.tracks[0].orientation ?? 'horizontal' : templateDetail(l, 'en')
  const profiles = new Set<string>()
  const distinct = matches.filter(l => { const p = profile(l); if (profiles.has(p)) return false; profiles.add(p); return true })
  const choices = [...distinct, ...matches.filter(l => !distinct.includes(l))].slice(0, 4)
  const colored = matches.find(level => level.kind === 'grid' && level.warehouse?.boxes.some(box => box.color))
  const blocker = matches.find(level => level.kind === 'grid' && level.warehouse?.boxes.some(box => box.type === 'blocker'))
  const featured = [colored, blocker]
  for (const level of featured) {
    if (level && !choices.includes(level)) choices[choices.findLastIndex(choice => !featured.includes(choice))] = level
  }
  return choices
}

export function newWorkId() {
  return 'work-' + Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, '0')).join('')
}

function warehouseEntrance(level: GridLevel) {
  const steps = [[0, -1, 'down'], [-1, 0, 'right'], [1, 0, 'left'], [0, 1, 'up']] as const
  const choices = steps.flatMap(([dx, dy, back]) => {
    const x = level.start.x + dx, y = level.start.y + dy
    const tile = level.tiles[y]?.[x]
    if (!tile || level.warehouse?.boxes.some(box => box.x === x && box.y === y)
      || !level.cards.some(card => card.id === back)) return []
    return [{ x, y, back, tile }]
  })
  return choices.find(choice => choice.tile === '#') ?? choices[0]
}

// Open a wall beside an existing corridor so the draft still accepts the original solution.
export function warehouseWallOpening(level: GridLevel) {
  const bordersFloor = (x: number, y: number) =>
    level.tiles[y][x] === '#' && (level.tiles[y - 1]?.[x] === '.' || level.tiles[y + 1]?.[x] === '.'
      || level.tiles[y][x - 1] === '.' || level.tiles[y][x + 1] === '.')
  let closest: { x: number; y: number } | undefined
  let distance = Infinity
  for (let y = 0; y < level.tiles.length; y++) {
    for (let x = 0; x < level.tiles[y].length; x++) {
      const steps = Math.abs(x - level.start.x) + Math.abs(y - level.start.y)
      if (steps < distance && bordersFloor(x, y)) { closest = { x, y }; distance = steps }
    }
  }
  return closest
}

export function canColorWarehouse(level: CreativeLevel | undefined) {
  return level?.kind === 'grid' && level.warehouse && !level.warehouse.enhanced && level.warehouse.targets.length >= 2 && level.warehouse.boxes.every(box => !box.color)
}

function reinforcedDefenseSolution(original: TowerDefenseLevel, defense: TowerDefenseLevel['defense']): string {
  try {
    const result = runTowerProgram(defense, original.solutionCode)
    if (result.status === 'won' && !result.rejected) return original.solutionCode
  } catch (error) {
    if (!(error instanceof ProgramError)) throw error
  }
  // Extra starting energy can trigger an otherwise winning deployment a turn too early.
  // The original orders are still affordable and produce the same combat when played on their original turns.
  const policy = compileTowerPolicy(original.solutionCode)
  let state = createTowerState(original.defense)
  const turnsByOrder = new Map<string, number[]>()
  while (state.status === 'playing' && !state.rejected) {
    const order = policy(original.defense, state)
    if (order !== 'wait') {
      const turns = turnsByOrder.get(order) ?? []
      turns.push(state.turn)
      turnsByOrder.set(order, turns)
    }
    state = stepTowerDefense(original.defense, state, order)
  }
  if (state.status !== 'won' || state.rejected) throw new Error('The template needs a verified defense program.')

  const lines = ['def decide(state):', '    turn = state["turn"]']
  for (const [order, turns] of turnsByOrder) {
    for (let i = 0; i < turns.length; i += MAX_COLLECTION) {
      const group = turns.slice(i, i + MAX_COLLECTION)
      const condition = group.length === 1 ? 'turn == ' + group[0] : 'turn in [' + group.join(', ') + ']'
      lines.push('    if ' + condition + ':', '        return "' + order + '"')
    }
  }
  lines.push('    return "wait"')
  return lines.join('\n')
}

export function buildTemplate(source: CreativeLevel, id: string, customize: boolean, warehouseChange: 'entrance' | 'wall' | 'colors' = 'entrance'): CreativeLevel {
  const level = structuredClone(source)
  level.id = id
  level.title = { zh: '我的' + source.title.zh, en: 'My ' + source.title.en }
  if (level.kind === 'grid' && level.warehouse?.enhanced) {
    const { design, solution } = level.warehouse.enhanced
    const entrance = customize && (level.turnLimit === undefined || level.turnLimit < maxGridActions) && enhancedEntrance(design)
    const { id, order, title } = level
    if (entrance && solution) {
      const board = buildEnhancedWarehouseLevel(entrance.design, entrance.back + solution, { id, order, title }, level.difficulty)
      level.tiles = board.tiles
      level.start = board.start
      level.warehouse = board.warehouse
      level.cards = board.cards
      level.solutionCards = board.solutionCards
      if (level.turnLimit !== undefined) level.turnLimit++
    }
    return level
  }
  if (level.kind === 'grid' && level.warehouse) delete level.warehouse.collection
  if (!customize) return level
  if (level.kind === 'grid' && level.warehouse) {
    if (warehouseChange === 'colors' && canColorWarehouse(level)) {
      const run = runProgram(level, cardsToPython(level.cards, level.solutionCards))
      if (!run.won || !run.final.boxes) throw new Error('The template needs a verified crate route.')
      // Pair each crate with the bay it actually reaches in the reference run.
      let painted = 0
      for (const [index, final] of run.final.boxes.entries()) {
        if (final.type === 'blocker') continue
        const target = level.warehouse.targets.find(pad => pad.x === final.x && pad.y === final.y)!
        const color = painted % 2 ? 'blue' : 'red'
        level.warehouse.boxes[index].color = color
        target.color = color
        painted++
      }
      const delivery = warehouseDeliveryBrief(level.warehouse)
      level.brief = { zh: delivery.zh + '红箱和红色货位标有三角，蓝箱和蓝色货位标有圆形。',
        en: delivery.en + ' Red crates and bays use triangles. Blue crates and bays use circles.' }
      return level
    }
    if (warehouseChange === 'wall') {
      const wall = warehouseWallOpening(level)
      if (wall) level.tiles[wall.y] = level.tiles[wall.y].slice(0, wall.x) + '.' + level.tiles[wall.y].slice(wall.x + 1)
      return level
    }
    const entrance = warehouseEntrance(level)
    if (!entrance) return level
    const { x, y, back } = entrance
    level.tiles[y] = level.tiles[y].slice(0, x) + '.' + level.tiles[y].slice(x + 1)
    level.start = { x, y }
    level.solutionCards.unshift({ cardId: back })
    if (level.turnLimit !== undefined) level.turnLimit++
    const delivery = warehouseDeliveryBrief(level.warehouse)
    level.brief = { zh: '从新入口进仓，' + delivery.zh, en: 'Start at the new entrance. ' + delivery.en }
  }
  if (level.kind === 'tower-defense' && source.kind === 'tower-defense') {
    level.defense.allowedTowers = [...new Set([...availableTowerKinds(level.defense), 'prism' as const])]
    level.defense.credits = Math.min(99, level.defense.credits + 2)
    level.solutionCode = reinforcedDefenseSolution(source, level.defense)
    level.brief = { zh: level.brief.zh + ' 本次增援提供棱镜塔和 2 点额外起始能量。', en: level.brief.en + ' Reinforcements add a prism tower option and 2 starting energy.' }
  }
  if (level.kind === 'runner') {
    for (const track of level.tracks) {
      track.length += 96
      for (const object of [...track.cells, ...track.obstacles]) object.x += 96
    }
  }
  if (level.kind === 'arena') {
    const extend = (turns: number) => Math.min(60, turns + 5)
    level.maxTurns = extend(level.maxTurns)
    for (const variant of level.variants ?? []) if (variant.maxTurns !== undefined) variant.maxTurns = extend(variant.maxTurns)
    level.brief = { zh: level.brief.zh + ' 本次主地图的时限调整为 ' + level.maxTurns + ' 回合。', en: level.brief.en + ' The main map now allows ' + level.maxTurns + ' turns.' }
  }
  return level
}
