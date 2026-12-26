// Everything along the edges of the battlefield: score, steward, tactics, views and the places. These components only read the
// battle; all commands go through the callbacks of the match.
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import type { Locale } from '../../../shared/types'
import { ChallengeSoundControl } from '../../ChallengeSoundControl'
import { Icon } from '../../icons'
import type { Deed, Duties } from './commander'
import { buildById, RACES, researchById, tacticById, UNITS } from './content'
import { FORCES, RESERVE, type Raid, type Site } from './contest'
import { Gains, hush, Pic, Price, Role, say, Sheet, type Desk } from './desk'
import { Glyph, raceGlyph, siteGlyph, skyGlyph, TACTIC_GLYPH, type GlyphName } from './glyphs'
import { VIEWS, type Sight, type View } from './lens'
import { Needed } from './mission'
import type { Spot } from './missions/kit'
import { coreModel, face } from './portraits'
import { GARRISON, siteById, WELL } from './sites'
import { clock, count, holder } from './text'
import { NEUTRAL, type Side, type SiteKind } from './types'

// ------------------------------------------------------------------ score
export function Score({ battle, side, locale, sheet, onKnock, watched = false }: Omit<Desk, 'glow'> & { onKnock?: () => void; /** Neither side is the player's. */ watched?: boolean }) {
  const s = say(locale), sum = battle.sides[0].power + battle.sides[1].power, share = sum > 0 ? battle.sides[0].power / sum * 100 : 50
  const army = (who: Side) => {
    const own = battle.sides[who], life = Math.max(0, own.core.hp / own.core.max), name = own.race.name[locale]
    // Eleven knocks on the own core open a secret chest.
    const knock = who === side && onKnock ? (event: MouseEvent<HTMLElement>) => { event.currentTarget.querySelector('.df-pic')?.animate([{ scale: 1 }, { scale: .86 }, { scale: 1.06 }, { scale: 1 }], 170); onKnock() } : undefined
    const effects = ([['rage', own.frenzyUntil, s('狂热射击', 'Frenzy')], ['pulsar', own.pulseUntil, s('脉冲加速', 'Pulse')]] as const).filter(e => e[1] > battle.time)
    return <div className="df-army" data-side={who} data-own={who === side && !watched || undefined} onClick={knock}>
      <Pic sheet={sheet} id={face(who, coreModel(own.race.id), own.core.level)} fallback="star" />
      <div>
        <p><b>{count(own.count)}</b>{who === side && !watched && <em>{s('你', 'You')}</em>}<span>{name}</span></p>
        {who !== side && battle.config.rift ? <div className="df-core-bar" data-rift><i /><small data-short={s('打不坏', 'Rift')}><span>{s('裂隙 · 打不坏', 'Rift: beyond harm')}</span></small></div> : <div className="df-core-bar" role="meter" aria-label={name + s('核心耐久', ' core durability')} aria-valuenow={Math.round(life * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: life * 100 + '%' }} /><small data-short={Math.ceil(life * 100) + '%'}><span>{s('核心 ', 'Core ')}{Math.ceil(life * 100)}%</span></small></div>}
        <i className="df-gift" style={hush({ '--done': battle.gift(who) })} title={own.race.gift.name[locale] + s('：', ': ') + own.race.gift.tip[locale]} data-race={own.race.id} />
        {effects.length > 0 && <div className="df-effects">{effects.map(([glyph, until, label]) => <span key={label}><Glyph name={glyph} size={14} />{label} {Math.ceil(until - battle.time)}</span>)}</div>}
      </div>
    </div>
  }
  const { sky } = battle, stage = battle.time > sky.burning ? s('核心灼烧', 'Cores burning') : battle.time > sky.storm ? s('恒星风暴', 'Star storm') : ''
  return <div className="df-score">
    {army(0)}
    <div className="df-tug" style={hush({ '--share': share + '%' })} title={s('场上兵力对比', 'Strength on the field')}><i /><b>{Math.round(share)}%</b><time>{clock(battle.time)}{stage && <em>{stage}</em>}</time><b>{100 - Math.round(share)}%</b></div>
    {army(1)}
    <div className="df-signs"><Gate battle={battle} locale={locale} /><Omen battle={battle} locale={locale} /></div>
  </div>
}
/** The star gate behind the own core: how far it is charged, and how long it still has to be held. */
function Gate({ battle, locale }: Pick<Desk, 'battle' | 'locale'>) {
  const s = say(locale), { hold } = battle.config
  if (!hold) return null
  const done = Math.min(1, battle.time / hold)
  return <div className="df-omen df-gate" data-on={done > .85 || undefined} style={hush({ '--done': done })} title={s('核心撑到星门充满就赢', 'Your core has to last until the gate is charged')}><Glyph name="gate" size={16} /><b>{s('星门充能', 'Star gate')} {Math.floor(done * 100)}%</b><small>{done < 1 ? s(`再守 ${clock(hold - battle.time)}`, `hold ${clock(hold - battle.time)}`) : s('亮了！', 'lit!')}</small></div>
}
/** What the sky is up to: its name, and a bar that fills until it comes and runs out while it lasts. */
function Omen({ battle, locale }: Pick<Desk, 'battle' | 'locale'>) {
  const s = say(locale), { sky } = battle, { def } = sky
  if (!def) return null
  const left = Math.ceil(sky.left)
  return <div className="df-omen" data-on={sky.on || undefined} data-sky={def.id} style={hush({ '--done': sky.clock })} title={def.tip[locale]}><Glyph name={skyGlyph(def.id)} size={16} /><b>{def.name[locale]}</b>{def.beat && <small>{sky.on ? s(`还有 ${left} 秒`, `${left} s left`) : s(`${left} 秒后`, `in ${left} s`)}</small>}</div>
}

// ------------------------------------------------------------------ orders
const DUTIES = [['base', '建造', 'Base', '建造、升级、研发和练兵', 'building, upgrades, research and drills'], ['crews', '换编', 'Squads', '看雷达，给兵营换上克制敌军的编制', 'the squads of your camps, set to answer the enemy'],
  ['sites', '资源点', 'Places', '资源点的争夺、升级和驻守', 'contesting, fortifying and garrisoning places'], ['tactics', '战术', 'Tactics', '战术的时机和落点', 'when and where tactics strike']] as const
export const handedOver = (duties: Duties) => duties.base && duties.crews && duties.sites && duties.tactics
export function Orders({ battle, side, locale, glow, speed, paused, duties, onDuty, onSpeed, onPause, onGuide }: Pick<Desk, 'battle' | 'side' | 'locale' | 'glow'> & {
  speed: number; paused: boolean; duties: Duties; onDuty: (duty: keyof Duties | 'all') => void; onSpeed: () => void; onPause: () => void; onGuide: () => void
}) {
  const s = say(locale), all = handedOver(duties)
  /** What nobody can do in this battle, the aide as little as the player. */
  const shut = (id: keyof Duties) => id === 'crews' ? battle.lacks('crews') : id === 'tactics' && !battle.sides[side].tactics.length
  return <div className="df-orders">
    <div className="df-steward" role="group" aria-label={s('AI 托管', 'AI aide')}>
      <button type="button" aria-pressed={all} onClick={() => onDuty('all')} title={s('全部交给 AI（G）。随时可以插手', 'Hand everything to the AI (G). You can still give orders')}><Glyph name="robot" size={18} /><span>{s('托管', 'AI')}</span></button>
      {DUTIES.map(([id, zh, en, zhTip, enTip]) => { const off = shut(id); return <button type="button" key={id} disabled={off} aria-pressed={duties[id] && !off} data-glow={id === 'crews' ? glow('steward') : undefined} onClick={() => onDuty(id)} title={off ? s('这一场用不了' + zh, en + ' are not available in this battle') : s('AI 替你管' + zhTip, 'The AI looks after ' + enTip)}>{s(zh, en)}</button> })}
    </div>
    <button type="button" onClick={onSpeed} data-glow={glow('speed')} title={s('战斗速度（F）', 'Battle speed (F)')} aria-label={s('战斗速度 ', 'Battle speed ') + speed + '×'}>{speed}×</button>
    <button type="button" onClick={onPause} aria-pressed={paused} title={s('暂停（空格）。暂停时也能下令', 'Pause (space). You can still give orders')} aria-label={paused ? s('继续', 'Resume') : s('暂停', 'Pause')}><Glyph name={paused ? 'play' : 'pause'} /></button>
    <button type="button" onClick={onGuide} title={s('图鉴（C）', 'Guide (C)')} aria-label={s('图鉴', 'Guide')}><Glyph name="book" /></button>
    <ChallengeSoundControl locale={locale} className="df-sound" label={s('游戏音效', 'Game sound')} />
  </div>
}
// ------------------------------------------------------------------ views
const VIEW_NAMES: Record<View, readonly [name: readonly [string, string], tip: readonly [string, string]]> = {
  chief: [['指挥', 'Command'], ['俯瞰全图，建造和下令最方便', 'The whole field from above, best for giving orders']],
  front: [['前线', 'Front'], ['跟着打得最凶的地方', 'Stays where the fighting is fiercest']],
  follow: [['跟随', 'Follow'], ['跟在一个主力身后，再点一次换人', 'Behind one of your strongest; choose again for another']],
  free: [['自由', 'Free'], ['拖动移动，右键或两指转动，滚轮缩放', 'Drag to move, right button or two fingers to turn, wheel to zoom']],
}
export const viewName = (view: View, locale: Locale) => VIEW_NAMES[view][0][locale === 'zh' ? 0 : 1]
/** Chooses how the battle is watched, and sends the drone on its round. */
export function Views({ locale, view, glow, onView, onFly }: Pick<Desk, 'locale' | 'glow'> & { view: View; onView: (view: View) => void; onFly: () => void }) {
  const s = say(locale), n = locale === 'zh' ? 0 : 1, [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const elsewhere = (event: globalThis.PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false) }
    window.addEventListener('pointerdown', elsewhere)
    return () => window.removeEventListener('pointerdown', elsewhere)
  }, [open])
  return <div className="df-lens" ref={box} data-glow={glow('views')} onKeyDown={event => { if (open && event.key === 'Escape') { event.stopPropagation(); setOpen(false) } }}>
    {open && <div className="df-lenses" role="group" aria-label={s('观战视角', 'Views')}>{VIEWS.map(id => <button type="button" key={id} aria-pressed={view === id} onClick={() => { onView(id); setOpen(false) }}><Glyph name={id} size={22} /><span><b>{VIEW_NAMES[id][0][n]}</b><small>{VIEW_NAMES[id][1][n]}</small></span></button>)}</div>}
    <button type="button" className="df-look" aria-expanded={open} onClick={() => setOpen(on => !on)} title={s('切换视角（V）', 'Change the view (V)')} aria-label={s('视角：', 'View: ') + VIEW_NAMES[view][0][n]}><Glyph name={view === 'chief' ? 'eye' : view} /><span>{view === 'chief' ? s('视角', 'View') : VIEW_NAMES[view][0][n]}</span></button>
    <button type="button" className="df-fly" onClick={onFly} title={s('侦察机飞一圈看遍战场，然后归位（O）', 'A drone flies once over the whole field and comes home (O)')} aria-label={s('飞行观察', 'Fly over')}><Glyph name="drone" /><span>{s('飞行观察', 'Fly over')}</span></button>
  </div>
}
/** Whom the camera follows. */
export function Star({ battle, index, locale, onNext }: Pick<Desk, 'battle' | 'locale'> & { index: number; onNext: () => void }) {
  const s = say(locale), { crowd } = battle, unit = index < 0 ? null : UNITS[crowd.type[index]]
  return <div className="df-star"><Glyph name="follow" size={18} /><p>{unit ? <><b>{unit.name[locale]}</b><Role klass={unit.klass} locale={locale} />{crowd.rank[index] > 0 && <i aria-label={s(`${crowd.rank[index] + 1} 级`, `Level ${crowd.rank[index] + 1}`)}>{'▴'.repeat(crowd.rank[index])}</i>}<span><small>{s('生命 ', 'Health ')}</small>{Math.max(1, Math.round(crowd.hp[index] / crowd.max[index] * 100))}%</span></> : <span>{s('找下一个主力……', 'Looking for the next one ...')}</span>}</p><button type="button" onClick={onNext}>{s('换一个', 'Another')}</button></div>
}
/** What is told on the flight: what the drone comes past, how far it has got, and the way home. */
export function Flying({ battle, side, locale, watched, sight, done, sights, swift, onLand, onSwift }: Pick<Desk, 'battle' | 'side' | 'locale'> & {
  /** Whoever only looks on has no side of his own. */ watched?: boolean; sight: Sight | null; done: number; sights: readonly { at: number; what: Sight }[]; swift: number; onLand: () => void; onSwift: (factor: number) => void
}) {
  const s = say(locale), foe = (1 - side) as Side, health = (who: Side) => Math.ceil(Math.max(0, battle.sides[who].core.hp / battle.sides[who].core.max) * 100), sum = battle.sides[0].power + battle.sides[1].power, share = sum > 0 ? Math.round(battle.sides[side].power / sum * 100) : 50
  const told = (() => {
    if (sight === null) return null
    if (sight === 'home') return { glyph: 'star' as GlyphName, tone: 'mine', name: watched ? s('蓝方基地', 'The blue base') : s('我方基地', 'Your base'), text: s(`核心 ${health(side)}%`, `Core at ${health(side)}%`) }
    if (sight === 'foe') return { glyph: raceGlyph(battle.sides[foe].race.id), tone: 'foe', name: watched ? s('红方基地', 'The red base') : s('敌方基地', 'Enemy base'), text: battle.sides[foe].race.name[locale] + s(`，核心 ${health(foe)}%`, `, core at ${health(foe)}%`) }
    if (sight === 'front') return { glyph: 'swords' as GlyphName, tone: 'plain', name: s('前线', 'The front'), text: s(`兵力对比 ${share} : ${100 - share}`, `Strength ${share} : ${100 - share}`) }
    const site = battle.contest.sites[sight], { owner, level, def } = site
    return { glyph: siteGlyph(def.id), tone: owner === NEUTRAL ? 'nobody' : owner === side ? 'mine' : 'foe', name: def.name[locale],
      text: owner === NEUTRAL ? s(`无人占领，守军 ${strengthOf(site)}`, `Nobody’s, guarded by ${strengthOf(site)}`) : (owner === side ? watched ? s('蓝方占领', 'Held by blue') : s('我方占领', 'Yours') : watched ? s('红方占领', 'Held by red') : s('敌方占领', 'The enemy’s')) + s(`，${level} 级`, `, level ${level}`) }
  })()
  return <div className="df-flight">
    <div className="df-told" role="status" data-tone={told?.tone} key={String(sight)}>{told && <><Glyph name={told.glyph} size={26} /><p><b>{told.name}</b><span>{told.text}</span></p></>}</div>
    <div className="df-stick">
      <div className="df-way" role="progressbar" aria-label={s('航程', 'Flight progress')} aria-valuenow={Math.round(done * 100)} aria-valuemin={0} aria-valuemax={100} style={hush({ '--done': done })}>
        {sights.map(({ at, what }, k) => <i key={k} data-tone={what === 'home' ? 'mine' : what === 'foe' ? 'foe' : what === 'front' ? 'plain' : battle.contest.sites[what].owner === NEUTRAL ? 'nobody' : battle.contest.sites[what].owner === side ? 'mine' : 'foe'} style={{ left: at * 100 + '%' }} />)}<em><Glyph name="drone" size={18} /></em></div>
      <div><button type="button" onClick={() => onSwift(1 / 1.5)} disabled={swift < .5} aria-label={s('飞慢点', 'Slower')} title={s('飞慢点（−）', 'Slower (−)')}>−</button><button type="button" onClick={() => onSwift(1.5)} disabled={swift > 2.9} aria-label={s('飞快点', 'Faster')} title={s('飞快点（+）', 'Faster (+)')}>+</button>
        <button type="button" className="df-land" onClick={onLand} title={s('回到刚才的视角（Esc）', 'Back to the view you came from (Esc)')}><Glyph name="dock" size={20} />{s('归位', 'Return')}</button></div>
      <p className="df-hands">{s('拖动看四周', 'Drag to look around')}<span>{s(' · ← → 平移 · ↑ ↓ 升降 · Esc 归位', ' · ← → sideways · ↑ ↓ height · Esc returns')}</span></p>
    </div>
  </div>
}
const SQUADS = new Map(RACES.flatMap(race => race.builds.flatMap(def => (def.crews ?? []).map(crew => [crew.id, crew.name] as const))))
/** What the steward did last, in words. */
export function deedText(deed: Deed | null, locale: Locale) {
  const s = say(locale)
  if (!deed) return s('正在察看战场', 'Studying the field')
  const { k, id } = deed, name = (k === 'retool' ? SQUADS.get(id) : (researchById.get(id) ?? tacticById.get(id) ?? siteById.get(id as SiteKind) ?? buildById.get(id))?.name)?.[locale] ?? s('核心', 'the core')
  return { build: s('建了', 'Built '), upgrade: s('升级了', 'Upgraded '), research: researchById.get(id)?.drill ? s('练起了', 'Drilling ') : s('开始研发', 'Researching '), cast: s('施放', 'Cast '), raid: s('派兵去', 'Troops off to '), hunt: s('专用部队出动：', 'Dedicated troops off to '),
    fortify: s('加固了', 'Fortified '), dedicate: s('改为争夺专用：', 'For the places only: '), retool: s('兵营换上', 'A camp changes over to ') }[k] + name
}
/** Shown while the armies stand still: go on, or start this battle over after a second press. */
/** A battle that rests, with the field still open for orders. Whatever is not needed at every rest is in the menu. */
export function PauseBar({ locale, loaded, onResume, onMenu }: { locale: Locale; /** It has just been taken up again, or taken over from somebody else. */ loaded: 'loaded' | 'yours' | false; onResume: () => void; onMenu: () => void }) {
  const s = say(locale)
  return <div className="df-paused" role="group" aria-label={s('已暂停', 'Paused')}>
    <p><b>{loaded === 'yours' ? s('轮到你指挥', 'Your turn to lead') : loaded ? s('读档完成', 'Battle loaded') : s('已暂停', 'Paused')}</b><span>{loaded ? s('看清楚了再继续', 'Take a look, then go on') : s('仍可下令', 'Orders still work')}</span></p>
    <button type="button" className="df-resume" onClick={onResume}><Glyph name="play" size={18} />{s('继续', 'Resume')}</button>
    <button type="button" onClick={onMenu}><Icon name="settings" size={18} />{s('菜单', 'Menu')}</button>
  </div>
}

// ------------------------------------------------------------------ dock
export function Dock({ battle, side, locale, glow, building, aiming, onBuild, onTactic, onAim }: Omit<Desk, 'sheet'> & {
  building: boolean; aiming: string | null; onBuild: () => void; onTactic: (id: string) => void; onAim: (id: string, event: PointerEvent<HTMLElement>) => void
}) {
  const s = say(locale), own = battle.sides[side], income = battle.income(side), { contest } = battle, { reserve } = contest
  const pace = own.mods.tactic + contest.held(side, 'well').reduce((sum, site) => sum + WELL[site.level - 1], 0)
  return <div className="df-dock">
    <div className="df-purse">
      <p title={s('晶矿：建造、升级和研发都用它', 'Crystals pay for building, upgrades and research')}><Glyph name="crystal" size={22} /><b>{Math.floor(own.gold)}</b><small>+{income.toFixed(1)}<i>{s('/秒', '/s')}</i></small></p>
      {contest.dedicated(side) && <p className="df-reserve" title={s('争夺专用的部队在基地待命，点资源点的「争夺」就出动', 'Dedicated troops wait in the base until you send them after a place')}><Glyph name="flag" size={18} /><b>{Math.round(reserve[side])}</b><small>/ {RESERVE} {s('待命', 'ready')}</small></p>}
    </div>
    <button type="button" className="df-build" aria-pressed={building} data-glow={glow('build')} onClick={onBuild} title={s('建造（B）', 'Build (B)')}><Glyph name="hammer" size={26} /><span>{s('建造', 'Build')}</span></button>
    <div className="df-row" role="group" aria-label={s('战术', 'Tactics')} data-glow={glow('tactics')} hidden={!own.tactics.length}>
      {own.tactics.map(({ def, charge }, i) => {
        const left = (1 - charge) * def.charge / pace
        return <button type="button" key={def.id} className="df-tactic" data-long={def.name.zh.length > 4 || undefined} data-full={charge >= 1 || undefined} data-active={aiming === def.id || undefined} aria-disabled={charge < 1 || undefined} onClick={() => onTactic(def.id)} onPointerDown={event => onAim(def.id, event)}
          style={hush({ '--wait': 1 - charge })} title={`${def.name[locale]} (${i + 1})${s('：', ': ')}${def.tip[locale]}${def.area ? s('。自动瞄准最密的敌群；按住拖到战场上可以自己选落点', '. Finds the thickest crowd by itself; drag it onto the field to choose the spot') : ''}`}>
          <Glyph name={TACTIC_GLYPH[def.id]} size={26} /><span>{def.name[locale]}</span>{charge < 1 && <b>{Math.ceil(left)}</b>}</button>
      })}</div>
  </div>
}

// ------------------------------------------------------------------ places
/** Strength of whoever holds a place: guards outside, garrison inside. */
export const strengthOf = (site: Site) => Math.round(site.guard + (site.owner === NEUTRAL ? 0 : site.force))
/** The smallest troop that should carry the day against these defenders. Guards who belong to nobody fall to as many as they are;
 * a garrison of the enemy with its turrets takes more. */
export const advised = (site: Site) => { const wall = strengthOf(site) + site.turrets.length * 12; return FORCES.find(force => force >= wall * (site.owner === NEUTRAL ? 1 : 1.4)) ?? FORCES[FORCES.length - 1] }
export function SiteSheet({ battle, side, locale, sheet, glow, site, tasks, away, onSend, onLaunch, onRecall, onHunt, onFortify, onKeep, onClose }: Desk & {
  site: Site; /** What the task has standing here, or lighting up from here. */ tasks: readonly Spot[]; away: boolean; onSend: (force: number) => void; onLaunch: (raid: Raid) => void; onRecall: (raid: Raid) => void; onHunt: () => void; onFortify: () => void; onKeep: (keep: boolean) => void; onClose: () => void
}) {
  const s = say(locale), { contest } = battle, own = battle.sides[side], { def, level } = site, mine = site.owner === side, price = mine ? contest.fortifyPrice(site) : null
  const raids = contest.raids.filter(raid => raid.side === side && raid.site === site.index), hunting = contest.hunts[side].includes(site.index), ready = Math.round(contest.reserve[side]), special = contest.dedicated(side), best = advised(site), room = Math.round(contest.room(site))
  const gatherers = contest.raids.filter(raid => raid.side === side && !raid.marching).length
  const hunt = <button type="button" className={special ? 'df-main df-hunt' : ''} aria-pressed={hunting} disabled={!special} data-glow={special ? glow('hunt') : undefined} onClick={onHunt}><Glyph name={hunting ? 'cancel' : 'flag'} /><span><b>{hunting ? s('叫停专用部队', 'Call the dedicated troops back') : s('争夺', 'Go for it')}</b>
    <small>{!special ? s('需要「争夺专用」的兵营或炮塔。点开一座就能设置', 'Needs a camp or tower set to “Places only”. Tap one to change its task') : hunting ? s('专用兵营和炮塔正在争夺这里，占下为止', 'Dedicated camps and towers fight here until it is taken') : s(`专用部队 ${ready} 兵力和专用炮塔立刻出动`, `${ready} strength of dedicated troops and all dedicated towers set out at once`)}</small></span></button>
  return <Sheet locale={locale} away={away} kind="site" onClose={onClose} title={<>{def.name[locale]}<em className="df-holder" data-owner={site.owner === NEUTRAL ? 'nobody' : mine ? 'mine' : 'foe'}>{holder(site.owner, side)[locale]}</em></>} pic={<Pic sheet={sheet} id={face(NEUTRAL, def.id, level)} fallback={siteGlyph(def.id)} />}
    sub={<><span>{def.tip[locale]}</span><b className="df-gives">{contest.gives(site)[locale]}</b></>}>
    <Needed spots={tasks} name={def.name} locale={locale} />
    {def.every && site.owner !== NEUTRAL && <div className="df-hp df-charge"><i style={{ width: site.charge * 100 + '%' }} /><span>{s('下一次 ', 'Next in ')}{Math.ceil((1 - site.charge) * def.every[level - 1])}{s(' 秒', ' s')}</span></div>}
    <p className="df-wall"><Glyph name="shield" size={18} /><span>{mine ? s('驻军 ', 'Garrison ') : s('守军 ', 'Defenders ')}<b>{strengthOf(site)}</b>{mine ? ' / ' + room : s(' 兵力', ' strength')}</span><Glyph name="turret" size={18} /><span>{s('炮塔 ', 'Turrets ')}<b>{site.turrets.length}</b> / {level}</span></p>
    {mine ? <div className="df-tools">
      {price !== null ? <button type="button" className="df-main" data-glow={glow('fortify')} disabled={own.gold < price} onClick={onFortify}><Pic sheet={sheet} id={face(NEUTRAL, def.id, level + 1)} fallback="up" /><span><b><Glyph name="up" size={17} />{s(`加固到 ${level + 1} 级`, `Fortify to level ${level + 1}`)}</b><small>{def.gives[level][locale]}</small><Gains gains={[[s('炮塔', 'Turrets'), level, level + 1], [s('驻军上限', 'Garrison'), GARRISON[level - 1], GARRISON[level]]]} /></span><Price value={price} short={own.gold < price} /></button>
        : <span className="df-top-level">{s('已经满级', 'Top level')}</span>}
      <button type="button" aria-pressed={site.keep} onClick={() => onKeep(!site.keep)}><Glyph name="shield" /><span><b>{s('驻守：', 'Garrison: ')}{site.keep ? s('开', 'on') : s('关', 'off')}</b><small>{site.keep ? s('多余的兵会进驻，敌人来抢就冲出来迎战', 'Spare troops move in and come out when the enemy attacks') : s('里面的兵都去了前线，只剩炮塔看守', 'Everybody left for the front, only the turrets stay')}</small></span></button>
    </div> : special && <div className="df-tools">{hunt}</div>}
    <div className="df-send" data-glow={glow('send')}><h3>{mine ? s('派兵补充驻军', 'Send troops to the garrison') : s('派兵争夺', 'Send troops')}<small>{s('新出的兵先集结，凑够就出发；正面部队不动', 'New troops gather first and leave once complete; the front stays')}</small></h3>
      <div role="group" aria-label={s('选择兵力', 'Strength')}>{FORCES.map(force => <button type="button" key={force} data-best={!mine && force === best || undefined} disabled={mine && !site.keep} onClick={() => onSend(force)}><b>{force}</b><small>{!mine && force === best ? s('建议', 'Advised') : s('兵力', 'strength')}</small></button>)}</div></div>
    {raids.map(raid => <div key={raid.id} className="df-raid" data-marching={raid.marching || undefined} style={hush({ '--done': raid.marching ? 1 : Math.min(1, raid.force / raid.wanted) })}>
      <p><Glyph name={raid.marching ? 'march' : 'flag'} size={18} /><b>{raid.marching ? s(`已出发，还有 ${Math.round(raid.force)} 兵力`, `On the way, ${Math.round(raid.force)} strength`) : s(`集结中 ${Math.round(raid.force)} / ${raid.wanted}`, `Gathering ${Math.round(raid.force)} / ${raid.wanted}`)}</b>{!raid.marching && gatherers > 1 && <small>{s('先下的命令先凑', 'Earlier orders fill first')}</small>}</p>
      {!raid.marching && <button type="button" disabled={raid.force <= 0} onClick={() => onLaunch(raid)}><Glyph name="march" size={16} />{s('现在出发', 'Leave now')}</button>}
      <button type="button" onClick={() => onRecall(raid)}><Glyph name="cancel" size={16} />{raid.marching ? s('召回', 'Recall') : s('取消', 'Cancel')}</button></div>)}
    {/* Without anything dedicated to places this button only explains itself, so it stands last. */}
    {!mine && !special && <div className="df-tools">{hunt}</div>}
  </Sheet>
}
