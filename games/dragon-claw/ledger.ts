import { Battle, SIEGE } from '../../src/web/minigames/dragon-claw/engine'
import { Commander, type CommanderState } from '../../src/web/minigames/dragon-claw/commander'
import { campaignInfo, campaignLevel, objectiveState } from '../../src/web/minigames/dragon-claw/campaign'
import { expeditionLevel, type Expedition } from '../../src/web/minigames/dragon-claw/expedition'
import { generalFor } from '../../src/web/minigames/dragon-claw/generals'
import { freeBattle, type FreeSetup } from '../../src/web/minigames/dragon-claw/levels'
import { prepareLesson } from '../../src/web/minigames/dragon-claw/lessons'
import { createJournal, observe, type Journal } from '../../src/web/minigames/dragon-claw/honors'
import type { MatchLink } from '../../src/web/minigames/dragon-claw/DragonClaw'
import type { Locale } from '../../src/shared/types'
import type { Text } from '../../src/web/minigames/dragon-claw/types'

export type Order = { n:number } | { free:FreeSetup; seed:number; general:string } | { run:Expedition; assisted:boolean }
export function mission(order:Order) {
  const spec = 'n' in order ? campaignLevel(order.n) : 'run' in order ? expeditionLevel(order.run) :
    { ...freeBattle(order.free, order.seed), general:order.general }
  const info = spec.n ? campaignInfo(spec.n) : null
  const grand = 'grand' in spec ? !!spec.grand : !!info?.finale
  const mode = 'run' in order ? 'endless' : 'free' in order ? 'free' :
    info?.kind === 'main' ? 'story' : info?.kind === 'trial' ? 'challenge' : info?.kind === 'side' ? 'side' : 'lesson'
  return { spec, info, grand, general:generalFor(spec), mode } as const
}
export type Mode = ReturnType<typeof mission>['mode']
export type Slot = Mode | 'manual-1' | 'manual-2' | 'manual-3'
export interface Checkpoint {
  battle: ReturnType<Battle['checkpoint']>
  general: CommanderState; aide: CommanderState
  step:number; piloted:boolean; assisted:boolean; journal:Journal; trace:Sample[]
  peakHost?:number
  offensives?: Offensive[]
}
interface Offensive { side:number; time:number }
export interface Sample { time:number; front:number; blue:number; red:number; counts:number[] }
interface Entry { slot:Slot; version:1; at:number }
export type Save = Entry & ({ kind:'battle'; order:Order; snapshot:Checkpoint } |
  { kind:'camp'; order:Extract<Order,{run:Expedition}> })
export const clock = (t:number) => {
  // 15 simulation ticks per second can add up to just below an integer.
  const seconds = Math.floor(t + 1e-7)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

let opening: Promise<IDBDatabase> | undefined
function database() {
  return opening ??= new Promise<IDBDatabase>((resolve,reject) => {
    const request = indexedDB.open('dragon-claw-legion', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('slots', { keyPath:'slot' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Storage busy'))
  })
}
// Queue through one connection. A win replaces the last auto-save with camp in a single transaction.
async function transaction<T>(mode:IDBTransactionMode, action:(slots:IDBObjectStore)=>IDBRequest<T>) {
  const db = await database()
  return new Promise<T>((resolve,reject) => {
    const tx = db.transaction('slots',mode), request = action(tx.objectStore('slots'))
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = () => reject(tx.error)
  })
}
export async function listSaves():Promise<Save[]> {
  const rows:Save[] = await transaction('readonly', s => s.getAll())
  return rows.sort((a,b)=>b.at-a.at)
}
export function storeSave(save:Save) { return transaction('readwrite',s=>s.put(save)) }
export function removeSave(slot:Slot) { return transaction('readwrite',s=>s.delete(slot)) }
export function camp(order:Extract<Order,{run:Expedition}>):Save {
  return { slot:'endless',kind:'camp',version:1,at:Date.now(),order }
}

export class Front implements MatchLink {
  readonly battle:Battle
  readonly general:Commander
  readonly aide:Commander
  readonly mission:ReturnType<typeof mission>
  readonly journal:Journal
  readonly trace:Sample[]
  peakHost:number
  readonly offensives:Offensive[]
  readonly resumed:boolean
  step:number
  assisted:boolean
  piloted:boolean
  calm=false
  lowQuality=false
  failure?:Text
  private lastReport = -1
  pause:MatchLink['pause'] = () => null
  status:MatchLink['status'] = () => null
  finish:MatchLink['finish'] = () => {}
  onError = () => {}
  constructor(readonly order: Order, snapshot?:Checkpoint, pilot=false) {
    this.mission = mission(order)
    const { spec, general, grand, mode } = this.mission
    const { side, seed } = spec
    this.resumed = !!snapshot
    this.battle = snapshot ? Battle.resume(snapshot.battle) : new Battle(spec.config,seed)
    if (!snapshot) prepareLesson(spec.n,this.battle)
    this.general = new Commander(this.battle, side ? 0 : 1, { seed, wit:spec.wit, doctrine:spec.doctrine,
      general:mode === 'lesson' ? undefined : general.id, grand })
    this.aide = new Commander(this.battle,side,{seed:seed+17,steward:true,wit:1})
    if (snapshot) {
      this.general.restore(snapshot.general)
      this.aide.restore(snapshot.aide)
      this.lastReport = this.general.reports.at(-1)?.time ?? -1
    }
    this.assisted = snapshot?.assisted ?? ('run' in order && order.assisted)
    this.step = snapshot?.step ?? 0
    this.piloted = snapshot?.piloted ?? pilot
    this.journal = snapshot?.journal ?? createJournal()
    this.trace = snapshot?.trace ?? []
    // Old saves have five-second chart samples and the current armies only.
    this.peakHost = snapshot?.peakHost ?? this.trace.reduce((peak,s)=>Math.max(peak,s.counts[0]+s.counts[1]),
      this.battle.sides[0].count + this.battle.sides[1].count)
    this.offensives = snapshot?.offensives?.slice() ?? []
    if (!snapshot) this.observe([])
  }
  observe(events:Parameters<MatchLink['observe']>[0]) {
    const { battle,mission:{spec} } = this
    // Waves can meet and disperse between two samples. Count both sides on the same tick.
    this.peakHost = Math.max(this.peakHost,battle.sides[0].count+battle.sides[1].count)
    for (const {siege,side} of battle.sides) {
      if (!siege) continue
      const time = siege.starts - SIEGE.prepare
      if (!this.offensives.some(hit=>hit.side===side && hit.time===time)) this.offensives.push({time,side})
    }
    observe(this.journal,battle,spec.side,events,this.mission.mode==='lesson'?undefined:this.mission.general.id)
    if (spec.n >= 56) {
      const goal = objectiveState(spec,battle)
      if (goal.failed) { this.failure = goal.reason; battle.winner = spec.side ? 0 : 1 }
    }
    if (!this.trace.length || battle.time - this.trace.at(-1)!.time >= 5 || battle.winner !== null) {
      const hp = (side:number) => battle.sides[side].core.hp / battle.sides[side].core.max
      this.trace.push({time:battle.time,front:battle.front,blue:hp(0),red:hp(1),counts:battle.sides.map(s=>s.count)})
    }
  }
  notice(locale:Locale) {
    const report = this.general.reports.at(-1)
    if (!report || report.time === this.lastReport) return
    this.lastReport = report.time
    const road = this.battle.field.lanes[report.lane]
    const lane = report.gate === 'outer' ? (locale === 'zh' ? '外城门' : 'Outer gate') : road?.name[locale]
    const name = this.mission.general.name[locale], text = report.text[locale]
    const labels = [name, lane].filter(label => label && !text.startsWith(label))
    return (labels.length ? labels.join(' · ') + '  ' : '') + text
  }
  snapshot(slot:Slot = this.mission.mode):Save {
    const {step,piloted,assisted,journal,trace} = this
    return { slot, version:1, kind:'battle', at:Date.now(), order:this.order,
      snapshot:{battle:this.battle.checkpoint(),general:this.general.state(),aide:this.aide.state(),
        step,piloted,assisted,journal:structuredClone(journal),trace:trace.slice(),peakHost:this.peakHost,offensives:this.offensives.slice()} }
  }
  save() {
    if (this.battle.winner === null) void storeSave(this.snapshot()).catch(this.onError)
  }
}
