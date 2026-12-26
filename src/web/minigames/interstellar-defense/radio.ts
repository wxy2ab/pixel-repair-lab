// Listens to the battle for whoever tells its story: as soon as one of the facts in the script has really happened, the lines that go
// with it are put on the air. One after the other, with some silence in between, so nobody has to read while he has to decide.
import { UNITS, unitIndex } from './content'
import type { Site } from './contest'
import type { Battle, Struct } from './engine'
import type { Ledger } from './ledger'
import type { Call, CueKind, CueOf, Script } from './story/types'
import type { Owner, Side } from './types'
import { Witness, type Mending } from './witness'

/** Seconds between two calls, and how long one may wait for its turn before nobody wants to hear it any more. */
const SILENCE = 7, STALE = 16

export class Radio extends Witness {
  static readonly fixed = ['script', 'calls']
  /** What has been on the air so far, and at which step. The screen shows whatever has been added since it last looked. */
  heard: { t: number; id: string }[] = []
  private waiting: { t: number; id: string }[] = []
  private quietUntil = 0
  /** How often something has happened, by whatever is counted. */
  private readonly counts: Record<string, number> = {}
  private readonly calls: ReadonlyMap<CueKind, readonly Call[]>
  private seen = 0

  constructor(private readonly battle: Battle, private readonly ledger: Ledger, private readonly script: Script | undefined) {
    super()
    const calls = new Map<CueKind, Call[]>()
    for (const call of script?.calls ?? []) calls.set(call.when.on, [...calls.get(call.when.on) ?? [], call])
    this.calls = calls
  }
  callOf(id: string) { return this.script?.calls.find(call => call.id === id) }
  /** Whether a call has been put on the air. */
  has(id: string) { return this.heard.some(o => o.id === id) }
  private ask<K extends CueKind>(kind: K, fits: (cue: CueOf<K>, id: string) => boolean) {
    const list = this.calls.get(kind)
    if (list) for (const call of list) if (!this.has(call.id) && !this.waiting.some(o => o.id === call.id) && fits(call.when as CueOf<K>, call.id)) this.waiting.push({ t: this.battle.ticks, id: call.id })
  }
  /** Counts one more of something, and says how many that makes. */
  private nth(id: string) { return this.counts[id] = (this.counts[id] ?? 0) + 1 }
  /** Something the task itself reports. */
  tell(id: string, n = 1) { this.ask('task', cue => cue.id === id && (cue.n ?? 1) <= n) }

  /** Once a step, after everything has happened. */
  step() {
    const { battle, ledger } = this
    if (!this.script) return
    if (battle.ticks % 10 === 0) {
      this.ask('time', cue => battle.time >= cue.at)
      this.ask('core', cue => ledger.lowest[cue.side] < cue.below)
      if (battle.time > 20) this.ask('front', cue => cue.beyond !== undefined ? battle.front > cue.beyond : cue.behind !== undefined && battle.front < cue.behind)
      if (battle.config.hold) this.ask('charge', cue => battle.time / battle.config.hold! >= cue.at)
    }
    // Everything on the time line that somebody may have something to say about.
    for (; this.seen < ledger.marks.length; this.seen++) {
      const mark = ledger.marks[this.seen]
      // The first squad of a camp that has only just been built is news, but no change-over.
      if (mark.k === 'ready' && !mark.side || mark.k === 'right' || mark.k === 'out' && ledger.answers.some(a => a.out === mark.t && a.def === mark.id && a.before >= 0)) { const step = mark.k; this.ask('changed', cue => cue.step === step) }
      else if (mark.k === 'scan' && !mark.side) { const n = this.nth('scan'), report = battle.sides[0].report; this.ask('scan', cue => n >= (cue.n ?? 1) && (!cue.foe || !!report && report.mix[unitIndex.get(cue.foe)!] > .02)) }
    }
    if (!this.waiting.length || battle.time < this.quietUntil) return
    this.waiting = this.waiting.filter(o => this.callOf(o.id)?.must || battle.ticks - o.t < STALE * 30)
    const next = this.waiting.shift()
    if (!next) return
    this.heard.push({ t: battle.ticks, id: next.id })
    this.quietUntil = battle.time + SILENCE + (this.callOf(next.id)?.lines.length ?? 1) * 1.5
  }

  // ---------------------------------------------------------------- facts
  override came(i: number) { if (this.calls.has('came')) { const { crowd } = this.battle, { id } = UNITS[crowd.type[i]], side = crowd.side[i]; this.ask('came', cue => cue.unit === id && cue.side === side) } }
  override fell(i: number) {
    if (!this.calls.has('fell')) return
    const { crowd } = this.battle, { id } = UNITS[crowd.type[i]], side = crowd.side[i], by = this.ledger.kind[i], killer = by >= 0 ? UNITS[by].id : ''
    this.ask('fell', (cue, call) => cue.side === side && (!cue.unit || cue.unit === id) && (!cue.by || cue.by === killer) && this.nth('fell:' + call) >= (cue.n ?? 1))
  }
  override built(s: Struct) { this.ask('built', cue => (cue.side ?? 0) === s.side && (!cue.id || cue.id === s.def?.id)) }
  override raised(s: Struct) { this.ask('raised', cue => (cue.side ?? 0) === s.side && (!cue.id || cue.id === (s.def?.id ?? 'core')) && s.level >= (cue.level ?? 0)) }
  override razed(s: Struct) { if (s.kind !== 'turret') this.ask('razed', cue => cue.side === s.side && (!cue.id || cue.id === (s.def?.id ?? s.thing ?? 'core'))) }
  override learned(s: Struct, id: string) { this.ask('learned', cue => (cue.side ?? 0) === s.side && (!cue.id || cue.id === id)) }
  override skill(i: number, rank: number) { if (this.calls.has('skill')) { const { crowd } = this.battle, { id } = UNITS[crowd.type[i]], side = crowd.side[i]; this.ask('skill', cue => cue.unit === id && cue.side === side && rank >= (cue.rank ?? 0)) } }
  override cast(side: Side, id: string) { this.ask('cast', cue => cue.side === side && (!cue.id || cue.id === id)) }
  override captured(site: Site, before: Owner) {
    this.ask('captured', cue => cue.side === site.owner && (!cue.site || cue.site === site.def.id))
    if (before === 0) this.ask('lost', cue => !cue.site || cue.site === site.def.id)
  }
  /** `side` in the script is the side that has held the place. */
  override repelled(site: Site, side: Side) { this.ask('repelled', cue => cue.side === 1 - side && (!cue.site || cue.site === site.def.id)) }
  override gift(side: Side) { this.ask('gift', cue => cue.side === side) }
  private body(kind: 'revived' | 'turned' | 'brink' | 'reflected' | 'frozen' | 'caged' | 'thrown' | 'mended', side: number) { if (this.calls.has(kind)) this.ask(kind, (cue, call) => cue.side === side && this.nth(kind + ':' + call) >= (cue.n ?? 1)) }
  /** For all of these, `side` is whoever has done it, except for `brink`, `thrown` and `frozen`: there it is whoever it has happened to. */
  override revived(i: number) { this.body('revived', this.battle.crowd.side[i]) }
  override turned(_i: number, _from: Side, side: Side, _by: number, back: boolean) { if (!back) this.body('turned', side) }
  override brink(i: number) { this.body('brink', this.battle.crowd.side[i]) }
  override thrown(j: number) { this.body('thrown', this.battle.crowd.side[j]) }
  override frozen(j: number) { this.body('frozen', this.battle.crowd.side[j]) }
  override reflected(j: number) { this.body('reflected', this.battle.crowd.side[j]) }
  override caged(i: number) { this.body('caged', this.battle.crowd.side[i]) }
  override mended(i: number, _amount: number, _how: Mending) { this.body('mended', this.battle.crowd.side[i]) }
  override omen(id: string) { this.ask('sky', cue => cue.id === id) }
}
