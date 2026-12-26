// What the player is told about the acts of a battle: which host comes when, which towers it shrugs off, what the change of
// guard is good for, and the war drums of the late campaign. The start card, the field and the tower panels share it.
import { useState, type CSSProperties } from 'react'
import type { Locale } from '../../../shared/types'
import { actIndex, LATE_START, truceOf, type Act } from './acts'
import type { Engine, Tower } from './engine'
import { drillOf, FITTED, HOSTS, LEADER, standing, TRAITS, type HostKind, type Standing } from './hosts'
import { GameIcon } from './icons'
import { names, RivalFace } from './RivalPanels'
import { RIVAL_FILES } from './rivals'
import { TOWERS } from './towers'
import { tx, type Difficulty, type Text, type TowerKind } from './types'
import { WAR_ORDERS } from './warOrders'

export const ACT_TEXT = {
  plan: tx('分幕军情', 'The acts'),
  hint: tx('每一幕换一个军团。点徽记看它怕什么。', 'A different host fights each act. Tap a crest to see what it fears.'),
  blunt: tx('打不动', 'Shrugs off'), answer: tx('克它', 'Fears'),
  fire: tx('正在交战', 'On the road'), next: tx('下一幕', 'Next act'),
  truce: tx('换防', 'Change of guard'),
  refit: tx('改建', 'Refit'),
  fits: tx('对症改建', 'Made to measure'),
  back: tx('返回', 'Back'),
  tour: tx('逐座改建', 'Refit one by one'),
  drums: tx('战令', 'War orders'),
  hands: tx('手速', 'APM'),
}
const NUMERALS = ['一', '二', '三', '四', '五']
export const actName = (i: number) => tx(`第${NUMERALS[i]}幕`, `Act ${i + 1}`)
/** The towers a host is good against, in two or three words. */
export const bluntName = (host: HostKind): Text => {
  const { against, sky } = HOSTS[host], { name } = TRAITS[against]
  return tx(name.zh + '塔' + (sky ? '和打不到天上的塔' : ''), name.en + ' towers' + (sky ? ' and those that cannot reach the sky' : ''))
}
export const answerName = (host: HostKind): Text => {
  const { against, sky } = HOSTS[host], { name } = TRAITS[TRAITS[against].other]
  return tx((sky ? '对空的' : '') + name.zh + '塔', name.en + ' towers' + (sky ? ' that reach the sky' : ''))
}

export function HostCrest({ host, size = 34 }: { host: HostKind; size?: number }) {
  return <i className="ht-crest" aria-hidden="true" style={{ '--host': HOSTS[host].color, '--size': size + 'px' } as CSSProperties}>
    <GameIcon name={'host-' + host} size={Math.round(size * .62)} /></i>
}
const Mark = ({ how }: { how: Standing | 'fit' }) => <i className="ht-act-mark" data-how={how} />
const EXTRA = `+${Math.round((FITTED - 1) * 100)}%`

/** One small arrow for every act still to come: up where the tower bites, down where it is shrugged off, and a golden pair
 * of them where a refit would be made to measure. */
export function ActMarks({ tower, acts, from = 0, fits }: { tower: TowerKind; acts: readonly Act[]; from?: number; fits?: boolean }) {
  return <span className="ht-act-marks" aria-hidden="true">{acts.slice(from).map((act, i) => <Mark key={i} how={fits && !i ? 'fit' : standing(act.host, tower)} />)}</span>
}
/** The same in words, for titles and screen readers. */
export function actText(tower: TowerKind, acts: readonly Act[], locale: Locale, from = 0): string[] {
  return acts.slice(from).map((act, i) => {
    const how = standing(act.host, tower), name = HOSTS[act.host].name[locale]
    return actName(from + i)[locale] + (locale === 'zh' ? '' : ' ') + name + (locale === 'zh' ? (how === 'blunt' ? '：打不动' : '：正好克它') : how === 'blunt' ? ': shrugged off' : ': bites')
  })
}

function Row({ how, title, note, kinds, kept, locale }: { how: 'blunt' | 'answer'; title: string; note: string; kinds: TowerKind[]; kept?: readonly TowerKind[]; locale: Locale }) {
  return <div className="ht-act-row" data-how={how}>
    <p><b><Mark how={how} />{title}</b> {note}</p>
    <span>{kinds.map(kind => <span key={kind} role="img" aria-label={TOWERS[kind].name[locale]} title={TOWERS[kind].name[locale]}
      data-off={(kept && !kept.includes(kind)) || undefined} style={{ color: TOWERS[kind].color }}><GameIcon name={kind} size={17} /></span>)}</span>
  </div>
}
/** Everything about one host: why some towers do nothing to it, which ones do more, and the company it brings along. */
export function HostFile({ act, n, difficulty, offered, kept, locale }: {
  act: Act; n: number; difficulty: Difficulty; offered: readonly TowerKind[]; kept?: readonly TowerKind[]; locale: Locale
}) {
  const host = HOSTS[act.host], zh = locale === 'zh', { blunt, answer } = drillOf(n, difficulty)
  const by = (how: string) => offered.filter(kind => standing(act.host, kind) === how)
  return <div className="ht-host-file">
    <Row how="blunt" kinds={by('blunt')} kept={kept} locale={locale} note={host.proof[locale]}
      title={zh ? `${bluntName(act.host).zh}只剩 ${Math.round(blunt * 100)}% 伤害` : `${bluntName(act.host).en}: ${Math.round(blunt * 100)}% damage`} />
    <Row how="answer" kinds={by('answer')} kept={kept} locale={locale} note={host.open[locale]}
      title={zh ? `${answerName(act.host).zh}伤害 +${Math.round((answer - 1) * 100)}%` : `${answerName(act.host).en}: +${Math.round((answer - 1) * 100)}% damage`} />
    <p className="ht-host-company"><RivalFace kind={act.rival} size={28} /><span>{zh ? '随军：' : 'With them: '}<b>{names([act.rival], locale)}</b> · {RIVAL_FILES[act.rival].art[locale]}</span></p>
  </div>
}

/** The hosts of a battle in a row, for the card of a mission on the world map. */
export function ActStrip({ acts, locale }: { acts: readonly Act[]; locale: Locale }) {
  return <p className="ht-act-strip">{acts.map((act, i) => <span key={i} title={HOSTS[act.host].drill[locale] + ' · ' + bluntName(act.host)[locale] + (locale === 'zh' ? '打不动它' : ' are no use')}>
    <HostCrest host={act.host} size={24} />{HOSTS[act.host].name[locale]}</span>)}</p>
}

/** Its waves, in words that stay together on a narrow button. */
const span = ({ from, to }: Act, locale: Locale) => { const both = `${from + 1}\u2060–\u2060${to + 1}`; return locale === 'zh' ? both + '\u00a0波' : 'waves\u00a0' + both }

/** The enemy guide's page about the host a wave belongs to. */
export function HostSection({ acts, at, n, difficulty, offered, locale }: { acts: readonly Act[]; at: number; n: number; difficulty: Difficulty; offered: readonly TowerKind[]; locale: Locale }) {
  const act = acts[at], { color, name, drill } = HOSTS[act.host], zh = locale === 'zh'
  return <section className="ht-guide-plan ht-guide-host" style={{ '--host': color } as CSSProperties}>
    <h3><HostCrest host={act.host} size={30} />{name[locale]} · {drill[locale]}
      <small>{actName(at)[locale]} · {span(act, locale)}</small></h3>
    <HostFile act={act} n={n} difficulty={difficulty} offered={offered} locale={locale} />
  </section>
}

/** The start card's plan of the battle: a crest for every act, and under it what that host is good against. */
export function ActPlan({ n, difficulty, acts, offered, kept, locale, refund }: {
  n: number; difficulty: Difficulty; acts: readonly Act[]; offered: readonly TowerKind[]; kept: readonly TowerKind[]; locale: Locale; refund: number
}) {
  const [picked, pick] = useState(0), zh = locale === 'zh', L = (t: Text) => t[locale]
  const at = Math.min(picked, acts.length - 1), truce = truceOf(n, difficulty), late = n >= LATE_START
  return <section className="ht-acts" aria-label={L(ACT_TEXT.plan)}>
    <header><span>{L(ACT_TEXT.plan)}</span><small>{L(ACT_TEXT.hint)}</small></header>
    <div className="ht-act-tabs" role="group">{acts.map((act, i) => <button type="button" key={i} aria-pressed={i === at} onClick={() => pick(i)}
      style={{ '--host': HOSTS[act.host].color } as CSSProperties}>
      <HostCrest host={act.host} size={38} />
      <span><small>{L(actName(i))} · {span(act, locale)}</small><strong>{L(HOSTS[act.host].name)}</strong></span>
    </button>)}</div>
    <HostFile act={acts[at]} n={n} difficulty={difficulty} offered={offered} kept={kept} locale={locale} />
    <p className="ht-act-note"><GameIcon name="refit" size={18} /><span>{zh
      ? `两幕之间换防 ${truce.t} 秒${truce.waits ? '，等路上清空才开始计时' : '，敌人不等人'}。点塔按「改建」换成别的塔，折价 ${Math.round(refund * 100)}%${refund < 1 ? '，工坊「拆建」能提到 100%' : ''}。打不动的塔换成克它的，就是对症改建，这一幕再多打 ${EXTRA.slice(1)}。同一种塔从第三座起越造越贵。`
      : `Between two acts the guard changes for ${truce.t} seconds${truce.waits ? ', counted from when the road is clear' : ', and the enemy does not wait'}. Refit a tower into another kind and keep ${Math.round(refund * 100)}% of its worth${refund < 1 ? '; Salvage in the workshop brings it to 100%' : ''}. One that was no use, refitted into one the host fears, is made to measure and does ${EXTRA} more for that act. From the third of a kind on, each one costs more.`}</span></p>
    {late && <p className="ht-act-note"><GameIcon name="drum" size={18} /><span>{zh
      ? '后期各种塔会蓄力，亮起后按战令放大招：Q 放最合适的一个，6–9 和 0 指定。塔的种类越多，战令越多。'
      : 'Late in the campaign every sort of tower gathers strength for a war order. Q gives the best one ready, 6–9 and 0 pick one. More sorts, more orders.'}</span></p>}
  </section>
}

/** Where the battle stands, for the panel of the next wave: the act and how much of it is left, and who comes after. */
export function ActLine({ acts, wave, locale }: { acts: readonly Act[]; wave: number; locale: Locale }) {
  const a = actIndex(acts, wave), act = acts[a], next = acts[a + 1], zh = locale === 'zh', left = act.to - wave + 1
  return <p className="ht-act-line" style={{ '--host': HOSTS[act.host].color } as CSSProperties}>
    <HostCrest host={act.host} size={30} />
    <span><b>{actName(a)[locale]} · {HOSTS[act.host].name[locale]}</b>
      <small><Mark how="blunt" />{bluntName(act.host)[locale]} <Mark how="answer" />{answerName(act.host)[locale]}</small>
      <small>{zh ? `本幕还剩 ${left} 波` : `${left} more ${left === 1 ? 'wave' : 'waves'}`}{next && (zh ? ` · 之后是${HOSTS[next.host].name.zh}` : ` · then the ${HOSTS[next.host].name.en}`)}</small></span></p>
}

/** How a tower does in the act on the road and in those after it. `fitted` is the act it was made to measure for. */
export function ActLines({ tower, acts, from, fitted = -1, locale }: { tower: TowerKind; acts: readonly Act[]; from: number; fitted?: number; locale: Locale }) {
  const zh = locale === 'zh'
  return <p className="ht-act-lines">{acts.slice(from).map((act, i) => {
    const how = from + i === fitted ? 'fit' : standing(act.host, tower)
    return <span key={i} data-how={how} title={how === 'fit' ? ACT_TEXT.fits[locale] + (zh ? '：这一幕再多打 ' : ': as much more this act, ') + EXTRA : actText(tower, acts, locale, from)[i]}><HostCrest host={act.host} size={20} />
      <Mark how={how} />{how === 'fit' ? (zh ? '对症 ' : 'made to measure ') + EXTRA : zh ? (how === 'blunt' ? '打不动' : '克它') : how === 'blunt' ? 'weak' : 'strong'}</span>
  })}</p>
}
/** The enemy's own panel: whose banner it follows, and what that is worth against the towers. */
export function HostBanner({ host, n, difficulty, boss, locale }: { host: HostKind; n: number; difficulty: Difficulty; boss: boolean; locale: Locale }) {
  const { blunt, answer } = drillOf(n, difficulty), part = boss ? LEADER : 1, zh = locale === 'zh'
  const left = Math.round((1 - (1 - blunt) * part) * 100), more = Math.round((answer - 1) * part * 100)
  return <p className="ht-host-line" style={{ '--host': HOSTS[host].color } as CSSProperties}><HostCrest host={host} size={28} />
    <span><b>{HOSTS[host].name[locale]} · {HOSTS[host].drill[locale]}</b>
      <small><Mark how="blunt" />{bluntName(host)[locale]} {left}%</small><small><Mark how="answer" />{answerName(host)[locale]} +{more}%</small>
      {boss && <small>{zh ? '主将块头大，军阵只护得住一半' : 'Too big to hide: the drill covers half of him'}</small>}</span></p>
}
/** Why work on this kind of tower costs more than the last time. */
export function ReserveNote({ engine, kind, more, locale }: { engine: Engine; kind: TowerKind; more: number; locale: Locale }) {
  const by = Math.round((engine.crowding(kind, more) - 1) * 100)
  if (by <= 0) return null
  const many = engine.towers.filter(t => t && !t.neutral && t.kind === kind).length + more
  return <p className="ht-reserve"><GameIcon name="coin" size={15} /><span>{locale === 'zh' ? `第 ${many} 座${TOWERS[kind].name.zh}，石料和工匠不够用，造价 +${by}%`
    : `Number ${many} of its kind: stone and craftsmen run short, work costs ${by}% more`}</span></p>
}

/** The change of guard: who comes next, how long there is, and how many of the towers will be of little use. The bell rings when the
 * last soldier of the old host sets off, so the card also counts those who are still on the road and have to be stopped. */
export function TruceCard({ engine, act, secs, waiting, left, weak, locale, onTour, onOpen }: {
  engine: Engine; act: number; secs: number; waiting: boolean; left: number; weak: number; locale: Locale; onTour: () => void; onOpen: () => void
}) {
  const { host } = engine.level.acts![act], zh = locale === 'zh', full = truceOf(engine.n, engine.level.difficulty).t
  return <aside className="ht-truce" aria-label={ACT_TEXT.truce[locale]} data-short={(!waiting && secs < 6) || undefined}
    style={{ '--host': HOSTS[host].color, '--left': Math.max(0, Math.min(1, secs / full)) } as CSSProperties}>
    <button type="button" className="ht-truce-host" onClick={onOpen} title={zh ? '看这个军团的来历 (I)' : 'About this host (I)'}>
      <span className="ht-truce-clock"><HostCrest host={host} size={44} /><b>{Math.max(0, Math.ceil(secs))}</b></span>
      <span className="ht-truce-text"><small>{ACT_TEXT.truce[locale]} · {actName(act)[locale]}{left > 0 && (zh ? ` · 路上还有 ${left} 人${waiting ? '，清空才计时' : ''}` : ` · ${left} still on the road${waiting ? ', the clock waits' : ''}`)}</small>
        <strong>{HOSTS[host].name[locale]}</strong>
        <span><i><Mark how="blunt" />{bluntName(host)[locale]}</i><i><Mark how="answer" />{answerName(host)[locale]}</i></span></span>
    </button>
    <button type="button" className="ht-truce-tour" onClick={onTour} data-none={!weak || undefined} aria-keyshortcuts="r">
      <GameIcon name="refit" size={18} /><span>{weak ? (zh ? `${weak} 座塔打不动它` : `${weak} ${weak === 1 ? 'tower is' : 'towers are'} no use`) : zh ? '塔都合用' : 'All towers fit'}</span>
      {weak > 0 && <kbd>R</kbd>}</button>
  </aside>
}

/** What a tower can become, in the order of the grid and of the digit keys: those that bite in the act at hand come first. */
export function refitKinds(engine: Engine, tower: Tower): TowerKind[] {
  const act = engine.level.acts?.[engine.act()], kinds = engine.level.towers.filter(kind => engine.refitPlan(tower, kind))
  return act ? kinds.sort((a, b) => Number(standing(act.host, a) === 'blunt') - Number(standing(act.host, b) === 'blunt')) : kinds
}
/** What a tower can become, with what it costs and how each kind does in the acts to come. */
export function RefitGrid({ engine, tower, gold, picked, locale, onPick, onBack }: {
  engine: Engine; tower: Tower; gold: number; picked?: TowerKind; locale: Locale; onPick: (kind: TowerKind) => void; onBack: () => void
}) {
  const zh = locale === 'zh', { acts } = engine.level, from = engine.act(), worth = engine.sellValue(tower), lossy = worth < tower.paid
  const plan = picked ? engine.refitPlan(tower, picked) : null, kinds = refitKinds(engine, tower)
  const height = (p: { spec: string | null; level: number }, kind: TowerKind) => p.spec ? TOWERS[kind].specs.find(s => s.id === p.spec)?.name[locale] : zh ? `${p.level} 级` : `Level ${p.level}`
  return <div className="ht-refit">
    <p className="ht-refit-note"><button type="button" onClick={onBack} aria-label={ACT_TEXT.back[locale]}>‹</button><span>{zh ? `折价 ${worth}（花了 ${tower.paid}）` : `Traded in for ${worth} of ${tower.paid}`}
      {lossy && <small>{zh ? '工坊「拆建」升满就全额折算' : 'Salvage in the workshop brings back all of it'}</small>}</span></p>
    {kinds.some(kind => engine.refitPlan(tower, kind)!.fits) && <p className="ht-refit-fits"><Mark how="fit" /><span>{zh ? `${ACT_TEXT.fits.zh}：这一幕再多打 ${EXTRA.slice(1)}` : `${ACT_TEXT.fits.en}: ${EXTRA} more this act`}</span></p>}
    <div className="ht-tower-grid">{kinds.map((kind, i) => {
      const p = engine.refitPlan(tower, kind)!
      return <button type="button" key={kind} onClick={() => onPick(kind)} aria-pressed={picked === kind} data-poor={gold < p.short || undefined}
        data-how={acts && standing(acts[from].host, kind)} style={{ '--tc': TOWERS[kind].color } as CSSProperties}
        title={acts && actText(kind, acts, locale, from).join(' · ')}
        aria-label={[TOWERS[kind].name[locale], height(p, kind), ...(acts ? actText(kind, acts, locale, from) : [])].join(' · ')}>
        {i < 10 && <kbd>{(i + 1) % 10}</kbd>}<GameIcon name={kind} size={22} /><span>{TOWERS[kind].name[locale]}</span>
        <small>{height(p, kind)}</small>{acts && <ActMarks tower={kind} acts={acts} from={from} fits={p.fits} />}</button>
    })}</div>
    {picked && plan && <button type="button" className="ht-action ht-refit-go" onClick={() => onPick(picked)} data-poor={gold < plan.short || undefined}>
      <span><strong>{TOWERS[picked].name[locale]} · {height(plan, picked)}</strong>
        <small>{plan.short ? (zh ? `补 ${plan.short} 金币` : `${plan.short} gold more`) : zh ? `找回 ${plan.back} 金币` : `${plan.back} gold back`}
          {plan.fee > 0 && (zh ? ` · 损耗 ${plan.fee}` : ` · ${plan.fee} lost`)}</small></span>
      <b>{ACT_TEXT.refit[locale]}</b></button>}
    {picked && <ReserveNote engine={engine} kind={picked} more={1} locale={locale} />}
  </div>
}

/** The war drums: one button for every sort of tower on the field, with its strength filling up, and how fast the player's hands are. */
export function OrderBar({ drums, best, apm, locale, onOrder }: {
  drums: { kind: TowerKind; left: number }[]; best?: TowerKind; apm: number; locale: Locale; onOrder: (kind: TowerKind) => void
}) {
  return <div className="ht-orders" role="group" aria-label={ACT_TEXT.drums[locale]}>
    <span className="ht-apm" title={locale === 'zh' ? '近一分钟的指令数' : 'Commands in the last minute'}><small>{ACT_TEXT.hands[locale]}</small><b>{apm}</b></span>
    {drums.map(({ kind, left }, i) => {
      const order = WAR_ORDERS[kind], key = i < 4 ? String(6 + i) : i === 4 ? '0' : ''
      return <button type="button" key={kind} onClick={() => onOrder(kind)} data-ready={left <= 0 || undefined} data-best={(kind === best && left <= 0) || undefined}
        style={{ '--tc': TOWERS[kind].color, '--cd': left / order.cd } as CSSProperties}
        title={order.name[locale] + (key ? ' (' + key + ')' : '') + ' · ' + order.text[locale]} aria-label={order.name[locale] + (left > 0 ? ' · ' + Math.ceil(left) : '')}>
        <GameIcon name={kind} size={22} />{key && <kbd>{key}</kbd>}{left > 0 && <span className="ht-cd">{Math.ceil(left)}</span>}<small>{order.name[locale]}</small></button>
    })}
  </div>
}
