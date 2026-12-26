// The books of a battle: who has hurt whom and why, out of which camp somebody came, which change of squads he belongs to, and what
// happened when. Everything here is made of facts from `witness.ts`; tasks, achievements, messages and the report read it, the battle
// never does. All of it is plain data, so it is stored and taken up again together with the battle.
import { ARMS, buildById, IS_GIANT, MAKER_OF, MAX_LEVEL, tacticById, unitIndex, UNITS } from './content'
import { BEATS, edge } from './counters'
import type { Site } from './contest'
import { CAPACITY, ESCORT, LIVING } from './crowd'
import type { Battle, Struct } from './engine'
import type { Dome } from './fields'
import type { Hand } from './orders'
import { advise } from './radar'
import { THINGS } from './things'
import type { Klass, Owner, Side, Weapon } from './types'
import { BOWLING, REBOUNDING, TACTIC, Witness, type Coming, type Mending } from './witness'

export const COMINGS: readonly Coming[] = ['camp', 'gate', 'tactic', 'eggs', 'capsule', 'place', 'brood', 'split', 'task']
/** What is remembered of somebody: he has been set back on his feet, fights for the other side, has lost his footing to an enemy, has come down again
 * after that, has had his shield of light used up, and has had it back again since. */
export const REVIVED = 1, TURNED = 2, FLUNG = 4, LANDED = 8, DRAINED = 16, RELIT = 32
/** The numbers of all weapons. */
const NUMBER = new Map(ARMS.map((weapon, k) => [weapon, k]))
/** Seconds between two entries of the curve in the report. */
export const SAMPLE = 5

/** Something the player has set up as an answer to the enemy: a camp that changes over or is put up, or a tower. */
export interface Answer {
  /** The building, what it is, its squad and the one before, -1 for none. */
  s: number; def: string; crew: number; before: number
  by: Hand
  /** Whether the radar had recommended just that. */
  advised: boolean
  /** Steps: when it was ordered, when it was ready, and when the first ones marched out; -1 for not yet. */
  asked: number; ready: number; out: number
  /** Whom of what the player knew then it beats, by kind, and which class was the enemy's main force. */
  foes: number[]; main: Klass | null
  /** Enemies seen in the air when it was ordered. */
  sky: boolean
  /** How many it has sent, how many those have felled, how many of them of the kinds it was meant for, and when the first one of these. */
  sent: number; felled: number; right: number; rightAt: number
  /** How many of the kinds it was meant for have fallen since it came into force, whoever did it, and the strength of those it has felled itself. */
  all: number; mine: number
}
export type MarkKind = 'scan' | 'asked' | 'ready' | 'out' | 'right' | 'built' | 'raised' | 'learned' | 'cast' | 'razed' | 'captured' | 'repelled' | 'fell' | 'lost' | 'core' | 'charge' | 'gift' | 'task' | 'over'
/** One entry on the time line: step, what, whose, and whatever belongs to it. Some of what `n`, `m` and `s` say does not explain itself:
 * `scan`: heads, share of the main class in percent, the kind most of them are. `cast`: its number, what it has brought about so far (enemies felled by
 * itself or by whoever came with it or, for a frenzy, by everybody while it lasts; harm kept off by a dome; health given back), heads that came with it.
 * `razed`: which side did it, which kind did most of it, the building. `lost` is an escort of the task: who did most to it, and how much of all in percent. */
export interface Mark { t: number; k: MarkKind; side: Owner; by?: Hand; id?: string; n?: number; m?: number; s?: number }
/** Who has harmed something, where it was no soldier: a tower that is gone, nobody of the two sides, a tactic, or whatever else comes from above, like the shell of a sky gun or
 * the shower of a task. From `NAMED` down it is a tower that still stood there, see `towerOf`. */
export const GUNS = -1, NOBODY = -2, SPELLS = -3, SKY = -4
const NAMED = -10, TOWERS = [...buildById.keys(), ...Object.keys(THINGS), 'core', 'turret']
/** The name in the books of the tower such a number stands for. */
export const towerOf = (by: number): string | undefined => by <= NAMED ? TOWERS[NAMED - by] : undefined
/** Behind the kinds of units in `downed` and `harm`: towers, tactics, and whatever has nobody it belongs to any more: fire and acid on the ground, the burst of
 * somebody who has fallen, a shower that comes with a task. */
export const BY_GUNS = UNITS.length, BY_SPELL = UNITS.length + 1, BY_REST = UNITS.length + 2
/** About as many entries as two hours of a watch bring. The end of the story has to find room as well, however long a battle takes. */
const LONGEST = 6000, WEIGHTY: ReadonlySet<MarkKind> = new Set<MarkKind>(['over', 'core', 'charge', 'task', 'lost'])
/** One list for each side, by the number of the unit, with some room behind it. */
const heads = (more = 0): [Int32Array, Int32Array] => [new Int32Array(UNITS.length + more), new Int32Array(UNITS.length + more)]
/** Shares of a core at which an entry is made. */
const NOTCHES = [.75, .5, .3, .1] as const
/** The fall of such a one is worth an entry. */
const NOTABLE = Uint8Array.from(UNITS, u => Number(!!u.giant || u.power >= 12 && u.race !== 'neutral'))

export class Ledger extends Witness {
  /** Who gives orders right now, see `orders.ts`. */
  hand: Hand = 'mission'
  // ---- what is known of everybody on the field, by his slot
  /** Whoever has hurt him last: a body for good (`crowd.idOf`), a building below zero, or 0. Then the kind of that body or -1, why it hurt, and the weapon or -1. */
  readonly who = new Int32Array(CAPACITY); readonly kind = new Int16Array(CAPACITY); readonly how = new Uint8Array(CAPACITY); readonly arm = new Int16Array(CAPACITY)
  /** The single deed it happened in, see `Battle.deed`. */
  readonly deed = new Int32Array(CAPACITY)
  /** Whose push has moved him last, for which side, and when. */
  readonly pusher = new Int32Array(CAPACITY); readonly pushSide = new Uint8Array(CAPACITY); readonly pushAt = new Float32Array(CAPACITY)
  /** How many bodies lie between him and the one blow that set all of them moving. */
  readonly depth = new Uint8Array(CAPACITY)
  /** How he came (`COMINGS`), from which building or place, when, and as a part of which answer, from 1 on. */
  readonly via = new Uint8Array(CAPACITY); readonly from = new Int32Array(CAPACITY); readonly since = new Float32Array(CAPACITY); readonly part = new Uint8Array(CAPACITY)
  readonly flags = new Uint8Array(CAPACITY)
  /** The number of the cast that has brought him, or 0. */
  readonly brought = new Int32Array(CAPACITY)
  /** When the shield in his hand gave way. */
  readonly broken = new Float32Array(CAPACITY)
  // ---- the story of the battle
  answers: Answer[] = []
  marks: Mark[] = []
  /** Every five seconds: strength, heads and core of both sides, the front, crystals and places of both sides. */
  curve: number[] = []
  /** The least that has been left of each core. */
  readonly lowest: [number, number] = [1, 1]
  private notched: [number, number] = [0, 0]
  /** Enemies felled by towers, per side and by the building, `core`, or `turret` for the guns of places. */
  readonly felledBy: [Record<string, number>, Record<string, number>] = [{}, {}]
  /** How it was decided. */
  ending: 'core' | 'hold' | 'burnt' | 'task' | null = null
  // ---- numbers for the report. Everybody counts for the side that has sent him, also while he fights for the other one; escorts count nowhere
  /** Heads by kind: sent out in all, without those who only step out of a garrison again; fallen; taken over by the enemy; set back on their feet. */
  readonly sent = heads(); readonly fallen = heads(); readonly stolen = heads(); readonly risen = heads()
  /** Heads that have been there from the very beginning, inside a place or, in a lesson, on the field. Nobody has sent them, but they fight and fall like the others. */
  readonly posted = heads()
  /** Enemies felled by kind, also those who fell to somebody who was gone himself by then; behind them the ones felled by towers, by tactics and by the rest. */
  readonly downed = heads(3)
  /** What the fallen of a side fell to: soldiers, towers, tactics, or none of these. And how many guards of places each side has felled. */
  readonly fates: [number[], number[]] = [[0, 0, 0, 0], [0, 0, 0, 0]]; readonly guards: [number, number] = [0, 0]
  /** What has really been taken from enemy bodies and their shields, by kind, then by towers, by tactics and by the rest. */
  readonly harm: [Float64Array, Float64Array] = [new Float64Array(BY_REST + 1), new Float64Array(BY_REST + 1)]
  /** The most heads each side has had on the field at once. */
  readonly peak: [number, number] = [0, 0]
  /** Who has done how much to what a task is about, and to every other building as long as it stands: kind and harm in turn, by the number of the building, or below zero the body of an escort. */
  readonly blows = new Map<number, number[]>()
  /** Casts by their number: their entries on the time line count on. Then the last dome and the last frenzy of each side, and what the cast that is just being made has mended. */
  private readonly spells = new Map<number, Mark>()
  private domes: [Mark | null, Mark | null] = [null, null]; private rages: [Mark | null, Mark | null] = [null, null]; private balm = 0

  constructor(private readonly battle: Battle) {
    super()
    for (const { owner, inside } of battle.contest.sites) if (owner < 2) inside.forEach((n, kind) => { this.posted[owner as Side][Math.floor(kind / MAX_LEVEL)] += n })
    const { crowd } = battle
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.home[i] < 2) this.posted[crowd.home[i]][crowd.type[i]]++
  }

  /** Whether that body is still the one it was, and where. -1 when he is gone. */
  slot(id: number) { if (id <= 0) return -1; const i = (id - 1) % CAPACITY; return this.battle.crowd.idOf(i) === id ? i : -1 }
  mark(k: MarkKind, side: Owner, more: Omit<Mark, 't' | 'k' | 'side'> = {}): Mark {
    const mark: Mark = { t: this.battle.ticks, k, side, ...more }
    if (this.marks.length < LONGEST || WEIGHTY.has(k)) this.marks.push(mark)
    return mark
  }
  /** Adds to what somebody has done to a building or an escort. */
  private blow(what: number, by: number, amount: number) {
    const list = this.blows.get(what) ?? [], k = list.findIndex((v, n) => n % 2 === 0 && v === by)
    if (k < 0) list.push(by, amount); else list[k + 1] += amount
    this.blows.set(what, list)
  }
  /** Who has done the most to it, and how much of everything that was. */
  worst(what: number): { by: number; share: number } | null {
    const list = this.blows.get(what)
    if (!list) return null
    let best = 0, all = 0
    for (let k = 0; k < list.length; k += 2) { all += list[k + 1]; if (list[k + 1] > list[best + 1]) best = k }
    return all > 0 ? { by: list[best], share: list[best + 1] / all } : null
  }
  /** The number for whatever is doing harm right now without being a soldier. */
  private maker(): number {
    const { author, cause, deed } = this.battle
    if (cause === TACTIC) return this.spells.has(deed) ? SPELLS : SKY
    const k = author < 0 ? TOWERS.indexOf(this.nameOf(-author)) : -1
    return k < 0 ? GUNS : NAMED - k
  }
  /** What a building is, in the words of the content tables. */
  private nameOf(id: number) { const s = this.battle.structById(id); return s ? s.def?.id ?? s.thing ?? s.kind : '?' }

  // ---------------------------------------------------------------- bodies
  override came(i: number) {
    for (const list of [this.who, this.how, this.deed, this.pusher, this.depth, this.via, this.part, this.flags, this.brought]) list[i] = 0
    this.kind[i] = this.arm[i] = this.from[i] = -1; this.pushAt[i] = this.broken[i] = -99; this.pushSide[i] = 2; this.since[i] = this.battle.time
  }
  override group(how: Coming, side: Owner, list: readonly number[], from: number, _id: string) {
    const via = COMINGS.indexOf(how), camp = how === 'camp' || how === 'gate'
    // Whoever hatches out of somebody belongs to what sent out his mother.
    const part = camp ? side === 0 ? this.answers.findLastIndex(a => a.s === from && a.ready >= 0) + 1 : 0 : how === 'brood' || how === 'split' ? this.part[from] : 0, answer = part ? this.answers[part - 1] : null
    const { battle: { crowd, deed } } = this, spell = how === 'tactic' ? this.spells.get(deed) : undefined
    for (const i of list) { this.via[i] = via; this.from[i] = from; this.part[i] = part; if (spell) this.brought[i] = deed; if (side < 2) this.sent[side as Side][crowd.type[i]]++ }
    if (spell) spell.s = (spell.s ?? 0) + list.length
    if (!answer || !camp || !list.length) return
    answer.sent += list.length
    if (answer.out < 0) { answer.out = this.battle.ticks; this.mark('out', 0, { by: answer.by, id: answer.def, n: answer.crew, s: from }) }
  }
  override hurt(j: number, by: number, side: number, weapon: Weapon | null, _met: number, flesh: number, halo: number, guard: number) {
    const { battle } = this, { crowd } = battle, own = by >= 0 ? crowd.idOf(by) : 0, who = battle.author || own, arm = weapon ? NUMBER.get(weapon) ?? -1 : -1, maker = arm >= 0 ? MAKER_OF[arm] ?? -1 : -1, at = this.slot(who)
    this.who[j] = who; this.how[j] = battle.cause; this.arm[j] = arm; this.deed[j] = battle.deed; this.depth[j] = 0
    this.kind[j] = who > 0 ? at >= 0 ? crowd.type[at] : maker : -1
    if (guard > 0 && crowd.guard[j] <= 0) this.broken[j] = battle.time
    if (halo > 0) { if (this.flags[j] & DRAINED) this.flags[j] |= RELIT; if (crowd.halo[j] <= 0) this.flags[j] |= DRAINED }
    if (side > 1 || side === crowd.side[j]) return
    // Nobody can lose more than he has.
    const lost = Math.min(flesh, Math.max(0, crowd.hp[j])) + halo + guard, kind = this.kind[j]
    if (crowd.duty[j] === ESCORT) this.blow(-crowd.idOf(j), kind >= 0 ? kind : this.maker(), lost); else this.harm[side as Side][kind >= 0 ? kind : who < 0 ? BY_GUNS : this.above(battle.cause, battle.deed)] += lost
  }
  override worn(j: number, side: number, amount: number) {
    const { battle } = this, { crowd } = battle
    if (crowd.duty[j] === ESCORT) this.blow(-crowd.idOf(j), side < 2 ? this.maker() : NOBODY, amount); else if (side < 2 && side !== crowd.side[j]) this.harm[side as Side][this.above(battle.cause, battle.deed)] += Math.max(0, amount + Math.min(0, crowd.hp[j]))
  }
  /** Where something belongs that nobody has done with his own hands: to a tactic, or to the rest. */
  private above(cause: number, deed: number) { return cause === TACTIC && this.spells.has(deed) ? BY_SPELL : BY_REST }
  override shoved(j: number) {
    const { battle } = this
    // A blow that rebounds off a shield pushes whoever struck it: the push is the shield's.
    this.pusher[j] = battle.cause === REBOUNDING ? battle.author : this.who[j]
    this.pushSide[j] = battle.cause === REBOUNDING ? 1 - battle.crowd.side[j] : battle.crowd.bySide[j]; this.pushAt[j] = battle.time
  }
  override thrown(j: number, _how: 1 | 2) { const { crowd } = this.battle; if (crowd.bySide[j] !== crowd.side[j]) this.flags[j] |= FLUNG }
  override bowled(i: number, j: number) {
    this.who[j] = this.pusher[i] || this.who[i]; this.kind[j] = this.kind[i]; this.how[j] = BOWLING; this.arm[j] = -1; this.deed[j] = this.deed[i]
    this.depth[j] = Math.min(250, this.depth[i] + 1)
  }
  override landed(i: number) { if (this.flags[i] & FLUNG) this.flags[i] |= LANDED }
  override fell(i: number) {
    const { battle } = this, { crowd } = battle, foe = crowd.bySide[i], type = crowd.type[i], who = this.who[i], home = crowd.home[i]
    if (crowd.duty[i] === ESCORT) {
      const id = -crowd.idOf(i), most = this.worst(id)
      this.mark('lost', crowd.side[i] as Owner, { id: UNITS[type].id, n: most?.by ?? NOBODY, m: Math.round((most?.share ?? 0) * 100) }); this.blows.delete(id)
    } else {
      const beaten = foe < 2 && foe !== crowd.side[i], by = who > 0 && this.kind[i] >= 0 ? this.kind[i] : who < 0 ? BY_GUNS : this.above(this.how[i], this.deed[i])
      if (home < 2) { this.fallen[home as Side][type]++; this.fates[home as Side][beaten ? Math.max(0, by - BY_GUNS + 1) : 3]++ }
      if (beaten && crowd.side[i] < 2) {
        this.downed[foe as Side][by]++
        if (by === BY_GUNS) { const name = this.nameOf(-who); this.felledBy[foe as Side][name] = (this.felledBy[foe as Side][name] ?? 0) + 1 }
      } else if (beaten) this.guards[foe as Side]++
    }
    if (foe < 2 && foe !== crowd.side[i]) {
      const at = this.slot(who), part = at >= 0 ? this.part[at] : 0
      if (part && !foe) this.count(this.answers[part - 1], type)
      else if (who < 0 && !foe) { const answer = this.answers.find(a => a.s === -who); if (answer) this.count(answer, type) }
      // A blow of nobody that belongs to a deed comes from above: the same number may also be that of a wave, but a wave has somebody who sent it.
      const spell = this.spells.get(who === 0 ? this.deed[i] : at >= 0 ? this.brought[at] : 0), rage = battle.sides[foe as Side].frenzyUntil > battle.time ? this.rages[foe as Side] : null
      if (spell) spell.m = (spell.m ?? 0) + 1
      if (rage && who > 0) rage.m = (rage.m ?? 0) + 1
    }
    if (crowd.side[i] === 1) for (const answer of this.answers) if ((answer.out >= 0 || answer.crew < 0 && answer.ready >= 0) && answer.foes.includes(type)) answer.all++
    if (NOTABLE[type] && crowd.side[i] !== 2) this.mark('fell', crowd.side[i] as Side, { id: UNITS[type].id, n: this.kind[i], m: IS_GIANT[type] })
  }
  private count(answer: Answer, type: number) {
    answer.felled++
    if (!answer.foes.includes(type)) return
    answer.mine += UNITS[type].power
    if (!answer.right++) { answer.rightAt = this.battle.ticks; this.mark('right', 0, { by: answer.by, id: answer.def, n: answer.crew, m: type, s: answer.s }) }
  }
  override revived(i: number, _by: number) { const { home, type } = this.battle.crowd; this.flags[i] = this.flags[i] & ~(FLUNG | LANDED) | REVIVED; if (home[i] < 2) this.risen[home[i] as Side][type[i]]++ }
  override turned(i: number, from: Side, _side: Side, _by: number, back: boolean) { if (back) this.flags[i] &= ~TURNED; else { this.flags[i] |= TURNED; this.stolen[from][this.battle.crowd.type[i]]++ } this.part[i] = this.brought[i] = 0 }
  override mended(_i: number, amount: number, how: Mending, _by: number) { if (how === 'tactic') this.balm += amount }
  override absorbed(dome: Dome, amount: number) { const spell = dome.side < 2 && dome.struct < 0 && dome.body < 0 ? this.domes[dome.side as Side] : null; if (spell) spell.m = (spell.m ?? 0) + amount }

  // ---------------------------------------------------------------- buildings
  /** What the player goes by: at the gate the forecast of the wave that comes next, everywhere else the last report of his radar. */
  private word(): { mix: Float32Array; foes: number[]; main: Klass | null } | null {
    const { report, expects } = this.battle.sides[0]
    if (!expects) return report && { mix: report.mix, foes: report.seen.flatMap(({ heads, klass }) => heads || report.camps ? kindsOf(report.mix, klass) : []), main: report.seen[0]?.klass ?? null }
    const shares = new Map<Klass, number>()
    UNITS.forEach(({ klass }, k) => { if (expects[k]) shares.set(klass, (shares.get(klass) ?? 0) + expects[k]) })
    const [first] = [...shares].sort((a, b) => b[1] - a[1])
    return { mix: expects, foes: [...shares.keys()].flatMap(klass => kindsOf(expects, klass)), main: first?.[0] ?? null }
  }
  /** Takes down an answer to that. Works for whatever the player sets up himself or lets his aide set up. */
  private answer(s: Struct, crew: number, before: number, ready: boolean, advised: boolean) {
    const { battle } = this, word = this.word(), def = s.def!, foes = word?.foes ?? []
    const mine = def.crews?.[crew]?.troops.map(({ unit }) => unitIndex.get(unit)!) ?? []
    this.answers.push({ s: s.id, def: def.id, crew, before, by: this.hand, advised, asked: battle.ticks, ready: ready ? battle.ticks : -1, out: -1, main: word?.main ?? null, sky: foes.some(k => UNITS[k].armor === 'air'),
      foes: foes.filter(k => mine.some(own => edge(own, k) >= BEATS) || def.role === 'flak' && UNITS[k].armor === 'air'), sent: 0, felled: 0, right: 0, rightAt: -1, all: 0, mine: 0 })
    if (this.answers.length > 250) this.answers.length = 250
  }
  /** Whether the radar recommends right now what is about to be ordered. */
  private recommended(def: string, struct: number, crew: number) {
    const word = this.hand !== 'advice' && this.word()
    return word === false || !!word && advise(this.battle, 0, word.mix).some(a => a.def.id === def && (a.k === 'crew' ? a.struct === struct && a.crew === crew : struct < 0 && a.crew === crew))
  }
  override built(s: Struct) {
    if (s.def) this.mark('built', s.side, { by: this.hand, id: s.def.id, n: s.crew, s: s.id })
    if (s.side === 0 && (s.def?.crews || s.def?.gun)) this.answer(s, s.def.crews ? s.crew : -1, -1, true, this.hand === 'advice')
  }
  override raised(s: Struct) { this.mark('raised', s.side, { by: this.hand, id: s.def?.id ?? 'core', n: s.level, s: s.id }) }
  override retooling(s: Struct, crew: number) {
    if (crew === s.crew) { if (s.side === 0) this.drop(s.id); return }
    this.mark('asked', s.side, { by: this.hand, id: s.def!.id, n: crew, s: s.id })
    if (s.side) return
    // Whoever thinks better of it before the camp is ready has answered nothing.
    this.drop(s.id)
    // By now the camp is changing over already: what the radar had to say about it is what it said before that.
    const { retool } = s
    s.retool = undefined; const advised = this.recommended(s.def!.id, s.id, crew); s.retool = retool
    this.answer(s, crew, s.crew, false, advised)
  }
  /** Forgets a change that has never come about. Soldiers point at answers by their number, so an answer that has sent somebody stays where it is. */
  private drop(id: number) { const last = this.answers.findLastIndex(a => a.s === id && a.ready < 0); if (last >= 0 && last === this.answers.length - 1) this.answers.pop(); else if (last >= 0) this.answers[last].s = -1 }
  override retooled(s: Struct, before: number) {
    this.mark('ready', s.side, { id: s.def!.id, n: s.crew, m: before, s: s.id })
    const answer = s.side === 0 && this.answers.findLast(a => a.s === s.id && a.ready < 0)
    if (answer) answer.ready = this.battle.ticks
  }
  override learned(s: Struct, id: string) { this.mark('learned', s.side, { id, s: s.id }) }
  override struck(s: Struct, amount: number, by: number, type: number) { if (s.kind !== 'turret' && s.kind !== 'core') this.blow(s.id, type >= 0 ? type : by < 2 ? this.maker() : NOBODY, amount) }
  override sold(s: Struct) { this.blows.delete(s.id) }
  override razed(s: Struct, by: number) {
    if (s.kind === 'turret') return
    const most = this.worst(s.id)
    this.mark('razed', s.side, { id: s.def?.id ?? s.thing ?? 'core', n: by, s: s.id, ...most && { m: most.by } })
    if (!s.thing) this.blows.delete(s.id)
  }
  override scanned(_s: Struct, side: Side) {
    const { report } = this.battle.sides[side]
    if (report && report.power > 0) this.mark('scan', side, { id: report.seen[0]?.klass, n: report.heads, m: Math.round((report.seen[0]?.share ?? 0) * 100), s: report.seen[0]?.unit })
  }
  override cast(side: Side, id: string, _x: number, _y: number, deed: number) {
    const effect = tacticById.get(id)?.effect, spell = this.mark('cast', side, { by: this.hand, id, n: deed, m: effect === 'mend' ? this.balm : 0 })
    this.spells.set(deed, spell); this.balm = 0
    if (effect === 'bastion') this.domes[side] = spell; else if (effect === 'frenzy') this.rages[side] = spell
  }
  override gift(side: Side, kind: string) { if (kind === 'clutch') this.mark('gift', side, { id: kind }) }
  override captured(site: Site, before: Owner) { this.mark('captured', site.owner, { id: site.def.id, n: site.index, m: before }) }
  override repelled(site: Site, side: Side) { this.mark('repelled', site.owner, { id: site.def.id, n: site.index, m: side }) }
  override over(winner: Side, how: 'core' | 'hold' | 'burnt' | 'task') { this.ending = how; this.mark('over', winner, { id: how }) }

  /** Once a step, after everything has happened. */
  step() {
    const { battle } = this, { sides, contest } = battle
    for (const side of [0, 1] as const) {
      const { core } = sides[side], left = Math.max(0, core.hp / core.max)
      if (left < this.lowest[side]) this.lowest[side] = left
      if (sides[side].count > this.peak[side]) this.peak[side] = sides[side].count
      while (this.notched[side] < NOTCHES.length && left < NOTCHES[this.notched[side]]) this.mark('core', side, { n: NOTCHES[this.notched[side]++] * 100 })
    }
    if (battle.config.hold && battle.ticks % Math.round(battle.config.hold * 30 / 4) === 0 && battle.winner === null) this.mark('charge', 0, { n: Math.round(battle.time / battle.config.hold * 100) })
    if (battle.ticks % (SAMPLE * 30) === 0) {
      const [a, b] = sides, held = (side: Side) => contest.sites.reduce((n, site) => n + Number(site.owner === side), 0)
      this.curve.push(Math.round(battle.time), Math.round(a.power), Math.round(b.power), a.count, b.count, round(a.core.hp / a.core.max), round(b.core.hp / b.core.max), round(battle.front), Math.round(a.gold), Math.round(b.gold), held(0), held(1))
    }
  }
  /** Everybody a side has on the field right now, one by one. */
  *army(side: Side): Generator<number> { const { crowd } = this.battle; for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === side) yield i }
}
/** Entries of the curve that belong together. */
export const CURVE = 12
const round = (v: number) => Math.round(Math.max(0, v) * 1000) / 1000
/** The kinds of a class that a report has shown. */
const kindsOf = (mix: Float32Array, klass: Klass) => UNITS.flatMap((unit, k) => unit.klass === klass && mix[k] > .02 ? [k] : [])
