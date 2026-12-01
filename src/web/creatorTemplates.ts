import type { ArenaLevel } from '../shared/advanced'
import { availableTowerKinds, type TowerDefenseLevel } from '../shared/towerDefense'
import type { CardInstance, ChallengeDifficulty, GridLevel, Level, Locale, Position, RunnerLevel } from '../shared/types'

export const creatorKinds = ['warehouse', 'tower-defense', 'runner', 'arena'] as const
export type CreatorKind = typeof creatorKinds[number]
export type CreativeLevel = GridLevel | TowerDefenseLevel | RunnerLevel | ArenaLevel

export function creatorKind(level: Level): CreatorKind | undefined {
  if (level.kind === 'grid' && level.warehouse) return 'warehouse'
  if (level.kind === 'tower-defense' || level.kind === 'runner' || level.kind === 'arena') return level.kind
}

export function templateDetail(level: CreativeLevel, locale: Locale) {
  const zh = locale === 'zh'
  if (level.kind === 'grid') {
    const boxes = level.warehouse!.boxes.length
    return level.tiles[0].length + ' × ' + level.tiles.length + ' · ' + boxes + (zh ? ' 箱' : ' crates')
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

export function creatorTemplates(catalog: Level[], kind: CreatorKind, difficulty: ChallengeDifficulty) {
  const matches = catalog.filter((level): level is CreativeLevel =>
    level.unit?.id === 'challenge-zone' && level.difficulty === difficulty && creatorKind(level) === kind
    && (level.kind !== 'grid' || (!level.variants?.length && !level.devices?.length && !level.enemies?.length && !level.items?.length
      && level.objectives.every(o => o.type === 'parkBoxes') && level.cards.every(c => ['left','right','up','down','repeat','stride'].includes(c.id))))
    && (level.kind !== 'arena' || (level.objective.kind !== 'score' && level.maxTurns < 60)))
    .sort((a,b) => a.order - b.order)
  // Show a mix of course orientations or mission goals before variations of the same one.
  const profile = (l: CreativeLevel) => l.kind === 'arena' ? l.objective.kind : l.kind === 'runner'
    ? l.tracks[0].orientation ?? 'horizontal' : templateDetail(l, 'en')
  const profiles = new Set<string>()
  const distinct = matches.filter(l => { const p = profile(l); if (profiles.has(p)) return false; profiles.add(p); return true })
  return [...distinct, ...matches.filter(l => !distinct.includes(l))].slice(0, 4)
}

export function newWorkId() {
  return 'work-' + Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, '0')).join('')
}

function mirrorCard(card: CardInstance): CardInstance {
  const flipDirection = (id: string) => id === 'left' ? 'right' : id === 'right' ? 'left' : id
  const copy = { ...card, cardId: flipDirection(card.cardId) }
  if (card.values?.direction) copy.values = { ...card.values, direction: flipDirection(card.values.direction) }
  if (card.children) copy.children = card.children.map(mirrorCard)
  return copy
}

export function buildTemplate(source: CreativeLevel, id: string, customize: boolean): CreativeLevel {
  const level = structuredClone(source)
  level.id = id
  level.title = { zh: '我的' + source.title.zh, en: 'My ' + source.title.en }
  if (!customize) return level
  if (level.kind === 'grid' && level.warehouse) {
    const flip = (p: Position) => ({ x: level.tiles[0].length - 1 - p.x, y: p.y })
    level.tiles = level.tiles.map(row => [...row].reverse().join(''))
    level.start = flip(level.start)
    level.warehouse.boxes = level.warehouse.boxes.map(flip)
    level.warehouse.targets = level.warehouse.targets.map(flip)
    level.solutionCards = level.solutionCards.map(mirrorCard)
    level.brief = { zh: '把镜面仓库里的每只箱子推到货位上。一次只能推一只箱子。箱子不能拉动。',
      en: 'Cover every marked bay in the mirrored warehouse. Push one crate at a time. Crates cannot be pulled.' }
  }
  if (level.kind === 'tower-defense') {
    level.defense.allowedTowers = [...new Set([...availableTowerKinds(level.defense), 'prism' as const])]
    level.defense.credits = Math.min(99, level.defense.credits + 2)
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
