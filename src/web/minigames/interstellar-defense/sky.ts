// What the sky has in store for a battle. Everything here has a cause one can see, hits both sides alike and says when it
// comes next. It throws its own dice, so a battle under a quiet sky runs as if none of this existed.
import { seeded, type Dice } from '../star-claw/dice'
import { IS_AIR } from './content'
import { FRONT, LIVING } from './crowd'
import type { Battle } from './engine'
import { H, W } from './maps'
import { HIRED, PULSE } from './sites'
import { NEUTRAL, t, type Side, type SkyId, type Text } from './types'

export interface SkyDef {
  id: SkyId; name: Text; tip: Text
  /** What the battle calls out when it begins. */
  call?: Text
  /** Seconds until the first time, from one beginning to the next, and how long it lasts. */
  beat?: readonly [first: number, every: number, lasts: number]
}
export const SKIES: readonly SkyDef[] = [
  { id: 'belt', name: t('陨石带', 'Meteor belt'), tip: t('战场正穿过一片陨石带。每 12 秒有一颗砸进交战线，不分敌我', 'The battlefield drifts through a belt of rocks. Every 12 s one crashes into the front line, whoever stands there'),
    beat: [22, 12, 0] },
  { id: 'flare', name: t('耀斑', 'Solar flares'), tip: t('恒星每隔一分钟爆发一次。耀斑里双方开火快四成半，持续 14 秒', 'The sun erupts once a minute. While the flare lasts, 14 s, both armies fire 45% faster'),
    call: t('耀斑来了！双方开火快四成半', 'Solar flare! Both armies fire 45% faster'), beat: [40, 62, 14] },
  { id: 'dust', name: t('星尘暴', 'Dust storm'), tip: t('星尘一阵阵刮过战场。尘暴里双方射程少三成，持续 26 秒，近战趁机冲上去', 'Star dust sweeps the field. While it blows, 26 s, everybody sees 30% less far and close fighters get their chance'),
    call: t('星尘暴刮过来了！双方射程少三成', 'Dust storm! Everybody’s range drops by 30%'), beat: [38, 74, 26] },
  { id: 'ion', name: t('离子雷暴', 'Ion storm'), tip: t('雷云每隔一阵压下来，20 秒里闪电专劈天上飞的', 'Thunderclouds roll in every minute. For 20 s their lightning strikes whatever flies'),
    call: t('离子雷暴！闪电专劈飞行单位', 'Ion storm! Lightning strikes whatever flies'), beat: [34, 58, 20] },
  { id: 'cargo', name: t('空投航线', 'Supply lane'), tip: t('补给船从头顶经过，每 42 秒往交战线上投一个补给舱。谁的兵压过去，就归谁', 'Freighters pass overhead and drop a capsule on the front line every 42 s. Whoever pushes past it takes it'),
    beat: [34, 42, 0] },
  { id: 'rich', name: t('富矿星', 'Rich world'), tip: t('地壳薄，晶矿露在外面。晶矿脉产出翻倍，双方核心收入 +25%', 'The crust is thin and crystals lie bare. Veins yield twice as much and both cores earn 25% more') },
  { id: 'lean', name: t('航道中断', 'Cut off'), tip: t('补给船来不了。双方核心收入少四成五，击败敌人的收益 +70%', 'No freighter gets through. Both cores earn 45% less, defeated enemies pay 70% more') },
  { id: 'nova', name: t('濒死恒星', 'Dying star'), tip: t('这颗恒星撑不了多久。恒星风暴第 3 分 20 秒就到，第 5 分 20 秒起双方核心被灼烧', 'This star will not last. Its storm arrives after 3:20, and from 5:20 on both cores burn') },
  { id: 'relics', name: t('古迹苏醒', 'Waking relics'), tip: t('旧日的机械醒了。资源点守军多六成，占下来直接就是 2 级', 'The old machines are awake. Places have 60% more guards, but whoever takes one gets it at level 2') },
]
export const skyById = new Map(SKIES.map(sky => [sky.id, sky]))
/** From the first time buildings give way ever faster and home ground protects less; from the second both cores burn. */
export const STORM = 360, BURNING = 480
/** Numbers behind the words above. */
export const BELT = { area: 6.5, damage: 190, warning: 1.7, push: 15 } as const
const FLARE = 1.45, DUST = .7, BOLT = { every: .7, damage: 210, splash: 2.4, weapon: { kind: 'beam', look: 'spark', range: 1, every: 1, damage: 1, prey: 'air' } } as const, POD = { seconds: 3, most: 3 } as const
/** Whoever stands this close to a capsule has a say in who gets it. */
export const OPENING = 6

/** A supply capsule on the ground, or on its way down. */
export interface Pod {
  id: number; x: number; y: number
  /** When it touches down. */
  at: number
  prize: 'gold' | 'troops' | 'pulse'
  /** Who is about to open it, and how far along that is. */
  by: Side | -1; progress: number
}

export class Sky {
  def: SkyDef | null
  /** When it comes next, and until when it lasts. */
  next: number
  until = -1
  readonly storm: number; readonly burning: number
  /** What it does to incomes and prizes. */
  readonly core: number; readonly ore: number; readonly bounty: number
  pods: Pod[] = []
  private readonly random: Dice
  private bolt = 0
  private count = 0

  constructor(private readonly battle: Battle, seed: number) {
    const { sky, calm } = battle.config
    this.def = sky ? skyById.get(sky)! : null
    this.random = seeded(seed * 31 + 17)
    this.next = this.def?.beat?.[0] ?? Infinity
    this.storm = calm ? Infinity : sky === 'nova' ? 200 : STORM; this.burning = calm ? Infinity : sky === 'nova' ? 320 : BURNING
    this.core = sky === 'rich' ? 1.25 : sky === 'lean' ? .55 : 1; this.ore = sky === 'rich' ? 2 : 1; this.bounty = sky === 'lean' ? 1.7 : 1
  }
  is(id: SkyId) { return this.def?.id === id }
  /** Another sky draws in, or none, for a battle that goes on through many of them. It comes for the first time after so many seconds. */
  turn(id: SkyId | null, first?: number) { this.def = id ? skyById.get(id)! : null; this.next = this.def?.beat ? this.battle.time + (first ?? this.def.beat[0]) : Infinity; this.until = -1; this.pods = [] }
  /** Whether it is upon the battle right now. */
  get on() { return this.battle.time < this.until }
  get haste() { return this.on && this.is('flare') ? FLARE : 1 }
  get sight() { return this.on && this.is('dust') ? DUST : 1 }
  /** How much of the wait is over, or how much is still to come while it lasts, from 0 to 1. */
  get clock() {
    if (!this.def?.beat) return 0
    const [first, every, lasts] = this.def.beat, { time } = this.battle
    if (this.on) return Math.max(0, (this.until - time) / lasts)
    const wait = this.until < 0 ? first : every - lasts
    return Math.max(0, Math.min(1, 1 - (this.next - time) / wait))
  }
  /** Seconds until it comes, or until it is over. */
  get left() { return Math.max(0, (this.on ? this.until : this.next) - this.battle.time) }

  step() {
    if (!this.def?.beat) return
    const { battle, def } = this, { time } = battle
    if (time >= this.next) {
      const [, every, lasts] = def.beat!
      this.next += every; this.until = this.next - every + lasts
      if (def.id === 'belt') this.meteor()
      else if (def.id === 'cargo') this.supply()
      else battle.note('omen', W / 2, H / 2, NEUTRAL, lasts, 0, def.id)
      battle.witness?.omen(def.id)
    }
    if (this.on && def.id === 'ion' && time >= this.bolt) { this.bolt = time + BOLT.every; this.strike((this.count++ & 1) as Side) }
    if (this.pods.length && battle.ticks % 6 === 0) this.claim()
  }
  /** A spot on the front line that is good land. */
  private spot(wide: number, deep: number): [number, number] {
    const { field, front } = this.battle, { lanes, half, rock } = field, road = lanes[Math.floor(this.random() * lanes.length)].road
    let at: [number, number] = field.at(front, 0, road)
    for (let k = 0; k < 12; k++) {
      at = field.at(Math.max(.16, Math.min(.84, front + (this.random() - .5) * deep)), (this.random() * 2 - 1) * half[road] * wide, road)
      if (!rock[Math.min(H - 1, at[1] | 0) * W + Math.min(W - 1, at[0] | 0)]) break
    }
    return at
  }
  private meteor() {
    const [x, y] = this.spot(.8, .16)
    this.battle.note('omen', x, y, NEUTRAL, BELT.area, BELT.warning, 'belt')
    this.battle.plunge(x, y, BELT.area, BELT.damage, BELT.damage * 1.5, NEUTRAL, 'belt', BELT.warning, BELT.push)
  }
  /** Lightning picks one of a side's fliers. */
  private strike(side: Side) {
    const { battle } = this, { crowd } = battle
    let pick = -1, seen = 0
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === side && IS_AIR[crowd.type[i]] && this.random() * ++seen < 1) pick = i
    if (pick < 0) return
    const x = crowd.x[pick], y = crowd.y[pick]
    battle.shots.blast(BOLT.weapon, -4, NEUTRAL, FRONT, -1, x, y, crowd.z[pick], BOLT.splash, BOLT.damage, 0, 6, 0, -1)
    battle.note('omen', x, y, side, BOLT.splash, 0, 'bolt')
  }
  private supply() {
    if (this.pods.length >= POD.most) return
    const [x, y] = this.spot(.62, .04), prizes = ['gold', 'troops', 'pulse'] as const
    this.pods.push({ id: this.count, x, y, at: this.battle.time + 2.2, prize: prizes[this.count++ % 3], by: -1, progress: 0 })
    this.battle.note('omen', x, y, NEUTRAL, 1.2, 2.2, 'cargo')
  }
  /** Whoever clearly has more troops around a capsule opens it. */
  private claim() {
    const { battle } = this, { crowd, time } = battle
    for (const pod of [...this.pods]) {
      if (time < pod.at) continue
      const near = [0, 0]
      for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] < 2 && crowd.duty[i] === FRONT && Math.abs(crowd.x[i] - pod.x) < OPENING && Math.hypot(crowd.x[i] - pod.x, crowd.y[i] - pod.y) < OPENING) near[crowd.side[i]] += crowd.strength(i)
      const side = near[0] > near[1] * 1.5 + 2 ? 0 : near[1] > near[0] * 1.5 + 2 ? 1 : -1
      if (side < 0) { pod.progress = Math.max(0, pod.progress - .02); if (!pod.progress) pod.by = -1; continue }
      if (pod.by !== side) { pod.by = side as Side; pod.progress = 0 }
      pod.progress += .2 / POD.seconds
      if (pod.progress >= 1) this.open(pod, side as Side)
    }
  }
  private open(pod: Pod, side: Side) {
    const { battle } = this, minutes = battle.time / 60
    this.pods = this.pods.filter(o => o !== pod)
    let n = 0
    if (pod.prize === 'gold') { n = Math.round(80 + 32 * minutes); battle.earn(side, n) }
    else if (pod.prize === 'troops') n = battle.deploy(side, HIRED.squads[Math.min(3, Math.floor(minutes / 1.6))], pod.x, pod.y, 3, 'capsule')
    else { battle.sides[side].pulseUntil = battle.time + PULSE.seconds; battle.sides[side].pulseBy = PULSE.haste }
    battle.note('crate', pod.x, pod.y, side, n, 0, pod.prize, pod.id)
    battle.witness?.opened(side, pod.prize)
  }
}
