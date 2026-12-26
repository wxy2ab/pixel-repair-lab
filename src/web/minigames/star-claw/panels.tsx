// Everything around the battlefield: score, steward, tactics, building and place panels, cards. These components only read
// the battle; all commands go through the callbacks of the match.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import type { Locale } from '../../../shared/types'
import { ChallengeSoundControl } from '../../ChallengeSoundControl'
import { Icon } from '../../icons'
import { BANDS } from './bands'
import { GRADES, LESSONS, newcomers, TALES, WHOLE, type LevelSpec } from './levels'
import type { Deed, Duties } from './commander'
import { buildById, CORE_HP, CORE_INCOME, coreForLevel, CORE_ZONE, DEARER, hallStage, LEVEL_HP, LEVEL_OUTPUT, MAX_CORE, MAX_LEVEL, outputOf, raceById, RACES, RANK_DAMAGE, RANK_HP, researchById, squadsOf, tacticById, TOWER_POWER, unitById, UNITS } from './content'
import { FORCES, RESERVE, type Raid, type Site } from './contest'
import { PERIL, type Battle, type Refusal, type Struct } from './engine'
import { Glyph, KIND_GLYPH, raceGlyph, siteGlyph, skyGlyph, TACTIC_GLYPH, type GlyphName } from './glyphs'
import { VIEWS, type Sight, type View } from './lens'
import { BASE, H, halfOf, MAPS, sketch, W, type Point, type Theme } from './maps'
import { coreModel, face, portraitStyle, type Portraits } from './portraits'
import { NO_TIME, type FreeSetup, type LevelRecord } from './save'
import { GARRISON, SITE_COST, siteById, SITES, WELL } from './sites'
import { skyById } from './sky'
import { AIMS, ARMORS, clock, count, FAMILIES, GESTURES, holder, KINDS, PREY, REFUSED } from './text'
import { NEUTRAL, type BuildDef, type BuildKind, type Owner, type RaceId, type ResearchDef, type Side, type SiteKind, type UnitDef } from './types'

/** What every panel needs to know. `glow` is the thing the opening hints want pressed next. */
export interface Desk { battle: Battle; side: Side; locale: Locale; sheet: Portraits | null; glow: (key: string) => true | undefined }
const say = (locale: Locale) => (zh: string, en: string) => locale === 'zh' ? zh : en
const hush = (style: Record<string, number | string>) => style as CSSProperties

export function Pic({ sheet, id, fallback = 'flag' }: { sheet: Portraits | null; id: string; fallback?: GlyphName }) {
  const there = sheet?.at.has(id)
  return <i className="sc-pic" aria-hidden="true" style={sheet && there ? portraitStyle(sheet, id) : undefined}>{!there && <Glyph name={fallback} size={26} />}</i>
}
const LEVELS = Array.from({ length: MAX_LEVEL }, (_, k) => k + 1)
/** The same thing at several levels, side by side. */
const Ranks = ({ sheet, side, id, levels = LEVELS, name }: { sheet: Portraits | null; side: Owner; id: string; levels?: readonly number[]; name: (level: number) => string }) => <p className="sc-ranks">{levels.map(level => <span key={level}><Pic sheet={sheet} id={face(side, id, level)} />{name(level)}</span>)}</p>
const Price = ({ value, short }: { value: number; short?: boolean }) => <span className="sc-price" data-short={short || undefined}><Glyph name="crystal" size={14} />{value}</span>

// ------------------------------------------------------------------ score
export function Score({ battle, side, locale, sheet, onKnock }: Desk & { onKnock: () => void }) {
  const s = say(locale), sum = battle.sides[0].power + battle.sides[1].power, share = sum > 0 ? battle.sides[0].power / sum * 100 : 50
  const army = (who: Side) => {
    const own = battle.sides[who], life = Math.max(0, own.core.hp / own.core.max), name = own.race.name[locale]
    // Eleven knocks on the own core open a secret chest.
    const knock = who === side ? (event: MouseEvent<HTMLElement>) => { event.currentTarget.querySelector('.sc-pic')?.animate([{ scale: 1 }, { scale: .86 }, { scale: 1.06 }, { scale: 1 }], 170); onKnock() } : undefined
    const effects = ([['rage', own.frenzyUntil, s('狂热射击', 'Frenzy')], ['pulsar', own.pulseUntil, s('脉冲加速', 'Pulse')]] as const).filter(e => e[1] > battle.time)
    return <div className="sc-army" data-side={who} data-own={who === side || undefined} onClick={knock}>
      <Pic sheet={sheet} id={face(who, coreModel(own.race.id), own.core.level)} fallback="star" />
      <div>
        <p><b>{count(own.count)}</b>{who === side && <em>{s('你', 'You')}</em>}<span>{name}</span></p>
        <div className="sc-core-bar" role="meter" aria-label={name + s('核心耐久', ' core durability')} aria-valuenow={Math.round(life * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: life * 100 + '%' }} /><small><span>{s('核心 ', 'Core ')}</span>{Math.ceil(life * 100)}%</small></div>
        <i className="sc-gift" style={hush({ '--done': battle.gift(who) })} title={own.race.gift.name[locale] + s('：', ': ') + own.race.gift.tip[locale]} data-race={own.race.id} />
        {effects.length > 0 && <div className="sc-effects">{effects.map(([glyph, until, label]) => <span key={label} title={label}><Glyph name={glyph} size={14} /><i>{label}</i>{Math.ceil(until - battle.time)}</span>)}</div>}
      </div>
    </div>
  }
  const { sky } = battle, stage = battle.time > sky.burning ? s('核心灼烧', 'Cores burning') : battle.time > sky.storm ? s('恒星风暴', 'Star storm') : ''
  return <div className="sc-score">
    {army(0)}
    <div className="sc-tug" style={hush({ '--share': share + '%' })} title={s('场上兵力对比', 'Strength on the field')}><i /><b>{Math.round(share)}%</b><time>{clock(battle.time)}{stage && <em>{stage}</em>}</time><b>{100 - Math.round(share)}%</b></div>
    {army(1)}
    <Omen battle={battle} locale={locale} />
  </div>
}
/** What the sky is up to: its name, and a bar that fills until it comes and runs out while it lasts. */
function Omen({ battle, locale }: Pick<Desk, 'battle' | 'locale'>) {
  const s = say(locale), { sky } = battle, { def } = sky
  if (!def) return null
  const left = Math.ceil(sky.left)
  return <div className="sc-omen" data-on={sky.on || undefined} data-sky={def.id} style={hush({ '--done': sky.clock })} title={def.tip[locale]}><Glyph name={skyGlyph(def.id)} size={16} /><b>{def.name[locale]}</b>{def.beat && <small>{sky.on ? s(`还有 ${left} 秒`, `${left} s left`) : s(`${left} 秒后`, `in ${left} s`)}</small>}</div>
}

// ------------------------------------------------------------------ orders
const DUTIES = [['base', '建造', 'Base', '建造、升级和研发', 'building, upgrades and research'], ['sites', '资源点', 'Places', '资源点的争夺、升级和驻守', 'contesting, fortifying and garrisoning places'], ['tactics', '战术', 'Tactics', '战术和绝境技能', 'tactics and the last resort']] as const
export function Orders({ locale, glow, speed, paused, duties, onDuty, onSpeed, onPause, onGuide }: Pick<Desk, 'locale' | 'glow'> & {
  speed: number; paused: boolean; duties: Duties; onDuty: (duty: keyof Duties | 'all') => void; onSpeed: () => void; onPause: () => void; onGuide: () => void
}) {
  const s = say(locale), all = duties.base && duties.sites && duties.tactics
  return <div className="sc-orders">
    <div className="sc-steward" role="group" aria-label={s('AI 托管', 'AI steward')} data-glow={glow('steward')}>
      <button type="button" aria-pressed={all} onClick={() => onDuty('all')} title={s('全部交给 AI（G）。随时可以插手', 'Hand everything to the AI (G). You can still give orders')}><Glyph name="robot" size={18} /><span>{s('托管', 'AI')}</span></button>
      {DUTIES.map(([id, zh, en, zhTip, enTip]) => <button type="button" key={id} aria-pressed={duties[id]} onClick={() => onDuty(id)} title={s('AI 替你管' + zhTip, 'The AI looks after ' + enTip)}>{s(zh, en)}</button>)}
    </div>
    <button type="button" onClick={onSpeed} data-glow={glow('speed')} title={s('战斗速度（F）', 'Battle speed (F)')} aria-label={s('战斗速度 ', 'Battle speed ') + speed + '×'}>{speed}×</button>
    <button type="button" onClick={onPause} aria-pressed={paused} title={s('暂停（空格）。暂停时也能下令', 'Pause (space). You can still give orders')} aria-label={paused ? s('继续', 'Resume') : s('暂停', 'Pause')}><Glyph name={paused ? 'play' : 'pause'} /></button>
    <button type="button" onClick={onGuide} title={s('图鉴（C）', 'Guide (C)')} aria-label={s('图鉴', 'Guide')}><Glyph name="book" /></button>
    <ChallengeSoundControl locale={locale} className="sc-sound" label={s('游戏音效', 'Game sound')} />
  </div>
}
// ------------------------------------------------------------------ views
const VIEW_NAMES: Record<View, readonly [name: readonly [string, string], tip: readonly [string, string]]> = {
  chief: [['指挥', 'Command'], ['俯瞰全图，建造和下令最方便', 'The whole field from above, best for giving orders']],
  front: [['前线', 'Front'], ['跟着打得最凶的地方', 'Stays where the fighting is fiercest']],
  follow: [['跟随', 'Follow'], ['跟在一个主力身后，再点一次换人', 'Behind one of your strongest; choose again for another']],
  free: [['自由', 'Free'], ['拖动移动，右键或双指转动，滚轮或双指缩放', 'Drag to move, turn with the right button or two fingers, zoom with the wheel or two fingers']],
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
  return <div className="sc-lens" ref={box} data-glow={glow('views')} onKeyDown={event => { if (open && event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false) } }}>
    {open && <div className="sc-lenses" role="group" aria-label={s('观战视角', 'Views')}>{VIEWS.map(id => <button type="button" key={id} aria-pressed={view === id} onClick={() => { onView(id); setOpen(false) }}><Glyph name={id} size={22} /><span><b>{VIEW_NAMES[id][0][n]}</b><small>{VIEW_NAMES[id][1][n]}</small></span></button>)}</div>}
    <button type="button" className="sc-look" aria-expanded={open} onClick={() => setOpen(on => !on)} title={s('切换视角（V）', 'Change the view (V)')} aria-label={s('视角：', 'View: ') + VIEW_NAMES[view][0][n]}><Glyph name={view === 'chief' ? 'eye' : view} /><span>{view === 'chief' ? s('视角', 'View') : VIEW_NAMES[view][0][n]}</span></button>
    <button type="button" className="sc-fly" onClick={onFly} title={s('侦察机飞一圈看遍战场，然后归位（O）', 'A drone flies once over the whole field and comes home (O)')} aria-label={s('飞行观察', 'Fly over')}><Glyph name="drone" /><span>{s('飞行观察', 'Fly over')}</span></button>
  </div>
}
/** Whom the camera follows. */
export function Star({ battle, index, locale, onNext }: Pick<Desk, 'battle' | 'locale'> & { index: number; onNext: () => void }) {
  const s = say(locale), { crowd } = battle, unit = index < 0 ? null : UNITS[crowd.type[index]]
  return <div className="sc-star"><Glyph name="follow" size={18} /><p>{unit ? <><b>{unit.name[locale]}</b>{crowd.rank[index] > 0 && <i aria-label={s(`${crowd.rank[index] + 1} 级`, `Level ${crowd.rank[index] + 1}`)}>{'▴'.repeat(crowd.rank[index])}</i>}<span><small>{s('生命 ', 'Health ')}</small>{Math.max(1, Math.round(crowd.hp[index] / crowd.max[index] * 100))}%</span></> : <span>{s('找下一个主力…', 'Looking for the next one…')}</span>}</p><button type="button" onClick={onNext}>{s('换一个', 'Another')}</button></div>
}
/** What is told on the flight: what the drone comes past, how far it has got, and the way home. */
export function Flying({ battle, side, locale, sight, done, sights, swift, onLand, onSwift }: Pick<Desk, 'battle' | 'side' | 'locale'> & {
  sight: Sight | null; done: number; sights: readonly { at: number; what: Sight }[]; swift: number; onLand: () => void; onSwift: (factor: number) => void
}) {
  const s = say(locale), foe = (1 - side) as Side, health = (who: Side) => Math.ceil(Math.max(0, battle.sides[who].core.hp / battle.sides[who].core.max) * 100), sum = battle.sides[0].power + battle.sides[1].power, share = sum > 0 ? Math.round(battle.sides[side].power / sum * 100) : 50
  const told = (() => {
    if (sight === null) return null
    if (sight === 'home') return { glyph: 'star' as GlyphName, tone: 'mine', name: s('我方基地', 'Your base'), text: s(`核心 ${health(side)}%`, `Core at ${health(side)}%`) }
    if (sight === 'foe') return { glyph: raceGlyph(battle.sides[foe].race.id), tone: 'foe', name: s('敌方基地', 'Enemy base'), text: battle.sides[foe].race.name[locale] + s(`，核心 ${health(foe)}%`, `, core at ${health(foe)}%`) }
    if (sight === 'front') return { glyph: 'swords' as GlyphName, tone: 'plain', name: s('前线', 'The front'), text: s(`兵力对比 ${share} : ${100 - share}`, `Strength ${share} : ${100 - share}`) }
    const site = battle.contest.sites[sight], { owner, level, def } = site
    return { glyph: siteGlyph(def.id), tone: owner === NEUTRAL ? 'nobody' : owner === side ? 'mine' : 'foe', name: def.name[locale],
      text: owner === NEUTRAL ? s(`无人占领，守军 ${strengthOf(site)}`, `Nobody's, guarded by ${strengthOf(site)}`) : (owner === side ? s('我方占领', 'Yours') : s('敌方占领', "The enemy's")) + s(`，${level} 级`, `, level ${level}`) }
  })()
  return <div className="sc-flight">
    <div className="sc-told" role="status" data-tone={told?.tone} key={String(sight)}>{told && <><Glyph name={told.glyph} size={26} /><p><b>{told.name}</b><span>{told.text}</span></p></>}</div>
    <div className="sc-stick">
      <div className="sc-way" role="progressbar" aria-label={s('航程', 'Way flown')} aria-valuenow={Math.round(done * 100)} aria-valuemin={0} aria-valuemax={100} style={hush({ '--done': done })}>
        {sights.map(({ at, what }, k) => <i key={k} data-tone={what === 'home' ? 'mine' : what === 'foe' ? 'foe' : what === 'front' ? 'plain' : battle.contest.sites[what].owner === NEUTRAL ? 'nobody' : battle.contest.sites[what].owner === side ? 'mine' : 'foe'} style={{ left: at * 100 + '%' }} />)}<em><Glyph name="drone" size={18} /></em></div>
      <div><button type="button" onClick={() => onSwift(1 / 1.5)} disabled={swift < .5} aria-label={s('飞慢点', 'Slower')} title={s('飞慢点（−）', 'Slower (−)')}>−</button><button type="button" onClick={() => onSwift(1.5)} disabled={swift > 2.9} aria-label={s('飞快点', 'Faster')} title={s('飞快点（+）', 'Faster (+)')}>+</button>
        <button type="button" className="sc-land" onClick={onLand} title={s('回到刚才的视角（Esc）', 'Back to the view you came from (Esc)')}><Glyph name="dock" size={20} />{s('归位', 'Return')}</button></div>
      <p className="sc-hands">{s('拖动看四周', 'Drag to look around')}<span>{s(' · ← → 平移 · ↑ ↓ 升降 · Esc 归位', ' · ← → sideways · ↑ ↓ height · Esc returns')}</span></p>
    </div>
  </div>
}
/** What the steward did last, in words. */
export function deedText(deed: Deed | null, locale: Locale) {
  const s = say(locale)
  if (!deed) return s('正在察看战场', 'Studying the field')
  const { k, id } = deed, name = (researchById.get(id) ?? tacticById.get(id) ?? siteById.get(id as SiteKind) ?? buildById.get(id))?.name[locale] ?? (k === 'resort' ? RACES.find(race => race.resort.id === id)?.resort.name[locale] : undefined) ?? s('核心', 'the core')
  return { build: s('建了', 'Built '), upgrade: s('升级了', 'Upgraded '), research: s('开始研发', 'Researching '), cast: s('施放', 'Cast '), resort: s('绝境动用', 'Last resort: '), raid: s('派兵去', 'Troops off to '), hunt: s('专用部队出动：', 'Dedicated troops off to '),
    fortify: s('加固了', 'Fortified '), dedicate: s('改为争夺专用：', 'For the places only: ') }[k] + name
}
/** Shown while the armies stand still: go on, or start this battle over after a second press. */
export function PauseBar({ locale, onResume, onAgain, onSetup }: { locale: Locale; onResume: () => void; onAgain: () => void; onSetup?: () => void }) {
  const s = say(locale), [sure, setSure] = useState<'again' | 'setup' | null>(null)
  useEffect(() => { if (!sure) return; const id = setTimeout(() => setSure(null), 3500); return () => clearTimeout(id) }, [sure])
  const risky = (id: 'again' | 'setup', label: string, go: () => void, icon: ReactNode) =>
    <button type="button" data-sure={sure === id || undefined} onClick={() => { if (sure === id) go(); else setSure(id) }}>{icon}{sure === id ? s('放弃这一局？再点一次', 'Give up this battle? Press again') : label}</button>
  return <div className="sc-paused" role="group" aria-label={s('已暂停', 'Paused')}>
    <p><b>{s('已暂停', 'Paused')}</b><span>{s('仍可下令', 'Orders still work')}</span></p>
    <button type="button" className="sc-resume" onClick={onResume}><Glyph name="play" size={18} />{s('继续', 'Resume')}</button>
    {risky('again', s('重新开始', 'Restart'), onAgain, <Icon name="refresh" size={18} />)}
    {onSetup && risky('setup', s('更换设置', 'Change settings'), onSetup, <Glyph name="flag" size={18} />)}
  </div>
}

// ------------------------------------------------------------------ dock
export function Dock({ battle, side, locale, glow, building, aiming, onBuild, onTactic, onAim }: Omit<Desk, 'sheet'> & {
  building: boolean; aiming: string | null; onBuild: () => void; onTactic: (id: string) => void; onAim: (id: string, event: PointerEvent<HTMLElement>) => void
}) {
  const s = say(locale), own = battle.sides[side], income = battle.income(side), { contest } = battle, { reserve } = contest
  const pace = own.mods.tactic + contest.held(side, 'well').reduce((sum, site) => sum + WELL[site.level - 1], 0)
  return <div className="sc-dock">
    <div className="sc-purse">
      <p title={s('晶矿：建造、升级和研发都用它', 'Crystals pay for building, upgrades and research')}><Glyph name="crystal" size={22} /><b>{Math.floor(own.gold)}</b><small>+{income.toFixed(1)}<span>{s('/秒', '/s')}</span></small></p>
      {contest.dedicated(side) && <p className="sc-reserve" title={s('争夺专用的部队在基地待命，点资源点的「争夺」就出动', 'Dedicated troops wait in the base until you send them after a place')}><Glyph name="flag" size={18} /><b>{Math.round(reserve[side])}</b><small>/ {RESERVE}<i> {s('待命', 'ready')}</i></small></p>}
    </div>
    <button type="button" className="sc-build" aria-pressed={building} data-glow={glow('build')} onClick={onBuild} title={s('建造（B）', 'Build (B)')}><Glyph name="hammer" size={26} /><span>{s('建造', 'Build')}</span></button>
    <div className="sc-row" role="group" aria-label={s('战术', 'Tactics')} data-glow={glow('tactics')} hidden={!own.tactics.length}>
      {own.tactics.map(({ def, charge }, i) => {
        const left = (1 - charge) * def.charge / pace
        return <button type="button" key={def.id} className="sc-tactic" data-full={charge >= 1 || undefined} data-active={aiming === def.id || undefined} aria-disabled={charge < 1 || undefined} onClick={() => onTactic(def.id)} onPointerDown={event => onAim(def.id, event)}
          style={hush({ '--wait': 1 - charge })} title={`${def.name[locale]} (${i + 1})${s('：', ': ')}${def.tip[locale]}${def.area ? s('。自动瞄准最密的敌群；按住拖到战场上可以自己选落点', '. Finds the thickest crowd by itself; drag it onto the field to choose the spot') : ''}`}>
          <Glyph name={TACTIC_GLYPH[def.id]} size={26} /><span>{def.name[locale]}</span>{charge < 1 && <b>{Math.ceil(left)}</b>}</button>
      })}</div>
  </div>
}
/** The last resort, on screen only while the army stands on the brink. */
export function Brink({ battle, side, locale, onResort }: Pick<Desk, 'battle' | 'side' | 'locale'> & { onResort: () => void }) {
  const s = say(locale), { resort } = battle.sides[side].race
  if (battle.resortState(side) !== null) return null
  return <div className="sc-brink" role="group" aria-label={s('绝境反击', 'Last resort')}><p><b>{s('绝境反击', 'On the brink')}</b><span>{s('一局只有一次', 'Once per battle')}</span></p>
    <button type="button" onClick={onResort} title={s('绝境反击（Z）', 'Last resort (Z)')}><Glyph name={TACTIC_GLYPH[resort.id] ?? 'tide'} size={30} /><span><b>{resort.name[locale]}</b><small>{resort.tip[locale]}</small></span></button></div>
}

// ------------------------------------------------------------------ sheets
function Sheet({ title, pic, sub, onClose, children, locale, away, kind }: { away: boolean; kind?: string; title: ReactNode; pic?: ReactNode; sub?: ReactNode; onClose: () => void; children: ReactNode; locale: Locale }) {
  return <section className="sc-sheet" data-away={away || undefined} data-kind={kind}>
    <header>{pic}<div><h2>{title}</h2>{sub && <p>{sub}</p>}</div><button type="button" className="sc-close" onClick={onClose} aria-label={locale === 'zh' ? '关闭' : 'Close'}><Icon name="close" size={20} /></button></header>
    {children}
  </section>
}
/** Why a building cannot go up yet, in words that say what to do. */
const hurdle = (def: BuildDef, why: Refusal, locale: Locale) => why === 'core' ? locale === 'zh' ? `核心 ${def.core} 级解锁` : `Needs core level ${def.core}` : REFUSED[why][locale]
function gist(def: BuildDef, locale: Locale) {
  const s = say(locale)
  if (def.troops) return s(`每 ${def.period} 秒 ${def.troops[0].count} 名`, `${def.troops[0].count} every ${def.period} s`)
  return def.gun ? AIMS[def.gun.aim][locale] : s(def.research!.length + ' 项研发', def.research!.length + ' projects')
}
let lastKind: BuildKind = 'camp'
export function BuildMenu({ battle, side, locale, sheet, glow, away, choice, onChoose, onAuto, onClose }: Desk & {
  away: boolean; choice: BuildDef | null; onChoose: (def: BuildDef | null) => void; onAuto: () => void; onClose: () => void
}) {
  const s = say(locale), own = battle.sides[side], offers = own.race.builds.filter(def => !battle.lacks(def.role)), kinds = (['camp', 'tower', 'hall'] as const).filter(k => offers.some(def => def.kind === k)), wanted = offers.find(def => glow('card:' + def.role))?.kind, [kind, setKind] = useState<BuildKind>(() => wanted ?? (kinds.some(k => k === lastKind) ? lastKind : 'camp'))
  return <Sheet locale={locale} away={away} kind="build" title={s('建造', 'Build')} sub={choice ? undefined : s('选一座，再点基地圈里的空地', 'Pick one, then tap free ground in your base')} onClose={onClose}>
    <div className="sc-tabs" role="tablist" hidden={kinds.length < 2}>{kinds.map(k => <button type="button" role="tab" key={k} aria-selected={kind === k} data-glow={kind !== k && wanted === k || undefined} onClick={() => { lastKind = k; setKind(k); onChoose(null) }}><Glyph name={KIND_GLYPH[k]} size={18} />{KINDS[k][locale]}</button>)}</div>
    <div className="sc-cards" key={kind}>{offers.filter(def => def.kind === kind).map(def => {
      const why = battle.unlocked(side, def.id), price = battle.buildPrice(side, def), poor = own.gold < price, n = battle.count(side, def)
      return <button type="button" key={def.id} className="sc-card" aria-pressed={choice === def} disabled={!!why} data-poor={poor || undefined} data-locked={why || undefined} data-glow={choice ? undefined : glow('card:' + def.role)} onClick={() => onChoose(choice === def ? null : def)}>
        <Pic sheet={sheet} id={face(side, def.id)} fallback={KIND_GLYPH[def.kind]} />
        <span className="sc-card-text"><strong>{def.name[locale]}{n > 0 && <i>×{n}</i>}</strong><small>{def.tip[locale]}</small><small className="sc-gist">{gist(def, locale)}</small>{choice === def && <small className="sc-swap">{s('点这里换一座', 'Tap to change')}</small>}</span>
        {why ? <span className="sc-why"><Glyph name="lock" size={13} />{hurdle(def, why, locale)}</span> : <span className="sc-cost"><Price value={price} short={poor} />{battle.wiser(side, def) && <em>{s('升级更划算', 'Upgrade instead')}</em>}</span>}
      </button>
    })}</div>
    {choice && <div className="sc-placing"><p>{s(`点基地圈里的空地，放下${choice.name.zh}`, `Tap free ground to place the ${choice.name.en}`)}</p>
      <button type="button" className="sc-go" data-glow={glow('auto')} disabled={own.gold < battle.buildPrice(side, choice)} onClick={onAuto}><Glyph name="wand" size={18} />{s('自动摆放', 'Place it for me')}</button></div>}
  </Sheet>
}

/** What a camp sends, in words. */
function squadText(def: BuildDef, level: number, muster: number, locale: Locale) {
  return squadsOf(def, level).map(({ unit, count: n }) => { const { name } = unitById.get(unit)!, size = +(n * muster).toFixed(1); return locale === 'zh' ? size + ' 名' + name.zh : size + ' × ' + name.en }).join(locale === 'zh' ? '，或 ' : ', or ')
}
/** What a building does now and what it does one level up. */
type Gain = readonly [label: string, now: number, then: number]
function gainsOf(battle: Battle, { def, level, max }: Struct, side: Side, locale: Locale): Gain[] {
  const s = say(locale), { mods } = battle.sides[side], gains: Gain[] = []
  if (!def) gains.push([s('晶矿/秒', 'Crystals/s'), CORE_INCOME[level - 1] * mods.income, CORE_INCOME[level] * mods.income], [s('基地圈（米）', 'Base (m)'), CORE_ZONE[level - 1], CORE_ZONE[level]])
  else if (def.troops) gains.push([s('兵力/分', 'Strength/min'), outputOf(def, level) * mods.muster * 60, outputOf(def, level + 1) * mods.muster * 60])
  else if (def.gun) { const power = (at: number) => def.gun!.damage * (def.gun!.volley ?? 1) / def.gun!.every * TOWER_POWER[at - 1] * mods.tower; gains.push([s('每秒伤害', 'Damage/s'), power(level), power(level + 1)]) }
  return [...gains, [s('耐久', 'Durability'), max, def ? def.hp * LEVEL_HP[level] * mods.build : CORE_HP[level]]]
}
/** Small numbers keep one decimal. */
const figure = (n: number) => n < 20 && n % 1 > .05 ? n.toFixed(1) : String(Math.round(n))
const Gains = ({ gains }: { gains: readonly Gain[] }) => <small className="sc-gains">{gains.map(([label, now, then]) => <span key={label}>{label} {figure(now)}<i>→</i><b>{figure(then)}</b></span>)}</small>
/** Who leaves a camp one level up: the same soldiers in better gear, and sometimes somebody new. */
function Crew({ def, level, side, sheet, locale }: { def: BuildDef; level: number; side: Side; sheet: Portraits | null; locale: Locale }) {
  const before = squadsOf(def, level).map(squad => squad.unit), better = (values: readonly number[]) => Math.round((values[level] / values[level - 1] - 1) * 100)
  return <span className="sc-crew">{squadsOf(def, level + 1).map(({ unit }) => { const { name } = unitById.get(unit)!, old = before.includes(unit); return <span key={unit} data-new={!old || undefined}>
    {old && <><Pic sheet={sheet} id={face(side, unit, level)} fallback="swords" /><i>→</i></>}<Pic sheet={sheet} id={face(side, unit, level + 1)} fallback="swords" />
    <small>{old ? locale === 'zh' ? <>{name.zh}换装<br />生命 +{better(RANK_HP)}% 伤害 +{better(RANK_DAMAGE)}%</> : <>{name.en}: new gear<br />health +{better(RANK_HP)}%, damage +{better(RANK_DAMAGE)}%</> : locale === 'zh' ? <>{name.zh}<br />新加入</> : <>{name.en}<br />joins</>}</small></span> })}</span>
}
export function StructSheet({ battle, side, locale, sheet, glow, struct, away, onUpgrade, onDedicate, onSell, onResearch, onClose }: Desk & {
  struct: Struct; away: boolean; onUpgrade: () => void; onDedicate: (special: boolean) => void; onSell: () => void; onResearch: (id: string) => void; onClose: () => void
}) {
  const s = say(locale), own = battle.sides[side], owner = battle.sides[struct.side as Side], mine = struct.side === side, { def, level } = struct, core = struct.kind === 'core'
  const [sure, setSure] = useState(false)
  useEffect(() => { if (!sure) return; const id = setTimeout(() => setSure(false), 3000); return () => clearTimeout(id) }, [sure])
  const share = struct.hp / struct.max, price = mine ? battle.upgradePrice(struct) : null, tooHigh = !!def && own.core.level < coreForLevel(level + 1), lines: ReactNode[] = []
  if (def?.troops) {
    const seconds = def.period! / LEVEL_OUTPUT[level - 1]
    lines.push(s(`每 ${seconds.toFixed(1)} 秒派出 ${squadText(def, level, owner.mods.muster, locale)}`, `Every ${seconds.toFixed(1)} s: ${squadText(def, level, owner.mods.muster, locale)}`), s(`每分钟约 ${Math.round(outputOf(def, level) * owner.mods.muster * 60)} 兵力`, `About ${Math.round(outputOf(def, level) * owner.mods.muster * 60)} strength a minute`))
  } else if (def?.gun) lines.push(AIMS[def.gun.aim][locale] + s('，', ', ') + PREY[def.gun.prey][locale], def.tip[locale])
  else if (core) lines.push(mine ? s(`每秒产出 ${battle.income(side).toFixed(1)} 晶矿`, `Earns ${battle.income(side).toFixed(1)} crystals a second`) : s('攻下它就赢了', 'Take it to win'), <><b>{owner.race.gift.name[locale]}</b>{s('：', ': ')}{owner.race.gift.tip[locale]}</>)
  else if (def) lines.push(def.tip[locale])
  const unlocks = core && level < MAX_CORE ? own.race.builds.filter(b => b.core === level + 1 && !battle.lacks(b.role)).map(b => b.name[locale]) : []
  const crisis = Math.min(1, battle.time / PERIL.after)
  return <Sheet locale={locale} away={away} onClose={onClose} title={(core ? owner.race.core.name[locale] : def!.name[locale]) + (def?.kind === 'hall' ? '' : ' · ' + s(level + ' 级', 'level ' + level))} pic={<Pic sheet={sheet} id={face(struct.side, def?.id ?? coreModel(owner.race.id), def?.kind === 'hall' ? hallStage(def!, owner.done) : level)} fallback={def ? KIND_GLYPH[def.kind] : 'star'} />}
    sub={<>{!mine && <b className="sc-foe">{s('敌方', 'Enemy')}</b>}{lines.map((line, i) => <span key={i}>{line}</span>)}</>}>
    <div className="sc-hp" data-low={share < .5 || undefined}><i style={{ width: share * 100 + '%' }} /><span>{s('耐久 ', 'Durability ')}{Math.ceil(struct.hp)} / {Math.round(struct.max)}</span></div>
    {mine && <div className="sc-tools">
      {price !== null && <button type="button" className="sc-main" data-glow={glow('upgrade')} disabled={own.gold < price || tooHigh} onClick={onUpgrade}><Pic sheet={sheet} id={face(side, def?.id ?? coreModel(own.race.id), level + 1)} fallback="up" />
        <span><b><Glyph name="up" size={17} />{s(`升到 ${level + 1} 级`, `Upgrade to ${level + 1}`)}</b>{tooHigh && <small className="sc-unmet">{s(`先把核心升到 ${coreForLevel(level + 1)} 级`, `Needs core level ${coreForLevel(level + 1)}`)}</small>}<Gains gains={gainsOf(battle, struct, side, locale)} />
          {unlocks.length > 0 && <small>{s('解锁', 'Unlocks ')}{unlocks.join(s('、', ', '))}</small>}</span><Price value={price} short={own.gold < price} />
        {def?.troops && <Crew def={def} level={level} side={side} sheet={sheet} locale={locale} />}</button>}
      {price === null && def?.kind !== 'hall' && <span className="sc-top-level">{s('已经满级', 'Top level')}</span>}
      {def && def.kind !== 'hall' && <div className="sc-duty" role="group" aria-label={s('任务', 'Task')} data-glow={glow('special')}>
        <button type="button" aria-pressed={!struct.special} onClick={() => onDedicate(false)}><Glyph name="swords" size={18} />{s('进攻敌军', 'Attack the enemy')}</button>
        <button type="button" aria-pressed={struct.special} onClick={() => onDedicate(true)}><Glyph name="flag" size={18} />{s('争夺专用', 'Places only')}</button>
        <small>{!struct.special ? s('一直进攻敌军，不管资源点', 'Fights the enemy army and leaves the places alone') : def.kind === 'camp' ? s(`新兵在基地待命，最多 ${RESERVE} 兵力。在资源点点「争夺」就出动，驻军有缺口会自动补`, `New troops wait in the base, up to ${RESERVE} strength. Send them from a place; they also refill garrisons`) : s('多远都打得到你在争夺的资源点，平时帮自己的资源点防守', 'Reaches any place you fight for, and guards your own')}</small></div>}
      {def && <button type="button" className="sc-danger" data-sure={sure || undefined} onClick={() => { if (sure) onSell(); else setSure(true) }}><Glyph name="sell" /><span><b>{sure ? s('再点一次拆除', 'Press again to sell') : s('拆除', 'Sell')}</b><small>{s(`退回 ${battle.refund(struct)} 晶矿`, `Returns ${battle.refund(struct)} crystals`)}</small></span></button>}
      {core && !own.spent && !battle.lacks('resort') && <div className="sc-crisis" data-full={crisis >= 1 || undefined} style={hush({ '--done': crisis })}><Glyph name={TACTIC_GLYPH[own.race.resort.id] ?? 'tide'} /><span><b>{own.race.resort.name[locale]}{crisis < 1 ? s(`：充能 ${Math.floor(crisis * 100)}%`, `: ${Math.floor(crisis * 100)}% charged`) : s('：已充满', ': charged')}</b>
        <small>{s(`绝境技能，充能要 ${PERIL.after / 60} 分钟。充满后，兵力跌到全场 ${PERIL.share * 100}% 以下就能用一次`, `Takes ${PERIL.after / 60} minutes to charge, then opens once your army is below ${PERIL.share * 100}% of all strength`)}</small></span></div>}
    </div>}
    {mine && def?.research && <Research battle={battle} locale={locale} struct={struct} gold={own.gold} glow={glow} onResearch={onResearch} />}
  </Sheet>
}
/** Which of its four looks a research hall wears: it grows with what has been found out in it. */
/** Projects that build on one another share a card, which shows the step that comes next. */
function chains(def: BuildDef) {
  const lines: ResearchDef[][] = []
  for (const id of def.research!) { const project = researchById.get(id)!, line = lines.find(l => l[l.length - 1].id === project.after); if (line) line.push(project); else lines.push([project]) }
  return lines
}
function Research({ battle, locale, struct, gold, glow, onResearch }: { battle: Battle; locale: Locale; struct: Struct; gold: number; glow: Desk['glow']; onResearch: (id: string) => void }) {
  const s = say(locale), { done, core } = battle.sides[struct.side as Side], running = struct.project
  const card = (line: ResearchDef[]) => {
    const steps = line.filter(p => done.has(p.id)).length, project = line[Math.min(steps, line.length - 1)], finished = done.has(project.id), active = running?.id === project.id, low = core.level < (project.core ?? 1)
    return <button type="button" key={project.id} className="sc-project" data-done={finished || undefined} data-active={active || undefined} data-glow={glow('research')} disabled={finished || !!running || low || gold < project.cost} onClick={() => onResearch(project.id)} style={active ? hush({ '--done': 1 - running.left / running.total }) : undefined}>
      <strong>{project.name[locale]}{line.length > 1 && <i className="sc-steps" aria-hidden="true">{line.map((p, i) => <i key={p.id} data-on={i < steps || undefined} />)}</i>}</strong><small>{project.tip[locale]}</small>
      <span>{finished ? s('✓ 永久有效', '✓ Permanent') : active ? s(`研发中 ${Math.ceil(running.left)} 秒`, `${Math.ceil(running.left)} s left`) : low ? s(`核心 ${project.core} 级解锁`, `Needs core level ${project.core}`) : <><Price value={project.cost} short={gold < project.cost} /> {project.seconds}{s(' 秒', ' s')}</>}</span>
    </button>
  }
  // What is finished makes room for what is left.
  const over = (line: ResearchDef[]) => Number(line.every(p => done.has(p.id))), all = chains(struct.def!).sort((a, b) => over(a) - over(b))
  return <><p className="sc-note">{s('研发完成后一直有效，拆掉这座建筑也不受影响。', 'Finished research stays, even after this building is gone.')}</p><div className="sc-projects">{all.map(card)}</div></>
}

/** Strength of whoever holds a place: guards outside, garrison inside. */
export const strengthOf = (site: Site) => Math.round(site.guard + (site.owner === NEUTRAL ? 0 : site.force))
/** The smallest troop that should carry the day against these defenders. */
export const advised = (site: Site) => { const wall = strengthOf(site) + site.turrets.length * 12; return FORCES.find(force => force >= wall * 1.45) ?? FORCES[FORCES.length - 1] }
export function SiteSheet({ battle, side, locale, sheet, glow, site, away, onSend, onLaunch, onRecall, onHunt, onFortify, onKeep, onClose }: Desk & {
  site: Site; away: boolean; onSend: (force: number) => void; onLaunch: (raid: Raid) => void; onRecall: (raid: Raid) => void; onHunt: () => void; onFortify: () => void; onKeep: (keep: boolean) => void; onClose: () => void
}) {
  const s = say(locale), { contest } = battle, own = battle.sides[side], { def, level } = site, mine = site.owner === side, price = mine ? contest.fortifyPrice(site) : null
  const raids = contest.raids.filter(raid => raid.side === side && raid.site === site.index), hunting = contest.hunts[side].includes(site.index), ready = Math.round(contest.reserve[side]), special = contest.dedicated(side), best = advised(site), room = Math.round(contest.room(site))
  const gatherers = contest.raids.filter(raid => raid.side === side && !raid.marching).length
  const hunt = <button type="button" className={special ? 'sc-main sc-hunt' : ''} aria-pressed={hunting} disabled={!special} data-glow={special ? glow('hunt') : undefined} onClick={onHunt}><Glyph name={hunting ? 'cancel' : 'flag'} /><span><b>{hunting ? s('叫停专用部队', 'Call the dedicated troops back') : s('争夺', 'Go for it')}</b>
    <small>{!special ? s('需要「争夺专用」的兵营或炮塔。点开一座就能设置', 'Needs a camp or tower set to “Places only”. Tap one to change its task') : hunting ? s('专用兵营和炮塔正在争夺这里，占下为止', 'Dedicated camps and towers fight here until it is taken') : s(`专用部队 ${ready} 兵力和专用炮塔立刻出动`, `${ready} strength of dedicated troops and all dedicated towers set out at once`)}</small></span></button>
  return <Sheet locale={locale} away={away} kind="site" onClose={onClose} title={<>{def.name[locale]}<em className="sc-holder" data-owner={site.owner === NEUTRAL ? 'nobody' : mine ? 'mine' : 'foe'}>{holder(site.owner, side)[locale]}</em></>} pic={<Pic sheet={sheet} id={face(NEUTRAL, def.id, level)} fallback={siteGlyph(def.id)} />}
    sub={<><span>{def.tip[locale]}</span><b className="sc-gives">{def.gives[level - 1][locale]}</b></>}>
    {def.every && site.owner !== NEUTRAL && <div className="sc-hp sc-charge"><i style={{ width: site.charge * 100 + '%' }} /><span>{s('下一次 ', 'Next in ')}{Math.ceil((1 - site.charge) * def.every[level - 1])}{s(' 秒', ' s')}</span></div>}
    <p className="sc-wall"><Glyph name="shield" size={18} /><span>{mine ? s('驻军 ', 'Garrison ') : s('守军 ', 'Defenders ')}<b>{strengthOf(site)}</b>{mine ? ' / ' + room : s(' 兵力', ' strength')}</span><Glyph name="turret" size={18} /><span>{s('炮塔 ', 'Turrets ')}<b>{site.turrets.length}</b> / {level}</span></p>
    {mine ? <div className="sc-tools">
      {price !== null ? <button type="button" className="sc-main" data-glow={glow('fortify')} disabled={own.gold < price} onClick={onFortify}><Pic sheet={sheet} id={face(NEUTRAL, def.id, level + 1)} fallback="up" /><span><b><Glyph name="up" size={17} />{s(`加固到 ${level + 1} 级`, `Fortify to level ${level + 1}`)}</b><small>{def.gives[level][locale]}</small><Gains gains={[[s('炮塔', 'Turrets'), level, level + 1], [s('驻军上限', 'Garrison'), GARRISON[level - 1], GARRISON[level]]]} /></span><Price value={price} short={own.gold < price} /></button>
        : <span className="sc-top-level">{s('已经满级', 'Top level')}</span>}
      <button type="button" aria-pressed={site.keep} onClick={() => onKeep(!site.keep)}><Glyph name="shield" /><span><b>{s('驻守：', 'Garrison: ')}{site.keep ? s('开', 'on') : s('关', 'off')}</b><small>{site.keep ? s('多余的兵会进驻，敌人来抢就冲出来迎战', 'Spare troops move in and come out when the enemy attacks') : s('里面的兵都去了前线，只剩炮塔看守', 'Everybody left for the front, only the turrets stay')}</small></span></button>
    </div> : special && <div className="sc-tools">{hunt}</div>}
    <div className="sc-send" data-glow={glow('send')}><h3>{mine ? s('派兵补充驻军', 'Send troops to the garrison') : s('派兵争夺', 'Send troops')}<small>{s('新出的兵先集结，凑够就出发；正面部队不动', 'New troops gather first and leave once complete; the front stays')}</small></h3>
      <div role="group" aria-label={s('选择兵力', 'Strength')}>{FORCES.map(force => <button type="button" key={force} data-best={!mine && force === best || undefined} disabled={mine && !site.keep} onClick={() => onSend(force)}><b>{force}</b><small>{!mine && force === best ? s('建议', 'Advised') : s('兵力', 'strength')}</small></button>)}</div></div>
    {raids.map(raid => <div key={raid.id} className="sc-raid" data-marching={raid.marching || undefined} style={hush({ '--done': raid.marching ? 1 : Math.min(1, raid.force / raid.wanted) })}>
      <p><Glyph name={raid.marching ? 'march' : 'flag'} size={18} /><b>{raid.marching ? s(`已出发，还有 ${Math.round(raid.force)} 兵力`, `On the way, ${Math.round(raid.force)} strength`) : s(`集结中 ${Math.round(raid.force)} / ${raid.wanted}`, `Gathering ${Math.round(raid.force)} / ${raid.wanted}`)}</b>{!raid.marching && gatherers > 1 && <small>{s('先下的命令先凑', 'Earlier orders fill first')}</small>}</p>
      {!raid.marching && <button type="button" disabled={raid.force <= 0} onClick={() => onLaunch(raid)}><Glyph name="march" size={16} />{s('现在出发', 'Leave now')}</button>}
      <button type="button" onClick={() => onRecall(raid)}><Glyph name="cancel" size={16} />{raid.marching ? s('召回', 'Recall') : s('取消', 'Cancel')}</button></div>)}
    {/* Without anything dedicated to places this button only explains itself, so it stands last. */}
    {!mine && !special && <div className="sc-tools">{hunt}</div>}
  </Sheet>
}

// ------------------------------------------------------------------ cards over the field
const SOIL: Record<Theme, readonly [land: string, road: string]> = { ice: ['#3f5f80', '#8fb4cc'], grove: ['#33492c', '#7d8a54'], port: ['#363c46', '#868a90'], rift: ['#4b4672', '#6d6496'], reef: ['#27646a', '#439187'], dune: ['#6d4f43', '#a37d5d'] }
/** The lie of the land in a few strokes: roads for the armies, trails, both cores and the places. */
export function Terrain({ map, layout }: { map: string; layout: number }) {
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
export function StartCard({ setup, locale, best, ready, layout, onChange, onStart, onShuffle }: { setup: FreeSetup; locale: Locale; best?: number; ready: boolean; layout: number; onChange: (setup: FreeSetup) => void; onStart: () => void; onShuffle: () => void }) {
  const s = say(locale), start = useRef<HTMLButtonElement>(null), band = BANDS.find(b => b.id === setup.band) ?? BANDS[0], map = MAPS.find(m => m.id === setup.map) ?? MAPS[0]
  useEffect(() => { if (ready) start.current?.focus({ preventScroll: true }) }, [ready])
  const race = (label: string, value: RaceId, side: Side, set: (id: RaceId) => void) => {
    const chosen = raceById.get(value)!
    return <div className="sc-choice" role="group" aria-label={label}><span>{label}</span><div>{RACES.map(({ id, name }) => <button type="button" key={id} className="sc-race" data-side={side} aria-pressed={id === value} onClick={() => set(id)}>
      <Glyph name={raceGlyph(id)} size={26} /><b>{name[locale]}</b></button>)}</div><small><b>{chosen.gift.name[locale]}</b>{s('：', ': ')}{chosen.gift.tip[locale]}</small></div>
  }
  const choice = (label: string, value: string, options: readonly (readonly [string, string])[], tip: string, set: (value: string) => void) =>
    <div className="sc-choice" role="group" aria-label={label}><span>{label}</span><div>{options.map(([id, name]) => <button type="button" key={id} aria-pressed={id === value} onClick={() => set(id)}>{name}</button>)}</div><small>{tip}</small></div>
  return <div className="sc-veil"><section className="sc-card-big sc-start" aria-label={s('星爪军团', 'Star Claw Legion')}>
    <h2>{s('星爪军团', 'Star Claw Legion')}</h2>
    <ul className="sc-facts">
      <li><Glyph name="camp" size={20} /><span><b>{s('造兵营', 'Build camps')}</b>{s('兵自动出、自动开火，攻下敌方核心就赢', 'Troops come out and fight by themselves. Take the enemy core to win')}</span></li>
      <li><Glyph name="flag" size={20} /><span><b>{s('抢资源点', 'Take places')}</b>{s('点一处，选派多少兵。占下有产出、加成和援军', 'Tap one and choose how many to send. It pays in crystals, boosts and troops')}</span></li>
      <li><Glyph name="up" size={20} /><span><b>{s('升级和研发', 'Upgrade')}</b>{s('3 级兵营加入第二种兵', 'Camps field a second kind of troops from level 3')}</span></li>
      <li><Glyph name="robot" size={20} /><span><b>{s('嫌忙就托管', 'Let the AI help')}</b>{s('建造、资源点、战术可以分开交给 AI', 'Building, places and tactics can each be handed over')}</span></li>
    </ul>
    <div className="sc-free">
      {race(s('你的种族', 'Your race'), setup.race, 0, id => onChange({ ...setup, race: id }))}
      {race(s('对手种族', 'Enemy race'), setup.foe, 1, id => onChange({ ...setup, foe: id }))}
      <div className="sc-choice sc-lands" role="group" aria-label={s('地图', 'Map')}><span>{s('地图', 'Map')}<button type="button" onClick={onShuffle}><Glyph name="dice" size={15} />{s('换个地形', 'Reshuffle')}</button></span>
        <div>{MAPS.map(({ id, name }) => <button type="button" key={id} aria-pressed={id === map.id} onClick={() => onChange({ ...setup, map: id })}><Terrain map={id} layout={layout} />{name[locale]}</button>)}</div>
        <small>{map.tip[locale]}{s('。布局每局不同', '. The layout changes every time')}</small></div>
      {choice(s('难度', 'Difficulty'), band.id, BANDS.map(b => [b.id, b.name[locale]] as const), band.tip[locale] + (best ? s(`。最快 ${clock(best)}`, `. Best ${clock(best)}`) : ''), id => onChange({ ...setup, band: id }))}
    </div>
    <button type="button" ref={start} className="sc-go" disabled={!ready} onClick={onStart}><Glyph name="swords" size={22} />{ready ? s('开战', 'To battle') : s('正在布置战场', 'Setting up the field')}</button>
  </section></div>
}

export const Stars = ({ n, locale }: { n: number; locale: Locale }) => <span className="sc-stars" role="img" aria-label={locale === 'zh' ? `${n} 颗星，共 3 颗` : `${n} of 3 stars`}>{[1, 2, 3].map(k => <i key={k} data-on={k <= n || undefined}><Glyph name="star" size={22} /></i>)}</span>
/** What opens with a level: soldiers for a camp, the building itself otherwise. */
function Fresh({ level, sheet, locale }: { level: LevelSpec; sheet: Portraits | null; locale: Locale }) {
  const all = newcomers(level)
  if (!all.length) return null
  return <div className="sc-fresh"><h3>{locale === 'zh' ? '这一关新开放' : 'New in this battle'}</h3><ul>{all.map(def => { const unit = def.troops && unitById.get(def.troops[0].unit)!; return <li key={def.id}><Pic sheet={sheet} id={face(0, unit?.id ?? def.id)} fallback={KIND_GLYPH[def.kind]} /><span><b>{def.name[locale]}</b><small>{(unit ?? def).tip[locale]}</small></span></li> })}</ul></div>
}
/** The word before a battle of the campaign: where, against whom, under which sky, and what is new. */
export function LevelCard({ level, locale, sheet, best, ready, onStart }: { level: LevelSpec; locale: Locale; sheet: Portraits | null; best?: LevelRecord; ready: boolean; onStart: () => void }) {
  const s = say(locale), start = useRef<HTMLButtonElement>(null), { config, grade } = level, map = MAPS.find(m => m.id === config.map)!, sky = config.sky && skyById.get(config.sky), lesson = grade === 'lesson', [, rival] = config.sides
  useEffect(() => { if (ready) start.current?.focus({ preventScroll: true }) }, [ready])
  const tale = TALES.find(o => o.race === level.race)!, races = [level.race, level.foe].map(id => raceById.get(id)!), standing = rival.ready?.length ?? 0, held = rival.holds?.map(({ kind }) => siteById.get(kind)!.name[locale]).join(s('、', ', '))
  const head = [standing > 0 && s(`${standing} 座建筑`, `${standing} building${standing > 1 ? 's' : ''}`), held && s(`占着${held}`, `holds: ${held}`)].filter(Boolean).join(s('，', ', '))
  return <div className="sc-veil"><section className="sc-card-big sc-brief" aria-label={level.name[locale]}>
    <p className="sc-kicker"><b>{lesson ? s(`教学 ${level.index} / ${LESSONS}`, `Lesson ${level.index} of ${LESSONS}`) : <>{races[0].name[locale]} · {tale.name[locale]} {level.index}</>}</b>{!lesson && <em data-grade={grade}>{GRADES[grade][locale]}</em>}{best && <Stars n={best.stars} locale={locale} />}</p>
    <h2>{level.name[locale]}</h2><p className="sc-tale">{level.story[locale]}</p>
    <div className="sc-meet">
      <figure><Terrain map={config.map} layout={config.layout!} /><figcaption>{races.map((race, k) => <span key={k} data-side={k}><Glyph name={raceGlyph(race.id)} size={18} />{race.name[locale]}</span>)}</figcaption></figure>
      <ul className="sc-facts">
        <li><Glyph name="map" size={20} /><span><b>{map.name[locale]}</b>{map.tip[locale]}</span></li>
        {sky && <li data-sky={sky.id}><Glyph name={skyGlyph(sky.id)} size={20} /><span><b>{sky.name[locale]}</b>{sky.tip[locale]}</span></li>}
        {!lesson && <li><Glyph name="swords" size={20} /><span><b>{s('对手：', 'Opponent: ')}{level.doctrine.name[locale]}</b>{level.doctrine.tip[locale]}{head && s(`。开局就有 ${head}`, `. Starts with ${head}`)}</span></li>}
        <li><Glyph name="star" size={20} /><span><b>{s('三颗星', 'Three stars')}</b>{s(`攻下敌方核心、自己的核心保住 ${WHOLE * 100}%、${clock(level.par)} 内打完`, `Take the core, keep ${WHOLE * 100}% of yours, finish within ${clock(level.par)}`)}{best && best.seconds < NO_TIME && s(`。最快 ${clock(best.seconds)}`, `. Best ${clock(best.seconds)}`)}</span></li>
      </ul>
    </div>
    <Fresh level={level} sheet={sheet} locale={locale} />
    <button type="button" ref={start} className="sc-go" disabled={!ready} onClick={onStart}><Glyph name="swords" size={22} />{ready ? s('开战', 'To battle') : s('正在布置战场', 'Setting up the field')}</button>
  </section></div>
}

export interface Verdict {
  won: boolean
  /** The quickest win before this one. */
  before?: number
  /** Stars of a level, and which of them. */
  stars?: number; core?: boolean; fast?: boolean
}
export function ResultCard({ battle, side, locale, level, title, verdict, nextHref, onAgain, onSetup }: Pick<Desk, 'battle' | 'side' | 'locale'> & { level?: LevelSpec; title: string; verdict: Verdict; nextHref?: string; onAgain: () => void; onSetup?: () => void }) {
  const s = say(locale), own = battle.sides[side], foe = battle.sides[1 - side], { stats } = own, main = useRef<HTMLElement | null>(null), onwards = !!level && verdict.won
  useEffect(() => { main.current?.focus({ preventScroll: true }) }, [])
  // What went up in the whole battle counts: at the end of a lost one most of it is gone.
  const tips: string[] = [], { camps, raised } = stats
  if (!verdict.won) {
    if (camps.length < 3) tips.push(s('兵营太少了。开局先造三四座，每座出不同的兵。', 'Too few camps. Start with three or four, each for other troops.'))
    if (camps.length > 3 && raised < camps.length * .6) tips.push(s(`造了 ${camps.length} 座兵营，${raised ? `只升级了 ${raised} 次` : '一次都没升级'}。同一种越造越贵，升级更划算，兵也更强。`, `${camps.length} camps went up, but ${raised ? `only ${raised} upgrade${raised > 1 ? 's' : ''}` : 'not one upgrade'}. More of a kind get dearer; a better camp gives more for the crystals.`))
    if (!stats.taken) tips.push(s('这一局没占过资源点。最近的晶矿脉守军只有二十多兵力，派 50 就够。', 'You never held a place. The closest crystal vein has just over twenty strength of guards; 50 will do.'))
    if (camps.length > 3 && new Set(camps).size === 1) tips.push(s('只出一种兵，很容易被克制。换两座别的兵营搭配着来。', 'One kind of camp is easy to counter. Mix in two others.'))
    if (own.gold > 500) tips.push(s(`手里还有 ${Math.floor(own.gold)} 晶矿没花。建满了就升级兵营和核心。`, `${Math.floor(own.gold)} crystals were left. When the base is full, upgrade camps and the core.`))
    if (own.core.level < 3 && battle.time > 200) tips.push(s('核心等级偏低。早点升级，后面的晶矿会多很多。', 'The core stayed low. An early upgrade pays off many times over.'))
    if (!tips.length) tips.push(s('看看敌人最多的是什么兵，图鉴里有它怕什么。', 'Look at what the enemy fields most; the guide says what beats it.'))
  }
  const rows: [string, string][] = [[s('用时', 'Time'), clock(battle.time)], [s('派出士兵', 'Troops sent'), count(stats.made)], [s('击败敌军', 'Enemies defeated'), count(foe.stats.lost)], [s('占下资源点', 'Places taken'), String(stats.taken)], [s('摧毁建筑', 'Buildings razed'), String(stats.razed)], [s('获得晶矿', 'Crystals earned'), count(stats.earned)]]
  return <div className="sc-veil sc-after"><section className="sc-card-big" data-won={verdict.won || undefined} role="status" aria-label={verdict.won ? s('胜利', 'Victory') : s('战败', 'Defeat')}>
    <h2>{verdict.won ? s('敌方核心已攻下！', 'The enemy core has fallen!') : s('核心失守', 'Your core has fallen')}</h2>
    <p className="sc-kicker">{own.race.name[locale]}{s(' 对 ', ' against ')}{foe.race.name[locale]} · {title}</p>
    {verdict.won && level?.end && <p className="sc-ending">{level.end[locale]}</p>}
    {onwards && <><Stars n={verdict.stars!} locale={locale} /><ul className="sc-checks"><li data-on>{s('攻下敌方核心', 'Enemy core taken')}</li><li data-on={verdict.core || undefined}>{s(`核心保住 ${WHOLE * 100}%`, `${WHOLE * 100}% of your core left`)}</li><li data-on={verdict.fast || undefined}>{s(`${clock(level.par)} 内打完`, `Done within ${clock(level.par)}`)}</li></ul></>}
    {verdict.won && !!verdict.before && verdict.before < NO_TIME && battle.time < verdict.before && clock(battle.time) !== clock(verdict.before) && <p className="sc-record">{s(`新的最快纪录！之前是 ${clock(verdict.before)}`, `A new best time! It was ${clock(verdict.before)} before`)}</p>}
    <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {tips.length > 0 && <ul className="sc-tips">{tips.slice(0, 2).map(tip => <li key={tip}>{tip}</li>)}</ul>}
    <div className="sc-ways">{onwards && <a className="sc-go" ref={node => { main.current = node }} href={nextHref ?? '#minigames'}>{nextHref ? s('下一关', 'Next battle') : s('返回小游戏', 'All mini games')}<Icon name="next" /></a>}
      <button type="button" ref={node => { if (!onwards) main.current = node }} className={onwards ? 'sc-plain' : 'sc-go'} onClick={onAgain}><Icon name="refresh" />{s('再战一次', 'Fight again')}</button>
      {onSetup && <button type="button" className="sc-plain" onClick={onSetup}>{s('更换设置', 'Change settings')}</button>}</div>
  </section></div>
}

// ------------------------------------------------------------------ guide
/** Damage a second against one target of average armour. */
const punch = (unit: UnitDef) => unit.guns.reduce((sum, gun) => sum + gun.damage * (gun.volley ?? 1) / gun.every, 0)
export function Guide({ battle, side, locale, sheet, onClose }: Omit<Desk, 'glow'> & { onClose: () => void }) {
  const s = say(locale), dialog = useRef<HTMLDialogElement>(null), [who, setWho] = useState<Side>(side), [page, setPage] = useState<'units' | 'builds' | 'sites' | 'rules'>('units')
  useEffect(() => { const node = dialog.current; node?.showModal(); return () => node?.close() }, [])
  const { race, done } = battle.sides[who], tab = <T extends string | number>(value: T, now: T, name: string, set: (value: T) => void, own?: Side) => <button type="button" key={value} aria-pressed={now === value} data-side={own} onClick={() => set(value)}>{name}</button>
  const rank = (level: number) => s(`${level} 级`, `Lv ${level}`), late = new Set(race.builds.flatMap(({ troops }) => troops ? [troops[1].unit] : []))
  const unitCard = (unit: UnitDef, owner: Owner) => {
    const reach = Math.max(...unit.guns.map(gun => gun.range)), versus = (Object.entries(unit.guns[0].vs ?? {}) as [keyof typeof ARMORS, number][]).filter(([, v]) => v !== 1)
    return <li key={unit.id}><Pic sheet={sheet} id={face(owner, unit.id)} fallback="swords" /><div><p><b>{unit.name[locale]}</b><span>{ARMORS[unit.armor][locale]} · {s('兵力 ', 'strength ')}{unit.power}</span></p><p>{unit.tip[locale]}</p>
      <small>{s(`生命 ${Math.round(unit.hp)} · 每秒伤害 ${Math.round(punch(unit))} · 射程 ${reach} · 速度 ${unit.speed} · ${PREY[unit.guns[0].prey].zh}`, `Health ${Math.round(unit.hp)} · damage ${Math.round(punch(unit))}/s · range ${reach} · speed ${unit.speed} · ${PREY[unit.guns[0].prey].en}`)}</small>
      <Ranks sheet={sheet} side={owner} id={unit.id} levels={late.has(unit.id) ? LEVELS.slice(2) : LEVELS} name={rank} />
      {versus.length > 0 && <p className="sc-versus">{versus.map(([kind, v]) => <span key={kind} data-good={v > 1 || undefined}>{s('对', 'vs ')}{ARMORS[kind][locale]} ×{v}</span>)}</p>}</div></li>
  }
  return <dialog ref={dialog} className="sc-guide" data-side={who} aria-label={s('图鉴', 'Guide')} onCancel={event => { event.preventDefault(); onClose() }} onKeyDown={event => event.stopPropagation()}>
    <header><h2>{s('图鉴', 'Guide')}</h2>
      <div className="sc-tabs" role="group" aria-label={s('内容', 'Contents')}>{([['units', s('兵种', 'Troops')], ['builds', s('建筑', 'Buildings')], ['sites', s('资源点', 'Places')], ['rules', s('玩法', 'Rules')]] as const).map(([id, name]) => tab(id, page, name, setPage))}</div>
      {(page === 'units' || page === 'builds') && <div className="sc-tabs" role="group" aria-label={s('阵营', 'Side')}>{([0, 1] as const).map(id => tab<Side>(id, who, (id === side ? s('我方 ', 'Yours: ') : s('敌方 ', 'Enemy: ')) + battle.sides[id].race.name[locale], setWho, id))}</div>}
      <button type="button" className="sc-close" onClick={onClose} aria-label={s('关闭', 'Close')}><Icon name="close" size={20} /></button></header>
    <div className="sc-guide-body">
      {page === 'units' && <section><ul>{race.units.map(unit => unitCard(unit, who))}</ul></section>}
      {page === 'builds' && (['camp', 'tower', 'hall'] as const).map(kind => <section key={kind}><h3><Glyph name={KIND_GLYPH[kind]} />{KINDS[kind][locale]}</h3><ul>{race.builds.filter(b => b.kind === kind).map(def => <li key={def.id}><Pic sheet={sheet} id={face(who, def.id)} fallback={KIND_GLYPH[kind]} /><div><p><b>{def.name[locale]}</b><Price value={def.cost} /></p><p>{def.tip[locale]}</p>
        <small>{[gist(def, locale), battle.lacks(def.role) ? REFUSED.closed[locale] : def.core > 1 && s(`核心 ${def.core} 级`, `Core level ${def.core}`), def.limit && s('只能有一座', 'Only one')].filter(Boolean).join(' · ')}</small>
        <Ranks sheet={sheet} side={who} id={def.id} name={kind === 'hall' ? level => s(['刚建成', '1 项', '2 项', '全部完成'][level - 1], ['new', '1 done', '2 done', 'all done'][level - 1]) : rank} />
        {def.research && <ol>{def.research.map(id => { const r = researchById.get(id)!; return <li key={id} data-done={done.has(id) || undefined}><b>{r.name[locale]}</b> {r.tip[locale]}{r.core && <em>{s(`核心 ${r.core} 级`, `Core level ${r.core}`)}</em>}<Price value={r.cost} /></li> })}</ol>}</div></li>)}</ul></section>)}
      {page === 'sites' && (['resource', 'trait', 'buff', 'troops'] as const).map(family => <section key={family}><h3>{FAMILIES[family][locale]}</h3><ul>{SITES.filter(def => def.family === family).map(def => <li key={def.id}><Pic sheet={sheet} id={face(NEUTRAL, def.id, 2)} fallback={siteGlyph(def.id)} /><div><p><b>{def.name[locale]}</b></p><p>{def.tip[locale]}</p><Ranks sheet={sheet} side={NEUTRAL} id={def.id} name={rank} />
        <ol>{def.gives.map((gives, k) => <li key={k}><b>{s(`${k + 1} 级`, `Level ${k + 1}`)}</b> {gives[locale]}{k > 0 && <Price value={SITE_COST[k - 1]} />}</li>)}</ol></div></li>)}</ul></section>)}
      {page === 'rules' && <section className="sc-rules"><ul>{([
        ['swords', '主战场', 'The front', '兵营出的兵自动推进、自动开火，不理资源点。攻下敌方核心获胜。', 'Camp troops march and fire by themselves and ignore the places. Take the enemy core to win.'],
        ['flag', '争夺资源点', 'Taking a place', '清掉守军和炮塔，圈里只剩你的兵，约 8 秒占下。守军和驻军都用「兵力」计算，1 名步枪兵算 1。', 'Clear guards and turrets, hold the ring alone for about 8 s. Strength counts in riflemen: one rifleman is 1.'],
        ['up', '升级', 'Upgrades', `兵营每升一级，出兵更快，士兵也换上新装备：4 级兵营的出兵速度是 1 级的 ${LEVEL_OUTPUT[3]} 倍，士兵生命 +${Math.round((RANK_HP[3] - 1) * 100)}%、伤害 +${Math.round((RANK_DAMAGE[3] - 1) * 100)}%。3 级起加入第二种兵。炮塔升级后火力更猛，研发建筑每完成研发也会长大。`,
          `Every level lets a camp send troops faster and in better gear: at level 4 it is ${LEVEL_OUTPUT[3]} times as fast as a new one, and its troops have ${Math.round((RANK_HP[3] - 1) * 100)}% more health and ${Math.round((RANK_DAMAGE[3] - 1) * 100)}% more damage. A second kind joins at level 3. Towers hit harder, and research halls grow with every project.`],
        ['crystal', '造还是升', 'Build or upgrade', `同一种建筑抢的是同一批零件，每多一座贵 ${Math.round((DEARER - 1) * 100)}%。先造几座不同的兵营，再逐座升级，比一直造兵营强得多。`,
          `Buildings of one kind need the same parts, so each further one costs ${Math.round((DEARER - 1) * 100)}% more. Put up a few different camps, then raise them: that beats camp after camp by far.`],
        ['star', '主场', 'Home ground', '基地外有一圈蜂窝光边，那是核心的护盾，圈里的士兵受伤更少。它开战时最强，越久越弱，恒星风暴一来就散。炮塔隔着半张地图也打得到前线，敌人越近打得越准。',
          'The honeycomb rim around a base is the shield of its core: troops inside take less harm. It is strongest at the start, wears off by the minute and is gone soon after the star storm sets in. Towers reach the front across half the field and aim better the closer the enemy comes.'],
        ['shield', '驻守', 'Garrison', `多余的兵会进驻资源点，敌人来抢时冲出来迎战。上限随等级升到 ${GARRISON.join('、')}。`, `Spare troops move in and come out when attacked. The limit grows with the level: ${GARRISON.join(', ')}.`],
        ['camp', '争夺专用', 'Places only', '兵营和炮塔都能设成争夺专用。专用兵营的兵在基地待命，也自动补驻军；专用炮塔多远都打得到争夺中的资源点。', 'Camps and towers can be kept for the places. Their troops wait in the base and refill garrisons; such towers reach any place you fight for.'],
        ...[...new Set(battle.sides.map(own => own.race))].map(({ id, name, gift }) => [raceGlyph(id), `${name.zh}：${gift.name.zh}`, `${name.en}: ${gift.name.en}`, gift.tip.zh + '。', gift.tip.en + '.']),
        ['eye', '换个角度看', 'Another view', '「视角」可以跟着前线、跟着主力，或自由转动。「飞行观察」让侦察机飞遍整个战场再归位，战斗照常进行。', 'With “View” you stay with the front, follow a soldier or look around freely. “Fly over” sends a drone across the whole field and home again while the battle goes on.'],
        ...battle.sky.def ? [[skyGlyph(battle.sky.def.id), battle.sky.def.name.zh, battle.sky.def.name.en, battle.sky.def.tip.zh + '。', battle.sky.def.tip.en + '.']] : [],
        ...battle.config.calm ? [] : [['clock', '恒星风暴', 'Star storm', `${clock(battle.sky.storm)} 起建筑越来越脆，${clock(battle.sky.burning)} 起双方核心都被灼烧，战线靠后的一方烧得更快。`, `From ${clock(battle.sky.storm)} buildings grow brittle; from ${clock(battle.sky.burning)} both cores burn, faster for whoever was pushed back.`]],
        ['heart', '绝境反击', 'Last resort', `开战就开始充能，要 ${PERIL.after / 60} 分钟。充满后，兵力跌到全场 ${PERIL.share * 100}% 以下时可以用一次。`, `Charges from the start for ${PERIL.after / 60} minutes, then opens once when your army is below ${PERIL.share * 100}% of all strength.`],
      ] as [GlyphName, string, string, string, string][]).map(([glyph, zh, en, zhText, enText]) => <li key={en}><i className="sc-pic"><Glyph name={glyph} size={28} /></i><div><p><b>{s(zh, en)}</b></p><p>{s(zhText, enText)}</p></div></li>)}</ul>
        {battle.sides[side].tactics.length > 0 && <><h3>{s('你的战术', 'Your tactics')}</h3><ul>{battle.sides[side].tactics.map(({ def }) => <li key={def.id}><i className="sc-pic"><Glyph name={TACTIC_GLYPH[def.id]} size={28} /></i><div><p><b>{def.name[locale]}</b><span>{s(`${def.charge} 秒充满`, `charges in ${def.charge} s`)}</span></p><p>{def.tip[locale]}</p></div></li>)}</ul></>}
        <h3 className="sc-fingers">{s('手势', 'Gestures')}</h3><dl className="sc-gestures sc-fingers">{GESTURES.map(([what, does]) => <div key={what.en}><dt>{what[locale]}</dt><dd>{does[locale]}</dd></div>)}</dl>
        <h3 className="sc-typing">{s('快捷键', 'Keys')}</h3><p className="sc-keys sc-typing">{s('空格 暂停 · B 建造 · 1–4 战术 · F 速度 · G 全部托管 · C 图鉴 · V 切换视角 · O 飞行观察 · 滚轮缩放 · 拖动移动画面 · 右键拖动或 Q、E 转动 · Esc 关闭', 'Space pause · B build · 1–4 tactics · F speed · G steward · C guide · V next view · O fly over · wheel zooms · drag moves the view · right button or Q, E turn it · Esc closes')}</p></section>}
    </div>
  </dialog>
}
