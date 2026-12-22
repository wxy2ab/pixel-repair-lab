// What stands around the battlefield: the buttons to build with, the panel of whatever is selected, and the numbers on top.
import { useEffect, useReducer, useState, type CSSProperties, type ReactNode } from 'react'
import type { Locale } from '../../../shared/types'
import { AUTO_MODES, type AutoMode } from './autopilot'
import type { Battle, Building, Phase, WallPiece } from './engine'
import { Glyph, type GlyphName } from './icons'
import { faceAt, lookOf, onShot, shotOf } from './portraits'
import {
  CAMPS, LABS, LIMITS, MAX_LEVEL, MINES, MINE_PLANS, RESEARCH_BY_ID, SKILL_RANKS, TOWERS, WALLS, WALL_PLANS, CAMP_PLANS, TOWER_PLANS, campStats, heroKit, isCamp, isLab, isTower, labNeed, planOf, researchCost, researchTime,
  skillCost, studyPace, topLevel, towerStats, type BuildKind, type CampKind, type Mine, type Research, type TowerKind, type Wall,
} from './tech'
import { AUTO, SAY, TEXT, campFacts, reaches, towerFacts, type Fact } from './text'
import type { Text } from './types'
import { UNITS } from './units'

export type Say = (t: Text) => string
export type Tool = { do: 'build'; kind: BuildKind } | { do: 'wall'; wall: Wall } | { do: 'mine'; mine: Mine }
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
}
export function look(b: Battle): Ui {
  const { count } = b.crowd, h = b.hero
  return {
    phase: b.phase, gold: Math.floor(b.gold), core: Math.ceil(b.core.hp), coreMax: Math.round(b.core.max), wave: b.wave, nextIn: b.nextIn, bonus: b.callBonus(), clock: b.clock,
    foes: count[0] + count[2], allies: count[1] + count[3] - (h.i >= 0 ? 1 : 0) + b.buildings.reduce((n, o) => n + o.stock + o.out, 0), slain: b.tally.slain,
    hero: { hp: h.i >= 0 ? b.crowd.hp[h.i] : 0, max: h.max, away: h.away, busy: h.work.length, kit: heroKit(b.studies) }, walls: b.walls.length, mines: b.mines.length,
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
    case 'camps': return CAMPS.filter(k => !sky(k)).flatMap(house)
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
    {!folded && <div className="hr-wares" id="hr-wares">{now.list.map((w, i) => <button key={w.id} type="button" className="hr-ware" data-ware={w.id} style={tinted(w.tint)} data-locked={!w.open || undefined}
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

export interface Acts { upgrade(id: number, calling?: number): void; train(id: number, skill: number): void; sell(id: number): void; study(id: number, topic: string): void; callOff(id: number, place: number): void; raze(id: number): void; close(): void }

export function BuildingPanel({ battle: b, ui, building: o, L, acts }: { battle: Battle; ui: Ui; building: Building; L: Say; acts: Acts }) {
  const [calling, setCalling] = useState(0), [skill, setSkill] = useState(-1), [sure, setSure] = useState(false)
  const plan = isTower(o.kind) ? TOWER_PLANS[o.kind as TowerKind] : isCamp(o.kind) ? CAMP_PLANS[o.kind as CampKind] : null, own = plan && o.spec ? plan.callings[o.spec - 1] : null
  const base = planOf(o.kind), price = b.upgradePrice(o), fork = o.level === MAX_LEVEL - 1 && !!plan, grown = o.level >= topLevel(o.kind)
  const now = factsOf(b, o, o.level, o.spec, o.skills)
  const then = !plan || o.raise > 0 ? undefined : own ? (skill >= 0 && o.skills[skill] < SKILL_RANKS ? factsOf(b, o, o.level, o.spec, o.skills.map((r, i) => (i === skill ? r + 1 : r))) : undefined)
    : fork ? (calling ? factsOf(b, o, 5, calling, [0, 0, 0, 0, 0]) : undefined) : factsOf(b, o, o.level + 1, 0, [])
  const refund = b.refund(o)
  return <Panel face={bodyOf(o)} tint={base.tint} title={L(own?.name ?? base.name)} L={L} onClose={acts.close}
    sub={<><Pips on={o.level} of={topLevel(o.kind)} />{L(SAY.rank(o.level))}{o.tower && <> · {L(reaches(o.tower))}</>}</>}>
    {o.hp < o.max - .5 && <Meter share={o.hp / o.max} kind="health" />}
    <p>{L(own?.about ?? base.about)}</p>
    {o.raise > 0 ? <p className="hr-quiet">{L(TEXT.raising)}</p> : <>
      {o.camp && <CampState b={b} o={o} L={L} />}
      {isLab(o.kind) && <LabState battle={b} lab={o} L={L} acts={acts} />}
      {plan && <Facts now={now} then={then} L={L} />}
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
  return <div className="hr-topics">{[...groups.values()].map(g => <section key={g.name.zh}><h3>{L(g.name)}</h3><ul className="hr-skills">{g.list.map(r => {
    const known = b.studies[r.id] ?? 0, paid = b.pending(r.id), rank = known + paid + 1, bar = b.studyBar(lab, r), cost = researchCost(r, rank), here = lab.study?.id === r.id || lab.next.includes(r.id), waits = !!lab.study
    return <li key={r.id} data-topic={r.id} data-here={here || undefined}>{r.unlocks ? <Face name={r.unlocks} /> : r.wall ? <Face name={'wall-' + r.wall} /> : r.mine ? <Face name={'mine-' + r.mine} /> : null}
      <div><strong>{L(r.name)}{r.max > 1 && <Pips on={known} next={paid} of={r.max} />}</strong>{known < r.max && <small>{L(r.about)}</small>}</div>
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
