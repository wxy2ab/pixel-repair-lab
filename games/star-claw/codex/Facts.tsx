// What there is to know about the thing on the stage, read from the rules of the battle.
import type { ReactNode } from 'react'
import type { Locale } from '../../../src/shared/types'
import { CORE_COST, CORE_HP, CORE_INCOME, CORE_ZONE, coreForLevel, DEARER, LEVEL_HP, LEVEL_OUTPUT, outputOf, RANK_DAMAGE, RANK_HP, researchById, squadsOf, TOWER_POWER, unitById, upgradeCost } from '../../../src/web/minigames/star-claw/content'
import { CORE_GUN, DESPAIR, RAIN } from '../../../src/web/minigames/star-claw/engine'
import { Glyph, raceGlyph, siteGlyph, skyGlyph, TACTIC_GLYPH, type GlyphName } from '../../../src/web/minigames/star-claw/glyphs'
import { GARRISON, SITE_COST, TURRET_HP, TURRET_POWER } from '../../../src/web/minigames/star-claw/sites'
import { AIMS, ARMORS, FAMILIES, PREY } from '../../../src/web/minigames/star-claw/text'
import type { Gun, Squad, UnitDef } from '../../../src/web/minigames/star-claw/types'
import { words } from '../route'
import { TINT } from '../ui'
import { entryBy, gunsOf, KIND_NAMES, sourcesOf, type Entry, type Shelf } from './entries'
import { countersOf, duel, edge, preyOf, punch, reaches, TARGETS, type Match } from './paper'

type Say = (zh: string, en: string) => string
type Open = (entry: Entry) => void
const tidy = (v: number) => v >= 100 ? Math.round(v).toLocaleString('en-US') : v >= 10 ? String(Math.round(v * 10) / 10) : String(Math.round(v * 100) / 100)
export const kindGlyph: Record<Entry['kind'], GlyphName> = { light: 'swords', heavy: 'shield', air: 'drone', giant: 'star', camp: 'camp', tower: 'turret', hall: 'flask', core: 'flag', site: 'flag', tactic: 'aim', resort: 'mothership', sky: 'eye' }
export const glyphOf = ({ kind, id, tactic, resort, sky, site }: Entry): GlyphName => tactic || resort ? TACTIC_GLYPH[id] ?? 'aim' : sky ? skyGlyph(sky.id) : site ? siteGlyph(site.id) : kindGlyph[kind]
export const tintOf = (shelf: Shelf) => shelf === 'neutral' ? '#d9b981' : shelf === 'sky' ? '#a9c4ea' : TINT[shelf]

const Row = ({ name, children }: { name: string; children: ReactNode }) => <div><dt>{name}</dt><dd>{children}</dd></div>
const Block = ({ title, children }: { title: string; children: ReactNode }) => <section><h3>{title}</h3>{children}</section>
const Go = ({ entry, locale, open, children }: { entry: Entry; locale: Locale; open: Open; children?: ReactNode }) => <button type="button" className="sx-go" style={{ '--tint': tintOf(entry.shelf) } as React.CSSProperties} onClick={() => open(entry)}><Glyph name={glyphOf(entry)} size={16} /><b>{entry.name[locale]}</b>{children}</button>
const Price = ({ value }: { value: number }) => <span className="sx-price"><Glyph name="crystal" size={14} />{value}</span>

/** Damage against each kind of armour, as a share of the plain damage. */
const Versus = ({ guns, locale }: { guns: readonly Gun[]; locale: Locale }) => <ul className="sx-versus">{TARGETS.map(target => { const v = edge(guns, target); return <li key={target} data-mark={v === 0 ? 'none' : v > 1.05 ? 'more' : v < .95 ? 'less' : undefined}><span>{ARMORS[target][locale]}</span><b>{v === 0 ? words(locale)('打不到', 'no reach') : '×' + tidy(v)}</b></li> })}</ul>
function gunText(gun: Gun, s: Say, power = 1): string {
  const each = tidy(Math.round(gun.damage * power * 10) / 10), all = [
    gun.volley ? s(`一次 ${gun.volley} 发，每发 ${each}`, `${gun.volley} shots at once, ${each} each`) : s(`每次 ${each} 伤害`, `${each} damage a shot`), s(`${gun.every} 秒一次`, `every ${gun.every} s`), gun.range < 5 ? s('近身', 'close up') : gun.range > 100 ? s('打得到整张地图', 'reaches the whole map') : s(`射程 ${gun.range} 米`, `range ${gun.range} m`),
    s(PREY[gun.prey].zh, PREY[gun.prey].en.toLowerCase()), gun.splash && s(`炸开 ${gun.splash} 米`, `bursts over ${gun.splash} m`), gun.pierce && s(`再贯穿 ${gun.pierce} 米`, `goes on for ${gun.pierce} m`), gun.chain && s(`再跳 ${gun.chain} 个目标`, `leaps to ${gun.chain} more`),
    gun.slow && s(`减速 ${Math.round(gun.slow[0] * 100)}%，${gun.slow[1]} 秒`, `slows by ${Math.round(gun.slow[0] * 100)}% for ${gun.slow[1]} s`), gun.pool && s(`地上留一滩，${gun.pool[1]} 秒内每秒 ${tidy(gun.pool[2] * power)} 伤害`, `leaves a pool: ${tidy(gun.pool[2] * power)} damage/s for ${gun.pool[1]} s`), gun.blind && s('落在瞄准的地方，跑得快能躲开', 'lands where it was aimed, the quick get away'),
  ]
  return all.filter(Boolean).join(s('，', ', '))
}
const Guns = ({ guns, s, power }: { guns: readonly Gun[]; s: Say; power?: number }) => <ul className="sx-guns">{guns.map((gun, k) => <li key={k}>{guns.length > 1 && <b>{k ? s('副武器', 'Second gun') : s('主武器', 'Main gun')}</b>}{gunText(gun, s, power)}</li>)}</ul>
const Squads = ({ squads, locale, open }: { squads: readonly Squad[]; locale: Locale; open: Open }) => <p className="sx-links">{squads.map(({ unit, count }) => <Go key={unit} entry={entryBy.get('unit:' + unit)!} locale={locale} open={open}><i>×{count}</i></Go>)}</p>

/** Why one has the better of the other, in a few words. */
function because({ gives, gets }: Match, s: Say, lost = false) {
  const out = [gives > 1.05 ? s(`伤害 ×${tidy(gives)}`, `damage ×${tidy(gives)}`) : '', gets === 0 ? lost ? s('还不了手', 'cannot answer') : s('你打不到', 'out of your reach') : gets < .95 ? s(`只挨 ×${tidy(gets)}`, `takes ×${tidy(gets)}`) : '']
  return out.filter(Boolean).join(s('，', ', '))
}
function UnitFacts({ unit, level, locale, open }: { unit: UnitDef; level: number; locale: Locale; open: Open }) {
  const s = words(locale), hp = unit.hp * RANK_HP[level - 1], power = RANK_DAMAGE[level - 1], sources = sourcesOf(unit.id), foes = countersOf(unit), prey = preyOf(unit), list = (matches: Match[], lost: boolean) => <ul className="sx-matches">{matches.map(match => <li key={match.unit.id}><Go entry={entryBy.get('unit:' + match.unit.id)!} locale={locale} open={open}><small>{because(match, s, lost)}</small></Go></li>)}</ul>
  return <>
    <dl className="sx-numbers">
      <Row name={s('生命', 'Health')}>{tidy(Math.round(hp))}</Row><Row name={s('每秒伤害', 'Damage/s')}>{tidy(Math.round(punch(unit.guns) * power * 10) / 10)}</Row><Row name={s('射程', 'Range')}>{Math.max(...unit.guns.map(gun => gun.range))}<small>{s('米', 'm')}</small></Row>
      <Row name={s('护甲', 'Armour')}>{ARMORS[unit.armor][locale]}</Row><Row name={s('速度', 'Speed')}>{unit.speed}<small>{s('米/秒', 'm/s')}</small></Row><Row name={s('兵力', 'Strength')}>{unit.power}</Row>
    </dl>
    {unit.power !== 1 && <p className="sx-note">{s(`按兵力算，它抵 ${unit.power} 名步枪兵。`, `By strength it is worth ${unit.power} riflemen.`)}</p>}
    <Block title={s('武器', 'Weapons')}><Guns guns={unit.guns} s={s} power={power} /><Versus guns={unit.guns} locale={locale} /></Block>
    {foes.length > 0 && <Block title={s('谁克它', 'Beaten by')}>{list(foes, false)}</Block>}
    {prey.length > 0 && <Block title={s('它克谁', 'Good against')}>{list(prey, true)}</Block>}
    <p className="sx-note">{s('按护甲倍率、能否打到和同等兵力推算，每族只列最明显的一个。射程、走位和溅射没算在内。', 'Worked out from armour multipliers, reach into the air and equal strength; the clearest case of every race. Range, movement and bursts are left out.')}</p>
    <Block title={s('从哪来', 'Where it comes from')}>{sources.length ? <ul className="sx-sources">{sources.map(({ entry, from }) => <li key={entry.key}><Go entry={entry} locale={locale} open={open} /><span>{entry.build ? s(`核心 ${Math.max(entry.build.core, from === 3 ? coreForLevel(3) : 1)} 级，${from === 3 ? '兵营升到 3 级' : '造好就出'}`, `core level ${Math.max(entry.build.core, from === 3 ? coreForLevel(3) : 1)}, ${from === 3 ? 'camp at level 3' : 'from the start'}`) : KIND_NAMES[entry.kind][locale]}</span></li>)}</ul>
      : <p>{s('守着没人占的资源点', 'Guards places that nobody holds')}</p>}</Block>
  </>
}
function BuildFacts({ entry, level, locale, open }: { entry: Entry; level: number; locale: Locale; open: Open }) {
  const s = words(locale), { build, race, kind } = entry, core = kind === 'core'
  if (core) return <>
    <dl className="sx-numbers"><Row name={s('耐久', 'Durability')}>{tidy(CORE_HP[level - 1])}</Row><Row name={s('每秒收入', 'Income/s')}>{CORE_INCOME[level - 1]}</Row><Row name={s('基地半径', 'Base radius')}>{CORE_ZONE[level - 1]}<small>{s('米', 'm')}</small></Row><Row name={s('升到这一级', 'Price of this level')}>{level > 1 ? <Price value={CORE_COST[level - 2]} /> : s('开局就有', 'from the start')}</Row></dl>
    <Block title={s('自卫火力', 'Its own gun')}><Guns guns={[race!.core.gun]} s={s} power={1 + CORE_GUN * (level - 1)} /></Block>
    <Block title={s('种族天赋', 'Gift of the race')}><p><b>{race!.gift.name[locale]}</b> {race!.gift.tip[locale]}</p></Block></>
  const def = build!, gun = def.gun, total = def.cost + Array.from({ length: kind === 'hall' ? 0 : level - 1 }, (_, k) => upgradeCost(def, k + 1)).reduce((a, b) => a + b, 0), power = TOWER_POWER[level - 1]
  return <>
    <dl className="sx-numbers">
      <Row name={s('造价', 'Price')}><Price value={def.cost} /></Row>{kind !== 'hall' && level > 1 && <Row name={s(`升到 ${level} 级共`, `Up to level ${level}`)}><Price value={total} /></Row>}<Row name={s('核心等级', 'Core level')}>{Math.max(def.core, kind === 'hall' ? 1 : coreForLevel(level))}</Row><Row name={s('耐久', 'Durability')}>{tidy(def.hp * (kind === 'hall' ? 1 : LEVEL_HP[level - 1]))}</Row>
      {def.troops && <><Row name={s('出兵间隔', 'Squad every')}>{tidy(def.period! / LEVEL_OUTPUT[level - 1])}<small>{s('秒', 's')}</small></Row><Row name={s('每秒兵力', 'Strength/s')}>{tidy(outputOf(def, level))}</Row></>}
      {gun && <><Row name={s('每秒伤害', 'Damage/s')}>{tidy(punch([gun]) * power)}</Row><Row name={s('目标', 'Targets')}>{AIMS[gun.aim][locale]}</Row>{gun.raze && <Row name={s('对建筑每发', 'Per shot at buildings')}>{tidy(gun.raze * power)}</Row>}</>}
    </dl>
    {def.troops && <Block title={s('派出的兵', 'Sends')}><Squads squads={squadsOf(def, level)} locale={locale} open={open} />{level < 3 && <p className="sx-note">{s('升到 3 级还会来：', 'From level 3 also: ')}{def.troops[1].count} × {unitById.get(def.troops[1].unit)!.name[locale]}</p>}</Block>}
    {gun && <Block title={s('武器', 'Weapon')}><Guns guns={[gun]} s={s} power={power} /><Versus guns={[gun]} locale={locale} /></Block>}
    {def.research && <Block title={s('能研发', 'Research')}><ul className="sx-research">{def.research.map(id => { const o = researchById.get(id)!; return <li key={id}><p><b>{o.name[locale]}</b><Price value={o.cost} /></p><small>{o.tip[locale]}{s('，', ', ')}{s(`${o.seconds} 秒`, `${o.seconds} s`)}{o.core ? s(`，核心 ${o.core} 级`, `, core level ${o.core}`) : ''}{o.after ? s(`，先完成${researchById.get(o.after)!.name.zh}`, `, after ${researchById.get(o.after)!.name.en}`) : ''}</small></li> })}</ul></Block>}
    <p className="sx-note">{def.limit ? s('同一时间只能有一座。', 'Only one at a time.') : s(`同种建筑抢同一批零件，每多一座贵 ${Math.round((DEARER - 1) * 100)}%。`, `Buildings of one kind need the same parts: each further one costs ${Math.round((DEARER - 1) * 100)}% more.`)}</p></>
}
function SiteFacts({ entry, level, locale }: { entry: Entry; level: number; locale: Locale }) {
  const s = words(locale), { site } = entry
  if (!site) return <><dl className="sx-numbers"><Row name={s('耐久', 'Durability')}>{tidy(TURRET_HP[level - 1])}</Row><Row name={s('每秒伤害', 'Damage/s')}>{tidy(punch(gunsOf(entry)) * TURRET_POWER[level - 1])}</Row></dl><Block title={s('武器', 'Weapon')}><Guns guns={gunsOf(entry)} s={s} power={TURRET_POWER[level - 1]} /></Block></>
  return <><dl className="sx-numbers"><Row name={s('类别', 'Kind')}>{FAMILIES[site.family][locale]}</Row><Row name={s('驻军上限', 'Garrison')}>{GARRISON[level - 1]}</Row><Row name={s('炮塔', 'Turrets')}>{level}</Row></dl>
    <Block title={s('占下以后', 'Once it is yours')}><ol className="sx-gives">{site.gives.map((text, k) => <li key={k} data-on={k + 1 === level || undefined}><b>{k + 1}</b><span>{text[locale]}</span>{k > 0 && <Price value={SITE_COST[k - 1]} />}</li>)}</ol></Block></>
}
function PowerFacts({ entry, locale, open }: { entry: Entry; locale: Locale; open: Open }) {
  const s = words(locale), { tactic, resort, sky } = entry
  if (tactic) return <><dl className="sx-numbers"><Row name={s('充能', 'Charges in')}>{tactic.charge}<small>{s('秒', 's')}</small></Row>{tactic.seconds && <Row name={s('持续', 'Lasts')}>{tactic.seconds}<small>{s('秒', 's')}</small></Row>}{tactic.area && <Row name={s('范围', 'Radius')}>{tactic.area}<small>{s('米', 'm')}</small></Row>}{tactic.effect === 'strike' && <><Row name={s('每发伤害', 'Each blow')}>{tidy(tactic.amount! * RAIN.troops)}</Row><Row name={s('对建筑每发', 'At buildings')}>{tidy(tactic.amount! * RAIN.buildings)}</Row></>}</dl>{tactic.effect === 'strike' && <p>{s(`一轮 ${RAIN.blows} 发，一发接一发散落在圈内。`, `${RAIN.blows} blows, one after the other, scattered over the circle.`)}</p>}{tactic.troops && <Block title={s('带来的兵', 'Brings')}><Squads squads={tactic.troops} locale={locale} open={open} /></Block>}</>
  if (resort) return <><dl className="sx-numbers"><Row name={s('次数', 'Uses')}>{s('每局一次', 'once a battle')}</Row></dl><p>{s(`前线的每个敌军立刻失去 ${DESPAIR.share * 100}% 生命，再受 ${tidy(resort.damage * DESPAIR.flat)} 点伤害。兵力被压到绝境时才能动用。`, `Every enemy at the front loses ${DESPAIR.share * 100}% of its health at once and takes ${tidy(resort.damage * DESPAIR.flat)} damage on top. Opens only for an army on the brink.`)}</p><Block title={s('带来的兵', 'Brings')}><Squads squads={resort.troops} locale={locale} open={open} /></Block></>
  const beat = sky!.beat
  return beat ? <dl className="sx-numbers"><Row name={s('首次', 'First after')}>{beat[0]}<small>{s('秒', 's')}</small></Row><Row name={s('间隔', 'Then every')}>{beat[1]}<small>{s('秒', 's')}</small></Row>{beat[2] > 0 && <Row name={s('持续', 'Lasts')}>{beat[2]}<small>{s('秒', 's')}</small></Row>}</dl> : <p className="sx-note">{s('整场战斗都有效。', 'Holds for the whole battle.')}</p>
}
export function Facts({ entry, level, locale, open }: { entry: Entry; level: number; locale: Locale; open: Open }) {
  const { unit, build, kind } = entry
  return unit ? <UnitFacts unit={unit} level={level} locale={locale} open={open} /> : build || kind === 'core' ? <BuildFacts entry={entry} level={level} locale={locale} open={open} /> : kind === 'site' ? <SiteFacts entry={entry} level={level} locale={locale} /> : <PowerFacts entry={entry} locale={locale} open={open} />
}

/** Two kinds of troops next to each other. */
export function Versuses({ a, b, locale }: { a: Entry; b: Entry; locale: Locale }) {
  const s = words(locale), one = a.unit!, two = b.unit!, { a: own, b: foe, verdict } = duel(one, two), far = (unit: UnitDef) => Math.max(...unit.guns.map(gun => gun.range)), heads = (x: UnitDef, y: UnitDef) => tidy(Math.max(1, y.power / x.power)), percent = (v: number) => tidy(v * 100) + '%'
  const rows: [string, number, number][] = [[s('生命', 'Health'), Math.round(one.hp), Math.round(two.hp)], [s('每秒伤害', 'Damage/s'), punch(one.guns), punch(two.guns)], [s('射程', 'Range'), far(one), far(two)], [s('速度', 'Speed'), one.speed, two.speed], [s('兵力', 'Strength'), one.power, two.power]]
  const line = (from: Entry, to: Entry) => { const v = edge(from.unit!.guns, to.unit!.armor); return <li key={from.key + to.key}><b>{from.name[locale]}</b><span>{v === 0 ? s(`打不到${ARMORS[to.unit!.armor].zh}目标`, `cannot hit ${ARMORS[to.unit!.armor].en.toLowerCase()} targets`) : s(`对${ARMORS[to.unit!.armor].zh} ×${tidy(v)}`, `×${tidy(v)} against ${ARMORS[to.unit!.armor].en.toLowerCase()}`)}</span></li> }
  const winner = verdict === 'a' ? a : verdict === 'b' ? b : null
  return <div className="sx-compare">
    <div className="sx-heads"><b data-who="a">{a.name[locale]}</b><b data-who="b">{b.name[locale]}</b></div>
    <ul className="sx-bars">{rows.map(([name, x, y]) => { const most = Math.max(x, y); return <li key={name}><i style={{ '--at': x / most } as React.CSSProperties} data-who="a" /><b>{tidy(x)}</b><span>{name}</span><b>{tidy(y)}</b><i style={{ '--at': y / most } as React.CSSProperties} data-who="b" /></li> })}</ul>
    <Block title={s('纸面胜负', 'On paper')}><p className="sx-verdict">{winner ? s(`${winner.name.zh}占优`, `${winner.name.en} has the edge`) : verdict === 'even' ? s('不相上下', 'Evenly matched') : s('谁也打不到谁', 'Neither can hit the other')}</p>
      <ul className="sx-lines">{line(a, b)}{line(b, a)}</ul>
      {verdict !== 'none' && <p>{s(`兵力相同就是 ${heads(one, two)} 个${a.name.zh}对 ${heads(two, one)} 个${b.name.zh}，每秒各打掉对方 ${percent(own)} 和 ${percent(foe)}。`, `Equal strength means ${heads(one, two)} × ${a.name.en} against ${heads(two, one)} × ${b.name.en}. They shoot down ${percent(own)} and ${percent(foe)} of each other a second.`)}</p>}
      <p className="sx-note">{s('按 1 级装备算。射程、速度和溅射都没算在内。', 'In gear of level 1. Range, speed and bursts are left out.')}</p></Block>
    {!reaches(one.guns[0], two.armor) && one.guns.length < 2 && <p className="sx-note">{s(`${a.name.zh}要靠队友对付${b.name.zh}。`, `${a.name.en} needs others to deal with ${b.name.en}.`)}</p>}
  </div>
}
export { raceGlyph }
