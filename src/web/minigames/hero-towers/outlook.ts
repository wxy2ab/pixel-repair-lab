// What a battle is going to bring, wave by wave, read off its wave list. The start card, the intel book, the next-wave
// panel and the world map all tell the player the same story from here.
import { bossProfile, type BossSkill } from './bossDuels'
import { ENEMIES } from './enemies'
import { DEMANDS, demandOf, fuses, squadThreat, waveShares, type Demand } from './threat'
import { computeTowerStats } from './towers'
import type { LevelDef, Text, TowerKind } from './types'
import { T } from './text'

interface Preview {
  groups: { kind: string; count: number; horde?: boolean }[]
  boss?: 1 | 2 | 3; elite?: boolean; horde?: boolean; theme?: string
}
export interface WaveLook {
  index: number
  total: number
  /** Heads of each kind with what it asks for, the bosses first and then the strongest company. */
  groups: { kind: string; count: number; demand: Demand | null }[]
  /** Part of the wave's strength each demand makes up. The rest is infantry any tower can deal with. */
  share: Record<Demand, number>
  /** Height of its bar, 0 to 1. A square root, or the last waves would flatten all the others. */
  weight: number
  boss?: 1 | 2 | 3
  elite: boolean
  horde: boolean
  theme?: string
}

export function waveLooks(waves: Preview[], from = 0): WaveLook[] {
  const load = waves.map(w => w.groups.reduce((n, g) => (ENEMIES[g.kind].boss ? n : n + squadThreat(g)), 0))
  const top = Math.max(1, ...load), pairs = fuses(waves)
  return waves.map((w, i) => {
    const heads = new Map<string, number>()
    for (const g of w.groups) heads.set(g.kind, (heads.get(g.kind) ?? 0) + g.count)
    const groups = [...heads].map(([kind, count]) => ({ kind, count, demand: demandOf(kind, pairs) }))
      .sort((a, b) => (ENEMIES[b.kind].boss ?? 0) - (ENEMIES[a.kind].boss ?? 0) || squadThreat(b) - squadThreat(a))
    return { index: from + i, total: groups.reduce((n, g) => n + g.count, 0), groups, share: waveShares(w, pairs), weight: Math.sqrt(load[i] / top),
      boss: w.boss, elite: !!w.elite, horde: !!w.horde, theme: w.theme }
  })
}

export interface DemandLook {
  demand: Demand
  /** Waves by their index: the first that brings it, and the one with the largest share. */
  first: number; peak: number; share: number
  kinds: string[]
  /** Set when a boss is of this sort too: a flying one has to be shot down like the rest. */
  boss?: string
}
/** The troubles of a battle in the order they turn up. A single flyer counts: it may already cost a life. */
export function demandLooks(looks: WaveLook[]): DemandLook[] {
  return DEMANDS.flatMap(demand => {
    const heads = new Map<string, number>()
    let boss: string | undefined, first = -1, peak = -1, share = 0
    for (const w of looks) for (const g of w.groups) {
      if (g.demand !== demand) continue
      if (ENEMIES[g.kind].boss) { if (demand !== 'air') continue; boss = g.kind }
      else {
        heads.set(g.kind, (heads.get(g.kind) ?? 0) + g.count)
        if (w.share[demand] > share) { share = w.share[demand]; peak = w.index }
      }
      if (first < 0) first = w.index
    }
    if (first < 0 || (demand !== 'air' && share < .03)) return []
    return [{ demand, first, peak: peak < 0 ? first : peak, share, boss, kinds: [...heads].sort((a, b) => b[1] - a[1]).map(([kind]) => kind) }]
  }).sort((a, b) => a.first - b.first)
}

/** Whether a tower still bites when a wave brings this sort of trouble. */
export function answers(kind: TowerKind, demand: Demand) {
  const s = computeTowerStats(kind, 3)
  // Vines hold a few foes in place; they do not bring them down.
  if (s.style === 'bind') return false
  if (demand === 'air') return s.targets !== 'ground' && s.airMul >= .8
  if (demand === 'armor') return s.type !== 'physical' || s.armorPen >= .3
  if (demand === 'magic') return s.type !== 'magic' && (!s.soldiers || s.targets !== 'ground')
  // Mud and fire have to fall before they meet: a blast that catches the crowd, or a bolt that goes through a brute's hide.
  return s.type !== 'magic' && (s.splash > 0 || s.style === 'pulse' || s.armorPen >= .3)
}

export interface BattleEvent { text: Text; waves: number[] }
/** What the map itself has in store, with the waves (counted from 1) on which it happens. */
export function battleEvents(def: LevelDef): BattleEvent[] {
  const out: BattleEvent[] = []
  const on = (text: Text, list: LevelDef['events']) => { if (list.length) out.push({ text, waves: [...new Set(list.map(ev => ev.wave))].sort((a, b) => a - b) }) }
  on(T.eventCave, def.events.filter(ev => ev.kind === 'cave'))
  on(T.eventQuake, def.events.filter(ev => ev.kind === 'quake' && ev.detour === undefined))
  on(T.eventDetour, def.events.filter(ev => ev.kind === 'quake' && ev.detour !== undefined))
  on(T.eventRise, def.events.filter(ev => ev.kind === 'rise' || (ev.kind === 'quake' && !!ev.rise?.length)))
  on(T.eventCollapse, def.events.filter(ev => ev.kind === 'collapse' || (ev.kind === 'quake' && !!ev.collapse?.length)))
  if (def.cameos.length) out.push({ text: T.eventCameo, waves: [...def.cameos] })
  const drops = def.waves.flatMap((w, i) => (w.groups.some(g => g.drop) ? [i + 1] : []))
  if (drops.length) out.push({ text: T.eventAirdrop, waves: drops })
  else if (def.airdrops) out.push({ text: T.eventAirdrop, waves: [] })
  if (def.map.neutral.length) out.push({ text: T.eventNeutral, waves: [] })
  if (def.map.ruined.length) out.push({ text: T.eventRuins, waves: [] })
  return out
}

/** The boss of the last wave and the blow it opens with. */
export function finalBoss(looks: WaveLook[]): { kind: string; skill?: BossSkill } | null {
  const last = looks.at(-1)
  const kind = last?.boss === 3 ? last.groups.find(g => ENEMIES[g.kind].boss === 3)?.kind : undefined
  return kind ? { kind, skill: bossProfile(kind)?.first } : null
}
