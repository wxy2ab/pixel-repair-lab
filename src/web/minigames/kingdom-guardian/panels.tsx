// What stands around the battlefield: the shop, and the panel of whatever is selected, be it a building of one's own, a piece of
// wall or a block of the horde.
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { AUTO_MODES, type AutoMode } from './autopilot'
import { Cost, Face, LONG, Match, Meter, Panel, Pips, SLIP, Sand, tinted, type Say, type Spot } from './bits'
import { counterForms } from './counsel'
import type { Battle, Building, WallPiece } from './engine'
import { FORM_PLANS, banded, formsOf, usual, type Form } from './formations'
import { Glyph, type GlyphName } from './icons'
import type { Ui } from './look'
import { handsFor, JAMMED } from './maneuvers'
import { STEEL } from './nerve'
import { lookOf } from './portraits'
import type { Squad } from './squads'
import { COMMAND_PLANS, STANCES, STANCE_PLANS, type Command, type Grand, type Stance } from './tactics'
import {
  CAMPS, LABS, LIMITS, MAX_LEVEL, MINES, MINE_PLANS, RESEARCH_BY_ID, SKILL_RANKS, TOWERS, WALLS, WALL_PLANS, CAMP_PLANS, TOWER_PLANS, campStats, isCamp, isLab, isTower, labNeed, planOf, researchCost, researchTime,
  skillCost, studyPace, topLevel, towerStats, type BuildKind, type CampKind, type Mine, type Research, type TowerKind, type Wall,
} from './tech'
import { AUTO, CALLED, COUNTER, SAY, TEXT, campFacts, reaches, towerFacts, type Fact } from './text'
import type { AllyKind, FoeKind, Text } from './types'
import { ALLY_KINDS, FOE_KINDS, UNITS } from './units'

/** Something the player holds over the field. A command is taken up to be placed, drawn over from its button, or held with a key. */
export type Tool = { do: 'build'; kind: BuildKind } | { do: 'wall'; wall: Wall } | { do: 'mine'; mine: Mine } | { do: 'order'; command: Command; by: 'hand' | 'drag' | 'key' } | { do: 'flag'; id: number }
export const sameTool = (a: Tool | null, b: Tool | null) => JSON.stringify(a) === JSON.stringify(b)
/** Who can be met with weapons at all, for the rows of faces. */
const ON_FOOT: { foes: FoeKind[]; ours: AllyKind[] } = { foes: FOE_KINDS.filter(k => !UNITS[k].air && !UNITS[k].breaker && k !== 'skeleton'), ours: ALLY_KINDS.filter(k => !UNITS[k].air && k !== 'hero') }

/** A building as it stands now, or as it would with one more level or in a calling. */
const bodyOf = (o: Building, level = o.level, spec = o.spec) => lookOf(o.kind, Math.min(4, level), spec)
/** What fits under a picture: the tab already says that it is a tower, a camp or a wall. */
const brief = (t: Text): Text => ({ zh: t.zh.length > 5 ? t.zh.replace(/^魔法/, '') : t.zh, en: t.en.split(' ')[0].replace(/'$/, '') })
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

/** What is drawn out of the shop goes along with the hand and is put down where it is let go. */
export interface Trade { /** Tells whether it can be had now. */ lift(w: Ware): boolean; drag(e: Spot): void; drop(e: Spot): void; lose(): void }

/** One of the goods. A tap takes it up, a long press or a mouse resting on it explains it, and it can be drawn straight over to the field. */
function Tile({ w, i, ui, point, taken, trade, L, onTool, onHint }: { w: Ware; i: number; ui: Ui; point: boolean; taken: boolean; trade: Trade; L: Say; onTool(w: Ware): void; onHint(w: Ware | null): void }) {
  const press = useRef<{ id: number; x: number; y: number; drawn: boolean; timer: ReturnType<typeof setTimeout> } | null>(null), used = useRef(false)
  const end = (e: ReactPointerEvent) => { const p = press.current; if (!p || p.id !== e.pointerId) return null; clearTimeout(p.timer); press.current = null; if (e.pointerType !== 'mouse') onHint(null); return p }
  const lost = (e: ReactPointerEvent) => { if (end(e)?.drawn) trade.lose() }
  return <button type="button" className="kg-ware" data-ware={w.id} style={tinted(w.tint)} data-locked={!w.open || undefined} data-poor={(w.open && ui.gold < w.cost) || undefined} data-point={point || undefined} aria-pressed={taken}
    aria-label={`${L(w.name)} · ${w.open ? `${w.cost} ${L(TEXT.gold)}` : L(TEXT.locked)}`} onClick={() => { if (used.current) used.current = false; else onTool(w) }}
    onPointerDown={e => {
      used.current = false
      if (e.button || press.current) return
      e.currentTarget.setPointerCapture(e.pointerId)
      press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, drawn: false, timer: setTimeout(() => { if (press.current && !press.current.drawn && e.pointerType !== 'mouse') { used.current = true; onHint(w) } }, LONG) }
    }}
    onPointerMove={e => {
      const p = press.current
      if (!p || p.id !== e.pointerId) return
      if (!p.drawn) {
        // Along the row a finger leafs through the shop, up and out of it a finger carries something away.
        const dx = Math.abs(e.clientX - p.x), up = p.y - e.clientY
        if (e.pointerType === 'mouse' ? Math.hypot(dx, up) < SLIP.mouse : up < SLIP.finger || up < dx) return
        clearTimeout(p.timer); used.current = true; onHint(null)
        if (!trade.lift(w)) { press.current = null; return }
        p.drawn = true
      }
      trade.drag(e)
    }}
    onPointerUp={e => { if (end(e)?.drawn) trade.drop(e) }} onPointerCancel={lost} onLostPointerCapture={lost}
    onPointerEnter={e => { if (e.pointerType === 'mouse') onHint(w) }} onPointerLeave={e => { if (e.pointerType === 'mouse') onHint(null) }}>
    <Face name={w.id} />{w.tool.do === 'build' && isCamp(w.tool.kind) && <Face name={CAMP_PLANS[w.tool.kind].base(1).unit} className="kg-mini" />}<span>{L(brief(w.name))}</span>
    {w.open ? <Cost gold={w.cost} poor={ui.gold < w.cost} /> : <b className="kg-cost"><Glyph name="lock" size={14} /></b>}
    {i < 9 && <kbd>{i + 1}</kbd>}
  </button>
}

/** The shop. Folded away it is a single button, which is also the one that folds it. */
export function Dock({ battle, ui, tab, tool, point, folded, trade, L, onTab, onTool, onHint, onFold }: {
  battle: Battle; ui: Ui; tab: Tab; tool: Tool | null; /** The button the lesson is talking about. */ point?: string; folded: boolean; trade: Trade; L: Say
  onTab(t: Tab): void; onTool(w: Ware): void; onHint(w: Ware | null): void; onFold(): void
}) {
  const shown = TABS.map(t => ({ t, list: wares(battle, t) })).filter(s => s.list.length), now = shown.find(s => s.t === tab) ?? shown[0]
  // What the lesson asks for, unless it is in hand already.
  const sought = point ? shown.flatMap(s => s.list).find(w => w.id === point && !sameTool(tool, w.tool)) : undefined, shelf = useRef<HTMLDivElement>(null)
  // On a phone the shop is longer than the screen is wide, and whatever is lit up has to be in sight.
  useEffect(() => {
    const at = shelf.current, el = at?.querySelector('[data-point]')
    if (!at || !el) return
    const a = at.getBoundingClientRect(), r = el.getBoundingClientRect()
    if (r.left < a.left || r.right > a.right) at.scrollBy({ left: (r.left + r.right - a.left - a.right) / 2, behavior: 'smooth' })
  }, [sought?.id, now?.t, folded])
  if (!now) return null
  return <nav className="kg-dock" aria-label={L(TEXT.build)}>
    <div className="kg-rail">{!folded && shown.length > 1 && <div className="kg-tabs" role="tablist">{shown.map(({ t, list }) => <button key={t} type="button" role="tab" data-tab={t} aria-selected={t === now.t}
      data-point={(t !== now.t && !!sought && list.includes(sought)) || undefined} onClick={() => onTab(t)}>
      <Glyph name={TAB_ICONS[t]} size={18} /><span>{L(TEXT.tabs[t])}</span></button>)}</div>}
      <button type="button" className="kg-fold" data-act="fold" aria-expanded={!folded} aria-controls="kg-wares" aria-label={L(folded ? TEXT.unfold : TEXT.fold)} title={L(folded ? TEXT.unfold : TEXT.fold) + ' (B)'}
        data-point={(folded && !!sought) || undefined} onClick={onFold}>
        {folded && <><Glyph name="hammer" size={18} /><span>{L(TEXT.build)}</span></>}<Glyph name="chevron" size={18} /></button></div>
    {!folded && <div className="kg-wares" id="kg-wares" ref={shelf}>{(now.t === 'camps' || now.t === 'sky') && <span className="kg-food" data-short={ui.mouths > ui.fed || undefined} role="img" aria-label={L(SAY.food(ui.mouths, ui.fed))} title={L(ui.mouths > ui.fed ? SAY.hungry(ui.fed, Math.round((1 - ui.fed / ui.mouths) * 100)) : SAY.food(ui.mouths, ui.fed))}>
      <Glyph name="food" size={20} /><b>{ui.mouths}<small>/{ui.fed}</small></b><small>{L(TEXT.food)}</small></span>}{now.list.map((w, i) => <Tile key={w.id} w={w} i={i} ui={ui} point={w === sought} taken={sameTool(tool, w.tool)} trade={trade} L={L} onTool={onTool} onHint={onHint} />)}</div>}
  </nav>
}

// ---- what is selected --------------------------------------------------------------------------------------------------

/** The numbers of a building, with what the next step would make of them. */
function Facts({ now, then, L }: { now: Fact[]; then?: Fact[]; L: Say }) {
  const rows = [...now, ...(then ?? []).filter(t => !now.some(n => n.name.zh === t.name.zh))]
  return <dl className="kg-facts">{rows.map(r => {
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
  /** The formation of a camp, or none of its own, and whether its people fight in bands of three. */
  arrange(id: number, form: Form | null): void; gang(id: number, on: boolean): void
  /** Calls for a manoeuvre against one block of the horde. */
  feat(k: Grand, id: number): void }

export function BuildingPanel({ battle: b, ui, building: o, point, L, acts }: { battle: Battle; ui: Ui; building: Building; /** The button the lesson is talking about. */ point?: string; L: Say; acts: Acts }) {
  const [calling, setCalling] = useState(0), [skill, setSkill] = useState(-1), [sure, setSure] = useState(false)
  const plan = isTower(o.kind) ? TOWER_PLANS[o.kind as TowerKind] : isCamp(o.kind) ? CAMP_PLANS[o.kind as CampKind] : null, own = plan && o.spec ? plan.callings[o.spec - 1] : null
  const base = planOf(o.kind), price = b.upgradePrice(o), fork = o.level === MAX_LEVEL - 1 && !!plan, grown = o.level >= topLevel(o.kind)
  const now = factsOf(b, o, o.level, o.spec, o.skills)
  const then = !plan || o.raise > 0 ? undefined : own ? (skill >= 0 && o.skills[skill] < SKILL_RANKS ? factsOf(b, o, o.level, o.spec, o.skills.map((r, i) => (i === skill ? r + 1 : r))) : undefined)
    : fork ? (calling ? factsOf(b, o, 5, calling, [0, 0, 0, 0, 0]) : undefined) : factsOf(b, o, o.level + 1, 0, [])
  // Orders can be given while the camp is still going up, so that nobody has to come back for them.
  const refund = b.refund(o), standing = o.camp && !UNITS[o.camp.unit].air && <><Standing b={b} o={o} point={point} L={L} acts={acts} /><Ranks b={b} o={o} point={point} L={L} acts={acts} /></>
  return <Panel face={bodyOf(o)} tint={base.tint} title={L(own?.name ?? base.name)} L={L} onClose={acts.close}
    sub={<><Pips on={o.level} of={topLevel(o.kind)} />{L(SAY.rank(o.level))}{o.tower && <> · {L(reaches(o.tower))}</>}</>}>
    {o.hp < o.max - .5 && <Meter share={o.hp / o.max} kind="health" />}
    {(!o.camp || o.raise > 0 || own) && <p>{L(own?.about ?? base.about)}</p>}
    {o.raise > 0 ? <><p className="kg-quiet">{L(TEXT.raising)}</p>{standing}</> : <>
      {o.camp && <CampState b={b} o={o} L={L} />}
      {standing}
      {isLab(o.kind) && <LabState battle={b} lab={o} L={L} acts={acts} />}
      {plan && <Facts now={now} then={then} L={L} />}
      {o.camp && !UNITS[o.camp.unit].air && <Match kind={o.camp.unit} others={ON_FOOT.foes} L={L} />}
      {fork && plan && <div className="kg-callings" role="group" aria-label={L(TEXT.choose)}><h3>{L(TEXT.choose)}</h3>{plan.callings.map((c, i) => <button key={c.name.zh} type="button" aria-pressed={calling === i + 1} onClick={() => setCalling(i + 1)}>
        <Face name={bodyOf(o, 5, i + 1)} /><strong>{L(c.name)}</strong><small>{L(c.about)}</small></button>)}</div>}
      {!grown && <button type="button" className="kg-main" data-act="upgrade" disabled={fork && !calling} data-poor={ui.gold < price || undefined} onClick={() => { acts.upgrade(o.id, calling); setCalling(0) }}>
        {fork && !calling ? <Glyph name="up" size={18} /> : <span className="kg-soon"><Face name={bodyOf(o, o.level + 1, fork ? calling : 0)} />{o.camp && <Face name={lookOf(o.camp.unit, o.level + 1)} />}</span>}
        {fork && calling && plan ? L(plan.callings[calling - 1].name) : L(TEXT.upgrade)}<Cost gold={price} poor={ui.gold < price} /></button>}
      {own && <ul className="kg-skills">{own.skills.map((k, i) => {
        const r = o.skills[i], cost = r < SKILL_RANKS ? skillCost(o.kind, r + 1) : 0
        return <li key={k.name.zh} onPointerEnter={() => setSkill(i)} onFocus={() => setSkill(i)}><div><strong>{L(k.name)}<Pips on={r} of={SKILL_RANKS} /></strong><small>{L(k.about)}</small></div>
          {cost ? <button type="button" data-skill={i} aria-label={`${L(TEXT.train)} ${L(k.name)} · ${cost}`} data-poor={ui.gold < cost || undefined} onClick={() => { setSkill(i); acts.train(o.id, i) }}><Cost gold={cost} poor={ui.gold < cost} /></button>
            : <span className="kg-done"><Glyph name="check" size={16} /></span>}</li>
      })}</ul>}
      {isLab(o.kind) && <Topics battle={b} ui={ui} lab={o} L={L} acts={acts} />}
    </>}
    <button type="button" className="kg-sell" data-act="sell" data-sure={sure || undefined} onClick={() => { if (sure) acts.sell(o.id); else setSure(true) }} onBlur={() => setSure(false)}>
      <Glyph name="sell" size={16} />{L(sure ? TEXT.sure : TEXT.sell)}<b className="kg-cost">+{refund}</b></button>
  </Panel>
}

function CampState({ b, o, L }: { b: Battle; o: Building; L: Say }) {
  const s = o.camp!, unit = UNITS[s.unit], guard = b.squads.byId.get(o.guard)?.count ?? 0, inside = o.stock + o.out, full = o.ready >= 1
  return <div className="kg-camp"><Face name={lookOf(s.unit, o.level)} /><div>
    <strong>{L(unit.name)}</strong>
    <span>{L(TEXT.inside)} <b>{inside}</b> · {L(TEXT.parade)} <b>{guard}</b></span>
    <Meter share={o.ready} /><small>{full ? L(TEXT.full2) : `${L(TEXT.nextBatch)} ${Math.ceil((1 - o.ready) * s.interval)}${L(TEXT.seconds)}`}{unit.air ? ' · ' + L(TEXT.skyWait) : ''}</small>
  </div></div>
}
/** How the troops of a camp fight. An order they have not learnt yet says where to learn it. */
function Standing({ b, o, L, acts, point }: { b: Battle; o: Building; L: Say; acts: Acts; point?: string }) {
  const now = b.stanceOf(o), [shown, setShown] = useState<Stance | null>(null), plan = STANCE_PLANS[shown ?? now], locked = !!shown && !b.knows(shown), all = b.buildings.filter(x => x.camp && !UNITS[x.camp.unit].air)
  const placed = now !== 'charge', alike = all.every(x => b.stanceOf(x) === now)
  return <section className="kg-stances" style={tinted(plan.tint)}>
    <h3>{L(TEXT.stance)}</h3>
    <div role="radiogroup" aria-label={L(TEXT.stance)}>{STANCES.map(s => <button key={s} type="button" role="radio" data-stance={s} data-point={(point === 'stance-' + s && s !== now) || undefined} aria-checked={s === now} data-locked={!b.knows(s) || undefined} style={tinted(STANCE_PLANS[s].tint)}
      aria-label={`${L(STANCE_PLANS[s].name)}${b.knows(s) ? '' : ` · ${L(TEXT.lesson)}`}`} onPointerEnter={() => setShown(s)} onPointerLeave={() => setShown(null)}
      onClick={() => { if (b.knows(s)) { setShown(null); acts.order(o.id, s) } else setShown(s) }}>
      <Glyph name={s} size={24} /><span>{L(STANCE_PLANS[s].name)}</span>{!b.knows(s) && <Glyph name="lock" size={13} />}</button>)}</div>
    <p>{locked ? <b>{L(TEXT.lesson)}{L({ zh: '。', en: '. ' })}</b> : null}{L(plan.about)}</p>
    {(all.length > 1 && !alike || placed || o.flag) && <div className="kg-row">
      {all.length > 1 && !alike && <button type="button" data-act="all-camps" onClick={() => acts.orderAll(now)}>{L(TEXT.toAll)}</button>}
      {(placed || o.flag) && <button type="button" data-act={o.flag ? 'unflag' : 'flag'} onClick={() => acts.flag(o.id, !o.flag)}><Glyph name="pennant" size={16} />{L(o.flag ? TEXT.unflag : TEXT.flag)}</button>}
    </div>}
    {b.mouths > b.fed && <p className="kg-short"><Glyph name="food" size={16} />{L(SAY.hungry(b.fed, Math.round((1 - b.rations) * 100)))}</p>}
  </section>
}
/** What the troops of a camp line up in, drawn man by man, and whether they fight three by three. */
function Ranks({ b, o, L, acts, point }: { b: Battle; o: Building; L: Say; acts: Acts; point?: string }) {
  const [shown, setShown] = useState<Form | 'auto' | null>(null), def = UNITS[o.camp!.unit], forms = useMemo<(Form | 'auto')[]>(() => ['auto', ...formsOf(def)], [def]), now = o.form ?? 'auto', seen = shown ?? now
  const form = seen === 'auto' ? usual(def, b.stanceOf(o)) : seen, plan = FORM_PLANS[form], known = !!b.studies['tac-trio'], able = banded(def), trio = able && known && o.trio !== false
  return <section className="kg-ranks" style={tinted(plan.tint)}>
    <h3>{L(TEXT.form)}</h3>
    <div role="radiogroup" aria-label={L(TEXT.form)}>{forms.map(f => <button key={f} type="button" role="radio" data-form={f} data-point={(point === 'form-' + f && f !== now) || undefined} aria-checked={f === now} aria-label={L(f === 'auto' ? TEXT.formAuto : FORM_PLANS[f].name)} title={L(f === 'auto' ? TEXT.formAuto : FORM_PLANS[f].name)}
      onPointerEnter={e => { if (e.pointerType === 'mouse') setShown(f) }} onPointerLeave={() => setShown(null)} onClick={() => { setShown(null); acts.arrange(o.id, f === 'auto' ? null : f) }}><Glyph name={f} size={21} /></button>)}</div>
    <div className="kg-drawn"><Sand def={def} form={form} n={Math.min(def.r > .5 ? 14 : 34, Math.max(6, Math.round(o.camp!.batch * 3)))} trio={trio} /><div><strong>{L(seen === 'auto' ? SAY.byItself(plan.name) : plan.name)}</strong><p>{L(plan.about)}</p>
      <small><b>{L(TEXT.good)}</b>{L(plan.good)}</small><small data-tone="bad"><b>{L(TEXT.bad)}</b>{L(plan.bad)}</small></div></div>
    {able && <button type="button" className="kg-switch" role="switch" data-act="trio" aria-checked={trio} data-locked={!known || undefined} onClick={() => acts.gang(o.id, !trio)}>
      <Glyph name={known ? 'trio' : 'lock'} size={22} /><span><strong>{L(TEXT.trio)}</strong><small>{L(known ? TEXT.trioAbout : TEXT.lesson)}</small></span><i /></button>}
  </section>
}
/** What a lab is busy with, and what waits its turn. A tap on something in the line calls it off. */
function LabState({ battle: b, lab, L, acts }: { battle: Battle; lab: Building; L: Say; acts: Acts }) {
  const { study, next } = lab
  if (!study) return <p className="kg-quiet">{L(TEXT.faster)}</p>
  const pace = studyPace(lab.level), line = [study.id, ...next].map((id, k, all) => ({ r: RESEARCH_BY_ID.get(id)!, rank: (b.studies[id] ?? 0) + all.slice(0, k + 1).filter(o => o === id).length }))
  const name = ({ r, rank }: (typeof line)[number]) => L(r.name) + (r.max > 1 ? ` ${rank}` : ''), left = study.left + line.slice(1).reduce((s, { r, rank }) => s + researchTime(r, rank), 0)
  return <div className="kg-running">
    <div><span>{L(TEXT.studying)}<strong>{name(line[0])}</strong><b>{Math.ceil(study.left / pace)}{L(TEXT.seconds)}</b></span>
      <button type="button" className="kg-off" data-act="call-off" onClick={() => acts.callOff(lab.id, -1)} aria-label={`${L(TEXT.callOff)} ${name(line[0])}`} title={L(TEXT.callOff)}><Glyph name="close" size={12} /></button></div>
    <Meter share={1 - study.left / study.total} kind="study" />
    {next.length > 0 && <><small>{L(SAY.line(next.length, LIMITS.studies, Math.ceil(left / pace)))}</small>
      <ol className="kg-line">{line.slice(1).map((o, k) => <li key={k}><button type="button" data-wait={o.r.id} onClick={() => acts.callOff(lab.id, k)} aria-label={`${L(TEXT.callOff)} ${name(o)}`} title={L(TEXT.callOff)}>{name(o)}<Glyph name="close" size={11} /></button></li>)}</ol></>}
  </div>
}
function Topics({ battle: b, ui, lab, L, acts }: { battle: Battle; ui: Ui; lab: Building; L: Say; acts: Acts }) {
  const groups = new Map<string, { name: Text; list: Research[] }>()
  for (const r of b.studiesFor(lab.kind as 'workshop' | 'university')) { const g = groups.get(r.group.zh); if (g) g.list.push(r); else groups.set(r.group.zh, { name: r.group, list: [r] }) }
  return <div className="kg-topics">{[...groups.values()].map(g => <section key={g.name.zh}><h3>{L(g.name)}</h3>{g.list.some(r => r.id.startsWith('tac-')) && <p className="kg-quiet">{L(TEXT.drill)}</p>}<ul className="kg-skills">{g.list.map(r => {
    const known = b.studies[r.id] ?? 0, paid = b.pending(r.id), rank = known + paid + 1, bar = b.studyBar(lab, r), cost = researchCost(r, rank), here = lab.study?.id === r.id || lab.next.includes(r.id), waits = !!lab.study
    return <li key={r.id} data-topic={r.id} data-here={here || undefined}>{r.unlocks ? <Face name={r.unlocks} /> : r.wall ? <Face name={'wall-' + r.wall} /> : r.mine ? <Face name={'mine-' + r.mine} /> : null}
      <div><strong>{L(r.name)}{r.max > 1 && <Pips on={known} next={paid} of={r.max} />}</strong>{known < r.max && <small>{r.teaches && !b.knows(r.teaches) && L(SAY.teaches(L(STANCE_PLANS[r.teaches].name)))}{L(r.about)}</small>}</div>
      {known >= r.max ? <span className="kg-done" title={L(TEXT.known)}><Glyph name="check" size={16} /></span>
        : bar === 'done' ? <span className="kg-need"><Glyph name="clock" size={14} />{L(TEXT.lined)}</span>
          : bar === 'level' ? <span className="kg-need"><Glyph name="lock" size={14} />{L(SAY.rank(labNeed(r, rank)))}</span>
            : bar === 'elsewhere' ? <span className="kg-need">{L(TEXT.elsewhere)}</span>
              : <button type="button" disabled={bar === 'full'} data-poor={ui.gold < cost || undefined} aria-label={`${L(waits ? TEXT.lineUp : TEXT.study)} ${L(r.name)} · ${cost}`} onClick={() => acts.study(lab.id, r.id)}>
                <Cost gold={cost} poor={ui.gold < cost} /><small>{bar === 'full' ? L(TEXT.lineFull) : waits ? `+ ${L(TEXT.lineUp)}` : `${Math.round(researchTime(r, rank) / studyPace(lab.level))}${L(TEXT.seconds)}`}</small></button>}
    </li>
  })}</ul></section>)}</div>
}

export function WallPanel({ battle: b, wall: w, L, acts }: { battle: Battle; wall: WallPiece; L: Say; acts: Acts }) {
  const plan = WALL_PLANS[WALLS[w.grade]]
  return <Panel face={'wall-' + WALLS[w.grade]} tint={plan.tint} title={L(plan.name)} sub={`${L(TEXT.health)} ${Math.ceil(w.hp)} / ${Math.round(w.max)}`} L={L} onClose={acts.close}>
    <Meter share={w.hp / w.max} kind={w.hp < w.max * .4 ? 'health' : undefined} />
    <p>{L(plan.about)}{L({ zh: '', en: ' ' })}{L(TEXT.wallSoon)}</p>
    <button type="button" className="kg-sell" onClick={() => acts.raze(w.id)}><Glyph name="sell" size={16} />{L(TEXT.raze)}<b className="kg-cost">+{Math.round(b.wallPrice(w.grade) * .5 * w.hp / w.max)}</b></button>
  </Panel>
}

/** A block of the horde: how many they are, what holds them together, and what beats them. The manoeuvres that do can be called for right here. */
export function FoePanel({ battle: b, ui, squad: q, L, acts }: { battle: Battle; ui: Ui; squad: Squad; L: Say; acts: Acts }) {
  const kind = (q.vehicle >= 0 ? b.crowd.def[q.vehicle].kind : q.def.kind) as FoeKind, { name } = UNITS[kind], feats = counterForms(q.def.kind as FoeKind).filter(k => b.can(k)), hands = q.side ? 0 : handsFor(q), shut = q.slots.reduce((n, i) => n + (i >= 0 && b.crowd.jam[i] > JAMMED ? 1 : 0), 0)
  return <Panel face={kind} kind="foe" tint="#d3694a" title={L(q.chief?.name ?? SAY.block(q.count, UNITS[q.def.kind].name))} L={L} onClose={acts.close}
    sub={q.flee ? L(SAY.fled(q.count, q.def.name)) : q.def.air || q.def.big ? L(name) : <>{L(TEXT.wears)}{L({ zh: '', en: ' ' })}{L(FORM_PLANS[q.form].name)}{q.trio && <> · {L(TEXT.trio)}</>}</>}>
    {STEEL[q.def.kind as FoeKind] !== undefined && !q.chief && <div className="kg-nerve"><span>{L(TEXT.nerve)}</span><Meter share={q.nerve} kind="nerve" /></div>}
    {shut > 2 && <p className="kg-short" data-tone="good"><Glyph name="snake" size={16} />{L(SAY.helpless(shut))}</p>}
    {hands > 0 && b.can('snake') && <p className="kg-short" data-tone="good" data-hands={hands}><Glyph name="rope" size={16} />{L(SAY.hands(hands, q.broke > 0))}</p>}
    <p>{L(COUNTER[kind])}</p>
    {feats.length > 0 && !q.flee && <div className="kg-feats" role="group" aria-label={L(TEXT.answer)}>{feats.map(k => {
      const wait = ui.orders.find(o => o.k === k)?.wait ?? 0
      return <button key={k} type="button" data-feat={k} style={tinted(COMMAND_PLANS[k].tint)} disabled={wait > 0} aria-label={`${L(COMMAND_PLANS[k].name)}${wait > 0 ? ` · ${Math.ceil(wait)}${L(TEXT.seconds)}` : ''}`} onClick={() => acts.feat(k, q.id)}><Glyph name={k} size={24} /><span>{L(CALLED[k])}</span><small>{wait > 0 ? Math.ceil(wait) + L(TEXT.seconds) : L(TEXT.order2)}</small></button>
    })}</div>}
    <Match kind={kind} others={ON_FOOT.ours} L={L} />
  </Panel>
}

// ---- the stand-in ------------------------------------------------------------------------------------------------------

/** Shows what the stand-in is in charge of and opens the choice. */
export function AutoButton({ mode, open, L, onClick }: { mode: AutoMode; open: boolean; L: Say; onClick(): void }) {
  return <button type="button" className="kg-round kg-auto" data-act="auto" data-mode={mode} aria-expanded={open} aria-label={`${L(TEXT.auto)} · ${L(AUTO[mode].name)}`} title={`${L(TEXT.auto)} · ${L(AUTO[mode].name)} (T)`} onClick={onClick}>
    <Glyph name="robot" size={18} /><span>{L(AUTO[mode].short)}</span></button>
}
export function AutoPanel({ mode, L, onMode, onClose }: { mode: AutoMode; L: Say; onMode(m: AutoMode): void; onClose(): void }) {
  return <Panel icon="robot" kind="auto" tint="#e8c26a" title={L(TEXT.auto)} sub={L(TEXT.autoAbout)} L={L} onClose={onClose}>
    <div className="kg-callings" role="group" aria-label={L(TEXT.auto)}>{AUTO_MODES.map((m, i) => <button key={m} type="button" data-auto={m} aria-pressed={m === mode} onClick={() => onMode(m)}>
      <strong>{L(AUTO[m].name)}<kbd>{i + 1}</kbd></strong><small>{L(AUTO[m].about)}</small></button>)}</div>
  </Panel>
}
