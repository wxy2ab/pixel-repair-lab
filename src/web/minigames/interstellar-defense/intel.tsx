// What the radar tells the player: what the enemy has sent out, whom that hurts, and what to send against it. A corner of the
// screen carries the gist of it, the sheet has the whole report with one button for every answer.
import { useState } from 'react'
import type { Locale } from '../../../shared/types'
import { RETOOL, UNITS } from './content'
import { rivals } from './counters'
import { QUARRY, WEAK } from './crowd'
import { hush, Pic, Price, Rivals, Role, say, Sheet, type Desk } from './desk'
import type { Battle } from './engine'
import { Glyph, klassGlyph } from './glyphs'
import { KLASSES } from './klass'
import { face, faceOf } from './portraits'
import { advise, castOf, type Advice, type Report } from './radar'
import { t, type Klass, type Side } from './types'

/** More answers than this at a time are only confusing, and an army smaller than this does not say much yet. */
const MOST = 4, FEW = 20
/** So many kinds of enemies stand above the advice, and so many can be unfolded. */
const FIRST = 3, ALL = 6
const more = (factor: number) => Math.round((factor - 1) * 100) + '%'
export function answers(battle: Battle, side: Side): Advice[] {
  const { report } = battle.sides[side]
  return report && report.power > FEW && !battle.lacks('crews') ? advise(battle, side, report.mix).slice(0, MOST) : []
}
/** What there is to say when nothing should be changed: too early to tell, no squad would do better, or all is well. */
const still = ({ power, threat }: Report) => power <= FEW ? { glyph: 'eye' as const, brief: t('敌军还很少', 'Too few to tell'), text: t('敌军还太少，看不出他们的打法。等下一圈扫描。', 'There are too few enemies to read their plan. Wait for the next sweep.') }
  : threat ? { glyph: 'up' as const, brief: t('没有更好的编制', 'No better squad'), text: t('没有更好的编制可换了。升级兵营、给士兵练兵，靠实力压过去。', 'No other squad would do better. Upgrade your camps and drill your soldiers to come out on top.') }
    : { glyph: 'shield' as const, brief: t('编制对路', 'Well matched'), text: t('现在的编制正好对付得了敌军，保持住。', 'Your squads are just right against this enemy. Keep it up.') }
const post = (battle: Battle, side: Side) => battle.structs.find(s => s.side === side && s.def?.role === 'radar')
export const radarOf = (battle: Battle, side: Side) => battle.sides[side].race.builds.find(def => def.role === 'radar')!

export function Radar({ battle, side, locale, glow, open, helped, aside, onOpen, onBuild }: Omit<Desk, 'sheet'> & { open: boolean; helped: boolean; aside: boolean; onOpen: () => void; onBuild: () => void }) {
  const s = say(locale), own = battle.sides[side], def = radarOf(battle, side), { report } = own
  if (battle.lacks('radar')) return null
  if (!post(battle, side)) return <button type="button" className="df-intel" data-state="none" data-aside={aside || undefined} data-glow={glow('radar')} onClick={onBuild}><Glyph name="radar" size={24} />
    <span><b>{s('造一座雷达', 'Put up a radar')}</b><small>{s('看清敌军，照出弱点', 'See the enemy and his weak points')}</small></span><Price value={battle.buildPrice(side, def)} short={own.gold < battle.buildPrice(side, def)} /></button>
  if (!report || report.power < 1) return <button type="button" className="df-intel" data-state="first" data-aside={aside || undefined} onClick={onOpen} style={hush({ '--done': own.sweep })}><i className="df-dish"><Glyph name="radar" size={22} /></i>
    <span><b>{report ? s('还没发现敌军', 'No enemies in sight') : s('第一圈扫描中', 'First sweep under way')}</b><small>{Math.round(own.sweep * 100)}%</small></span></button>
  const { threat } = report, list = answers(battle, side)
  return <button type="button" className="df-intel" aria-expanded={open} data-aside={aside || undefined} data-glow={glow('radar')} onClick={onOpen} style={hush({ '--done': own.sweep })} title={s('雷达报告（R）', 'Radar report (R)')}>
    <i className="df-dish"><Glyph name="radar" size={22} /></i>
    <span className="df-mix">{report.seen.slice(0, 4).map(({ klass, share }) => <span key={klass} title={KLASSES[klass].name[locale]}><Glyph name={klassGlyph(klass)} size={18} /><small>{KLASSES[klass].name[locale]}</small><b>{Math.round(share * 100)}%</b></span>)}</span>
    {threat && <span className="df-threat"><Glyph name="warning" size={15} />{UNITS[threat.unit].name[locale]}<i>{s('克制你的', 'beats your')}</i>{UNITS[threat.victim].name[locale]}</span>}
    <em data-none={!list.length || undefined}>{helped ? <><Glyph name="robot" size={14} /><span>{s('副官在应对', 'Aide is on it')}</span></> : list.length ? s(`${list.length} 条对策`, `${list.length} answer${list.length > 1 ? 's' : ''}`) : <><Glyph name={still(report).glyph} size={14} /><span>{still(report).brief[locale]}</span></>}</em>
  </button>
}

/** An answer in words: what to change, and why it works. */
export function answerText({ k, def, crew, unit, against, why }: Advice, locale: Locale): [what: string, reason: string] {
  const s = say(locale), squad = def.crews?.[crew], name = def.name[locale]
  return [k === 'crew' ? s(`${name}改出「${squad!.name.zh}」`, `${name}: change to ${squad!.name.en}`) : s(`造${name}`, `Put up ${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`) + (squad ? s(`，出「${squad.name.zh}」`, `, sending ${squad.name.en}`) : ''),
    against < 0 ? why[locale] : (unit < 0 ? name : UNITS[unit].name[locale]) + s('打', ' against ') + UNITS[against].name[locale] + s('：', ': ') + why[locale]]
}
export function RadarSheet({ battle, side, locale, sheet, glow, away, marked, helped, onMark, onFind, onAnswer, onAll, onHelp, onBuild, onWheel, onClose }: Desk & {
  away: boolean; marked: Klass | null; helped: boolean; onMark: (klass: Klass) => void; /** Where the camp stands that a piece of advice is about. */ onFind: (struct: number) => void; onAnswer: (advice: Advice) => void; onAll: (list: readonly Advice[]) => void; onHelp: () => void; onBuild: () => void; onWheel: () => void; onClose: () => void
}) {
  const s = say(locale), own = battle.sides[side], foe = (1 - side) as Side, cast = castOf(battle, side), { report } = own, def = radarOf(battle, side), stands = post(battle, side), list = answers(battle, side), swaps = list.filter(({ k }) => k === 'crew'), swap = list.findIndex(({ k }) => k === 'crew'), ago = report ? Math.floor(battle.time - report.at) : 0
  const [whole, setWhole] = useState(false), rest = Math.min(ALL, report?.seen.length ?? 0) - FIRST
  const pic = <Pic sheet={sheet} id={face(side, def.id, stands ? 1 + Math.min(3, own.sees.size) : 1)} fallback="radar" />
  if (!stands) return <Sheet locale={locale} away={away} kind="intel" title={s('没有雷达', 'No radar')} sub={def.tip[locale]} pic={pic} onClose={onClose}><div className="df-tools"><button type="button" className="df-main" disabled={own.gold < battle.buildPrice(side, def)} onClick={onBuild}><Glyph name="radar" /><span><b>{s(`造${def.name.zh}`, `Put up the ${def.name.en}`)}</b></span><Price value={battle.buildPrice(side, def)} short={own.gold < battle.buildPrice(side, def)} /></button></div></Sheet>
  return <Sheet locale={locale} away={away} kind="intel" title={s('雷达报告', 'Radar report')} pic={pic} onClose={onClose}
    sub={report ? <><span>{s(`敌军 ${report.heads} 人，兵力 ${Math.round(report.power)}`, `${report.heads} enemies, strength ${Math.round(report.power)}`)}</span><span>{ago < 2 ? s('刚刚扫描', 'Just swept') : s(`${ago} 秒前扫描`, `Swept ${ago} s ago`)}</span></> : s('第一圈还没扫完', 'The first sweep is not over yet')}>
    <div className="df-hp df-sweep"><i style={{ width: own.sweep * 100 + '%' }} /><span>{s('下一圈扫描', 'Next sweep')}</span></div>
    {report && report.seen.length > 0 && <div className="df-force"><h3>{s('敌军部署', 'What the enemy has')}<small>{s('点一类，战场上会标出来', 'Tap a kind to point it out in the field')}</small></h3>
      {report.seen.slice(0, whole ? ALL : FIRST).map(({ klass, share, heads, unit }) => <button type="button" key={klass} aria-pressed={marked === klass} onClick={() => onMark(klass)} style={hush({ '--share': share })}><Pic sheet={sheet} id={faceOf(foe, unit)} fallback={klassGlyph(klass)} />
        <span><span className="df-force-name"><b>{UNITS[unit].name[locale]}</b><Role klass={klass} locale={locale} /><em>{Math.round(share * 100)}%<small>{s(` ${heads} 人`, ` ${heads}`)}</small></em></span><i aria-hidden="true" /><Rivals units={rivals(unit, cast).bad.slice(0, 3)} good={false} sheet={sheet} side={side} locale={locale} /></span></button>)}
      {rest > 0 && <button type="button" className="df-unfold" aria-expanded={whole} onClick={() => setWhole(!whole)}>{whole ? s('收起', 'Show fewer') : s(`还有 ${rest} 类`, `${rest} more`)}</button>}
      <p className="df-locked"><Glyph name="aim" size={16} />{s(`弱点现形：克制敌人的兵，每一击多打 ${more(WEAK)}`, `Weak points laid bare: whoever beats an enemy hits it ${more(WEAK)} harder`)}</p>
      {own.quarry && <p className="df-locked"><Glyph name="aim" size={16} />{s(`已锁定${KLASSES[own.quarry].name.zh}：全军对它伤害 +${more(QUARRY)}`, `Locked on ${KLASSES[own.quarry].name.en.toLowerCase()} troops: +${more(QUARRY)} damage against them`)}</p>}</div>}
    {report?.camps && report.camps.length > 0 && <div className="df-next"><h3>{s('敌方兵营在准备', 'What its camps prepare')}</h3><p>{report.camps.map(({ def: camp, crew, level, changing }, k) => <span key={k} data-changing={changing || undefined} title={camp.name[locale]}><Pic sheet={sheet} id={face(foe, crew.troops[crew.troops.length - 1].unit, level)} fallback="camp" />{crew.name[locale]}{level > 1 && <i>{'▴'.repeat(level - 1)}</i>}{changing && <small>{s('换编中', 'changing')}</small>}</span>)}</p></div>}
    {report && !battle.lacks('crews') && <div className="df-answers" data-glow={swap < 0 ? glow('answers') : undefined}><h3>{s('怎么应对', 'How to answer')}</h3>
      {report.threat && <p className="df-threat"><Glyph name="warning" size={16} />{UNITS[report.threat.unit].name[locale]}<i>{s('克制你的', 'beats your')}</i>{UNITS[report.threat.victim].name[locale]}</p>}
      {list.map((advice, n) => { const [what, reason] = answerText(advice, locale), { k, def: to, crew, unit } = advice, price = k === 'build' ? battle.buildPrice(side, to) : 0, pic = <Pic sheet={sheet} id={face(side, unit < 0 ? to.id : UNITS[unit].id)} fallback={unit < 0 ? 'turret' : klassGlyph(UNITS[unit].klass)} />
        return <div className="df-answer" key={k + to.id + advice.struct + crew}>{k === 'crew' ? <button type="button" className="df-find" aria-label={s('看看是哪座兵营', 'Show me this camp')} title={s('看看是哪座兵营', 'Show me this camp')} onClick={() => onFind(advice.struct)}>{pic}<Glyph name="aim" size={15} /></button> : pic}
          <p><b>{what}</b><small>{reason}</small>{k === 'crew' && <small className="df-terms">{s(`不花晶矿，换装 ${RETOOL} 秒`, `Free, ${RETOOL} s to change over`)}</small>}</p>
          <button type="button" disabled={own.gold < price} data-glow={n === swap ? glow('answers') : undefined} onClick={() => onAnswer(advice)}>{price ? <Price value={price} short={own.gold < price} /> : s('照办', 'Do it')}</button></div> })}
      {!list.length && <p className="df-fine"><Glyph name={still(report).glyph} size={18} />{still(report).text[locale]}</p>}
      <div className="df-answer-ways">{swaps.length > 1 && <button type="button" onClick={() => onAll(swaps)}><Glyph name="swap" size={18} />{s('编制全部照办', 'Change them all')}</button>}
        <button type="button" aria-pressed={helped} onClick={onHelp}><Glyph name="robot" size={18} />{helped ? s('副官在换编', 'The aide does it') : s('以后都交给副官', 'Leave it to the aide')}</button>
        <button type="button" onClick={onWheel}><Glyph name="scale" size={18} />{s('克制表', 'All counters')}</button></div></div>}
    {report && !report.camps && <p className="df-note">{s('在雷达里研发「敌情预测」，还能看到敌方兵营正在准备什么。', 'Research the forecast at the radar to see what the enemy camps prepare.')}</p>}
  </Sheet>
}
