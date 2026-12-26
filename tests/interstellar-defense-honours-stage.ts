// A stage for the tests of the achievements: a whole battle with its books, on which nothing happens but what a test sets up. Everything
// that is judged comes out of the engine itself; the stage only decides who stands where and who strikes whom.
import assert from 'node:assert/strict'
import test from 'node:test'
import { researchById, tacticById, unitIndex, UNITS } from '../src/web/minigames/interstellar-defense/content'
import { FRONT, LIVING, MUSTER, RAID, STEP, STUN } from '../src/web/minigames/interstellar-defense/crowd'
import type { Struct } from '../src/web/minigames/interstellar-defense/engine'
import { honourById } from '../src/web/minigames/interstellar-defense/honours/list'
import type { Hand, Order } from '../src/web/minigames/interstellar-defense/orders'
import { aideOf, type Plan } from '../src/web/minigames/interstellar-defense/plan'
import { advise } from '../src/web/minigames/interstellar-defense/radar'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { capture, read, restore, write } from '../src/web/minigames/interstellar-defense/snapshot'
import type { BattleConfig, Owner, RaceId, Role, Side, SideSetup, SiteKind } from '../src/web/minigames/interstellar-defense/types'

export interface Setup extends Partial<Omit<Plan, 'config' | 'aide' | 'v'>> {
  races?: readonly [RaceId, RaceId]
  map?: string; layout?: number
  mine?: Partial<SideSetup>; theirs?: Partial<SideSetup>
  /** Anything else about the battle. */
  config?: Partial<BattleConfig>
  duties?: NonNullable<Plan['aide']['duties']>
  id?: string
  /** Guards and turrets of the places stay. */
  guarded?: boolean
}
/** A battle in which nobody leads the other side, nobody helps, and nobody guards the places. The first side has all the crystals it could need. */
export function stage({ races = ['human', 'dark'], map = 'causeway', layout = 0, mine, theirs, config, duties, id = 'stage', guarded, ...plan }: Setup = {}): Stage {
  const sides: BattleConfig['sides'] = [{ race: races[0], gold: 1e5, eco: 1, ...mine }, { race: races[1], gold: 0, eco: 0, ...theirs }]
  const session = new Session({ v: 1, purpose: 'task', task: 8, battleSeed: 7, session: 1, leads: [], aide: aideOf(1, duties), config: { map, layout, sides, calm: true, ...config }, ...plan }, id), s = around(session)
  if (!guarded) {
    const { battle, crowd } = s
    for (const site of battle.contest.sites) if (site.owner === 2) for (const turret of [...site.turrets]) battle.clear(turret), battle.contest.disarmed(turret)
    for (let i = 0; i < crowd.top; i++) if (crowd.side[i] === 2) crowd.remove(i)
    for (const site of battle.contest.sites) if (site.owner === 2) site.guard = 0
  }
  return s
}
export type Stage = ReturnType<typeof around>
interface Put { tough?: boolean; /** Stands there for ever and does nothing. */ still?: boolean; duty?: number; post?: number; crew?: number; rank?: number }
export function around(session: Session) {
  const { battle, deeds, ledger } = session, { crowd, contest, field } = battle, [cx, cy] = field.at(.5, 0)
  const s = {
    session, battle, deeds, ledger, crowd, contest, field, cx, cy,
    /** Somebody of a kind, so many metres from the middle of the field. */
    put(unit: string, side: Owner, dx: number, dy = 0, { tough, still, duty = FRONT, post = -1, crew = 0, rank = 0 }: Put = {}): number {
      const i = crowd.spawn(unit, side, cx + dx, cy + dy, duty, post, crew, 0, rank)
      crowd.readyAt[i] = 0
      if (tough) crowd.hp[i] = crowd.max[i] = 1e5
      if (still) crowd.enter(i, STUN, 1e9)
      return i
    },
    /** A row of the same kind across the field. */
    row: (n: number, unit: string, side: Owner, dx: number, gap = 1, more: Put = {}) => Array.from({ length: n }, (_, k) => s.put(unit, side, dx, (k - (n - 1) / 2) * gap, more)),
    run(seconds: number, watch?: () => void) { for (let k = Math.round(seconds / STEP); k > 0 && !session.over; k--) { session.step(); watch?.() } return s },
    /** Runs until something is the case, and says whether it ever was. */
    until(test: () => unknown, most = 60) { for (let k = Math.round(most / STEP); k > 0 && !session.over && !test(); k--) session.step(); return !!test() },
    give(o: Order, by: Hand = 'player') { assert.equal(session.give(o, by), null, JSON.stringify(o)); return s },
    /** Somebody strikes somebody else dead with his own hands. */
    kill(foe: number, by: number, step = true) { assert.equal(crowd.alive[foe], LIVING); s.strike(foe, by, 1e6); if (step) s.run(STEP); return s },
    strike(foe: number, by: number, amount: number) { crowd.harm(foe, amount, null, crowd.side[by], by, 1, 0, 0, crowd.x[foe], crowd.y[foe], -1, 2, 0, 0); return s },
    /** The same from a building. */
    shoot(foe: number, from: Struct, amount = 1e6, step = true) { battle.author = -from.id; crowd.harm(foe, amount, null, from.side, -1, 1, 0, 0, crowd.x[foe], crowd.y[foe], -1, 2, 0, 0); battle.author = 0; if (step) s.run(STEP); return s },
    /** The latest building of a side with this role. */
    house: (role: Role, side: Side = 0) => battle.structs.findLast(o => o.side === side && o.def?.role === role)!,
    built(id: string, crew = 0, by: Hand = 'player') { s.give({ k: 'build', id, crew }, by); return battle.structs[battle.structs.length - 1] },
    /** Everybody of a side who is on the field, of one kind if it is named. */
    army: (side: Owner, unit?: string) => { const list: number[] = []; for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === side && (!unit || UNITS[crowd.type[i]].id === unit)) list.push(i); return list },
    site: (kind: SiteKind, nth = 0) => contest.sites.filter(site => site.def.id === kind)[nth],
    /** Whoever holds a place has gone: neither turrets nor a garrison are left. */
    bare(index: number, side: Side) {
      const site = contest.sites[index]
      for (const turret of [...site.turrets]) battle.batter(turret, 1e9, side)
      site.inside.fill(0); site.force = site.guard = 0
      for (const i of s.army(1 - side as Side)) if ((crowd.x[i] - site.x) ** 2 + (crowd.y[i] - site.y) ** 2 < 900) crowd.remove(i)
      return site
    },
    /** Three soldiers with shields take a place, as if they had walked there. Nobody has sent them. */
    raiders(index: number, side: Side) { const site = s.bare(index, side), { unit } = battle.sides[side].race.builds.find(o => o.role === 'line')!.crews![0].troops[0]; for (let k = 0; k < 3; k++) crowd.spawn(unit, side, site.x + 3 + k, site.y, RAID, index); return site },
    take(index: number, side: Side = 0) { const site = s.raiders(index, side); assert.ok(s.until(() => site.owner === side, 20), 'the place is taken'); return site },
    /** Whoever has been called up for a place with an order stands before it already, and takes it. */
    storm(index: number) {
      const raid = contest.raids.find(o => o.side === 0 && o.site === index && !o.marching)!, site = s.bare(index, 0), { unit } = battle.sides[0].race.builds.find(o => o.role === 'line')!.crews![0].troops[0]
      for (let k = 0; raid.force < raid.wanted && k < 40; k++) { crowd.spawn(unit, 0, site.x + 2 + k % 4, site.y + (k >> 2), MUSTER, index, raid.id); s.run(.2) }
      assert.ok(s.until(() => site.owner === 0, 30), 'the place is taken')
      return site
    },
    send: (index: number, by: Hand = 'player') => { s.give({ k: 'send', site: index, force: 9 }, by); return s.storm(index) },
    charge(id: string) { battle.sides[0].tactics.find(o => o.def.id === id)!.charge = 1; return s },
    cast(id: string, x?: number, y?: number, by: Hand = 'player') { s.charge(id); return s.give({ k: 'cast', id, x, y }, by) },
    /** Brings a battle to its end: something falls onto a core in the next step. */
    fall(side: Side) { const { core } = battle.sides[side]; battle.plunge(core.x, core.y, 2, 0, 1e9, 1 - side as Side, 'end', 0, 0); s.run(STEP); assert.equal(battle.winner, 1 - side); return s },
    win: () => s.fall(1), lose: () => s.fall(0),
    /** So much is left of the own core. */
    core(share: number) { const { core } = battle.sides[0]; core.hp = core.max * share; return s },
    earned: (id: string) => id in deeds.earned,
    note: (id: string) => deeds.earned[id]?.note?.zh,
    best: (id: string) => deeds.best[id] ?? 0,
    has: (shelf: keyof typeof deeds.gathered, word: string) => !!deeds.gathered[shelf]?.includes(word),
  }
  return s
}
/** The same battle, put away and taken up again. */
export const again = (s: Stage): Stage => around(restore(read(write(capture(s.session))) as never))
export const kind = (id: string) => unitIndex.get(id)!
export { STEP, tacticById }

/** A scene ends with a stage on which the achievement has been earned or not, or it says so itself. */
export type Scene = () => Stage | boolean
/** One condition: scenes that meet it, and scenes that stop just short of it, by what they are short of. */
export function pair(id: string, yes: Scene | readonly Scene[], no: Readonly<Record<string, Scene>>) {
  const { name } = honourById.get(id)!, done = (scene: Scene) => { const s = scene(); return typeof s === 'boolean' ? s : s.earned(id) }
  test(`${id} ${name.zh} / ${name.en}`, () => {
    for (const [k, scene] of [yes].flat().entries()) assert.ok(done(scene), `${id} should be earned in scene ${k + 1}`)
    assert.ok(Object.keys(no).length, 'every condition has a scene that falls short of it')
    for (const [what, scene] of Object.entries(no)) assert.ok(!done(scene), `${id} should not be earned: ${what}`)
  })
}

// ---- a base with a radar, and what it takes to answer it
export const RADAR = { role: 'radar' } as const, NONE = { base: false, sites: false, tactics: false, crews: false }
export const post = (more: Setup = {}): Stage => stage({ ...more, mine: { core: 2, ready: [RADAR], ...more.mine } })
/** Runs until the own radar has completed so many more rounds. */
export const scan = (s: Stage, rounds = 1) => { const { stats } = s.battle.sides[0], goal = stats.sweeps + rounds; assert.ok(s.until(() => stats.sweeps >= goal, 16 * rounds), 'the round is completed'); return s }
/** Orders a study, and first whatever has to come before it. */
export const study = (s: Stage, id: string): Stage => {
  const { after } = researchById.get(id)!, { done } = s.battle.sides[0]
  if (after && !done.has(after)) study(s, after)
  s.give({ k: 'research', s: s.house('radar').id, id }); assert.ok(s.until(() => done.has(id), 40)); return s
}
/** Runs until somebody of a kind steps out of a camp. */
export const out = (s: Stage, unit: string, most = 25) => { const had = new Set(s.army(0, unit)); let who = -1; assert.ok(s.until(() => (who = s.army(0, unit).find(i => !had.has(i)) ?? -1) >= 0, most), `${unit} steps out`); return who }
/** A giant is on its way, the report shows it, and the radar asks for snipers. */
export const giant = (more: Setup = {}) => {
  const s = post(more), camp = s.built('barracks'), crane = s.put('crane', 1, 30, 0, { still: true })
  scan(s)
  assert.ok(advise(s.battle, 0, s.battle.sides[0].report!.mix).some(o => o.struct === camp.id && o.crew === 1), 'snipers are what the radar advises')
  return { s, camp, crane }
}
/** The change has been made, and the first sniper is out. */
export const changed = (by: 'player' | 'advice' | 'aide' = 'player', more: Setup = {}) => { const o = giant(more); o.s.give({ k: 'retool', s: o.camp.id, crew: 1 }, by); return { ...o, sniper: out(o.s, 'sniper') } }
