// The cards that lie over the field: the choices before a free battle, the word before a level, and what is said afterwards.
import { useEffect, useMemo, useRef } from 'react'
import type { Locale } from '../../../shared/types'
import { Icon } from '../../icons'
import { advice, heroes, verdictOf } from './after'
import { BANDS } from './bands'
import { raceById, RACES, unitById, UNITS } from './content'
import { hush, Pic, Role, say, type Desk } from './desk'
import { buildGlyph, Glyph, klassGlyph, raceGlyph, skyGlyph } from './glyphs'
import { GRADES, LESSONS, newcomers, scouted, TALES, WHOLE, type LevelSpec } from './levels'
import { BASE, H, halfOf, MAPS, sketch, W, type Point, type Theme } from './maps'
import { face, faceOf, type Portraits } from './portraits'
import type { FreeSetup, LevelRecord } from './save'
import { siteById } from './sites'
import { skyById } from './sky'
import { clock, count, folds } from './text'
import type { RaceId, Side } from './types'

const SOIL: Record<Theme, readonly [land: string, road: string]> = { ice: ['#3f5f80', '#8fb4cc'], grove: ['#33492c', '#7d8a54'], port: ['#363c46', '#868a90'], rift: ['#4b4672', '#6d6496'], reef: ['#27646a', '#439187'], dune: ['#6d4f43', '#a37d5d'] }
/** The lie of the land in a few strokes: roads for the armies, trails, both cores and the places. */
function Terrain({ map, layout }: { map: string; layout: number }) {
  const { theme, roads, trails, cores, spots, narrow } = useMemo(() => sketch(map, layout), [map, layout]), [land, road] = SOIL[theme]
  const line = (points: readonly Point[]) => points.map(([x, y], n) => `${n ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')
  return <svg viewBox={`-6 -6 ${W + 12} ${H + 12}`} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <g stroke={land}>{trails.map((way, n) => <path key={n} d={line(way)} strokeWidth={narrow * 2} />)}{roads.map(({ way, lanes }, n) => <path key={'r' + n} d={line(way)} strokeWidth={halfOf(lanes) * 2 + 7} />)}</g>
    <g fill={land}>{cores.map(([x, y]) => <circle key={x} cx={x} cy={y} r={BASE} />)}{spots.map(({ x, y }) => <circle key={x + ':' + y} cx={x} cy={y} r={12} />)}</g>
    <g stroke={road} strokeOpacity=".75">{roads.map(({ way, lanes }, n) => <path key={n} d={line(way)} strokeWidth={halfOf(lanes) * 1.5} />)}{trails.map((way, n) => <path key={'t' + n} d={line(way)} strokeWidth="2.4" strokeDasharray="1 5" />)}</g>
    <g fill="#ffd277" stroke="#241a10" strokeWidth="2">{spots.map(({ x, y, dear }) => <circle key={x + ':' + y} cx={x} cy={y} r={5 + dear * 1.2} />)}</g>
    <g stroke="#0c1020" strokeWidth="2.5">{cores.map(([x, y], n) => <rect key={x} x={x - 9} y={y - 9} width="18" height="18" rx="4" fill={n ? '#ff5a4d' : '#4aa8ff'} />)}</g>
  </svg>
}
/** A quiet way back to the list of battles. */
const Leave = ({ locale, onLeave }: { locale: Locale; onLeave?: () => void }) => onLeave ? <button type="button" className="df-leave" onClick={onLeave}><Icon name="previous" size={16} />{locale === 'zh' ? '选关' : 'All battles'}</button> : null
export function StartCard({ setup, locale, best, ready, layout, onChange, onStart, onShuffle, onLeave }: { setup: FreeSetup; locale: Locale; best?: number; ready: boolean; layout: number; onChange: (setup: FreeSetup) => void; onStart: () => void; onShuffle: () => void; onLeave?: () => void }) {
  const s = say(locale), start = useRef<HTMLButtonElement>(null), band = BANDS.find(b => b.id === setup.band) ?? BANDS[0], map = MAPS.find(m => m.id === setup.map) ?? MAPS[0]
  useEffect(() => { if (ready) start.current?.focus({ preventScroll: true }) }, [ready])
  const race = (label: string, value: RaceId, side: Side, set: (id: RaceId) => void) => {
    const chosen = raceById.get(value)!
    return <div className="df-choice" role="group" aria-label={label}><span>{label}</span><div>{RACES.map(({ id, name }) => <button type="button" key={id} className="df-race" data-side={side} aria-pressed={id === value} onClick={() => set(id)}>
      <Glyph name={raceGlyph(id)} size={26} /><b>{name[locale]}</b></button>)}</div><small>{chosen.tip[locale]}{s('。', '. ')}<b>{chosen.gift.name[locale]}</b>{s('：', ': ')}{chosen.gift.tip[locale]}</small></div>
  }
  const choice = (label: string, value: string, options: readonly (readonly [string, string])[], tip: string, set: (value: string) => void) =>
    <div className="df-choice" role="group" aria-label={label}><span>{label}</span><div>{options.map(([id, name]) => <button type="button" key={id} aria-pressed={id === value} onClick={() => set(id)}>{name}</button>)}</div><small>{tip}</small></div>
  return <div className="df-veil"><section className="df-card-big df-start" aria-label={s('星际保卫战', 'Interstellar Defense')}>
    <Leave locale={locale} onLeave={onLeave} /><h2>{s('星际保卫战', 'Interstellar Defense')}</h2>
    <ul className="df-facts">
      <li><Glyph name="camp" size={20} /><span><b>{s('造兵营', 'Build camps')}</b>{s('兵自动出、自动打，攻下敌方核心就赢', 'Troops march and fight by themselves. Take the enemy core to win')}</span></li>
      <li><Glyph name="scale" size={20} /><span><b>{s('克制', 'Counters')}</b>{s('十五类兵互相克制。兵营随时能换编制', 'Fifteen kinds of troops, each beaten by others. Camps can change squads at any time')}</span></li>
      <li><Glyph name="radar" size={20} /><span><b>{s('造雷达', 'Build a radar')}</b>{s('看清敌军出什么兵，再照建议换兵', 'It sees what the enemy sends and says what to answer with')}</span></li>
      <li><Glyph name="robot" size={20} /><span><b>{s('嫌忙就托管', 'Let the aide help')}</b>{s('建造、换编、资源点、战术可以分开交给副官', 'Building, squads, places and tactics can each be handed over')}</span></li>
    </ul>
    <div className="df-free">
      {race(s('你的种族', 'Your race'), setup.race, 0, id => onChange({ ...setup, race: id }))}
      {race(s('对手种族', 'Enemy race'), setup.foe, 1, id => onChange({ ...setup, foe: id }))}
      <div className="df-choice df-lands" role="group" aria-label={s('地图', 'Map')}><span>{s('地图', 'Map')}<button type="button" onClick={onShuffle}><Glyph name="dice" size={15} />{s('换个地形', 'Reshuffle')}</button></span>
        <div>{MAPS.map(({ id, name }) => <button type="button" key={id} aria-pressed={id === map.id} onClick={() => onChange({ ...setup, map: id })}><Terrain map={id} layout={layout} />{name[locale]}</button>)}</div>
        <small>{map.tip[locale]}{s('。布局每局不同', '. The layout changes every time')}</small></div>
      {choice(s('难度', 'Difficulty'), band.id, BANDS.map(b => [b.id, b.name[locale]] as const), band.tip[locale] + (best ? s(`。最快 ${clock(best)}`, `. Best ${clock(best)}`) : ''), id => onChange({ ...setup, band: id }))}
    </div>
    <button type="button" ref={start} className="df-go" disabled={!ready} onClick={onStart}><Glyph name="swords" size={22} />{ready ? s('开战', 'To battle') : s('正在布置战场', 'Setting up the field')}</button>
  </section></div>
}

const Stars = ({ n, locale }: { n: number; locale: Locale }) => <span className="df-stars" role="img" aria-label={locale === 'zh' ? `${n} 颗星，共 3 颗` : `${n} of 3 stars`}>{[1, 2, 3].map(k => <i key={k} data-on={k <= n || undefined}><Glyph name="star" size={22} /></i>)}</span>
/** What opens with a level: soldiers for a camp, the building itself otherwise. */
function Fresh({ level, sheet, locale }: { level: LevelSpec; sheet: Portraits | null; locale: Locale }) {
  const all = newcomers(level)
  if (!all.length) return null
  return <div className="df-fresh"><h3>{locale === 'zh' ? '这一关新开放' : 'New in this battle'}</h3><ul>{all.map(def => {
    const units = def.crews && [...new Set(def.crews.map(crew => [...crew.troops].sort((a, b) => b.count * unitById.get(b.unit)!.power - a.count * unitById.get(a.unit)!.power)[0].unit))].map(id => unitById.get(id)!)
    return <li key={def.id}>{units ? units.map(unit => <Pic key={unit.id} sheet={sheet} id={face(0, unit.id)} fallback={klassGlyph(unit.klass)} />) : <Pic sheet={sheet} id={face(0, def.id)} fallback={buildGlyph(def)} />}<span><b>{def.name[locale]}</b><small>{units ? units.map(unit => unit.name[locale]).join(locale === 'zh' ? '、' : ', ') : def.tip[locale]}</small></span></li>
  })}</ul></div>
}
/** Whom the opponent opens with, and who of the own people is good against them. */
function Scouts({ level, sheet, locale }: { level: LevelSpec; sheet: Portraits | null; locale: Locale }) {
  const s = say(locale), all = scouted(level).slice(0, 3)
  if (!all.length) return null
  return <div className="df-scouts"><h3>{s('敌军阵容', 'What you are up against')}</h3><ul>{all.map(({ unit, answers }) => <li key={unit}><Pic sheet={sheet} id={face(1, UNITS[unit].id)} fallback={klassGlyph(UNITS[unit].klass)} /><p><b>{UNITS[unit].name[locale]}</b><Role klass={UNITS[unit].klass} locale={locale} /><small>{UNITS[unit].tip[locale]}</small></p>
    {answers.length > 0 && <span className="df-answered"><small>{s('怕你的', 'Fears your')}</small>{answers.map(k => <span key={k}><Pic sheet={sheet} id={face(0, UNITS[k].id)} fallback={klassGlyph(UNITS[k].klass)} />{UNITS[k].name[locale]}</span>)}</span>}</li>)}</ul></div>
}
/** What the third star takes, in words. */
const thirdStar = ({ par, config }: LevelSpec, locale: Locale) => config.hold ? locale === 'zh' ? `被拆的建筑不超过 ${par} 座` : `lose no more than ${par} buildings` : locale === 'zh' ? `${clock(par)} 内打完` : `finish within ${clock(par)}`
/** The word before a battle of the campaign: where, against whom, under which sky, and what is new. */
export function LevelCard({ level, locale, sheet, best, ready, onStart, onLeave }: { level: LevelSpec; locale: Locale; sheet: Portraits | null; best?: LevelRecord; ready: boolean; onStart: () => void; onLeave?: () => void }) {
  const s = say(locale), start = useRef<HTMLButtonElement>(null), { config, grade } = level, { hold } = config, map = MAPS.find(m => m.id === config.map)!, sky = config.sky && skyById.get(config.sky), lesson = grade === 'lesson', [, rival] = config.sides
  useEffect(() => { if (ready) start.current?.focus({ preventScroll: true }) }, [ready])
  const tale = TALES.find(o => o.race === level.race)!, races = [level.race, level.foe].map(id => raceById.get(id)!), standing = rival.ready?.length ?? 0, held = rival.holds?.map(({ kind }) => siteById.get(kind)!.name[locale]).join(s('、', ', '))
  const head = [standing > 0 && s(`${standing} 座建筑`, `${standing} building${standing > 1 ? 's' : ''}`), held && s(`占着${held}`, `holds: ${held}`)].filter(Boolean).join(s('，', ', '))
  return <div className="df-veil"><section className="df-card-big df-brief" aria-label={level.name[locale]}>
    <Leave locale={locale} onLeave={onLeave} /><p className="df-kicker"><b>{lesson ? s(`教学 ${level.index} / ${LESSONS}`, `Lesson ${level.index} of ${LESSONS}`) : <>{races[0].name[locale]} · {tale.name[locale]} {level.index}</>}</b>{!lesson && <em data-grade={grade}>{GRADES[grade][locale]}</em>}{best && <Stars n={best.stars} locale={locale} />}</p>
    <h2>{level.name[locale]}</h2><p className="df-tale">{level.story[locale]}</p>
    <div className="df-meet">
      <figure><Terrain map={config.map} layout={config.layout!} /><figcaption>{races.map((race, k) => <span key={k} data-side={k}><Glyph name={raceGlyph(race.id)} size={18} />{race.name[locale]}</span>)}</figcaption></figure>
      <ul className="df-facts">
        {hold && <li data-hold><Glyph name="gate" size={20} /><span><b>{s(`守到星门亮起：${clock(hold)}`, `Hold until the gate lights up: ${clock(hold)}`)}</b>{s('核心撑到充能结束就赢，提前攻下敌方核心也算', 'Your core has to last until it is charged. Taking the enemy core earlier counts as well')}</span></li>}
        <li><Glyph name="map" size={20} /><span><b>{map.name[locale]}</b>{map.tip[locale]}</span></li>
        {sky && <li data-sky={sky.id}><Glyph name={skyGlyph(sky.id)} size={20} /><span><b>{sky.name[locale]}</b>{folds(sky.tip[locale])}</span></li>}
        {!lesson && <li><Glyph name="swords" size={20} /><span><b>{s('对手：', 'Opponent: ')}{level.doctrine.name[locale]}</b>{folds(level.doctrine.tip[locale] + (head && s(`。开局就有 ${head}`, `. Starts with ${head}`)))}</span></li>}
        <li><Glyph name="star" size={20} /><span><b>{s('三颗星', 'Three stars')}</b>{folds(hold ? s(`守住、自己的核心保住 ${WHOLE * 100}%、${thirdStar(level, 'zh')}`, `Hold the gate, keep ${WHOLE * 100}% of your core, ${thirdStar(level, 'en')}`) : s(`攻下敌方核心、自己的核心保住 ${WHOLE * 100}%、${thirdStar(level, 'zh')}`, `Take the core, keep ${WHOLE * 100}% of yours, ${thirdStar(level, 'en')}`))}{best && !hold && s(`。最快 ${clock(best.seconds)}`, `. Best ${clock(best.seconds)}`)}</span></li>
      </ul>
    </div>
    {!lesson && <Scouts level={level} sheet={sheet} locale={locale} />}
    <Fresh level={level} sheet={sheet} locale={locale} />
    <button type="button" ref={start} className="df-go" disabled={!ready} onClick={onStart}><Glyph name="swords" size={22} />{ready ? s('开战', 'To battle') : s('正在布置战场', 'Setting up the field')}</button>
  </section></div>
}

export interface Verdict {
  won: boolean
  /** The quickest win before this one. */
  before?: number
  /** Stars of a level, and which of them. */
  stars?: number; core?: boolean; third?: boolean
}
/** Who did the most on both sides, with a bar for how much of it. */
function Honours({ battle, side, locale, sheet }: Pick<Desk, 'battle' | 'side' | 'locale' | 'sheet'>) {
  const s = say(locale)
  return <div className="df-honours">{[side, (1 - side) as Side].map(who => <section key={who} data-side={who}><h3>{who === side ? s('你的功臣', 'Your best') : s('敌军主力', 'Their best')}<small>{s('放倒的兵力', 'strength felled')}</small></h3>
    <ol>{heroes(battle, who).map(({ unit, felled, made, share }) => <li key={unit} style={hush({ '--share': share })}><Pic sheet={sheet} id={faceOf(who, unit)} fallback={klassGlyph(UNITS[unit].klass)} /><span><b>{UNITS[unit].name[locale]}<small>×{count(made)}</small></b><i aria-hidden="true" /></span><em>{count(felled)}</em></li>)}</ol></section>)}</div>
}
/** Where to go after a battle that has been won: on to the next one, or back to where one came from. */
export interface Onwards { more: boolean; go: () => void }
export function ResultCard({ battle, side, locale, sheet, level, title, verdict, next, onAgain, onSetup, onLeave }: Pick<Desk, 'battle' | 'side' | 'locale' | 'sheet'> & { level?: LevelSpec; title: string; verdict: Verdict; next?: Onwards; onAgain: () => void; onSetup?: () => void; onLeave?: () => void }) {
  const s = say(locale), own = battle.sides[side], foe = battle.sides[1 - side], { stats } = own, main = useRef<HTMLButtonElement | null>(null), won = !!level && verdict.won, onwards = won && !!next, held = !!battle.config.hold && verdict.won && foe.core.hp > 0
  const reasons = useMemo(() => verdictOf(battle, side), [battle, side]), tips = useMemo(() => verdict.won ? [] : advice(battle, side), [battle, side, verdict.won])
  useEffect(() => { main.current?.focus({ preventScroll: true }) }, [])
  const rows: [string, string][] = [[s('用时', 'Time'), clock(battle.time)], [s('派出士兵', 'Troops sent'), count(stats.made)], [s('击败敌军', 'Enemies defeated'), count(foe.stats.lost)], [s('占下资源点', 'Places taken'), String(stats.taken)], [s('摧毁建筑', 'Buildings razed'), String(stats.razed)], [s('换过编制', 'Squads changed'), String(stats.retools)]]
  return <div className="df-veil df-after"><section className="df-card-big" data-won={verdict.won || undefined} role="status" aria-label={verdict.won ? s('胜利', 'Victory') : s('战败', 'Defeat')}>
    <h2>{held ? s('星门亮了，守住了！', 'The gate is lit. You held it!') : verdict.won ? s('敌方核心已攻下！', 'The enemy core has fallen!') : s('核心失守', 'Your core has fallen')}</h2>
    <p className="df-kicker">{own.race.name[locale]}{s(' 对 ', ' against ')}{foe.race.name[locale]} · {title}</p>
    {verdict.won && level?.end && <p className="df-ending">{level.end[locale]}</p>}
    {won && <><Stars n={verdict.stars!} locale={locale} /><ul className="df-checks"><li data-on>{held ? s('守到星门亮起', 'Gate held') : s('攻下敌方核心', 'Enemy core taken')}</li><li data-on={verdict.core || undefined}>{s(`核心保住 ${WHOLE * 100}%`, `${WHOLE * 100}% of your core left`)}</li><li data-on={verdict.third || undefined}>{thirdStar(level, locale)}</li></ul></>}
    {verdict.won && !held && !!verdict.before && battle.time < verdict.before && clock(battle.time) !== clock(verdict.before) && <p className="df-record">{s(`新的最快纪录！之前是 ${clock(verdict.before)}`, `A new best time! It was ${clock(verdict.before)} before`)}</p>}
    {reasons.length > 0 && <ul className="df-reasons">{reasons.map(({ zh, en }) => <li key={en}>{s(zh, en)}</li>)}</ul>}
    <Honours battle={battle} side={side} locale={locale} sheet={sheet} />
    {tips.length > 0 && <div className="df-tips"><h3>{s('下一局试试', 'Try this next time')}</h3><ul>{tips.slice(0, 3).map(({ zh, en }) => <li key={en}>{s(zh, en)}</li>)}</ul></div>}
    <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <div className="df-ways">{onwards && <button type="button" className="df-go" ref={node => { main.current = node }} onClick={next.go}>{next.more ? s('下一关', 'Next battle') : s('回到选关', 'All battles')}<Icon name="next" /></button>}
      <button type="button" ref={node => { if (!onwards) main.current = node }} className={onwards ? 'df-plain' : 'df-go'} onClick={onAgain}><Icon name="refresh" />{s('再战一次', 'Fight again')}</button>
      {onSetup && <button type="button" className="df-plain" onClick={onSetup}>{s('更换设置', 'Change settings')}</button>}{onLeave && !(onwards && !next.more) && <button type="button" className="df-plain" onClick={onLeave}>{s('选关', 'All battles')}</button>}</div>
  </section></div>
}
