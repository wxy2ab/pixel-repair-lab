import { ACHIEVEMENTS, type Achievement } from './achievementCatalog'
import { BOSSES, bossPlanFor } from './bosses'
import { ENEMIES } from './enemies'
import type { Engine, GameEvent } from './engine'
import type { Mode } from './campaign'
import { LEVEL_COUNT, waveCount } from './levels'
import { QUESTS } from './quests'
import { mine } from './realm'
import type { ResourceKind } from './types'

export * from './achievementCatalog'
type Counts = Record<string, number>
type Scope = Mode | 'free'
export interface Journal {
  unlocked: Counts
  imported: Record<string, boolean>
  scores: Counts
  collections: Record<string, string[]>
  // One high-water mark per save slot. Returning to an earlier autosave can't add its kills again.
  credits: Partial<Record<Scope, { run: string; counts: Counts }>>
}

export type CampaignProof = { cleared: Counts; stars: Counts; quests: Counts; endless: number; heroLevel: number }
export const JOURNAL_KEY = 'hero-towers:beacons:achievements'
const metrics = new Set(ACHIEVEMENTS.map(a => a.metric))
// Three medals were first won with skills that have since left the heroes' books. Their successors count for the same medal, so
// whoever has it keeps it, and an old battle that is played back still scores.
const HEIRS: Record<string, string> = { starGate: 'timeWarp', gearUp: 'overclock', bearForm: 'wildCall' }
const valid = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
const clean = (data: Counts) => Object.fromEntries(Object.entries(data ?? {}).filter(([k,v]) => metrics.has(k) && valid(v)))
export const emptyJournal = (): Journal => ({unlocked:{}, imported:{}, scores:{}, collections:{}, credits:{}})
let fallback: Journal | undefined

export function readJournal(): Journal {
  if (fallback) return structuredClone(fallback)
  const j = emptyJournal()
  try {
    const raw = JSON.parse(localStorage.getItem(mine(JOURNAL_KEY)) ?? 'null') as Journal | null
    if (!raw) return j
    for (const {id} of ACHIEVEMENTS) {
      const at = raw.unlocked?.[id]
      if (!valid(at) || at < 1 || at > 8.64e15) continue
      j.unlocked[id] = at
      if (raw.imported?.[id] === true) j.imported[id] = true
    }
    j.scores = clean(raw.scores)
    for (const [k,items] of Object.entries(raw.collections ?? {})) {
      if ((metrics.has(k) || k === 'encounters') && Array.isArray(items)) j.collections[k] = [...new Set(items.filter(x => typeof x === 'string'))]
    }
    for (const slot of ['story','endless','quest','free'] as const) {
      const prev = raw.credits?.[slot]
      if (typeof prev?.run === 'string') j.credits[slot] = {run:prev.run, counts:clean(prev.counts)}
    }
  } catch { /* An inaccessible or malformed journal must never block a battle. */ }
  return j
}

function store(j: Journal) {
  try {
    localStorage.setItem(mine(JOURNAL_KEY), JSON.stringify(j))
    fallback = undefined
  } catch { fallback = j }
}

/** An arrival unlocks the codex, but only a kill earns banner and bestiary achievements.
 * Older journals have kill lists and no explicit sightings. */
export function encounteredBosses(j: Journal = readJournal()): Set<string> {
  const known = new Set<string>()
  for (const list of [j.collections.encounters, j.collections.bossKinds, j.collections.kinds]) {
    for (const kind of list ?? []) if (Object.hasOwn(BOSSES, kind)) known.add(kind)
  }
  return known
}

// Only import leaders guaranteed on every revision and difficulty. Elite reinforcements
// depend on the budget. A best endless wave gives us neither the seed nor the actual arrivals.
function importEncounters(j: Journal, proof: CampaignProof, completed: typeof QUESTS) {
  const known = encounteredBosses(j)
  const before = known.size
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    if (!(proof.cleared[n] >= 0 || proof.stars[n] > 0)) continue
    const plan = bossPlanFor(n), count = waveCount(n)
    known.add(plan.final)
    // The final wave replaces the commander that would otherwise lead it.
    if (count > 5) known.add(plan.minis[0])
    if (count > 10) known.add(plan.bigs[0])
    if (count > 15) known.add(plan.minis[1])
  }
  for (const q of completed) for (const wave of q.waves) for (const g of wave) {
    if (g.count > 0 && Object.hasOwn(BOSSES,g.kind)) known.add(g.kind)
  }
  if (known.size === before) return false
  j.collections.encounters = [...known]
  return true
}
export const progress = (j: Journal, a: Achievement) => Object.hasOwn(j.unlocked, a.id) ? a.target :
  Math.min(a.target, j.scores[a.metric] ?? 0)

function award(j: Journal, now: number, imported = false) {
  const earned = ACHIEVEMENTS.filter(a => !Object.hasOwn(j.unlocked, a.id) && progress(j,a) >= a.target)
  for (const a of earned) {
    j.unlocked[a.id] = now
    if (imported) j.imported[a.id] = true
  }
  return earned
}

// The previous release saved these facts, but did not record dates or lifetime kills.
function includeCampaign(j: Journal, proof: CampaignProof) {
  const wins = Object.values(proof.cleared)
  const completed = QUESTS.filter(q => proof.quests[q.id] >= 0)
  const stats: Counts = {
    clears:wins.length, stars:Object.values(proof.stars).reduce((a,b) => a+b,0),
    hardWins:wins.filter(n => n >= 2).length, expertWins:wins.filter(n => n === 3).length,
    sides:completed.filter(q => q.kind === 'side').length, trials:completed.filter(q => q.kind === 'trial').length,
    ferry:Number(proof.quests['ferry-bell'] >= 0), endless:proof.endless, level:proof.heroLevel,
  }
  let changed = importEncounters(j, proof, completed)
  for (const [key, value] of Object.entries(stats)) if (value > (j.scores[key] ?? 0)) {
    j.scores[key] = value
    changed = true
  }
  return changed
}

export function reconcileJournal(proof: CampaignProof, now = Date.now()) {
  const journal = readJournal()
  if (includeCampaign(journal, proof)) {
    award(journal, now, true)
    store(journal)
  }
  return journal
}

/** Rebuilt alongside the deterministic simulation on load. No storage or UI work during playback. */
export class BattleRecord {
  private counts: Counts = {}
  private records: Counts = {}
  private sets = new Map<string, Set<string>>()
  private spells = new Set<string>()
  private recent: number[] = []
  private lastBoss = -Infinity
  private waveKills = 0
  private died = false
  private returned = false
  private sold = false
  private quake = false
  private taps = {node:-1, at:0, count:0}
  dirty = false
  readonly scope: Scope
  constructor(private e: Engine, readonly id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2), free = false) {
    this.scope = e.level.questId ? 'quest' : e.level.endless ? 'endless' : free ? 'free' : 'story'
    // A checkpoint without a journal may already have a commander on screen.
    for (const enemy of e.enemies) if (enemy.def.boss) this.discover('encounters', enemy.kind)
    if (e.cameo) this.discover('encounters', e.cameo.kind)
  }
  private add(key: string, amount = 1) {
    this.dirty = true
    return this.counts[key] = (this.counts[key] ?? 0) + amount
  }
  private best(key: string, n = 1) {
    if (n <= (this.records[key] ?? 0)) return
    this.dirty = true
    this.records[key] = n
  }
  private discover(key: string, value: string) {
    let set = this.sets.get(key)
    if (!set) this.sets.set(key, set = new Set())
    if (!set.has(value)) { this.dirty = true; set.add(value) }
    return set.size
  }
  private cast(skill: string) {
    this.add('casts')
    const medal = HEIRS[skill] ?? skill
    if (metrics.has(medal)) this.add(medal)
    this.best('spellbook', this.spells.add(skill).size)
  }

  get streak() { return this.recent.length && this.e.time - this.recent.at(-1)! < 1.15 ? this.recent.length : 0 }

  /** Pointer-only discoveries don't modify the simulation. Another target or a long pause breaks the pattern. */
  tap(node: number, kind: ResourceKind | undefined, orchard: number, now: number) {
    const count = this.taps.node === node && now - this.taps.at <= 1200 ? this.taps.count + 1 : 1
    this.taps = {node, count, at:now}
    if (node < 0) return
    if (kind === 'wood' && node === orchard && this.scope === 'story' && this.e.n === 2 && count >= 5) this.best('apple')
    if (kind === 'stone' && count >= 3) this.best('stone')
    if (kind === 'crystal' && count >= 4) this.best('crystal')
  }
  inspect(id: number) { if (this.e.enemy(id)?.def.boss === 3) this.best('inspect') }

  log(ev: GameEvent) {
    const {e} = this
    switch (ev.t) {
      case 'cameo':
        if (ev.action === 'arrive') this.discover('encounters', ev.kind)
        break
      case 'boss':
        this.discover('encounters', ev.kind)
        break
      case 'kill': {
        const foe = ENEMIES[ev.kind]
        this.add('kills')
        this.discover('kinds', ev.kind)
        this.best('waveKills', ++this.waveKills)
        while (this.recent.length && e.time - this.recent[0] > 3.000001) this.recent.shift()
        this.best('burst', this.recent.push(e.time))
        if (foe.flying) this.add('flying')
        if (foe.traits.includes('armored')) this.add('armor')
        if (foe.heal) this.add('healer')
        if (ev.kind === 'spider' || ev.kind === 'spiderling') this.add('spiders')
        if (foe.ethereal) this.add('spirits')
        if (foe.summon) this.add('summoners')
        if (ev.kind === 'magmabrute') this.best('alchemy')
        if (ev.boss) {
          this.add('bosses')
          this.add(ev.boss === 1 ? 'mini' : ev.boss === 2 ? 'great' : 'final')
          this.discover('bossKinds', ev.kind)
          if (ev.boss === 2 && e.level.endless) this.best('endlessGreatRun', this.add('endlessGreat'))
          if (foe.revive) this.best('phoenix')
          if (ev.kind === 'dragonKing' || ev.kind === 'demonKing') this.best(ev.kind)
          if (e.time - this.lastBoss <= 5.000001) this.best('double')
          this.lastBoss = e.time
        }
        if (ev.byHero) {
          this.add('heroKills')
          if (ev.boss) this.best('duelist')
          if (e.hero.dragonT > 0 && foe.flying) this.best('skyDuel')
        }
        if (ev.towerKind === 'cannon' || ev.towerKind === 'bomb' || ev.towerKind === 'rocket') this.add('siege')
        break
      }
      case 'dismount': this.add('riders'); break
      case 'hit': if (ev.crit) this.add('critical'); break
      case 'chain': this.best('chain', ev.pts.length - 1); break
      case 'wave': {
        this.waveKills = 0
        if (ev.bonus > 0) this.best('rush', this.add('early'))
        if (!e.level.endless) break
        const n = ev.index + 1
        this.best('endless', n)
        if (e.level.map.lanes === 4) this.best('endlessLanes', n)
        if (e.level.difficulty === 'expert') this.best('endlessExpert', n)
        if (n === 5) this.discover('biomes', e.level.map.biome)
        break
      }
      case 'tower':
        if (ev.action === 'build') {
          this.add('built')
          this.best('variety', this.discover('towerKinds', ev.kind))
        } else if (ev.action === 'upgrade') this.add('upgrades')
        else if (ev.action === 'spec') this.add('specs')
        else if (ev.action === 'skill') this.add('training')
        else if (ev.action === 'sell') this.sold = true
        break
      case 'pad': if (ev.action === 'repair') this.add('repairs'); break
      case 'castle': this.best('castle', ev.level - 1); break
      case 'barrier':
        this.add('walls')
        this.discover('wallKinds', ev.kind)
        if (ev.kind === 'fortress') this.best('fortress')
        break
      case 'balloon': if (ev.action === 'launch') this.add('launch'); break
      case 'runner': if (ev.action === 'out' && ev.model === 'bombrat') this.add('rats'); break
      case 'harvest':
        this.add('gathered', ev.gold)
        this.discover('harvestSet', ev.kind)
        if (ev.kind === 'wood') this.add('wood')
        break
      case 'unjam': this.add('unjam'); this.discover('trinity', ev.mode); break
      case 'skill': this.cast(ev.id); break
      case 'dragon': if (ev.action === 'start') this.cast('dragon'); break
      case 'heroLevel': this.best('level', ev.level); break
      case 'heroDeath': this.died = true; break
      case 'heroRespawn': this.returned = true; break
      case 'quake': this.quake = true; break
      case 'victory':
        this.discover('victors', e.hero.id)
        if (e.stats.leaked === 0) this.best('flawless')
        if (e.maxLives > 1 && e.lives === 1) this.best('lastLife')
        if (e.wave >= 10 && !this.died) this.best('noDeath')
        if (this.returned) this.best('comeback')
        if (this.quake && !this.sold) this.best('steady')
        if (this.scope === 'story') {
          if (this.records.variety > 0 && this.records.variety <= 2) this.best('fewTypes')
          if (!this.counts.casts) this.best('bareHands')
        }
    }
  }

  // Committing a reconstructed run merges its peaks and discoveries, adding only previously unseen totals.
  commit(proof?: CampaignProof, now = Date.now(), imported = false): Achievement[] {
    if (!this.dirty && !proof) return []
    const j = readJournal()
    const previous = j.credits[this.scope]
    const paid = previous?.run === this.id ? previous.counts : {}
    for (const [k,n] of Object.entries(this.counts)) {
      if (n <= (paid[k] ?? 0)) continue
      j.scores[k] = (j.scores[k] ?? 0) + n - (paid[k] ?? 0)
      paid[k] = n
    }
    j.credits[this.scope] = {run:this.id, counts:paid}
    for (const [k,n] of Object.entries(this.records)) j.scores[k] = Math.max(j.scores[k] ?? 0, n)
    for (const [k,items] of this.sets) {
      const union = new Set(j.collections[k])
      for (const name of items) union.add(name)
      j.collections[k] = [...union]
      if (k !== 'encounters') j.scores[k] = union.size
    }
    if (proof) includeCampaign(j, proof)
    const earned = award(j, now, imported)
    store(j)
    this.dirty = false
    return earned
  }
}
