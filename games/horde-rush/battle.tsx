import { useEffect, useState, type ReactNode } from 'react'
import type { Locale } from '../../src/shared/types'
import HordeRush from '../../src/web/minigames/horde-rush/HordeRush'
import { Battle, DT } from '../../src/web/minigames/horde-rush/engine'
import { Autopilot } from '../../src/web/minigames/horde-rush/autopilot'
import type { Grade } from '../../src/web/minigames/horde-rush/grades'
import type { LevelDef } from '../../src/web/minigames/horde-rush/levels'
import { Stars } from '../../src/web/minigames/horde-rush/stars'
import { siteFor, type Lesson } from '../../src/web/minigames/horde-rush/lessons'
import { planOf, TOWERS } from '../../src/web/minigames/horde-rush/tech'
import { readAchievements, Tracker } from './achievements'
import { upcomingTactics, type EndlessOptions } from './campaign'
import { observeBosses } from './bossRecords'
import { recordReport } from './reports'
import { Scouting } from './scouting'
import { clock } from '../../src/web/minigames/horde-rush/panels'
import { capture, deleteSave, readSave, restore, writeSave, type Controls, type Slot, type StoredGame } from './snapshot'
import './battle.css'

export { deleteSave, listSaves, type SaveInfo, type Slot } from './snapshot'

export interface Result {
  won: boolean
  stars: number
  grade: Grade
  wave: number
  cleared: number
  slain: number
  goldUsed: boolean
  autoUsed: boolean
}

export interface BattleProps {
  locale: Locale
  def: LevelDef
  slot: Slot
  resume: boolean
  options?: EndlessOptions
  banner?: ReactNode
  music: boolean
  onExit(): void
  onFinish(result: Result): void
  onMusic(): void
  onPause?(paused: boolean): void
  onBoss?(present: boolean): void
}
export type Adventure = BattleProps & { run: Session; guide: ReactNode; report: ReactNode; retry(): void }

const firstLesson: Lesson = {
  aim: { zh: '守住双桥镇', en: 'Hold Twin Bridges' },
  steps: [
    { say: { zh: '选箭塔，放在路边的金色标记上。绿色表示敌人能从旁边经过。', en: 'Choose the arrow tower and place it at the gold marker. Green leaves the road open.' },
      point: 'arrow', pin: b => siteFor(b, 'arrow'), look: 'pin', roads: true, hold: true, until: b => b.gold < planOf('arrow').cost || b.buildings.some(o => o.tower) },
    { say: { zh: '选兵营，在路旁空地建一座。士兵会自动出发，迎击敌军。', en: 'Build barracks beside the road. Your troops march out to meet the horde.' },
      point: 'barracks', pin: b => siteFor(b, 'barracks', .76), look: 'pin', hold: true, until: b => b.gold < planOf('barracks').cost || b.buildings.some(o => o.camp) },
    { say: { zh: '点空地或按 WASD 移动英雄。英雄会自动攻击附近的敌人。', en: 'Tap open ground or use WASD to move your hero. The hero attacks nearby enemies automatically.' },
      look: 'hero', hold: true, until: (_, seen) => seen.walked > 1 },
    { say: { zh: '守住魔法核心！敌军马上就到。想看他们的来路，点左侧的路线按钮或按 R。', en: 'Protect the core! They are on their way. Use the road button or R to see the paths they take.' },
      roads: true, until: b => b.wave > 0 },
    { say: { zh: '敌人挤成一团时，点右侧的「集火」，再点他们：够得着的塔全都转过去打。用过要歇一会儿。', en: 'When they bunch up, call Focus fire on the right and tap them. Every tower in reach turns on that spot. The command then needs a rest.' },
      point: 'order-focus', until: b => b.tally.commands > 0 || b.wave > 2 },
    { say: { zh: '点兵营可以换打法。选「守塔」，士兵会等在塔后面，敌人过了塔才动手，比迎头冲锋少死很多人。', en: 'Tap your barracks to change its tactics. On Hold, soldiers wait behind a tower until the horde has come past it, and far fewer of them fall than in a head-on charge.' },
      point: 'stance-hold', pin: b => b.buildings.find(o => o.camp) ?? null, until: b => b.buildings.some(o => o.camp && b.stanceOf(o) === 'hold') || b.wave > 3 },
    { say: { zh: '守得稳，就点上方的号角或按空格，提前引来下一波。全歼这一波能领悬赏。号角吹一次要重新蓄气，敌人倒得越多，蓄得越快。', en: 'When all is calm, sound the horn at the top or press Space. The next wave comes at once and carries a bounty, paid when all of it is down. The horn then draws breath as the horde falls.' },
      point: 'call' },
    { say: { zh: '点选建筑还能升级。金币别攒着，守住小镇！', en: 'Select a building to upgrade it. Do not hoard your gold, and hold the town!' } },
  ],
}

/** A stable session keeps the engine independent of menu changes and React renders. */
class Session {
  readonly battle: Battle
  readonly pilot: Autopilot
  readonly tracker: Tracker
  readonly lesson: Lesson | null
  readonly controls?: Controls
  readonly book = readAchievements()
  report?: ReturnType<typeof recordReport>
  private settled = false

  constructor(readonly slot: Slot, def: LevelDef, readonly options?: EndlessOptions, stored?: StoredGame) {
    if (stored) {
      const { controls, info } = stored
      if (info.slot !== slot || info.level !== def.id || (info.grade ?? 0) !== (def.grade ?? 0) || info.endless?.seed !== options?.seed ||
        info.endless?.difficulty !== options?.difficulty || !stored.tracker?.id || !controls ||
        ![1, 2, 3].includes(controls.speed) || !Number.isSafeInteger(controls.tutorial) ||
        ![controls.camera.x, controls.camera.z, controls.camera.dist].every(Number.isFinite)) throw new Error('Invalid battle data')
      const restored = restore(def, stored.snapshot)
      this.battle = restored.battle
      this.pilot = restored.pilot
      this.controls = stored.controls
    } else {
      this.battle = new Battle(def)
      this.pilot = new Autopilot(this.battle)
    }
    this.lesson = slot === 'story' && def.id === 1 ? firstLesson : null
    this.tracker = new Tracker(this.battle, { slot, options }, stored?.tracker)
    if (stored) observeBosses(this.book, this.battle)
  }

  tactics(wave: number) { return upcomingTactics(this.battle.level, wave) }

  step() {
    const { battle: b, pilot, tracker } = this
    // Buying, moving, issuing work, and telling the troops what to do are the pilot's actual command paths. The last one shows as a new revision.
    // A selected mode, an open panel or a failed order alone never costs a manual record.
    const gold = b.gold, route = b.hero.route, orders = b.hero.work.length, { revision } = b
    pilot.step(DT)
    if (!tracker.autoUsed && (b.gold !== gold || b.hero.route !== route || b.hero.work.length !== orders || b.revision !== revision)) tracker.markAuto()
    const entering = b.queue.some(g => g.chief && g.due <= b.clock + DT), wave = b.wave
    b.step()
    if (entering || b.wave !== wave) observeBosses(this.book, b)
    tracker.step()
  }

  async save(controls: Controls) {
    const { battle: b, pilot, slot, tracker } = this
    if (this.settled || b.phase === 'lost' || b.phase === 'won') return
    tracker.commit()
    const info = { slot, level: b.level.id, grade: b.level.grade, title: b.level.title, at: Date.now(), seconds: b.clock, wave: b.wave,
      cleared: b.cleared, core: b.core.hp, coreMax: b.core.max,
      endless: this.options ? { ...this.options, rules: this.options.rules ?? 3 } : undefined }
    await writeSave({ info, controls, snapshot: capture(b, pilot), tracker: structuredClone(tracker.pack()) })
  }

  async close(finished: boolean) {
    if (this.settled) return
    this.settled = true
    if (finished) {
      this.tracker.finish()
      this.report = recordReport(this.battle, this.tracker)
    }
    else this.tracker.commit()
    await deleteSave(this.slot)
  }
  result(): Result {
    const { battle: b, tracker } = this
    return { won: b.phase === 'won', stars: b.stars, grade: b.level.grade ?? 0, wave: b.wave, cleared: b.cleared, slain: b.tally.slain,
      goldUsed: tracker.goldUsed, autoUsed: tracker.autoUsed }
  }
}

function AfterAction({ run, lang }: { run: Session; lang: Locale }) {
  if (!run.report) return null
  const { previous, improved, current } = run.report
  const { battle, book, options } = run
  const zh = lang === 'zh', t = battle.tally
  const best = book.records[current.autoUsed ? 'auto' : 'manual'].best[options?.difficulty ?? 'normal']
  const record = options && !current.goldUsed && battle.cleared > best
  const kinds: Record<string, string> = {
    troops: zh ? '部队' : 'Troops', hero: zh ? '英雄' : 'Hero', mines: zh ? '地雷' : 'Mines', pits: zh ? '陷阱' : 'Pits',
    core: zh ? '核心' : 'Core', other: zh ? '其他' : 'Other',
    ...Object.fromEntries(TOWERS.map(k => [k, planOf(k).name[lang]])),
  }
  const top = Object.entries(t.sources).filter(([,n]) => n > 0).sort((a,b) => b[1] - a[1])
  return <div className="hr-results">
    <div className="hr-record">
      <strong>{improved || record ? zh ? '刷新最佳战报' : 'New personal best' : zh ? '本场战报' : 'Battle report'}</strong>
      <span>{zh ? '核心 ' : 'Core '}{current.corePercent}% · {zh ? '漏敌 ' : 'Leaks '}{t.leaked} · {zh ? '首领 ' : 'Bosses '}{t.major + t.mini}</span>
    </div>
    {previous && <p>{zh ? '此前最佳' : 'Previous best'} · <Stars n={previous.stars} grade={battle.level.grade} locale={lang}/> · {zh ? '核心 ' : 'Core '}{previous.corePercent}% · {clock(previous.seconds)} · {previous.autoUsed ? zh ? '托管' : 'Assisted' : zh ? '手动' : 'Manual'}</p>}
    {options && <p>#{options.seed} · {zh ? '此前同难度最佳' : 'Previous difficulty best'} · {best} {zh ? '波' : 'waves'} · {current.autoUsed ? zh ? '托管' : 'Assisted' : zh ? '手动' : 'Manual'}</p>}
    <details>
      <summary>{zh ? '击杀来源与布防' : 'Kills and deployment'}{top.length > 0 && ' · ' + kinds[top[0][0]] + ' ' + top[0][1]}</summary>
      {top.map(([id, n]) => <div key={id} className="hr-damage"><span>{kinds[id] ?? kinds.other}</span><i><b style={{ width: n / Math.max(1, t.slain) * 100 + '%' }}/></i><b>{n}</b></div>)}
      <p>{zh ? '建造 ' : 'Built '}{t.built} · {zh ? '被毁 ' : 'Lost '}{t.razed} · {zh ? '研究 ' : 'Research '}{t.research} · {zh ? '提前叫兵 ' : 'Early calls '}{t.early}</p>
      {!options && <small>{zh ? '最佳战报依次比较星级、核心耐久、手动指挥、用时和击杀。领取隐藏金币后不刷新。' : 'Ranked by stars, core health, manual play, faster time, then kills. Hidden gold excludes the run.'}</small>}
    </details>
  </div>
}

export function StandaloneBattle(props: BattleProps) {
  const [run, setRun] = useState<Session>()
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState(false)
  const zh = props.locale === 'zh'
  // One immutable deployment. The parent can change audio, badges or language at any time.
  const [start] = useState(props)
  useEffect(() => {
    let left = false
    async function load() {
      const resume = start.resume && !attempt
      const data = resume ? await readSave(start.slot) : undefined
      if (resume && !data) throw new Error('Missing save')
      if (!left) setRun(new Session(start.slot, start.def, start.options, data))
    }
    void load().catch(() => { if (!left) setError(true) })
    return () => { left = true }
  }, [start, attempt])
  if (!run) return <section className="hr-entry" role="status">
    {error ? <><p>{zh ? '战场无法恢复。原存档已保留。' : 'Cannot restore this battle. The original save was kept.'}</p>
      <button onClick={props.onExit}>{zh ? '返回' : 'Back'}</button></> : zh ? '正在集结守军…' : 'Mustering the guard…'}
  </section>
  const retry = () => { setRun(undefined); setAttempt(i => i + 1) }
  const guide = <Scouting lang={props.locale} def={run.battle.level} battle={run.battle}/>
  const report = <AfterAction run={run} lang={props.locale}/>
  return <HordeRush key={attempt} locale={props.locale} adventure={{ ...props, run, retry, guide, report }} />
}
