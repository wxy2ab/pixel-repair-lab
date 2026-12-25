// Measures in the real simulation what a tower achieves against each rival. Three towers of one kind stand along a road
// and one company walks past them. The measure is the share of the column's health that is gone at the end, against
// the share the same towers take from a column of plain soldiers who are as strong and as fast but know no trick and wear
// no armor. The table of who blunts whom, the marks on the build menu and the strategist's choices rest on these numbers.
import { Engine, projectOnPath, STEP, type Enemy } from '../src/web/minigames/hero-towers/engine'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import { squadThreat } from '../src/web/minigames/hero-towers/threat'
import { TOWERS } from '../src/web/minigames/hero-towers/towers'
import type { LevelDef, TowerKind } from '../src/web/minigames/hero-towers/types'

export interface Arms { kind: TowerKind; spec?: string; ranks?: number }
const STAGE = 44
/** Strength of the column in goblin grunts a second, and for how long it keeps coming: a company as a wave would send it. */
const RATE = 5, LENGTH = 12

/** The same body without the training. */
function plain(foe: string) {
  const id = 'plain-' + foe
  ENEMIES[id] ??= { ...ENEMIES[foe], id, art: undefined, armor: 0, mr: 0, ranged: undefined, escort: undefined, spawnOnDeath: undefined }
  return id
}

const arena = (base: LevelDef, vigor: number): LevelDef => ({ ...base, waves: [{ groups: [{ kind: 'grunt', count: 1, gap: 1, delay: 900, path: 0 }], vigor }], events: [], cameos: [],
  airdrops: false, towers: Object.keys(TOWERS) as TowerKind[], gold: 1e6 })

/** Share of the column's health that three towers take. */
export function toll(arms: Arms, foe: string, vigor: number, towers = 3) {
  // Without acts: a host's drill would mix with what the rivals can do on their own.
  const e = new Engine(arena(getLevel(STAGE, 'normal', false, true, true, true, true, true, true, false), vigor), 3)
  const road = e.paths[0]
  // Pads along the middle of the road, closest first: every kind of tower gets the same three.
  const pads = e.level.map.pads.map((p, i) => ({ i, ...projectOnPath(road, p.x, p.z) }))
    .filter(p => e.padState[p.i] === 'open' && !e.towers[p.i] && p.along > road.length * .25 && p.along < road.length * .85)
    .sort((a, b) => a.away - b.away).slice(0, towers)
  for (const p of pads) {
    e.build(p.i, arms.kind)
    const t = e.towers[p.i]!
    for (let i = 0; i < 3; i++) e.upgrade(t.id)
    if (arms.spec) {
      e.chooseSpec(t.id, arms.spec)
      for (const s of TOWERS[arms.kind].specs.find(x => x.id === arms.spec)!.skills) for (let r = 0; r < (arms.ranks ?? 0); r++) e.upgradeSkill(t.id, s.id)
    }
  }
  // The towers alone: the hero sits this one out.
  e.hero.unit.dead = true
  e.hero.respawnT = 1e9
  e.lives = 1e9
  e.callWave()
  for (let t = 0; t < 8; t += STEP) e.step()
  const gap = squadThreat({ kind: foe.replace('plain-', ''), count: 1 }) / RATE, all: Enemy[] = []
  const end = LENGTH + road.length / ENEMIES[foe].speed + 6
  for (let clock = 0, next = 0; clock < end; clock += STEP) {
    if (next <= clock && clock < LENGTH) { all.push(e.spawnEnemy(foe, 0, 0)); next += gap }
    e.step()
    e.events.length = 0
  }
  return all.reduce((n, x) => n + 1 - Math.max(0, x.hp) / x.maxHp, 0) / all.length
}

/** What the towers achieve against this foe for every point against its plain twin, 1 where its training is worth nothing. */
export function bite(arms: Arms, foe: string) {
  const twin = plain(foe)
  let low = Math.log(.2), high = Math.log(60)
  // Health at which they take a little under half of the plain column: neither side of the scale runs out.
  for (let i = 0; i < 6; i++) {
    const mid = (low + high) / 2
    if (toll(arms, twin, Math.exp(mid)) > .45) low = mid
    else high = mid
  }
  const vigor = Math.exp((low + high) / 2), base = toll(arms, twin, vigor)
  return base > .02 ? toll(arms, foe, vigor) / base : 0
}
