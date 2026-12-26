// One soldier's page: himself on his stage, and beside him what he costs, what he learns, whom he beats, and where one can lead or meet him.
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { Icon } from '../../../../icons'
import { squadText } from '../../base'
import { LEVEL_OUTPUT, upgradeCost } from '../../content'
import { figure, hush, LEVELS, Price, Role, say } from '../../desk'
import { buildGlyph, Glyph, raceGlyph, siteGlyph } from '../../glyphs'
import { KLASSES } from '../../klass'
import { readSave } from '../../save'
import { SITES } from '../../sites'
import { records } from '../../store'
import { open, TASKS } from '../../tasks'
import { ARMORS, folds, PREY } from '../../text'
import type { UnitDef } from '../../types'
import type { Desk } from '../App'
import { RACE_TONE } from '../parts'
import { battleAgainst, battleWith, type Fit } from './answers'
import { Model, Portrait } from './faces'
import { berthsOf, broodOf, coreFor, drillsOf, FIFTY, headsOf, isGuard, isMain, matches, numbersOf, postsOf, raceOf, secondsOf, SEEN_IN, SENT_BY } from './facts'
import { Figure, IDLE, type Wish } from './Figure'
import { weaponText, wayTo } from './words'

const TONE = '#a9b6d8'
export const toneOf = (unit: UnitDef) => unit.race === 'neutral' ? TONE : RACE_TONE[unit.race]
export const labId = (own: UnitDef, foe: UnitDef) => own.id + '.' + foe.id

export function Soldier({ desk, unit, onTurn }: { desk: Desk; unit: UnitDef; /** Another page of the book in the place of this one. */ onTurn: (id: string) => void }) {
  const { locale, go, quality, still } = desk, s = say(locale), race = raceOf(unit), tone = toneOf(unit), main = isMain(unit), [gear, setGear] = useState(0), [wish, setWish] = useState<Wish>(IDLE), [who, setWho] = useState(unit), [flat, setFlat] = useState(false), noStage = useCallback(() => setFlat(true), [])
  // Whoever comes onto the stage next stands at ease, in the same gear.
  if (who !== unit) { setWho(unit); setWish(IDLE) }
  const met = records.read().met.includes(unit.id), at = FIFTY.indexOf(unit), beside = (step: number) => FIFTY[(at + step + FIFTY.length) % FIFTY.length], n = numbersOf(unit, gear), posts = postsOf(unit), facts: [name: string, value: ReactNode, more?: string][] = [
    [s('生命', 'Health'), Math.round(n.health), n.guard ? s(`手里的盾 ${Math.round(n.guard)}`, `shield in hand ${Math.round(n.guard)}`) : n.halo ? s(`光盾 ${Math.round(n.halo)}`, `shield of light ${Math.round(n.halo)}`) : undefined],
    [s('护甲', 'Armour'), ARMORS[unit.armor][locale]],
    ...n.damage >= 1 ? [[s('每秒伤害', 'Damage a second'), figure(n.damage)] as [string, ReactNode]] : [],
    ...n.range ? [[s('射程', 'Reach'), n.range < 3 ? s('贴身', 'Arm’s length') : s(`${figure(n.range)} 米`, `${figure(n.range)} m`), n.near ? s(`${figure(n.near)} 米内打不到`, `not closer than ${figure(n.near)} m`) : undefined] as [string, ReactNode, string?], [s('打谁', 'Strikes'), PREY[n.prey][locale]] as [string, ReactNode]] : [],
    [s('速度', 'Speed'), s(`${figure(n.speed)} 米/秒`, `${figure(n.speed)} m/s`)], [s('体重', 'Weight'), figure(n.mass)], ...n.power ? [[s('兵力', 'Strength'), figure(n.power)] as [string, ReactNode]] : [],
  ]
  return <article className="cx-soldier" style={hush({ '--race': tone })} data-unit={unit.id}>
    <header className="cx-title"><div className="cx-turn"><button type="button" className="fl-back" onClick={() => go({ at: 'archive', shelf: 'codex', id: race?.id ?? 'others' })}><Icon name="previous" size={18} /><span>{s('全部兵种', 'All troops')}</span></button>
      {main && <nav aria-label={s('翻页', 'Turn the page')}>{[-1, 1].map(step => <button type="button" key={step} onClick={() => onTurn(beside(step).id)} title={beside(step).name[locale]} aria-label={(step < 0 ? s('上一个：', 'Previous: ') : s('下一个：', 'Next: ')) + beside(step).name[locale]}><Icon name={step < 0 ? 'previous' : 'next'} size={20} /></button>)}</nav>}</div>
      <h2>{unit.name[locale]}</h2><Role klass={unit.klass} locale={locale} />{race && <span className="cx-race"><Glyph name={raceGlyph(race.id)} size={18} />{race.name[locale]}</span>}
      {main && <span className="cx-seen" data-on={met || undefined}>{met ? s('已遇到', 'Met') : s('还没遇到', 'Not met yet')}</span>}</header>
    <div className="cx-left"><Figure {...{ unit, tone, gear, wish, locale, quality, still }} onWish={setWish} onFlat={noStage} /></div>
    <div className="cx-right">
      <section className="cx-card"><p className="cx-tip">{folds(unit.tip[locale])}</p><p className="cx-role"><b>{KLASSES[unit.klass].name[locale]}</b>{folds(KLASSES[unit.klass].tip[locale])}</p>
        <dl className="cx-facts">{facts.map(([name, value, more]) => <div key={name}><dt>{name}</dt><dd>{value}{more && <small>{more}</small>}</dd></div>)}</dl>
        {n.range > 0 && <p className="df-note">{folds(weaponText(unit, gear)[locale])}</p>}</section>
      {!main && <Origin unit={unit} desk={desk} />}
      {posts.length > 0 && main && <Squads unit={unit} desk={desk} />}
      {main && <Gear unit={unit} desk={desk} gear={gear} onGear={setGear} />}
      {main && <Drills unit={unit} desk={desk} wish={wish} onWish={flat ? null : setWish} />}
      {main && <Matches unit={unit} desk={desk} />}
      {main && <Ways unit={unit} desk={desk} />}
    </div>
  </article>
}
/** Where the little ones, the hired ones and the old machines come from. */
function Origin({ unit, desk: { locale, go } }: { unit: UnitDef; desk: Desk }) {
  const s = say(locale), from = broodOf(unit), place = SITES.find(def => def.id === SENT_BY[unit.id]), n = SEEN_IN[unit.id]
  return <section className="cx-card"><h3>{s('从哪里来', 'Where he comes from')}</h3><p className="cx-origin">
    {from.map(one => <button type="button" key={one.id} onClick={() => go({ at: 'archive', shelf: 'codex', id: one.id })}><Portrait unit={one} />{one.name[locale]}</button>)}
    {from.length > 0 && <span>{folds(from[0].skill.gives[0][locale])}</span>}
    {place && <><button type="button" onClick={() => go({ at: 'archive', shelf: 'codex', id: 'sites' })}><Model race="neutral" id={place.id} level={2} fallback={siteGlyph(place.id)} />{place.name[locale]}</button><span>{folds(place.gives[0][locale])}</span></>}
    {isGuard(unit) && <><button type="button" onClick={() => go({ at: 'archive', shelf: 'codex', id: 'sites' })}><Glyph name="ore" size={24} />{s('资源点', 'The places')}</button><span>{s('没人占的资源点都由他们看着', 'They watch over every place that nobody has taken')}</span></>}
    {n && TASKS.includes(n) && <><button type="button" onClick={() => go({ at: 'map', task: n })}><Glyph name="flag" size={20} />{wayTo(n)[locale]}</button><span>{s('只在任务里出现', 'Only turns up in a mission')}</span></>}</p></section>
}
/** Which camp sends him, with whom, how often, and how much room that takes. */
function Squads({ unit, desk: { locale } }: { unit: UnitDef; desk: Desk }) {
  const s = say(locale), posts = postsOf(unit)
  return <section className="cx-card"><h3>{s('跟哪一队出来', 'Which squads bring him')}</h3><ul className="cx-posts">{posts.map(({ def, crew }) => <li key={def.id + crew.id}>
    <Model race={def.race} id={def.id} fallback={buildGlyph(def)} /><div><p><b>{def.name[locale]}</b>{s('「', ' “')}{crew.name[locale]}{s('」', '”')}<Price value={def.cost} />{def.core > 1 && <em>{s(`核心 ${def.core} 级`, `core level ${def.core}`)}</em>}</p>
      <p>{squadText(crew, locale)}</p><small>{s(`1 级兵营每 ${secondsOf({ def, crew }).toFixed(1)} 秒一队，${headsOf(crew)} 人占 ${figure(berthsOf(crew))} 兵力`, `One squad every ${secondsOf({ def, crew }).toFixed(1)} s from a new camp: ${headsOf(crew)} soldier${headsOf(crew) > 1 ? 's' : ''}, ${figure(berthsOf(crew))} strength`)}</small><small>{folds(crew.tip[locale])}</small></div></li>)}</ul>
    {posts.length > 1 || (posts[0].def.crews?.length ?? 0) > 1 ? <p className="df-note">{s('兵营换编制不花晶矿，士兵换装要 5 秒。', 'Changing the squad of a camp costs no crystals. Its soldiers need 5 s to change their gear.')}</p> : null}</section>
}
/** The four levels of his gear side by side. */
function Gear({ unit, desk: { locale }, gear, onGear }: { unit: UnitDef; desk: Desk; gear: number; onGear: (gear: number) => void }) {
  const s = say(locale), [post] = postsOf(unit), all = LEVELS.map(level => numbersOf(unit, level - 1)), rows: [name: string, value: (k: number) => ReactNode][] = [
    [s('生命', 'Health'), k => Math.round(all[k].health)], ...all[0].guard ? [[s('手里的盾', 'Shield'), (k: number) => Math.round(all[k].guard)] as [string, (k: number) => ReactNode]] : [], ...all[0].halo ? [[s('光盾', 'Light'), (k: number) => Math.round(all[k].halo)] as [string, (k: number) => ReactNode]] : [],
    ...all[0].damage >= 1 ? [[s('每秒伤害', 'Damage/s'), (k: number) => figure(all[k].damage)] as [string, (k: number) => ReactNode]] : [],
    ...post ? [[s('每队要', 'A squad every'), (k: number) => s(`${secondsOf(post, k + 1).toFixed(1)} 秒`, `${secondsOf(post, k + 1).toFixed(1)} s`)], [s('升到这级', 'To get there'), (k: number) => k ? <Price value={upgradeCost(post.def, k)} /> : <Price value={post.def.cost} />], [s('要核心', 'Core level'), (k: number) => coreFor(post.def, k + 1)]] as [string, (k: number) => ReactNode][] : [],
  ]
  return <section className="cx-card"><h3>{s('装备 1–4 级', 'Gear, levels 1 to 4')}<small>{s('兵营几级，出来的兵就穿几级', 'The level of the camp is the level of his gear')}</small></h3>
    <table className="cx-gear"><thead><tr><td />{LEVELS.map((level, k) => <th key={level} scope="col"><button type="button" aria-pressed={gear === k} onClick={() => onGear(k)}><Portrait unit={unit} level={level} />{s(`${level} 级`, `Level ${level}`)}</button></th>)}</tr></thead>
      <tbody>{rows.map(([name, value]) => <tr key={name}><th scope="row">{name}</th>{LEVELS.map((level, k) => <td key={level} data-on={gear === k || undefined}>{value(k)}</td>)}</tr>)}</tbody></table>
    {post && <p className="df-note">{s(`数字按「${post.def.name.zh}」的「${post.crew.name.zh}」算。4 级兵营出兵是 1 级的 ${LEVEL_OUTPUT[3]} 倍。`, `Counted for “${post.crew.name.en}” of the ${post.def.name.en}. At level 4 a camp sends ${LEVEL_OUTPUT[3]} times as many as at level 1.`)}</p>}</section>
}
/** What he can do from the start and what every drill adds. Each of them can be looked at. */
function Drills({ unit, desk: { locale }, wish, onWish }: { unit: UnitDef; desk: Desk; wish: Wish; /** Null where there is no stage to watch it on. */ onWish: ((wish: Wish) => void) | null }) {
  const s = say(locale), { skill } = unit, drills = drillsOf(unit)
  return <section className="cx-card"><h3>{s('绝活：', 'Trick: ')}{skill.name[locale]}{onWish && <small>{s('点一级，看他使一次', 'Pick a rank and watch')}</small>}</h3><ol className="cx-ranks">{skill.gives.map((gives, rank) => { const drill = drills[rank - 1], line = <><b>{rank ? s(`练兵 ${rank} 级`, `Drill ${rank}`) : s('天生就会', 'From the start')}</b><span>{folds(gives[locale])}</span>
      <small>{drill ? <><Price value={drill.cost} />{s(`${drill.seconds} 秒`, `${drill.seconds} s`)}{(drill.core ?? 1) > 1 && <em>{s(`核心 ${drill.core} 级`, `core level ${drill.core}`)}</em>}</> : s('不用练', 'No drill')}</small></>
    return <li key={rank}>{onWish ? <button type="button" aria-pressed={wish.deed === 'trick' && wish.rank === rank} onClick={() => onWish({ deed: 'trick', rank, again: wish.again + 1 })}>{line}</button> : <p>{line}</p>}</li> })}</ol></section>
}
/** Whom he beats and whom he fears, straight from the table the radar reads. */
function Matches({ unit, desk: { locale, go } }: { unit: UnitDef; desk: Desk }) {
  const s = say(locale), { good, bad } = useMemo(() => matches(unit), [unit]), [all, setAll] = useState(false), few = 6
  const list = (some: typeof good, won: boolean) => <div className="cx-foes" data-good={won || undefined}><h4>{won ? s(`克制 ${some.length} 种`, `Beats ${some.length}`) : s(`害怕 ${some.length} 种`, `Fears ${some.length}`)}</h4>
    {some.length ? <ul>{(all ? some : some.slice(0, few)).map(({ unit: foe, edge }) => <li key={foe.id} style={hush({ '--much': Math.min(1, Math.abs(edge)), '--race': toneOf(foe) })}><button type="button" onClick={() => go({ at: 'archive', shelf: 'codex', id: foe.id })}><Portrait unit={foe} side={1} /><span><b>{foe.name[locale]}</b><i aria-hidden="true" /></span></button>
      <button type="button" className="cx-try" title={s('在实验室里比一比', 'Compare them in the laboratory')} aria-label={s(`在实验室里比一比：${unit.name.zh}对${foe.name.zh}`, `Compare in the laboratory: ${unit.name.en} against ${foe.name.en}`)} onClick={() => go({ at: 'archive', shelf: 'lab', id: labId(unit, foe) })}><Glyph name="flask" size={18} /></button></li>)}</ul> : <p className="df-note">{s('没有特别明显的。', 'Nobody in particular.')}</p>}</div>
  return <section className="cx-card"><h3>{s('克制谁，害怕谁', 'Whom he beats, whom he fears')}</h3><div className="cx-matches">{list(good, true)}{list(bad, false)}</div>
    {(good.length > few || bad.length > few) && <button type="button" className="fl-more" aria-expanded={all} onClick={() => setAll(!all)}><Icon name="next" size={16} />{all ? s('只看最明显的', 'Only the clearest') : s('全部列出', 'Show all')}</button>}
    <p className="df-note">{s('这张表是从几百场完整大战里量出来的，雷达看的也是它。单独拉两种兵比试，结果可能相反。', 'Measured in hundreds of whole battles, and the radar reads the same table. Two kinds alone in the open may well turn out the other way round.')}</p></section>
}
/** From here into the laboratory, or into a battle of the story that suits him. */
function Ways({ unit, desk }: { unit: UnitDef; desk: Desk }) {
  const { locale, go, fight } = desk, s = say(locale), won = readSave().levels, { good, bad } = matches(unit), rival = good[0]?.unit ?? bad[0]?.unit, lead = battleWith(unit, won), meet = battleAgainst(unit, won)
  const way = (fit: Fit | null, title: string, sure: string, maybe: string) => fit && <button type="button" className="df-plain" onClick={() => fight(fit.n)}><Glyph name="flag" size={20} /><span><b>{title}</b>{wayTo(fit.n)[locale]}<small>{fit.sure ? sure : maybe}{!open(won, fit.n) && s('。还没解锁，只能试玩', '. Still locked, so only for a try')}</small></span></button>
  return <section className="cx-card cx-ways"><h3>{s('去见见他', 'Go and see him')}</h3>
    {rival && <button type="button" className="df-go" onClick={() => go({ at: 'archive', shelf: 'lab', id: labId(unit, rival) })}><Glyph name="flask" size={20} /><span><b>{s('在实验室里比一比', 'Compare in the laboratory')}</b>{s(`${unit.name.zh} 对 ${rival.name.zh}`, `${unit.name.en} against ${rival.name.en}`)}</span></button>}
    {way(lead, s('带他打一关', 'Lead him into a battle'), s('对手一开场就派他克制的兵', 'The opponent opens with somebody he beats'), s('这一关起能造他的兵营', 'His camp can be built from here on'))}
    {way(meet, s('去碰碰他', 'Meet him as an enemy'), s('对手一开场就派他', 'The opponent opens with him'), s('对手造得出他，来不来看雷达', 'The opponent may send him; the radar will tell'))}</section>
}
