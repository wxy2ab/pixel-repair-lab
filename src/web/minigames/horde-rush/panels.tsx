// What stands around the battlefield: the buttons to build with, the panel of whatever is selected, and the numbers on top.
import { useEffect, useReducer, useState, type CSSProperties, type ReactNode } from 'react'
import type { Locale } from '../../../shared/types'
import { ACES, ACE_PLANS } from './aces'
import { AUTO_MODES, type AutoMode } from './autopilot'
import type { Battle, Building, Phase, WallPiece } from './engine'
import { Glyph, type GlyphName } from './icons'
import { faceAt, lookOf, onShot, shotOf } from './portraits'
import {
  CAMPS, HALLS, LABS, LIMITS, MAX_LEVEL, MINES, MINE_PLANS, RESEARCH_BY_ID, SKILL_RANKS, TOWERS, WALLS, WALL_PLANS, CAMP_PLANS, TOWER_PLANS, campStats, heroKit, isCamp, isHall, isLab, isTower, labNeed, planOf, researchCost, researchTime,
  skillCost, studyPace, topLevel, towerStats, type BuildKind, type CampKind, type Mine, type Research, type TowerKind, type Wall,
} from './tech'
import { COMMANDS, COMMAND_PLANS, STANCES, STANCE_PLANS, commandLast, type Command, type Stance } from './tactics'
import { AUTO, CALLED, FEATS, SAY, TEXT, campFacts, reaches, tentFacts, towerFacts, type Fact } from './text'
import type { AceKind, Text } from './types'
import { UNITS } from './units'

export type Say = (t: Text) => string
export type Tool = { do: 'build'; kind: BuildKind } | { do: 'wall'; wall: Wall } | { do: 'mine'; mine: Mine } | { do: 'order'; command: Command } | { do: 'flag'; id: number } | { do: 'feat'; kind: AceKind }
export const sameTool = (a: Tool | null, b: Tool | null) => JSON.stringify(a) === JSON.stringify(b)

export interface Ui {
  phase: Phase
  gold: number
  core: number
  coreMax: number
  wave: number
  nextIn: number
  bonus: number
  clock: number
  foes: number
  allies: number
  slain: number
  hero: { hp: number; max: number; away: number; busy: number; /** Which of its looks the hero wears. */ kit: number }
  walls: number
  mines: number
  /** Breath in the war horn, from 0 to 1, and gold on the heads of waves that were called early. */
  horn: number
  owed: number
  cracks: number
  /** Metres between the core and whoever is nearest to it. */
  closest: number
  /** The commands known here: how far each has recovered, seconds until it has, and seconds it still goes on. */
  orders: { k: Command; ready: number; wait: number; live: number }[]
  /** The specialists that have been called: seconds until the next one is trained, how far each has recovered, seconds until it has, and how much of the skill is left. */
  aces: { k: AceKind; hp: number; away: number; ready: number; wait: number; live: number; manual: boolean; busy: boolean }[]
  mouths: number
  fed: number
  raids: { gate: number; left: number; place: Text }[]
}
/** What a way in is called. */
export const placeOf = (b: Battle, entry: number) => SAY.entry(entry, b.map.gates.length, b.door(entry).x < b.map.w / 2)
/** Seconds a command still has an effect in the field. */
function going(b: Battle, k: Command) {
  if (k === 'focus') return b.focus?.left ?? 0
  if (k === 'drums') return Math.max(0, b.drums)
  let left = 0
  for (const q of b.squads.list) if (q.levy && q.count) left = Math.max(left, q.levy)
  return left
}
/** How much of a specialist's skill is left, from 1 down to 0. */
function lasting(b: Battle, k: AceKind) { const left = k === 'tambour' ? b.morale : k === 'sergeant' ? b.drill : k === 'engineer' ? b.golden : 0; return left > 0 ? Math.min(1, left / b.aceStats(k).last) : 0 }
export function look(b: Battle): Ui {
  const { count } = b.crowd, h = b.hero
  return {
    phase: b.phase, gold: Math.floor(b.gold), core: Math.ceil(b.core.hp), coreMax: Math.round(b.core.max), wave: b.wave, nextIn: b.nextIn, bonus: b.callBonus(), clock: b.clock,
    foes: count[0] + count[2], allies: count[1] + count[3] - (h.i >= 0 ? 1 : 0) - b.aces.filter(a => a.i >= 0).length + b.buildings.reduce((n, o) => n + o.stock + o.out, 0), slain: b.tally.slain,
    hero: { hp: h.i >= 0 ? b.crowd.hp[h.i] : 0, max: h.max, away: h.away, busy: h.work.length, kit: heroKit(b.studies) }, walls: b.walls.length, mines: b.mines.length,
    horn: b.horn, owed: b.purses.reduce((n, p) => n + p.gold, 0), cracks: b.core.cracks, closest: b.closest, orders: COMMANDS.filter(k => b.can(k)).map(k => ({ k, ready: b.readiness(k), wait: b.wait[k], live: going(b, k) })),
    aces: b.aces.filter(a => a.hired).map(a => ({ k: a.kind, hp: a.i >= 0 ? b.crowd.hp[a.i] / b.crowd.maxHp[a.i] : 0, away: a.i >= 0 ? 0 : Math.max(0, a.away), ready: a.i < 0 ? 0 : 1 - a.wait / b.aceStats(a.kind).wait, wait: a.wait, live: lasting(b, a.kind), manual: a.manual, busy: !!a.job })),
    mouths: b.mouths, fed: b.fed, raids: b.raids.map(r => ({ ...r, place: placeOf(b, r.gate) })),
  }
}

/** A small picture. That of a single level is taken when it is first needed; until then the plain one stands in. */
export function Face({ name, className = '' }: { name: string; className?: string }) {
  const [, again] = useReducer((n: number) => n + 1, 0), here = faceAt(name), shot = here ? undefined : shotOf(name), at = here ?? faceAt(name.split(':')[0]), wait = !here && !shot
  useEffect(() => (wait ? onShot(again) : undefined), [wait])
  return <i className={'hr-face ' + className} data-look={name} style={shot ? { backgroundImage: `url("${shot}")`, backgroundSize: '100% 100%' } : at ? { backgroundPosition: `${at.x}% ${at.y}%` } : undefined} aria-hidden="true" />
}
/** A building as it stands now, or as it would with one more level or in a calling. */
const bodyOf = (o: Building, level = o.level, spec = o.spec) => lookOf(o.kind, Math.min(4, level), spec)
/** What fits under a picture: the tab already says that it is a tower, a camp or a wall. */
const brief = (t: Text): Text => ({ zh: t.zh.length > 5 ? t.zh.replace(/^魔法/, '') : t.zh, en: t.en.split(' ')[0].replace(/'$/, '') })
const tinted = (c: string) => ({ '--tint': c }) as CSSProperties
const Cost = ({ gold, poor }: { gold: number; poor?: boolean }) => <b className="hr-cost" data-poor={poor || undefined}><Glyph name="coin" size={14} />{gold}</b>

// ---- building ----------------------------------------------------------------------------------------------------------

export const TABS = ['towers', 'camps', 'sky', 'labs', 'hero'] as const
export type Tab = (typeof TABS)[number]
const TAB_ICONS: { [tab in Tab]: GlyphName } = { towers: 'tower', camps: 'camp', sky: 'wing', labs: 'lab', hero: 'hero' }
export interface Ware { id: string; name: Text; about: Text; cost: number; tint: string; open: boolean; tool: Tool; left?: number }
/** What a tab has on offer. Things that can still be studied are shown with a lock, the rest of a level's gaps not at all. */
export function wares(b: Battle, tab: Tab): Ware[] {
  const topics = b.studiesFor('university')
  const house = (kind: BuildKind): Ware[] => {
    const p = planOf(kind), open = b.has(kind)
    return open || topics.some(r => r.unlocks === kind) ? [{ id: kind, name: p.name, about: p.about, cost: p.cost, tint: p.tint, open, tool: { do: 'build', kind } }] : []
  }
  const sky = (k: CampKind) => !!UNITS[CAMP_PLANS[k].base(1).unit].air
  switch (tab) {
    case 'towers': return TOWERS.flatMap(house)
    case 'camps': return [...CAMPS.filter(k => !sky(k)), ...HALLS].flatMap(house)
    case 'sky': return CAMPS.filter(sky).flatMap(house)
    case 'labs': return LABS.flatMap(house)
    default: return [
      ...WALLS.flatMap((wall): Ware[] => (b.hasWall(wall) || topics.some(r => r.wall === wall) ? [{ ...WALL_PLANS[wall], id: 'wall-' + wall, open: b.hasWall(wall), tool: { do: 'wall', wall }, left: b.wallLimit - b.walls.length }] : [])),
      ...MINES.flatMap((mine): Ware[] => (b.hasMine(mine) || topics.some(r => r.mine === mine) ? [{ ...MINE_PLANS[mine], id: 'mine-' + mine, open: b.hasMine(mine), tool: { do: 'mine', mine }, left: b.mineLimit - b.mines.length }] : [])),
    ]
  }
}

/** The shop. Folded away it is a single button, which is also the one that folds it. */
export function Dock({ battle, ui, tab, tool, point, folded, L, onTab, onTool, onHint, onFold }: {
  battle: Battle; ui: Ui; tab: Tab; tool: Tool | null; /** The button the lesson is talking about. */ point?: string; folded: boolean; L: Say
  onTab(t: Tab): void; onTool(w: Ware): void; onHint(w: Ware | null): void; onFold(): void
}) {
  const shown = TABS.map(t => ({ t, list: wares(battle, t) })).filter(s => s.list.length), now = shown.find(s => s.t === tab) ?? shown[0]
  if (!now) return null
  return <nav className="hr-dock" aria-label={L(TEXT.build)}>
    <div className="hr-rail">{!folded && shown.length > 1 && <div className="hr-tabs" role="tablist">{shown.map(({ t, list }) => <button key={t} type="button" role="tab" data-tab={t} aria-selected={t === now.t}
      data-point={(t !== now.t && !!point && list.some(w => w.id === point)) || undefined} onClick={() => onTab(t)}>
      <Glyph name={TAB_ICONS[t]} size={18} /><span>{L(TEXT.tabs[t])}</span></button>)}</div>}
      <button type="button" className="hr-fold" data-act="fold" aria-expanded={!folded} aria-controls="hr-wares" aria-label={L(folded ? TEXT.unfold : TEXT.fold)} title={L(folded ? TEXT.unfold : TEXT.fold) + ' (B)'}
        data-point={(folded && !tool && shown.some(s => s.list.some(w => w.id === point))) || undefined} onClick={onFold}>
        {folded && <><Glyph name="hammer" size={18} /><span>{L(TEXT.build)}</span></>}<Glyph name="chevron" size={18} /></button></div>
    {!folded && <div className="hr-wares" id="hr-wares">{(now.t === 'camps' || now.t === 'sky') && <span className="hr-food" data-short={ui.mouths > ui.fed || undefined} role="img" aria-label={L(SAY.food(ui.mouths, ui.fed))} title={L(ui.mouths > ui.fed ? SAY.hungry(ui.fed, Math.round((1 - ui.fed / ui.mouths) * 100)) : SAY.food(ui.mouths, ui.fed))}>
      <Glyph name="food" size={20} /><b>{ui.mouths}<small>/{ui.fed}</small></b><small>{L(TEXT.food)}</small></span>}{now.list.map((w, i) => <button key={w.id} type="button" className="hr-ware" data-ware={w.id} style={tinted(w.tint)} data-locked={!w.open || undefined}
      data-poor={(w.open && ui.gold < w.cost) || undefined} data-point={(point === w.id && !tool) || undefined} aria-pressed={sameTool(tool, w.tool)}
      aria-label={`${L(w.name)} · ${w.open ? `${w.cost} ${L(TEXT.gold)}` : L(TEXT.locked)}`} onClick={() => onTool(w)}
      onPointerEnter={e => { if (e.pointerType === 'mouse') onHint(w) }} onPointerLeave={() => onHint(null)}>
      <Face name={w.id} /><span>{L(brief(w.name))}</span>
      {w.open ? <Cost gold={w.cost} poor={ui.gold < w.cost} /> : <b className="hr-cost"><Glyph name="lock" size={14} /></b>}
      {i < 9 && <kbd>{i + 1}</kbd>}
    </button>)}</div>}
  </nav>
}

// ---- what is selected --------------------------------------------------------------------------------------------------

function Panel({ face, icon, kind, tint, title, sub, L, onClose, children }: { face?: string; icon?: GlyphName; kind?: string; tint: string; title: string; sub: ReactNode; L: Say; onClose(): void; children: ReactNode }) {
  return <aside className="hr-panel" data-kind={kind} role="dialog" aria-label={title} style={tinted(tint)}>
    <header>{icon ? <i className="hr-face hr-emblem"><Glyph name={icon} size={34} /></i> : <Face name={face!} />}<div><strong>{title}</strong><small>{sub}</small></div>
      <button type="button" className="hr-round" onClick={onClose} aria-label={L(TEXT.close)}><Glyph name="close" size={16} /></button></header>
    {children}
  </aside>
}
const Pips = ({ on, of, next = 0 }: { on: number; of: number; /** Ranks that are paid for but not learnt yet. */ next?: number }) => <i className="hr-pips" aria-hidden="true">{Array.from({ length: of }, (_, i) => <i key={i} data-on={i < on || undefined} data-next={(i >= on && i < on + next) || undefined} />)}</i>
const Meter = ({ share, kind }: { share: number; kind?: string }) => <i className="hr-meter" data-kind={kind} aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }} /></i>

/** The numbers of a building, with what the next step would make of them. */
function Facts({ now, then, L }: { now: Fact[]; then?: Fact[]; L: Say }) {
  const rows = [...now, ...(then ?? []).filter(t => !now.some(n => n.name.zh === t.name.zh))]
  return <dl className="hr-facts">{rows.map(r => {
    const has = now.includes(r), next = then?.find(t => t.name.zh === r.name.zh), change = next && (!has || next.show !== r.show)
    return <div key={r.name.zh}><dt>{L(r.name)}</dt><dd>{has ? r.show : change ? '' : r.show}{change && <em data-worse={(has && next.value < r.value) || undefined}>{has ? ' → ' : '+ '}{next.show}</em>}</dd></div>
  })}</dl>
}
function factsOf(b: Battle, o: Building, level: number, spec: number, skills: readonly number[]): Fact[] {
  return isTower(o.kind) ? towerFacts(towerStats(o.kind, level, spec, skills, b.studies)) : isCamp(o.kind) ? campFacts(campStats(o.kind, level, spec, skills, b.studies)) : []
}

export interface Acts { upgrade(id: number, calling?: number): void; train(id: number, skill: number): void; sell(id: number): void; study(id: number, topic: string): void; callOff(id: number, place: number): void; raze(id: number): void; close(): void
  /** Standing orders for one camp or for all of them, and its flag: planted by hand, or taken back. */
  order(id: number, stance: Stance): void; orderAll(stance: Stance): void; flag(id: number, on: boolean): void
  /** Calls a specialist to the tent, and takes one by the hand or leaves them to themselves again. */
  hire(kind: AceKind): void; lead(kind: AceKind, manual: boolean): void }

export function BuildingPanel({ battle: b, ui, building: o, point, L, acts }: { battle: Battle; ui: Ui; building: Building; /** The button the lesson is talking about. */ point?: string; L: Say; acts: Acts }) {
  const [calling, setCalling] = useState(0), [skill, setSkill] = useState(-1), [sure, setSure] = useState(false)
  const plan = isTower(o.kind) ? TOWER_PLANS[o.kind as TowerKind] : isCamp(o.kind) ? CAMP_PLANS[o.kind as CampKind] : null, own = plan && o.spec ? plan.callings[o.spec - 1] : null
  const base = planOf(o.kind), price = b.upgradePrice(o), fork = o.level === MAX_LEVEL - 1 && !!plan, grown = o.level >= topLevel(o.kind)
  const now = factsOf(b, o, o.level, o.spec, o.skills)
  const then = !plan || o.raise > 0 ? undefined : own ? (skill >= 0 && o.skills[skill] < SKILL_RANKS ? factsOf(b, o, o.level, o.spec, o.skills.map((r, i) => (i === skill ? r + 1 : r))) : undefined)
    : fork ? (calling ? factsOf(b, o, 5, calling, [0, 0, 0, 0, 0]) : undefined) : factsOf(b, o, o.level + 1, 0, [])
  // Orders can be given while the camp is still going up, so that nobody has to come back for them.
  const refund = b.refund(o), standing = o.camp && !UNITS[o.camp.unit].air && <Standing b={b} o={o} point={point} L={L} acts={acts} />
  return <Panel face={bodyOf(o)} tint={base.tint} title={L(own?.name ?? base.name)} L={L} onClose={acts.close}
    sub={<><Pips on={o.level} of={topLevel(o.kind)} />{L(SAY.rank(o.level))}{o.tower && <> · {L(reaches(o.tower))}</>}</>}>
    {o.hp < o.max - .5 && <Meter share={o.hp / o.max} kind="health" />}
    <p>{L(own?.about ?? base.about)}</p>
    {o.raise > 0 ? <><p className="hr-quiet">{L(TEXT.raising)}</p>{standing}</> : <>
      {o.camp && <CampState b={b} o={o} L={L} />}
      {standing}
      {isLab(o.kind) && <LabState battle={b} lab={o} L={L} acts={acts} />}
      {isHall(o.kind) && <Court battle={b} ui={ui} L={L} acts={acts} />}
      {plan && <Facts now={now} then={then} L={L} />}
      {isHall(o.kind) && <Facts now={tentFacts(o.level)} then={grown ? undefined : tentFacts(o.level + 1)} L={L} />}
      {fork && plan && <div className="hr-callings" role="group" aria-label={L(TEXT.choose)}><h3>{L(TEXT.choose)}</h3>{plan.callings.map((c, i) => <button key={c.name.zh} type="button" aria-pressed={calling === i + 1} onClick={() => setCalling(i + 1)}>
        <Face name={bodyOf(o, 5, i + 1)} /><strong>{L(c.name)}</strong><small>{L(c.about)}</small></button>)}</div>}
      {!grown && <button type="button" className="hr-main" data-act="upgrade" disabled={fork && !calling} data-poor={ui.gold < price || undefined} onClick={() => { acts.upgrade(o.id, calling); setCalling(0) }}>
        {fork && !calling ? <Glyph name="up" size={18} /> : <span className="hr-soon"><Face name={bodyOf(o, o.level + 1, fork ? calling : 0)} />{o.camp && <Face name={lookOf(o.camp.unit, o.level + 1)} />}</span>}
        {fork && calling && plan ? L(plan.callings[calling - 1].name) : L(TEXT.upgrade)}<Cost gold={price} poor={ui.gold < price} /></button>}
      {own && <ul className="hr-skills">{own.skills.map((k, i) => {
        const r = o.skills[i], cost = r < SKILL_RANKS ? skillCost(o.kind, r + 1) : 0
        return <li key={k.name.zh} onPointerEnter={() => setSkill(i)} onFocus={() => setSkill(i)}><div><strong>{L(k.name)}<Pips on={r} of={SKILL_RANKS} /></strong><small>{L(k.about)}</small></div>
          {cost ? <button type="button" data-skill={i} aria-label={`${L(TEXT.train)} ${L(k.name)} · ${cost}`} data-poor={ui.gold < cost || undefined} onClick={() => { setSkill(i); acts.train(o.id, i) }}><Cost gold={cost} poor={ui.gold < cost} /></button>
            : <span className="hr-done"><Glyph name="check" size={16} /></span>}</li>
      })}</ul>}
      {isLab(o.kind) && <Topics battle={b} ui={ui} lab={o} L={L} acts={acts} />}
    </>}
    <button type="button" className="hr-sell" data-act="sell" data-sure={sure || undefined} onClick={() => { if (sure) acts.sell(o.id); else setSure(true) }} onBlur={() => setSure(false)}>
      <Glyph name="sell" size={16} />{L(sure ? TEXT.sure : TEXT.sell)}<b className="hr-cost">+{refund}</b></button>
  </Panel>
}

function CampState({ b, o, L }: { b: Battle; o: Building; L: Say }) {
  const s = o.camp!, unit = UNITS[s.unit], guard = b.squads.byId.get(o.guard)?.count ?? 0, inside = o.stock + o.out, full = o.ready >= 1
  return <div className="hr-camp"><Face name={lookOf(s.unit, o.level)} /><div>
    <strong>{L(unit.name)}</strong>
    <span>{L(TEXT.inside)} <b>{inside}</b> · {L(TEXT.parade)} <b>{guard}</b></span>
    <Meter share={o.ready} /><small>{full ? L(TEXT.full2) : `${L(TEXT.nextBatch)} ${Math.ceil((1 - o.ready) * s.interval)}${L(TEXT.seconds)}`}{unit.air ? ' · ' + L(TEXT.skyWait) : ''}</small>
  </div></div>
}
/** How the troops of a camp fight. An order they have not learnt yet says where to learn it. */
function Standing({ b, o, L, acts, point }: { b: Battle; o: Building; L: Say; acts: Acts; point?: string }) {
  const now = b.stanceOf(o), [shown, setShown] = useState<Stance | null>(null), plan = STANCE_PLANS[shown ?? now], locked = !!shown && !b.knows(shown), all = b.buildings.filter(x => x.camp && !UNITS[x.camp.unit].air)
  const placed = now !== 'charge', alike = all.every(x => b.stanceOf(x) === now)
  return <section className="hr-stances" style={tinted(plan.tint)}>
    <h3>{L(TEXT.stance)}</h3>
    <div role="radiogroup" aria-label={L(TEXT.stance)}>{STANCES.map(s => <button key={s} type="button" role="radio" data-stance={s} data-point={(point === 'stance-' + s && s !== now) || undefined} aria-checked={s === now} data-locked={!b.knows(s) || undefined} style={tinted(STANCE_PLANS[s].tint)}
      aria-label={`${L(STANCE_PLANS[s].name)}${b.knows(s) ? '' : ` · ${L(TEXT.lesson)}`}`} onPointerEnter={() => setShown(s)} onPointerLeave={() => setShown(null)}
      onClick={() => { if (b.knows(s)) { setShown(null); acts.order(o.id, s) } else setShown(s) }}>
      <Glyph name={s} size={24} /><span>{L(STANCE_PLANS[s].name)}</span>{!b.knows(s) && <Glyph name="lock" size={13} />}</button>)}</div>
    <p>{locked ? <b>{L(TEXT.lesson)}{L({ zh: '。', en: '. ' })}</b> : null}{L(plan.about)}</p>
    {(all.length > 1 && !alike || placed || o.flag) && <div className="hr-row">
      {all.length > 1 && !alike && <button type="button" data-act="all-camps" onClick={() => acts.orderAll(now)}>{L(TEXT.toAll)}</button>}
      {(placed || o.flag) && <button type="button" data-act={o.flag ? 'unflag' : 'flag'} onClick={() => acts.flag(o.id, !o.flag)}><Glyph name="pennant" size={16} />{L(o.flag ? TEXT.unflag : TEXT.flag)}</button>}
    </div>}
    {b.mouths > b.fed && <p className="hr-short"><Glyph name="food" size={16} />{L(SAY.hungry(b.fed, Math.round((1 - b.rations) * 100)))}</p>}
  </section>
}
/** Whether a specialist acts alone or is led by the player. */
function Lead({ kind, manual, L, onLead }: { kind: AceKind; manual: boolean; L: Say; onLead(kind: AceKind, manual: boolean): void }) {
  return <div className="hr-lead2" role="radiogroup" aria-label={L(UNITS[kind].name)}>{[false, true].map(m => <button key={String(m)} type="button" role="radio" data-lead={m ? 'hand' : 'auto'} aria-checked={m === manual} onClick={() => onLead(kind, m)}>
    <Glyph name={m ? 'hand' : 'robot'} size={15} />{L(m ? TEXT.lead1 : TEXT.free1)}</button>)}</div>
}
/** The four who live in the command tent: who can still be called, who is on the way, and who leads those in the field. */
function Court({ battle: b, ui, L, acts }: { battle: Battle; ui: Ui; L: Say; acts: Acts }) {
  return <section className="hr-court"><p className="hr-quiet">{L(TEXT.court)}</p><ul className="hr-skills">{ACES.map(k => {
    const a = b.ace(k), p = ACE_PLANS[k], { train } = b.aceStats(k), { name } = UNITS[k]
    return <li key={k} data-ace={k} style={tinted(p.tint)}><Face name={k} />
      <div><strong>{L(name)}<em>{L(p.skill)}</em></strong><small>{L(p.about)}</small>
        {a.hired && a.i < 0 && <Meter share={1 - a.away / train} />}
        {a.hired && a.i >= 0 && <Lead kind={k} manual={a.manual} L={L} onLead={acts.lead} />}</div>
      {!a.hired ? <button type="button" data-hire={k} aria-label={`${L(TEXT.hire)} ${L(name)} · ${p.cost}`} data-poor={ui.gold < p.cost || undefined} onClick={() => acts.hire(k)}><Cost gold={p.cost} poor={ui.gold < p.cost} /><small>{L(TEXT.hire)}</small></button>
        : a.i < 0 ? <span className="hr-need"><Glyph name="clock" size={14} />{Math.ceil(a.away)}{L(TEXT.seconds)}</span> : <span className="hr-done"><Glyph name="check" size={16} /></span>}
    </li>
  })}</ul></section>
}
/** What a lab is busy with, and what waits its turn. A tap on something in the line calls it off. */
function LabState({ battle: b, lab, L, acts }: { battle: Battle; lab: Building; L: Say; acts: Acts }) {
  const { study, next } = lab
  if (!study) return <p className="hr-quiet">{L(TEXT.faster)}</p>
  const pace = studyPace(lab.level), line = [study.id, ...next].map((id, k, all) => ({ r: RESEARCH_BY_ID.get(id)!, rank: (b.studies[id] ?? 0) + all.slice(0, k + 1).filter(o => o === id).length }))
  const name = ({ r, rank }: (typeof line)[number]) => L(r.name) + (r.max > 1 ? ` ${rank}` : ''), left = study.left + line.slice(1).reduce((s, { r, rank }) => s + researchTime(r, rank), 0)
  return <div className="hr-running">
    <div><span>{L(TEXT.studying)}<strong>{name(line[0])}</strong><b>{Math.ceil(study.left / pace)}{L(TEXT.seconds)}</b></span>
      <button type="button" className="hr-off" data-act="call-off" onClick={() => acts.callOff(lab.id, -1)} aria-label={`${L(TEXT.callOff)} ${name(line[0])}`} title={L(TEXT.callOff)}><Glyph name="close" size={12} /></button></div>
    <Meter share={1 - study.left / study.total} kind="study" />
    {next.length > 0 && <><small>{L(SAY.line(next.length, LIMITS.studies, Math.ceil(left / pace)))}</small>
      <ol className="hr-line">{line.slice(1).map((o, k) => <li key={k}><button type="button" data-wait={o.r.id} onClick={() => acts.callOff(lab.id, k)} aria-label={`${L(TEXT.callOff)} ${name(o)}`} title={L(TEXT.callOff)}>{name(o)}<Glyph name="close" size={11} /></button></li>)}</ol></>}
  </div>
}
function Topics({ battle: b, ui, lab, L, acts }: { battle: Battle; ui: Ui; lab: Building; L: Say; acts: Acts }) {
  const groups = new Map<string, { name: Text; list: Research[] }>()
  for (const r of b.studiesFor(lab.kind as 'workshop' | 'university')) { const g = groups.get(r.group.zh); if (g) g.list.push(r); else groups.set(r.group.zh, { name: r.group, list: [r] }) }
  return <div className="hr-topics">{[...groups.values()].map(g => <section key={g.name.zh}><h3>{L(g.name)}</h3>{g.list.some(r => r.id.startsWith('tac-')) && <p className="hr-quiet">{L(TEXT.drill)}</p>}<ul className="hr-skills">{g.list.map(r => {
    const known = b.studies[r.id] ?? 0, paid = b.pending(r.id), rank = known + paid + 1, bar = b.studyBar(lab, r), cost = researchCost(r, rank), here = lab.study?.id === r.id || lab.next.includes(r.id), waits = !!lab.study
    return <li key={r.id} data-topic={r.id} data-here={here || undefined}>{r.unlocks ? <Face name={r.unlocks} /> : r.wall ? <Face name={'wall-' + r.wall} /> : r.mine ? <Face name={'mine-' + r.mine} /> : null}
      <div><strong>{L(r.name)}{r.max > 1 && <Pips on={known} next={paid} of={r.max} />}</strong>{known < r.max && <small>{r.teaches && !b.knows(r.teaches) && L(SAY.teaches(L(STANCE_PLANS[r.teaches].name)))}{L(r.about)}</small>}</div>
      {known >= r.max ? <span className="hr-done" title={L(TEXT.known)}><Glyph name="check" size={16} /></span>
        : bar === 'done' ? <span className="hr-need"><Glyph name="clock" size={14} />{L(TEXT.lined)}</span>
          : bar === 'level' ? <span className="hr-need"><Glyph name="lock" size={14} />{L(SAY.rank(labNeed(r, rank)))}</span>
            : bar === 'elsewhere' ? <span className="hr-need">{L(TEXT.elsewhere)}</span>
              : <button type="button" disabled={bar === 'full'} data-poor={ui.gold < cost || undefined} aria-label={`${L(waits ? TEXT.lineUp : TEXT.study)} ${L(r.name)} · ${cost}`} onClick={() => acts.study(lab.id, r.id)}>
                <Cost gold={cost} poor={ui.gold < cost} /><small>{bar === 'full' ? L(TEXT.lineFull) : waits ? `+ ${L(TEXT.lineUp)}` : `${Math.round(researchTime(r, rank) / studyPace(lab.level))}${L(TEXT.seconds)}`}</small></button>}
    </li>
  })}</ul></section>)}</div>
}

export function WallPanel({ battle: b, wall: w, L, acts }: { battle: Battle; wall: WallPiece; L: Say; acts: Acts }) {
  const plan = WALL_PLANS[WALLS[w.grade]]
  return <Panel face={'wall-' + WALLS[w.grade]} tint={plan.tint} title={L(plan.name)} sub={`${L(TEXT.health)} ${Math.ceil(w.hp)} / ${Math.round(w.max)}`} L={L} onClose={acts.close}>
    <Meter share={w.hp / w.max} kind="health" />
    <p>{L(plan.about)}{L({ zh: '', en: ' ' })}{L(TEXT.wallSoon)}</p>
    <button type="button" className="hr-sell" onClick={() => acts.raze(w.id)}><Glyph name="sell" size={16} />{L(TEXT.raze)}<b className="hr-cost">+{Math.round(b.wallPrice(w.grade) * .5 * w.hp / w.max)}</b></button>
  </Panel>
}

// ---- the stand-in ------------------------------------------------------------------------------------------------------

/** Shows what the stand-in is in charge of and opens the choice. */
export function AutoButton({ mode, open, L, onClick }: { mode: AutoMode; open: boolean; L: Say; onClick(): void }) {
  return <button type="button" className="hr-round hr-auto" data-act="auto" data-mode={mode} aria-expanded={open} aria-label={`${L(TEXT.auto)} · ${L(AUTO[mode].name)}`} title={`${L(TEXT.auto)} · ${L(AUTO[mode].name)} (T)`} onClick={onClick}>
    <Glyph name="robot" size={18} /><span>{L(AUTO[mode].short)}</span></button>
}
export function AutoPanel({ mode, L, onMode, onClose }: { mode: AutoMode; L: Say; onMode(m: AutoMode): void; onClose(): void }) {
  return <Panel icon="robot" kind="auto" tint="#7cf0c8" title={L(TEXT.auto)} sub={L(TEXT.autoAbout)} L={L} onClose={onClose}>
    <div className="hr-callings" role="group" aria-label={L(TEXT.auto)}>{AUTO_MODES.map((m, i) => <button key={m} type="button" data-auto={m} aria-pressed={m === mode} onClick={() => onMode(m)}>
      <strong>{L(AUTO[m].name)}<kbd>{i + 1}</kbd></strong><small>{L(AUTO[m].about)}</small></button>)}</div>
  </Panel>
}

// ---- commands ----------------------------------------------------------------------------------------------------------

export const ORDER_KEYS: Record<Command, string> = { focus: 'z', drums: 'c', militia: 'v' }
/** What the player calls out in the thick of it. A button fills up again while the command rests and burns down while it lasts. */
export function Orders({ battle: b, ui, tool, point, L, onOrder, onHint }: { battle: Battle; ui: Ui; tool: Tool | null; point?: string; L: Say; onOrder(k: Command): void; onHint(k: Command | null): void }) {
  return <div className="hr-orders" role="group" aria-label={L(TEXT.orders)}>{ui.orders.map(({ k, ready, wait, live }) => {
    const plan = COMMAND_PLANS[k], full = ready >= 1
    return <button key={k} type="button" className="hr-order" data-cmd={k} data-ready={full || undefined} data-live={live > 0 || undefined} aria-pressed={tool?.do === 'order' && tool.command === k} data-point={(point === 'order-' + k && !tool) || undefined}
      style={{ ...tinted(plan.tint), '--ready': ready, '--live': Math.min(1, live / commandLast(k, b.studies)) } as CSSProperties} aria-label={`${L(plan.name)}${full ? '' : ` · ${Math.ceil(wait)}${L(TEXT.seconds)}`}`} aria-keyshortcuts={ORDER_KEYS[k].toUpperCase()}
      onClick={() => onOrder(k)} onPointerEnter={e => { if (e.pointerType === 'mouse') onHint(k) }} onPointerLeave={() => onHint(null)}>
      <Glyph name={k} size={27} />{full ? <span>{L(CALLED[k])}</span> : <b>{Math.ceil(wait)}</b>}<kbd>{ORDER_KEYS[k].toUpperCase()}</kbd></button>
  })}</div>
}
// ---- the specialists ---------------------------------------------------------------------------------------------------

export const ACE_KEYS: Record<AceKind, string> = { sapper: 'j', tambour: 'k', sergeant: 'l', engineer: 'n' }
export const ACE_SIGNS: Record<AceKind, GlyphName> = { sapper: 'spade', tambour: 'rally', sergeant: 'whistle', engineer: 'gear' }
/** Their portraits. A tap picks one, another uses the skill; the ring fills up while they rest. */
export function Aces({ battle: b, ui, picked, tool, L, onAce, onHint }: { battle: Battle; ui: Ui; picked?: AceKind; tool: Tool | null; L: Say; onAce(k: AceKind): void; onHint(k: AceKind | null): void }) {
  const level = b.tent?.level ?? 1
  return <div className="hr-aces" role="group" aria-label={L(TEXT.aces)}>{ui.aces.map(({ k, hp, away, ready, wait, live, manual, busy }) => {
    const full = ready >= 1 && !busy, left = away || wait
    return <button key={k} type="button" className="hr-ace" data-ace={k} data-ready={full || undefined} data-live={live > 0 || undefined} data-away={away > 0 || undefined} data-manual={manual || undefined} aria-pressed={picked === k || tool?.do === 'feat' && tool.kind === k}
      style={{ ...tinted(ACE_PLANS[k].tint), '--ready': away ? 1 - away / b.aceStats(k).train : ready, '--live': live, '--hp': hp } as CSSProperties} aria-label={`${L(UNITS[k].name)} · ${L(ACE_PLANS[k].skill)}${left ? ` · ${Math.ceil(left)}${L(TEXT.seconds)}` : ''}`} aria-keyshortcuts={ACE_KEYS[k].toUpperCase()}
      onClick={() => onAce(k)} onPointerEnter={e => { if (e.pointerType === 'mouse') onHint(k) }} onPointerLeave={() => onHint(null)}>
      <Face name={lookOf(k, level)} />{full ? <span>{L(FEATS[k])}</span> : <b>{busy ? <Glyph name="spade" size={15} /> : Math.ceil(left)}</b>}<i className="hr-life" aria-hidden="true" />{manual && <Glyph name="hand" size={14} />}<kbd>{ACE_KEYS[k].toUpperCase()}</kbd></button>
  })}</div>
}
/** One line about whoever is picked: who leads them, and the skill. The field stays free, for they are sent about on it. */
export function AceCard({ battle: b, ui, kind: k, L, onLead, onFeat, onClose }: { battle: Battle; ui: Ui; kind: AceKind; L: Say; onLead(kind: AceKind, manual: boolean): void; onFeat(k: AceKind): void; onClose(): void }) {
  const a = ui.aces.find(o => o.k === k), p = ACE_PLANS[k]
  if (!a) return null
  const rests = a.away || a.wait, full = !rests && !a.busy
  return <div className="hr-aim hr-acecard" data-tone="idle" data-ace={k} role="group" aria-label={L(UNITS[k].name)} style={tinted(p.tint)}><Face name={lookOf(k, b.tent?.level ?? 1)} />
    <span><strong>{L(UNITS[k].name)}</strong>{L(a.away ? SAY.inside(Math.ceil(a.away)) : a.manual ? TEXT.byHand : p.about)}</span>
    <Lead kind={k} manual={a.manual} L={L} onLead={onLead} />
    <button type="button" className="hr-yes hr-feat" data-act="feat" disabled={!full} onClick={() => onFeat(k)} title={`${L(p.skill)} (${ACE_KEYS[k].toUpperCase()})`}><Glyph name={ACE_SIGNS[k]} size={20} />{full ? L(p.skill) : a.busy ? L(TEXT.digs) : `${Math.ceil(rests)}${L(TEXT.seconds)}`}</button>
    <button type="button" className="hr-round" data-act="cancel" onClick={onClose} aria-label={L(TEXT.close)} title={L(TEXT.close) + ' (Esc)'}><Glyph name="close" size={16} /></button></div>
}
/** A raid that the scouts have seen: where it will come through, and how soon. */
export function RaidBell({ ui, L, onLook }: { ui: Ui; L: Say; onLook(gate: number): void }) {
  const r = ui.raids[0]
  return r ? <button type="button" className="hr-raid" data-act="raid" onClick={() => onLook(r.gate)}><Glyph name="bolt" size={18} fill />{L(SAY.raidChip(r.place, Math.ceil(r.left)))}</button> : null
}

// ---- numbers on top ----------------------------------------------------------------------------------------------------

/** How the two armies in the field weigh against each other. */
export function Forces({ ui, L }: { ui: Ui; L: Say }) {
  const all = ui.foes + ui.allies, share = all ? ui.foes / all : .5
  return <div className="hr-forces" role="img" aria-label={`${L(TEXT.foes)} ${ui.foes}, ${L(TEXT.allies)} ${ui.allies}`}>
    <b data-side="foe"><Glyph name="horde" size={16} />{ui.foes}</b><i style={{ '--share': share } as CSSProperties}><i /></i><b data-side="ally">{ui.allies}<Glyph name="shield" size={16} /></b>
  </div>
}
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
export type { Locale }
