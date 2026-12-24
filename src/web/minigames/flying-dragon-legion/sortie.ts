import { musterHost } from './host'
import { muster } from './muster'
import { Battle, STEP, type Outcome } from './engine'
import { Commander } from './commander'
import { campaignInfo, campaignLevel, objectiveState } from './campaign'
import { freeBattle, type FreeSetup } from './levels'
import { expeditionLevel, type Expedition } from './expedition'
import { generalFor } from './generals'
import { prepareLesson, LESSON_STEPS } from './lessons'
import { createJournal, observe, settleHonors } from './honors'
import { record } from './save'
import type { Text } from './types'

export type Mission = { n: number } | { free: FreeSetup; seed: number; general?: string } | { run: Expedition }
export type Command =
  | ['build', number, string] | ['summon' | 'resort', string] | ['cast', string, number, number]
  | ['pilot' | 'auto' | 'relief' | 'read']
  | ['lane' | 'besiege', number, number]
  | ['repair' | 'demolish' | 'maintain', number]
  | ['upgrade' | 'research' | 'study', number, string]
// Earlier orders predate regrouping and cannot reproduce a v3 battle.
// Keep that storage intact, along with the shared campaign progress and honors.
export const rulesVersion = 3
export interface Tape { pursuit?:boolean; pairedFronts?:boolean; jointAdvance?:boolean; rightOfWay?:boolean; fieldReserves?:boolean; march?:boolean; version: typeof rulesVersion; mission: Mission; tick: number; commands: [number,Command][] }
export const archive = 'pixel-repair-lab:flying-dragon-legion:orders:'+rulesVersion+':'
export const loadTape = (id: string): Tape | undefined => {
  try {
    const log = JSON.parse(localStorage.getItem(archive+id) || 'null') as Tape
    if (log?.version === rulesVersion && Number.isSafeInteger(log.tick) && log.tick >= 0 && log.tick < 30000 && Array.isArray(log.commands)) return {...log,march:log.march===true}
  } catch { /* A missing or pre-release save cannot be replayed. */ }
}
export const scenario = (mission: Mission, fieldReserves?:boolean) => 'n' in mission ? campaignLevel(mission.n) :
  'run' in mission ? expeditionLevel(mission.run) : { ...freeBattle(mission.free,mission.seed,fieldReserves), general:mission.general }

/** One input stream for touch, mouse, keyboard, save restoration and replay.
 * Decisions are applied on the boundary before the enemy's next simulation step. */
export class Sortie {
  readonly battle: Battle
  readonly enemy: Commander
  readonly aide: Commander
  readonly spec
  readonly general
  readonly journal = createJournal()
  readonly trace: number[][] = []
  readonly commands: Tape['commands'] = []
  private cursor = 0
  private observed = 0
  pilot = false
  step = 0
  failure?: Text
  awards: Text[] = []
  settled = false
  get lesson() { return this.pilot ? undefined : LESSON_STEPS[this.spec.n]?.[this.step] }
  get side() { return this.spec.side }
  get own() { return this.battle.sides[this.side] }
  get won() { return this.battle.winner === this.side }
  get stars() { return this.won ? 1 + Number(this.own.core.hp >= this.own.core.max*.7) + Number(this.battle.time <= this.spec.par) : 0 }
  constructor(readonly mission: Mission, readonly tape?: Tape) {
    const spec = this.spec = scenario(mission,tape ? tape.fieldReserves===true : undefined)
    if(spec.config.fieldReserves && (!tape || tape.rightOfWay))spec.config.rightOfWay=true
    if(spec.config.rightOfWay && (!tape || tape.jointAdvance))spec.config.jointAdvance=true
    if(spec.config.jointAdvance && (!tape || tape.pairedFronts))spec.config.pairedFronts=true
    if(spec.config.pairedFronts && (!tape || tape.pursuit))spec.config.pursuit=true
    const { n, side, seed, wit, doctrine } = spec
    this.general = generalFor(spec)
    const b = this.battle = new Battle(tape?.march===false ? {...spec.config,legacyMarch:true} : spec.config,seed)
    prepareLesson(n,b)
    if('free' in mission && mission.free.mass){
      if(mission.free.mass===3000)musterHost(b)
      else muster(b)
    }
    b.drawing = true
    const grand = n ? campaignInfo(n).finale : 'grand' in spec && !!spec.grand
    this.enemy = new Commander(b, side ? 0 : 1, { seed, wit, doctrine, grand, general: n && n <= 5 ? undefined : this.general.id })
    // In a grand battle the lieutenant uses the same command systems as
    // the rival. Old recordings predate this change and must keep their AI.
    const ally=b.config.fieldReserves ? generalFor({...spec,side:side?0:1}).id : undefined
    this.aide = new Commander(b, side, { seed:seed+17, wit:1, steward:true, general:ally })
    this.observe()
    this.readOrders()
  }
  private apply(action: Command): Outcome {
    const { battle:b, side, own } = this
    switch (action[0]) {
      case 'pilot':
        this.pilot = !this.pilot
        // Taking command back after delegation should never freeze a developed town on an opening order.
        if (this.pilot) this.step = LESSON_STEPS[this.spec.n]?.length ?? 0
        return null
      case 'read': if (this.lesson?.read) this.step++; return null
      case 'auto': own.auto = !own.auto; return null
      case 'relief': own.relief = !own.relief; return null
      case 'build': return b.build(side, action[1], action[2])
      case 'summon': case 'resort': return b[action[0]](side,action[1])
      case 'cast': return b.cast(side,action[1],action[2],action[3])
    }
    const s = b.structById(action[1])
    if (!s?.alive || s.side !== side) return 'unknown'
    switch (action[0]) {
      case 'repair': case 'demolish': return b[action[0]](s)
      case 'maintain': s.auto = !s.auto; return null
      case 'upgrade': case 'study': case 'research': return b[action[0]](s,action[2])
      case 'lane':
        if(b.config.jointAdvance){s.fixedRoad=action[2]>=0;s.duty=undefined}
        s.lane = action[2]; return null
      case 'besiege': return b.besiege(side,s.slot,action[2])
    }
  }
  issue(command: Command): Outcome {
    if (this.battle.winner !== null) return 'over'
    const result = this.apply(command)
    if (result === null) {
      this.commands.push([this.battle.ticks,command])
      this.observe()
    }
    return result
  }
  private readOrders() {
    const orders = this.tape?.commands
    if (!orders) return
    while (orders[this.cursor]?.[0] === this.battle.ticks) {
      if (this.issue(orders[this.cursor++][1])) throw Error('Incompatible battle record')
    }
  }
  private observe() {
    const b = this.battle
    while (this.lesson?.done?.(b,this.side)) this.step++
    observe(this.journal,b,this.side,this.observed ? b.fx.slice(this.observed) : b.fx,this.general.id)
    this.observed = b.fx.length
    if (this.spec.n >= 56) {
      const check = objectiveState(this.spec,b)
      if (check.failed) { this.failure = check.reason; b.winner = this.side ? 0 : 1 }
    }
    if (!this.trace.length || b.ticks - this.trace.at(-1)![0] >= 3 / STEP || b.winner !== null)
      this.trace.push([b.ticks,b.front,...b.sides.map(s=>Math.max(0,s.core.hp/s.core.max)), ...b.sides.map(s=>s.count)])
  }
  advance() {
    const b = this.battle
    if (b.winner !== null) return
    this.enemy.update()
    if (this.pilot) this.aide.update()
    b.step()
    this.observe()
    this.readOrders()
  }
  clearEffects() { this.battle.fx.length = this.observed = 0 }
  orders():Tape {
    return {version:rulesVersion,march:!this.battle.config.legacyMarch,pursuit:this.battle.config.pursuit,pairedFronts:this.battle.config.pairedFronts,jointAdvance:this.battle.config.jointAdvance,rightOfWay:this.battle.config.rightOfWay,fieldReserves:this.battle.config.fieldReserves,mission:this.mission,tick:this.battle.ticks,commands:this.commands}
  }
  save(id: string) {
    const log = this.orders()
    try { localStorage.setItem(archive+id,JSON.stringify(log)); return true } catch { return false }
  }
  settle() {
    if (this.settled || this.battle.winner === null) return
    this.settled = true
    const { side, won, stars, spec:{ n }, mission } = this
    if (won && n) {
      record(n,stars,this.battle.time)
      try { localStorage.setItem('pixel-repair-lab:mini-campaign:won:mini-flying-dragon-legion-'+String(n).padStart(2,'0'),'1') } catch { /* private storage */ }
    }
    this.save('replay')
    this.awards = settleHonors(this.journal,this.battle, { side,n,won,stars,assisted:false,general:this.general.id,
      round:'run' in mission ? mission.run.round : 0,
      mode:'run' in mission ? 'endless' : !n ? 'free' : n<=5 ? 'lesson' : n<=55 ? 'story' : n<=65 ? 'side' : 'challenge' })
  }
}
