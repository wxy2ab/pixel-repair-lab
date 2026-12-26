// Buildings, places, skies, the wheel of who beats whom, and the rules: what the guide in a battle knows, for all five peoples at once.
import { useMemo, useState, type ReactNode } from 'react'
import { gist } from '../../base'
import { CORE_COST, CORE_HP, CORE_INCOME, CORE_ZONE, coreForLevel, DOME_POWER, DOME_REACH, LEVEL_HP, MAX_CORE, outputOf, raceById, researchById, TOWER_POWER, UNITS, upgradeCost } from '../../content'
import { figure, hush, LEVELS, Price, Role, say } from '../../desk'
import { buildGlyph, Glyph, KIND_GLYPH, klassGlyph, raceGlyph, siteGlyph, skyGlyph, TACTIC_GLYPH } from '../../glyphs'
import { links } from '../../guide'
import { KLASSES, WHY } from '../../klass'
import { coreModel } from '../../portraits'
import { GARRISON, GUARDS, SITE_COST, SITES, TURRET_HP } from '../../sites'
import { SKIES } from '../../sky'
import { taskOf, TASKS } from '../../tasks'
import { FAMILIES, folds, KINDS } from '../../text'
import type { BuildDef, Klass, RaceId } from '../../types'
import type { Desk } from '../App'
import { RACE_TONE } from '../parts'
import { Model, Portrait, useNear } from './faces'
import { PEOPLES, troopsOf } from './facts'
import { GIFTS, KEYS, RULES, type Rule } from './rules'
import { wayTo } from './words'

/** Something with a picture: its name, what it costs, what it is for, and whatever there is to say about its levels. */
const Entry = ({ pic, name, price, notes, text, children, below, id }: { pic: ReactNode; name: string; price?: ReactNode; notes?: string; text: string; children?: ReactNode; /** What needs the whole width. */ below?: ReactNode; id: string }) => <li className="cx-entry" data-entry={id}>{pic}<div><p className="cx-what"><b>{name}</b>{price}</p><p>{folds(text)}</p>{notes && <small>{folds(notes)}</small>}{children}</div>{below}</li>
type Row = readonly [name: string, value: (level: number) => ReactNode]
/** What grows with the levels, side by side, with the look of each. */
function Growth({ race, id, levels, rows, name }: { race: RaceId | 'neutral'; id: string; levels: readonly number[]; rows: readonly Row[]; name: (level: number) => string }) {
  return <div className="cx-scroll"><table className="cx-gear cx-growth"><thead><tr><td />{levels.map(level => <th key={level} scope="col"><Model race={race} id={id} level={level} fallback="star" />{name(level)}</th>)}</tr></thead><tbody>{rows.map(([title, value]) => <tr key={title}><th scope="row">{title}</th>{levels.map(level => <td key={level}>{value(level)}</td>)}</tr>)}</tbody></table></div>
}

const CORE_LEVELS: readonly number[] = Array.from({ length: MAX_CORE }, (_, k) => k + 1)

export function Builds({ desk, race, onTurn }: { desk: Desk; race: RaceId; onTurn: (id: string) => void }) {
  const { locale } = desk, s = say(locale), { builds, core, tactics, name } = raceById.get(race)!, rank = (level: number) => s(`${level} 级`, `Level ${level}`), price = (value: number) => <Price value={Math.round(value)} />
  const rowsOf = (def: BuildDef): Row[] => [
    ...def.crews ? [[s('每分钟兵力', 'Strength/min'), (level: number) => Math.round(outputOf(def, level) * 60)] as Row] : [], ...def.role === 'dome' ? [[s('能挡的伤害', 'Stops'), (level: number) => DOME_POWER[level - 1]] as Row, [s('半径', 'Radius'), (level: number) => s(`${DOME_REACH[level - 1]} 米`, `${DOME_REACH[level - 1]} m`)] as Row]
      : def.gun ? [[s('每秒伤害', 'Damage/s'), (level: number) => figure(def.gun!.damage * (def.gun!.burst ?? 1) / def.gun!.every * TOWER_POWER[level - 1])] as Row] : [],
    [s('耐久', 'Durability'), level => Math.round(def.hp * LEVEL_HP[level - 1])], [s('升到这级', 'To get there'), level => price(level > 1 ? upgradeCost(def, level - 1) : def.cost)], [s('要核心', 'Core level'), level => Math.max(def.core, coreForLevel(level))],
  ]
  return <div className="cx-places" key={race} style={hush({ '--race': RACE_TONE[race] })}><nav className="fl-chapters" aria-label={s('哪一族', 'Whose')}>{PEOPLES.map(id => <button type="button" key={id} aria-pressed={id === race} onClick={() => onTurn('builds.' + id)}><Glyph name={raceGlyph(id)} size={18} />{raceById.get(id)!.name[locale]}</button>)}</nav>
    <section><h2><Glyph name="star" size={22} />{s('核心', 'Core')}</h2><ul className="cx-entries cx-wide"><Entry id="core" pic={<Model race={race} id={coreModel(race)} fallback="star" />} name={core.name[locale]} text={s(`${name.zh}的老家。丢了它就输。升级能多赚晶矿、扩大基地圈，也解锁新建筑。`, `Home of ${name.en}. Lose it and the battle is lost. Every level earns more, widens the base and unlocks buildings.`)}
      below={<><Growth race={race} id={coreModel(race)} levels={CORE_LEVELS} name={rank} rows={[[s('每秒晶矿', 'Crystals/s'), level => CORE_INCOME[level - 1]], [s('基地圈', 'Base'), level => s(`${CORE_ZONE[level - 1]} 米`, `${CORE_ZONE[level - 1]} m`)], [s('耐久', 'Durability'), level => CORE_HP[level - 1]], [s('升到这级', 'To get there'), level => level > 1 ? price(CORE_COST[level - 2]) : '–']]} />
        <ol className="cx-gives">{CORE_LEVELS.map(level => { const list = builds.filter(def => def.core === level).map(def => def.name[locale]); return list.length > 0 && <li key={level}><b>{rank(level)}</b>{s('能造', 'opens ')}{list.join(s('、', ', '))}</li> })}</ol></>} /></ul></section>
    {(['camp', 'tower', 'hall'] as const).map(kind => <section key={kind}><h2><Glyph name={KIND_GLYPH[kind]} size={22} />{KINDS[kind][locale]}</h2><ul className="cx-entries">{builds.filter(def => def.kind === kind).map(def => <Entry key={def.id} id={def.id} pic={<Model race={race} id={def.id} fallback={buildGlyph(def)} />} name={def.name[locale]} price={price(def.cost)} text={def.tip[locale]}
      notes={[!def.crews && gist(def, locale), def.core > 1 && s(`核心 ${def.core} 级解锁`, `Needs core level ${def.core}`), def.limit && (def.limit > 1 ? s(`最多 ${def.limit} 座`, `At most ${def.limit}`) : s('只能有一座', 'Only one'))].filter(Boolean).join(' · ') || undefined} below={!def.research && <Growth race={race} id={def.id} levels={LEVELS} name={rank} rows={rowsOf(def)} />}>
      {def.crews && <ul className="cx-crews">{def.crews.map(crew => <li key={crew.id}><b>{crew.name[locale]}</b>{crew.troops.map(({ unit, count }) => { const one = UNITS.find(o => o.id === unit)!; return <button type="button" key={unit} onClick={() => desk.go({ at: 'archive', shelf: 'codex', id: unit })}><Portrait unit={one} />{one.name[locale]}<i>×{count}</i></button> })}<small>{folds(crew.tip[locale])}</small></li>)}</ul>}
      {def.research && <ol className="cx-research">{def.research.map(id => { const { name, tip, cost, seconds, core, after } = researchById.get(id)!; return <li key={id}><p><b>{name[locale]}</b>{price(cost)}<span>{s(`${seconds} 秒`, `${seconds} s`)}</span>{core && <em>{s(`核心 ${core} 级`, `core level ${core}`)}</em>}{after && <em>{s(`先研发「${researchById.get(after)!.name.zh}」`, `after “${researchById.get(after)!.name.en}”`)}</em>}</p>{folds(tip[locale])}</li> })}</ol>}</Entry>)}</ul></section>)}
    <section><h2><Glyph name="wand" size={22} />{s('战术', 'Tactics')}</h2><ul className="cx-entries">{tactics.map(def => <Entry key={def.id} id={def.id} pic={<i className="df-pic"><Glyph name={TACTIC_GLYPH[def.id] ?? 'wand'} size={34} /></i>} name={def.name[locale]} text={def.tip[locale]} notes={s(`${def.charge} 秒充满一次，不花晶矿`, `Charges in ${def.charge} s and costs no crystals`)} />)}</ul></section></div>
}

export function Sites({ desk: { locale } }: { desk: Desk }) {
  const s = say(locale)
  return <div className="cx-places"><p className="cx-lead">{s(`没人的地方有遗迹哨卫看着，越值钱守得越严：${GUARDS.map(list => list.reduce((sum, { count }) => sum + count, 0)).join('、')} 名。占下来之后能驻军，也能升级。`, `Relic sentries watch over whatever belongs to nobody, more of them where it is worth more: ${GUARDS.map(list => list.reduce((sum, { count }) => sum + count, 0)).join(', ')}. Once a place is yours it can take in a garrison and be raised.`)}</p>
    {(['resource', 'trait', 'buff', 'troops'] as const).map(family => <section key={family}><h2>{FAMILIES[family][locale]}</h2><ul className="cx-entries">{SITES.filter(def => def.family === family).map(def => <Entry key={def.id} id={def.id} pic={<Model race="neutral" id={def.id} level={2} fallback={siteGlyph(def.id)} />} name={def.name[locale]} text={def.tip[locale]} below={<>
      <Growth race="neutral" id={def.id} levels={LEVELS} name={level => s(`${level} 级`, `Level ${level}`)} rows={[[s('升到这级', 'To get there'), level => level > 1 ? <Price value={SITE_COST[level - 2]} /> : s('占下来', 'take it')], [s('驻军上限', 'Garrison'), level => GARRISON[level - 1]], [s('炮塔耐久', 'Turret'), level => TURRET_HP[level - 1]]]} />
      <ol className="cx-gives">{def.gives.map((gives, k) => <li key={k}><b>{s(`${k + 1} 级`, `Level ${k + 1}`)}</b>{gives[locale]}</li>)}</ol></>} />)}</ul></section>)}</div>
}

export function Skies({ desk: { locale, go } }: { desk: Desk }) {
  const s = say(locale), homes = useMemo(() => new Map(SKIES.map(({ id }) => [id, TASKS.filter(n => taskOf(n).config.sky === id)])), [])
  return <div className="cx-places"><p className="cx-lead">{s('天象对双方一样，来之前屏幕上方会倒数。', 'A sky treats both sides alike, and the top of the screen counts down to it.')}</p><ul className="cx-entries">{SKIES.map(({ id, name, tip, beat }) => { const [n] = homes.get(id)!; return <Entry key={id} id={id} pic={<i className="df-pic cx-sky"><Glyph name={skyGlyph(id)} size={38} /></i>} name={name[locale]} text={tip[locale] + s('。', '.')}
    notes={beat ? s(`第 ${beat[0]} 秒第一次，之后每 ${beat[1]} 秒一次${beat[2] ? `，每次 ${beat[2]} 秒` : ''}`, `First after ${beat[0]} s, then every ${beat[1]} s${beat[2] ? `, for ${beat[2]} s each time` : ''}`) : undefined}>
    {n && <p className="cx-links"><span>{s(`${homes.get(id)!.length} 个任务里有`, `In ${homes.get(id)!.length} task${homes.get(id)!.length > 1 ? 's' : ''}`)}</span><button type="button" onClick={() => go({ at: 'map', task: n })}><Glyph name="flag" size={16} />{wayTo(n)[locale]}</button></p>}</Entry> })}</ul></div>
}

/** Everybody but the little ones, in the order in which they stand around the wheel of the guide. */
const AROUND: readonly Klass[] = ['shield', 'shooter', 'sniper', 'hunter', 'siege', 'burner', 'bomber', 'breaker', 'diver', 'armour', 'giant', 'air', 'control', 'support', 'summoner']
export const isKlass = (id: string): id is Klass => AROUND.includes(id as Klass)
export function Wheel({ desk, first, onTurn }: { desk: Desk; first?: Klass; onTurn: (id: string) => void }) {
  const { locale, go } = desk, s = say(locale), [klass, setKlass] = useState<Klass>(first ?? 'shield'), { good, bad } = useMemo(() => links(klass), [klass]), choose = (next: Klass) => { setKlass(next); onTurn('wheel.' + next) }, [ref, near] = useNear<HTMLUListElement>()
  const at = (k: Klass) => { const turn = (AROUND.indexOf(k) / AROUND.length - .25) * Math.PI * 2; return [Math.cos(turn) * 41, Math.sin(turn) * 41] as const }, [x, y] = at(klass)
  /** From the one who wins to the one who loses, bent towards the middle and stopping short of both. */
  const arrow = (from: readonly [number, number], to: readonly [number, number]) => { const mid = [(from[0] + to[0]) * .22, (from[1] + to[1]) * .22], cut = (a: readonly number[], b: readonly number[], r: number) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) / d * r, a[1] + (b[1] - a[1]) / d * r] }, p = cut(from, mid, 9.5), q = cut(to, mid, 10.5); return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}Q${mid[0].toFixed(1)} ${mid[1].toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}` }
  const line = (list: readonly Klass[], won: boolean) => list.length > 0 && <div className="cx-links-of" data-good={won || undefined}><h3>{won ? s('克制', 'Beats') : s('害怕', 'Fears')}</h3><ul>{list.map(o => <li key={o}><button type="button" onClick={() => choose(o)}><Glyph name={klassGlyph(o)} size={20} /><b>{KLASSES[o].name[locale]}</b></button><span>{folds(((won ? WHY[klass]?.[o] : WHY[o]?.[klass]) ?? KLASSES[o].tip)[locale])}</span></li>)}</ul></div>
  return <div className="cx-wheel"><div className="df-wheel" role="group" aria-label={s('克制关系', 'Who beats whom')}>
    <svg viewBox="-50 -50 100 100" aria-hidden="true" fill="none"><defs>{(['good', 'bad'] as const).map(id => <marker key={id} id={'cx-tip-' + id} viewBox="0 0 8 8" refX="5" refY="4" markerWidth="4.6" markerHeight="4.6" orient="auto"><path className={'cx-tip-' + id} d="M0 .6 7 4 0 7.400Z" /></marker>)}</defs>
      {good.map(o => <path key={o} className="cx-way-good" d={arrow([x, y], at(o))} markerEnd="url(#cx-tip-good)" />)}{bad.map(o => <path key={o} className="cx-way-bad" d={arrow(at(o), [x, y])} markerEnd="url(#cx-tip-bad)" />)}</svg>
    {AROUND.map(o => { const [px, py] = at(o); return <button type="button" key={o} aria-pressed={o === klass} data-tie={good.includes(o) ? 'good' : bad.includes(o) ? 'bad' : undefined} style={hush({ '--x': 50 + px + '%', '--y': 50 + py + '%' })} onClick={() => choose(o)}><Glyph name={klassGlyph(o)} size={24} /><span>{KLASSES[o].name[locale]}</span></button> })}</div>
    <section className="cx-card"><h2><Glyph name={klassGlyph(klass)} size={26} />{KLASSES[klass].name[locale]}</h2><p>{folds(KLASSES[klass].tip[locale])}</p>{line(good, true)}{line(bad, false)}{!good.length && !bad.length && <p className="df-note">{s('没有特别克制的，也没有特别怕的。', 'Beats nobody in particular and fears nobody in particular.')}</p>}</section>
    <ul className="cx-kin" ref={ref}>{PEOPLES.map(race => { const own = troopsOf(race).filter(unit => unit.klass === klass); return own.length > 0 && <li key={race} style={hush({ '--race': RACE_TONE[race] })}><h3><Glyph name={raceGlyph(race)} size={20} />{raceById.get(race)!.name[locale]}</h3>{own.map(unit => <button type="button" key={unit.id} onClick={() => go({ at: 'archive', shelf: 'codex', id: unit.id })}><Portrait unit={unit} wanted={near} />{unit.name[locale]}</button>)}</li> })}</ul></div>
}

export function Rules({ desk: { locale } }: { desk: Desk }) {
  const s = say(locale), list = (rules: readonly Rule[]) => <ul className="cx-rules">{rules.map(({ glyph, name, text }) => <li key={name.en}><Glyph name={glyph} size={28} /><div><b>{name[locale]}</b><p>{folds(text[locale])}</p></div></li>)}</ul>
  return <div className="cx-places"><section><h2>{s('怎么打', 'How a battle works')}</h2>{list(RULES)}</section><section><h2>{s('五族各自的本事', 'What each people does by itself')}</h2>{list(GIFTS)}</section>
    <section><h2>{s('快捷键', 'Keys')}</h2><dl className="cx-keys">{KEYS.map(([key, what]) => <div key={what.en}><dt>{key[locale]}</dt><dd>{what[locale]}</dd></div>)}</dl></section>
    <section><h2>{s('兵种的行当', 'What the kinds are for')}</h2><ul className="cx-kinds">{AROUND.map(klass => <li key={klass}><Role klass={klass} locale={locale} />{folds(KLASSES[klass].tip[locale])}</li>)}</ul></section></div>
}
