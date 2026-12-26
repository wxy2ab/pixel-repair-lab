import { useMemo, useState } from 'react'
import type { Locale } from '../../src/shared/types'
import { buildById, raceById, tacticById, unitById } from '../../src/web/minigames/star-claw/content'
import { Glyph, type GlyphName } from '../../src/web/minigames/star-claw/glyphs'
import { getLevel, WHOLE } from '../../src/web/minigames/star-claw/levels'
import { siteById } from '../../src/web/minigames/star-claw/sites'
import { clock, count } from '../../src/web/minigames/star-claw/text'
import type { SiteKind } from '../../src/web/minigames/star-claw/types'
import { Epilogue } from './campaign/Epilogue'
import { Chart } from './Chart'
import { leftWith } from './expedition/run'
import { Medals } from './honours/Medals'
import { column, type Moment, type Report, type SideReport, type UnitScore } from './chronicle'
import { kindOf, titleOf } from './names'
import { onward } from './onward'
import { words, type PageProps } from './route'
import { Button, Page, Panel, RaceMark, StarRow } from './ui'

export const nameOfScore = (id: string, race: SideReport['race'], locale: Locale) => unitById.get(id)?.name[locale] ?? buildById.get(id)?.name[locale] ?? (id === 'core' ? raceById.get(race)!.core.name[locale] : id === 'turret' ? locale === 'zh' ? '资源点炮塔' : 'Turrets of places' : raceById.get(race)!.gift.name[locale])
/** Why it ended, and who did it. Everybody should understand the result from this alone. */
export function reasonOf(report: Report, locale: Locale): string {
  const s = words(locale), [own, foe] = report.sides, [best, worst] = report.won ? [own, foe] : [foe, own], did = (u: UnitScore) => u.harm + u.siege
  // Towers count as well, and buildings do too: the same sum as in the list of who did the work.
  const all = [...best.units, ...best.towers], ace = [...all].sort((a, b) => did(b) - did(a))[0], name = ace && nameOfScore(ace.id, best.race, locale)
  const breaker = [...all].sort((a, b) => b.siege - a.siege)[0], ram = breaker?.siege ? nameOfScore(breaker.id, best.race, locale) : null
  const how = report.cause === 'mission' ? s('任务完成，敌方核心自行瓦解。', 'The task was done and the enemy core gave up.') : report.cause === 'burned' ? report.won ? s('恒星风暴烧毁了敌方核心，因为它的战线被压得更靠后。', 'The star storm burned the enemy core, whose lines had been pushed back further.') : s('恒星风暴烧毁了你的核心，因为你的战线被压得更靠后。', 'The star storm burned your core, because your lines had been pushed back further.')
    : ram ? report.won ? s(`你的${ram}拆建筑最多，攻破了敌方核心。`, `Your ${ram} did most of the work on buildings and broke the core.`) : s(`敌方${ram}拆建筑最多，攻破了你的核心。`, `The enemy's ${ram} did most of the work on buildings and broke your core.`) : ''
  const why = ace ? s(`${name}贡献最大，共打出 ${count(did(ace))} 伤害。`, `${name} did most: ${count(did(ace))} damage in all.`) : '', ratio = best.earned / Math.max(1, worst.earned), rich = ratio > 2 ? s(`${report.won ? '你' : '对手'}挣的晶矿是对方的 ${ratio.toFixed(1)} 倍。`, `${report.won ? 'You' : 'The enemy'} earned ${ratio.toFixed(1)} times the crystals.`) : ratio > 1.25 ? s(`${report.won ? '你' : '对手'}多挣了 ${Math.round((best.earned / Math.max(1, worst.earned) - 1) * 100)}% 晶矿。`, `${report.won ? 'You' : 'The enemy'} earned ${Math.round((best.earned / Math.max(1, worst.earned) - 1) * 100)}% more crystals.`) : best.held > worst.held * 1.4 + 60 ? s(`${report.won ? '你' : '对手'}占住资源点的时间更长。`, `${report.won ? 'You' : 'The enemy'} held places for much longer.`) : ''
  return [how, why, rich].filter(Boolean).join(locale === 'zh' ? '' : ' ')
}
const LOOKS: Record<Moment['k'], GlyphName> = { fire: 'swords', capture: 'flag', lost: 'cancel', cast: 'beam', giant: 'robot', resort: 'rage', storm: 'nova', burning: 'flare', coreup: 'up', raze: 'cancel', crate: 'cargo', colossus: 'skygun', chest: 'cargo', coreDown: 'star', mission: 'star' }
function momentText({ k, side, id, n }: Moment, report: Report, locale: Locale) {
  const s = words(locale), who = side === 0 ? s('我方', 'You') : s('敌方', 'The enemy'), race = raceById.get(report.sides[side === 1 ? 1 : 0].race)!, place = siteById.get(id as SiteKind)?.name[locale] ?? id
  switch (k) {
    case 'fire': return s('两军首次交火', 'The armies open fire')
    case 'capture': return s(`${who}占下${place}`, `${who} took: ${place}`)
    case 'lost': return s(`${who}丢掉${place}`, `${who} lost: ${place}`)
    case 'cast': return s(`${who}施放${tacticById.get(id)?.name.zh ?? id}`, `${who} cast ${tacticById.get(id)?.name.en ?? id}`)
    case 'giant': return s(`${who}第一台${unitById.get(id)?.name.zh}登场`, `${who} fielded the first ${unitById.get(id)?.name.en}`)
    case 'resort': return s(`${who}发动绝境反击：${race.resort.name.zh}`, `${who} used the last resort: ${race.resort.name.en}`)
    case 'storm': return s('恒星风暴逼近，建筑变脆', 'The star storm closes in, buildings grow brittle')
    case 'burning': return s('两座核心开始被风暴灼烧', 'Both cores begin to burn')
    case 'coreup': return s(`${who}核心升到 ${n} 级`, `${who} raised the core to level ${n}`)
    case 'raze': return s(`${who}摧毁${buildById.get(id)?.name.zh ?? '建筑'}`, `${who} razed: ${buildById.get(id)?.name.en ?? 'building'}`)
    case 'crate': return s(`${who}抢到补给舱`, `${who} took a supply capsule`)
    case 'colossus': return s('歼星炮开火', 'The world-breaker fires')
    case 'chest': return s('打开了隐藏宝箱，本局不计正式成绩', 'The hidden chest was opened; no official records')
    case 'coreDown': return side === 0 ? s('我方核心被摧毁', 'Your core fell') : s('敌方核心被摧毁', 'The enemy core fell')
    default: return s('任务完成', 'Task done')
  }
}
const share = (v: number) => Math.round(v * 100) + '%'
export default function Review({ report, old, locale, go, back, start }: PageProps & { report: Report; old?: boolean }) {
  const s = words(locale), [own, foe] = report.sides, [side, setSide] = useState<0 | 1>(0), [minor, setMinor] = useState(false), spec = report.order.kind === 'level' ? getLevel(report.order.n) : null, next = onward(report), core = leftWith(report)
  const names = [s('我方', 'You'), s('敌方', 'Enemy')], times = useMemo(() => column(report.rows, 'time'), [report]), pair = (a: Parameters<typeof column>[1], b: Parameters<typeof column>[1]) => [{ name: names[0], values: column(report.rows, a), tone: 'own' as const }, { name: names[1], values: column(report.rows, b), tone: 'foe' as const }]
  const shown = report.moments.filter(m => minor || !['raze', 'lost', 'crate'].includes(m.k)), marks = report.moments.filter(m => ['cast', 'giant', 'resort', 'storm', 'colossus'].includes(m.k)).map(m => m.t)
  const table: [string, string, string][] = [[s('核心剩余', 'Core left'), share(own.core), share(foe.core)], [s('派出兵力', 'Troops made'), count(own.made), count(foe.made)], [s('场上峰值', 'Peak on the field'), count(own.peak), count(foe.peak)], [s('击败敌军', 'Enemies defeated'), count(foe.lost), count(own.lost)], [s('造建筑', 'Buildings built'), String(own.built), String(foe.built)], [s('升级', 'Upgrades'), String(own.upgrades), String(foe.upgrades)], [s('摧毁建筑', 'Buildings razed'), String(own.razed), String(foe.razed)], [s('挣得晶矿', 'Crystals earned'), count(own.earned), count(foe.earned)], [s('花掉晶矿', 'Crystals spent'), count(own.spent), count(foe.spent)], [s('占下资源点', 'Places taken'), String(own.taken), String(foe.taken)], [s('资源点占领时长', 'Time holding places'), clock(own.held), clock(foe.held)], [s('战术次数', 'Tactics cast'), String(own.tactics), String(foe.tactics)]]
  const save = () => {
    const lines = [`${titleOf(report.order, locale)} · ${kindOf(report.order, locale)}`, `${report.won ? s('胜利', 'Victory') : s('战败', 'Defeat')} · ${clock(report.time)}${report.stars ? ` · ${report.stars}/3 ★` : ''}`, reasonOf(report, locale), '', `| | ${names[0]} | ${names[1]} |`, '| --- | ---: | ---: |', ...table.map(row => `| ${row.join(' | ')} |`), '', ...([0, 1] as const).flatMap(k => ['## ' + names[k], ...[...report.sides[k].units, ...report.sides[k].towers].map(u => `- ${nameOfScore(u.id, report.sides[k].race, locale)}: ${count(u.harm)} ${s('伤害', 'damage')}, ${count(u.siege)} ${s('拆毁', 'to buildings')}, ${count(u.kills)} ${s('击杀', 'kills')}`), '']), ...report.moments.map(m => `${clock(m.t)}  ${momentText(m, report, locale)}`)]
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/markdown' })), link = document.createElement('a')
    link.href = url; link.download = `star-claw-report-${report.id}.md`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 4000)
  }
  const units = [...report.sides[side].units, ...report.sides[side].towers], most = Math.max(1, ...units.map(u => u.harm + u.siege))
  return <Page title={report.won ? report.cause === 'mission' ? s('任务完成', 'Task done') : s('敌方核心已攻下', 'The enemy core has fallen') : s('核心失守', 'Your core has fallen')} kicker={<>{kindOf(report.order, locale)} · {titleOf(report.order, locale)}</>} locale={locale} onBack={back} wide className="sl-review" tools={<Button onClick={save}>{s('保存战报', 'Save report')}</Button>}>
    <section className="sl-verdict" data-won={report.won || undefined}>
      <div><RaceMark race={own.race} size={44} /><b>{share(own.core)}</b><small>{s('我方核心', 'Your core')}</small></div>
      <div>{report.stars ? <StarRow n={report.stars} locale={locale} /> : <strong>{report.won ? s('胜', 'WON') : s('负', 'LOST')}</strong>}<time>{clock(report.time)}</time>{report.record && <em>{s(`新纪录，之前 ${clock(report.before!)}`, `New record, was ${clock(report.before!)}`)}</em>}{report.chest && <em data-dim>{s('用了隐藏宝箱，不计正式成绩', 'Hidden chest used: not official')}</em>}</div>
      <div><RaceMark race={foe.race} size={44} /><b>{share(foe.core)}</b><small>{s('敌方核心', 'Enemy core')}</small></div>
      <p>{reasonOf(report, locale)}</p>
      {core !== null && Math.abs(core - own.core) >= .01 && <p data-dim>{core < own.core ? s(`战场上临时补的装甲带不走，核心离开时是 ${share(core)}。`, `The armour patched on during the battle stays behind: the core leaves with ${share(core)}.`) : s(`启航前紧急抢修，核心回到 ${share(core)}。`, `Emergency repairs before the jump bring the core back to ${share(core)}.`)}</p>}
      {spec && report.won && <ul><li data-on>{s('攻下敌方核心', 'Core taken')}</li><li data-on={report.whole || undefined}>{s(`核心保住 ${WHOLE * 100}%`, `${WHOLE * 100}% of your core left`)}</li><li data-on={report.fast || undefined}>{s(`${clock(spec.par)} 内打完`, `Within ${clock(spec.par)}`)}</li></ul>}
      {spec?.end && report.won && <blockquote>{spec.end[locale]}</blockquote>}
      <Epilogue report={report} locale={locale} />
      <Medals ids={report.honours} locale={locale} onOpen={() => go({ page: 'honours' })} />
      <div className="sl-ways">{next && <Button kind="gold" glyph={next.glyph} onClick={() => go(next.to)}>{next.name[locale]}</Button>}{report.order.kind !== 'expedition' && <Button kind={next ? 'plain' : 'gold'} glyph="swords" onClick={() => start(report.order)}>{report.order.kind === 'free' ? s('同一战场再战', 'Same field again') : s('再战一次', 'Fight again')}</Button>}
        {spec && !old && <Button onClick={() => go({ page: 'campaign', race: spec.race, n: spec.n })}>{s('回到星图', 'Star map')}</Button>}<Button onClick={() => go({ page: 'home' })}>{s('返回首页', 'Title screen')}</Button></div>
    </section>
    <div className="sl-charts"><Panel title={s('走势', 'How it went')}><Chart title={s('场上兵力', 'Troops on the field')} times={times} lines={pair('heads0', 'heads1')} locale={locale} marks={marks} note={marks.length ? s('底部刻度是战术、巨兽、绝境反击和风暴发生的时刻', 'Ticks at the foot: tactics, giants, last resorts and the storm') : undefined} />
      <Chart title={s('综合战力', 'Strength')} times={times} lines={pair('power0', 'power1')} locale={locale} /><Chart title={s('核心', 'Cores')} times={times} lines={pair('core0', 'core1')} top={1} show={share} locale={locale} /><Chart title={s('每秒晶矿', 'Crystals a second')} times={times} lines={pair('income0', 'income1')} show={v => v < 10 && v % 1 ? v.toFixed(1) : count(v)} locale={locale} />
      <Chart title={s('占领的资源点', 'Places held')} times={times} lines={pair('places0', 'places1')} show={v => v % 1 ? '' : String(v)} top={Math.max(2, own.mostPlaces, foe.mostPlaces) + Math.max(2, own.mostPlaces, foe.mostPlaces) % 2} locale={locale} /><Chart title={s('战线推进', 'Front line')} times={times} lines={[{ name: s('推进', 'Advance'), values: column(report.rows, 'front'), tone: 'one' }]} top={1} show={share} locale={locale} note={s('0% 是我方核心，100% 是敌方核心', '0% is your core, 100% the enemy core')} /></Panel></div>
    <div className="sl-two"><Panel title={s('兵种贡献', 'Who did the work')} aside={<span className="sl-tabs">{([0, 1] as const).map(k => <button type="button" key={k} aria-pressed={k === side} onClick={() => setSide(k)}>{names[k]}</button>)}</span>}><ol className="sl-scores">{units.map(u => <Score key={u.id} score={u} most={most} name={nameOfScore(u.id, report.sides[side].race, locale)} locale={locale} side={side} />)}</ol><p className="sl-key" data-side={side}><i><u /></i>{s('打部队', 'to troops')}<i><u data-siege /></i>{s('拆建筑', 'to buildings')}</p></Panel><div>
      <Panel title={s('数据', 'Numbers')}><table className="sl-table"><thead><tr><th /><th data-tone="own">{names[0]}</th><th data-tone="foe">{names[1]}</th></tr></thead><tbody>{table.map(([label, a, b]) => <tr key={label}><th scope="row">{label}</th><td>{a}</td><td>{b}</td></tr>)}</tbody></table></Panel>
      <Panel title={s('关键时刻', 'Moments')} aside={<button type="button" aria-pressed={minor} onClick={() => setMinor(!minor)}>{s('全部事件', 'Everything')}</button>}><ol className="sl-moments">{shown.map((m, n) => <li key={n} data-side={m.side}><time>{clock(m.t)}</time><Glyph name={LOOKS[m.k]} size={16} /><span>{momentText(m, report, locale)}</span></li>)}</ol></Panel></div></div>
  </Page>
}
function Score({ score: { harm, siege, kills, made, lost }, most, name, locale, side }: { score: UnitScore; most: number; name: string; locale: Locale; side: number }) {
  const s = words(locale)
  return <li><p><b>{name}</b><span>{count(harm + siege)}</span></p><i data-side={side}><u style={{ width: share(harm / most) }} /><u data-siege style={{ width: share(siege / most) }} /></i><small>{made > 0 && s(`出场 ${count(made)}，阵亡 ${count(lost)}，`, `${count(made)} made, ${count(lost)} lost, `)}{s(`击杀 ${count(kills)}`, `${count(kills)} kills`)}{siege > 0 && s(`，拆建筑 ${count(siege)}`, `, ${count(siege)} to buildings`)}</small></li>
}
