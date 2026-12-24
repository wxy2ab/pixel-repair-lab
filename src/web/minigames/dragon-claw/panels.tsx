// Everything around the battlefield: score, orders, building sheets and cards. These components only read the battle;
// all commands go through the callbacks of the match.
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import type { Locale } from '../../../shared/types'
import { ChallengeSoundControl } from '../../ChallengeSoundControl'
import { Icon } from '../../icons'
import { aidById, AIDS, BASTION, BASTION_WEAPON, BASTIONS, buildById, BUILDS, CORE_INCOME, coreForLevel, MAX_CORE, MAX_LEVEL, researchById, resortById, RESORTS, resortsOf, SKILLS, skillById, unitById, UNITS } from './content'
import type { Deed } from './commander'
import { BREACH, BURNING, CONVOY, DECISIVE, DISRUPTION, HAND_REPAIR_DELAY, MOBILIZE, MUSTER_CAMPS, OPEN_MUSTER, OVERRUN, PERIL, RELIEF_SHARE, SIEGE, SOUND, STAND, type Battle, type Refusal, type Struct } from './engine'
import { AID_GLYPH, Glyph, KIND_GLYPH, RESORT_GLYPH, SKILL_GLYPH, type GlyphName } from './glyphs'
import { BANDS, freeBattle, newcomers, TWISTS, type FreeSetup, type LevelSpec } from './levels'
import { mapById, MAPS } from './maps'
import { artById, artSeconds, pathsOf, perkOf, tell, times } from './paths'
import { atLevel, portraitStyle, type Portraits } from './portraits'
import type { LevelRecord } from './save'
import { ARMORS, clock, count, KINDS, PREY, REFUSED, SIDES } from './text'
import type { ArtDef, BuildDef, BuildKind, PathDef, ResearchDef, Side, Text } from './types'

/** What every panel needs to know. `glow` is the thing the tutorial wants pressed next. */
export interface Desk { battle: Battle; side: Side; locale: Locale; sheet: Portraits | null; glow: (key: string) => true | undefined }
/** How far the crisis abilities have charged; 100% only once they work. */
const charge = (battle: Battle) => Math.floor(battle.charge * 100) + '%'
const say = (locale: Locale) => (zh: string, en: string) => locale === 'zh' ? zh : en

export function Pic({ sheet, id, fallback = 'flag' }: { sheet: Portraits | null; id: string; fallback?: GlyphName }) {
  return <i className="dc-pic" aria-hidden="true" style={sheet ? portraitStyle(sheet, id) : undefined}>{!sheet && <Glyph name={fallback} size={26} />}</i>
}
const Price = ({ value, short }: { value: number; short?: boolean }) => <span className="dc-price" data-short={short || undefined}><Glyph name="crystal" size={14} />{value}</span>

// ------------------------------------------------------------------ score
export function Score({ battle, side, locale, sheet, glow, onKnock }: Desk & { onKnock: () => void }) {
  const s = say(locale), [blue, red] = battle.sides, sum = blue.power + red.power
  const share = sum > 0 ? blue.power / sum * 100 : 50
  const effects = (who: Side) => {
    const own = battle.sides[who], list: [GlyphName, number, string][] = [
      ['horn', own.hasteUntil, s('加速出兵', 'Faster camps')], ['rage', own.rageUntil, s('狂攻', 'Frenzy')], ['shield', own.guardUntil, s('减伤', 'Guarded')],
      ['shield', own.safeUntil, s('无敌', 'Invincible')], ['halt', own.jamUntil, s('无法出兵', 'Camps halted')], ['drought', own.starveUntil, s('断收', 'No income')]]
    const push = own.siege
    if (push && !push.broken && battle.time < push.until) {
      const ready = battle.time < push.starts, active = battle.assault(who)
      const action = ready ? s('备战', 'Rally') : !active ? s('受阻', 'Jammed') :
        active.spotted && battle.structById(active.target) ? s('集火','Focus') : s('攻坚','Assault')
      list.unshift(['flag', ready ? push.starts : push.until, battle.field.lanes[push.lane].name[locale] + ' · ' + action])
    }
    return <div className="dc-effects">{list.filter(e => e[1] > battle.time).map(([glyph, until, name]) =>
      <span key={name}><Glyph name={glyph} size={14} />{name} {Math.ceil(until - battle.time)}</span>)}
      {own.relief ? battle.time < own.reliefAt && <span><Glyph name="flag" size={14} />{s('核心援兵', 'Core relief')}</span> : <span><Glyph name="tower" size={14} />{s('核心死守', 'Last stand')}{!battle.charged && s(`，充能 ${charge(battle)}`, `, charging ${charge(battle)}`)}</span>}</div>
  }
  const army = (who: Side) => {
    const own = battle.sides[who], life = Math.max(0, own.core.hp / own.core.max)
    // Eleven knocks on the core in the top left corner open a secret chest.
    const knock = who ? undefined : (event: MouseEvent<HTMLElement>) => {
      event.currentTarget.querySelector('.dc-pic')?.animate([{ scale: 1 }, { scale: .86 }, { scale: 1.06 }, { scale: 1 }], 170)
      onKnock()
    }
    return <div className="dc-army" data-side={who} data-own={who === side || undefined} onClick={knock}>
      <Pic sheet={sheet} id={atLevel('core' + who, own.core.level)} />
      <div>
        <p><b>{count(own.count)}</b>{who === side && <em>{s('你', 'You')}</em>}<span>{SIDES[who][locale]}</span></p>
        <div className="dc-core-bar" role="meter" aria-label={SIDES[who][locale] + s('核心耐久', ' core durability')} aria-valuenow={Math.round(life * 100)} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: life * 100 + '%' }} /><small>{s('核心 ', 'Core ')}{Math.ceil(life * 100)}%</small></div>
        {effects(who)}
      </div>
    </div>
  }
  const stage = battle.mobilizing ? s('会战动员', 'Muster') : battle.time > BURNING ? s('核心燃烧', 'Cores burning') : battle.time > DECISIVE ? s('决战', 'Decisive hour') : battle.moonlit() ? s('血月', 'Blood moon') : ''
  return <div className="dc-score">
    {army(0)}
    <div className="dc-tug" data-glow={glow('tug')} style={{ '--share': share + '%' } as CSSProperties}>
      <i /><b>{share.toFixed(1)}%</b><time>{clock(battle.time)}{stage && <em>{stage}</em>}</time><b>{(100 - share).toFixed(1)}%</b>
    </div>
    {army(1)}
  </div>
}

// ------------------------------------------------------------------ orders
export function Orders({ battle, side, locale, glow, speed, paused, piloted, onAuto, onPilot, onSpeed, onPause, onCodex }: Desk & {
  speed: number; paused: boolean; piloted: boolean; onAuto: () => void; onPilot: () => void; onSpeed: () => void; onPause: () => void; onCodex: () => void
}) {
  const s = say(locale), { auto } = battle.sides[side]
  return <div className="dc-orders">
    <button type="button" className="dc-auto" aria-pressed={auto} data-glow={glow('auto')} onClick={onAuto}
      title={s('自动维修（A）：花龙晶把磨损的建筑修好', 'Automatic repair (A): spends crystals on worn buildings')}>
      <Glyph name="hammer" size={18} /><span>{s('自动维修', 'Auto repair')}</span><b>{auto ? s('开', 'On') : s('关', 'Off')}</b></button>
    <button type="button" className="dc-auto dc-pilot" aria-pressed={piloted} onClick={onPilot}
      title={s('AI 托管（G）：副官替你建造、升级、研发、放技能和召唤，你随时可以插手', 'AI pilot (G): an adjutant builds, upgrades, researches, casts and summons for you. You can still give orders')}>
      <Glyph name="robot" size={18} /><span>{s('AI 托管', 'AI pilot')}</span><b>{piloted ? s('开', 'On') : s('关', 'Off')}</b></button>
    <button type="button" onClick={onSpeed} title={s('战斗速度（F）', 'Battle speed (F)')} aria-label={s('战斗速度 ', 'Battle speed ') + speed + '×'}>{speed}×</button>
    <button type="button" onClick={onPause} aria-pressed={paused} title={s('暂停（空格）。暂停时也能下令', 'Pause (space). You can still give orders')}
      aria-label={paused ? s('继续', 'Resume') : s('暂停', 'Pause')}><Glyph name={paused ? 'play' : 'pause'} /></button>
    <button type="button" onClick={onCodex} title={s('科技图鉴（C）', 'Tech guide (C)')} aria-label={s('科技图鉴', 'Tech guide')}><Glyph name="book" /></button>
    <ChallengeSoundControl locale={locale} className="dc-sound" label={s('游戏音效', 'Game sound')} />
  </div>
}

/** What the adjutant did last, in words. */
export function deedText(deed: Deed | null, locale: Locale) {
  const s = say(locale)
  if (!deed) return s('正在察看战场', 'Studying the field')
  const name = deed.k === 'art' ? artById.get(deed.id)!.art.name[locale] : (deed.k === 'research' ? researchById : deed.k === 'cast' ? skillById : deed.k === 'aid' ? aidById : deed.k === 'resort' ? resortById : buildById).get(deed.id)?.name[locale] ?? s('核心', 'the core')
  return { siege: s('攻坚主营 · ', 'Staging at '), art: s('开始修炼', 'Training '), build: s('建了', 'Built '), upgrade: s('升级了', 'Upgraded '), research: s('开始研发', 'Researching '), demolish: s('拆掉用完的', 'Cleared away '), cast: s('施放', 'Cast '), aid: s('召唤', 'Called '), resort: s('绝境动用', 'Last resort: ') }[deed.k] + name
}
/** Shown while the armies stand still: go on, or start this battle over after a second press. */
export function PauseBar({ locale, onResume, onAgain, onSetup }: { locale: Locale; onResume: () => void; onAgain: () => void; onSetup?: () => void }) {
  const s = say(locale), [sure, setSure] = useState<'again' | 'setup' | null>(null)
  useEffect(() => { if (!sure) return; const id = setTimeout(() => setSure(null), 3500); return () => clearTimeout(id) }, [sure])
  const risky = (id: 'again' | 'setup', label: string, ask: string, go: () => void, icon: ReactNode) =>
    <button type="button" data-sure={sure === id || undefined} onClick={() => { if (sure === id) go(); else setSure(id) }}>{icon}{sure === id ? ask : label}</button>
  return <div className="dc-paused" role="group" aria-label={s('已暂停', 'Paused')}>
    <p><b>{s('已暂停', 'Paused')}</b><span>{s('仍可下令', 'Orders still work')}</span></p>
    <button type="button" className="dc-resume" onClick={onResume}><Glyph name="play" size={18} />{s('继续', 'Resume')}</button>
    {risky('again', s('重新开始', 'Restart'), s('放弃这一局？再点一次', 'Give up this battle? Press again'), onAgain, <Icon name="refresh" size={18} />)}
    {onSetup && risky('setup', s('更换设置', 'Change settings'), s('放弃这一局？再点一次', 'Give up this battle? Press again'), onSetup, <Glyph name="flag" size={18} />)}
  </div>
}

// ------------------------------------------------------------------ dock
const AID_KEYS = 'qwertyui'
export function Dock({ battle, side, locale, sheet, glow, aim, onSkill, onAid }: Desk & { aim: string | null; onSkill: (id: string) => void; onAid: (id: string) => void }) {
  const s = say(locale), own = battle.sides[side], income = battle.income(side)
  return <div className="dc-dock">
    <div className="dc-purse">
      <p title={s('龙晶：建造、升级、研发和维修都用它', 'Crystals pay for building, upgrades, research and repairs')}><Glyph name="crystal" size={22} /><b>{Math.floor(own.gold)}</b>
        <small data-dry={!income || undefined}>+{income.toFixed(1)}{s('/秒', '/s')}</small></p>
      {own.aids.length > 0 && <p className="dc-points" data-glow={glow('points')} title={s('战略点数：用一点少一点', 'Strategy points never come back')}><Glyph name="order" size={22} /><b>{own.points}</b><small>/ {own.pointsTotal} {s('点', 'pts')}</small></p>}
    </div>
    {own.skills.length > 0 && <div className="dc-row" role="group" aria-label={s('技能', 'Skills')} data-glow={glow('skills')}>
      {own.skills.map((state, i) => {
        const def = skillById.get(state.id)!, left = Math.max(0, state.readyAt - battle.time)
        return <button type="button" key={state.id} className="dc-act dc-skill" data-active={aim === def.id || undefined} disabled={left > 0} onClick={() => onSkill(def.id)}
          title={def.name[locale] + (i < 9 ? ' (' + (i + 1) + ')' : '') + s('：', ': ') + def.tip[locale]} style={{ '--wait': left / def.cooldown } as CSSProperties}>
          <Glyph name={SKILL_GLYPH[def.id]} size={24} /><span>{def.name[locale]}</span>{left > 0 && <b>{Math.ceil(left)}</b>}</button>
      })}</div>}
    {own.aids.length > 0 && <div className="dc-row dc-aids" role="group" aria-label={s('战略召唤', 'Summons')}>
      {own.aids.map((id, i) => {
        const def = aidById.get(id)!, why = battle.aidState(side, id), left = Math.max(0, (own.aidReady[id] ?? 0) - battle.time), amount = battle.aidAmount(side, id)
        return <button type="button" key={id} className="dc-act dc-aid" data-glow={glow('aid:' + id)} disabled={!!why} onClick={() => onAid(id)}
          title={def.name[locale] + ' (' + AID_KEYS[i].toUpperCase() + ')' + s('：', ': ') + def.tip[locale] + (amount ? ' +' + amount : '') + (why && why !== 'cooling' ? s('。', '. ') + REFUSED[why][locale] : '')}
          style={{ '--wait': left / (def.cooldown * own.mods.aid) } as CSSProperties}>
          {def.unit ? <Pic sheet={sheet} id={'unit:' + def.unit} fallback="swords" /> : <Glyph name={AID_GLYPH[def.effect]} size={24} />}
          <span>{def.name[locale]}</span><em>{def.points}</em>{left > 0 && <b>{Math.ceil(left)}</b>}</button>
      })}</div>}
  </div>
}
export const aidKey = (key: string) => AID_KEYS.indexOf(key)
const RESORT_KEYS = 'zxv'
export const resortKey = (key: string) => RESORT_KEYS.indexOf(key)
/** The last resorts, on screen only while the army stands on the brink. */
export function Brink({ battle, side, locale, onResort }: Omit<Desk, 'glow' | 'sheet'> & { onResort: (id: string) => void }) {
  const s = say(locale), own = battle.sides[side]
  if (battle.time > own.perilUntil || battle.winner !== null) return null
  return <div className="dc-brink" role="group" aria-label={s('绝境反击', 'Last resorts')}>
    <p><b>{s('绝境反击', 'On the brink')}</b><span>{s(`人数不足 ${PERIL.share * 100}%`, `Under ${PERIL.share * 100}% of all soldiers`)}</span></p>
    {resortsOf(side).map((def, i) => {
      const why = battle.resortState(side, def.id), ready = own.resortReady[def.id] ?? 0, left = Number.isFinite(ready) ? Math.max(0, ready - battle.time) : 0
      return <button type="button" key={def.id} disabled={!!why} data-spent={why === 'spent' || undefined} onClick={() => onResort(def.id)}
        title={def.name[locale] + ' (' + RESORT_KEYS[i].toUpperCase() + ')' + s('：', ': ') + def.tip[locale]}>
        <Glyph name={RESORT_GLYPH[def.effect]} size={26} /><span><b>{def.name[locale]}</b><small>{def.tip[locale]}</small></span>
        {why === 'spent' ? <em>{s('已用过', 'Used')}</em> : why === 'camps' ? <em>{s('缺兵营', 'No camp')}</em> : left > 0 ? <em>{Math.ceil(left)}{s(' 秒', ' s')}</em> : <Price value={def.cost} short={why === 'gold'} />}</button>
    })}
  </div>
}

// ------------------------------------------------------------------ sheets
function Sheet({ title, pic, sub, onClose, children, locale, far }: { far?: boolean; title: string; pic?: ReactNode; sub?: ReactNode; onClose: () => void; children: ReactNode; locale: Locale }) {
  return <section className="dc-sheet" data-far={far || undefined} aria-label={title}>
    <header>{pic}<div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
      <button type="button" className="dc-close" onClick={onClose} aria-label={locale === 'zh' ? '关闭' : 'Close'}><Icon name="close" size={20} /></button></header>
    {children}
  </section>
}
/** Why a building cannot go up yet, in words that say what to do. */
function hurdle(battle: Battle, def: BuildDef, why: Refusal, locale: Locale) {
  const s = say(locale)
  if (why === 'core') return s('核心 ' + def.core + ' 级解锁', 'Needs core level ' + def.core)
  if (why === 'after') { const name = BUILDS.find(b => b.id === def.after)!.name[locale]; return s('先建过' + name, 'Build a ' + name + ' first') }
  return REFUSED[why][locale]
}
function gist(def: BuildDef, locale: Locale, battle?: Battle) {
  const s = say(locale)
  if (def.unit === 'ram' && battle) {
    const seconds = (def.period! / battle.trainingRate(def)).toFixed(1)
    const squad = +(def.squad! * battle.sides[def.side].mods.squad).toFixed(2)
    const rate = battle.convoyRate(def)
    const supply = Math.min(99, Math.round(rate * 100))
    return <>{s(`每 ${seconds} 秒 ${squad} 辆`, `${squad} every ${seconds} s`)}
      {rate < 1 && <><br/>{s(`补给 ${supply}% · ${CONVOY.full} 秒满速`, `Supply ${supply}% · Full at ${CONVOY.full}s`)}</>}</>
  }
  if (def.unit) return s(`每 ${def.period} 秒 ${def.squad} 名`, `${def.squad} every ${def.period} s`)
  return def.weapon ? PREY[def.weapon.prey][locale] : s(def.research!.length + ' 项研发', def.research!.length + ' projects')
}
export function BuildSheet({ battle, side, locale, sheet, glow, index, onBuild, onPeek, onClose }: Desk & {
  index: number; onBuild: (id: string) => void; onPeek: (id: string | null) => void; onClose: () => void
}) {
  const s = say(locale), own = battle.sides[side], slot = battle.slots[side][index]
  const offers = BUILDS.filter(b => b.side === side && (!own.builds || own.builds.includes(b.id)))
  const kinds = (['camp', 'battery', 'support'] as const).filter(kind => offers.some(b => b.kind === kind))
  const wanted = offers.find(b => glow('card:' + b.id))?.kind
  const [kind, setKind] = useState<BuildKind>(() => wanted ?? (battle.slots[side].filter(p => p.struct?.def?.kind === 'camp').length > 1 ? lastKind : 'camp'))
  const shown = kinds.includes(kind) ? kind : kinds[0]
  return <Sheet locale={locale} title={slot.ruin ? s('在废墟上重建', 'Rebuild on the ruin') : s('在这块地上建造', 'Build on this site')} onClose={onClose}
    sub={s('还剩 ' + battle.slots[side].filter(p => !p.struct).length + ' 块空地', battle.slots[side].filter(p => !p.struct).length + ' free sites left')}>
    <div className="dc-tabs" role="tablist">{kinds.map(k => <button type="button" role="tab" key={k} aria-selected={shown === k} data-glow={shown !== k && wanted === k || undefined}
      onClick={() => { lastKind = k; setKind(k) }}><Glyph name={KIND_GLYPH[k]} size={18} />{KINDS[k][locale]}</button>)}</div>
    <div className="dc-cards" key={shown}>{offers.filter(b => b.kind === shown).map(def => {
      const why = battle.unlocked(side, def.id), price = battle.buildPrice(side, def), poor = own.gold < price
      return <button type="button" key={def.id} className="dc-card" disabled={!!why || poor} data-locked={why || undefined} data-glow={glow('card:' + def.id)}
        onClick={() => onBuild(def.id)} onPointerEnter={() => onPeek(def.id)} onPointerLeave={() => onPeek(null)} onFocus={() => onPeek(def.id)} onBlur={() => onPeek(null)}>
        <Pic sheet={sheet} id={def.id} fallback={KIND_GLYPH[def.kind]} />
        <span className="dc-card-text"><strong>{def.name[locale]}</strong><small>{def.tip[locale]}</small><small className="dc-gist">{gist(def, locale, battle)}</small></span>
        {why ? <span className="dc-why"><Glyph name="lock" size={13} />{hurdle(battle, def, why, locale)}</span> : <Price value={price} short={poor} />}
      </button>
    })}</div>
  </Sheet>
}
let lastKind: BuildKind = 'camp'

function SiegeOrder({battle, side, locale, struct, onChange}: Pick<Desk, 'battle'|'side'|'locale'> & {struct:Struct; onChange:()=>void}) {
  const s = say(locale), own = battle.sides[side], lanes = battle.field.lanes
  const lane = struct.lane >= 0 ? struct.lane : lanes.reduce((best, road, i) =>
    Math.abs(road.way[0][1] - struct.y) < Math.abs(lanes[best].way[0][1] - struct.y) ? i : best, 0)
  const reason = battle.siegeState(side, struct.slot, lane)
  const seconds = Math.ceil((own.siege?.ready ?? SIEGE.after) - battle.time)
  const tip = reason === 'cooling' ? s(seconds+' 秒后可下令', 'Ready in '+seconds+'s') :
    reason === 'camps' ? s('至少需要两座兵营','Requires two camps') :
    reason === 'busy' ? s('解除封营后可下令','Wait for the blockade to lift') :
    s('准备 10 秒，同路部队突击 34 秒。守住桥头可引导火力，主攻营被毁则中断。',
      '10s to prepare, 34s to assault. Hold the crossing to focus fire. Losing this camp ends the order.')
  return <button type="button" className="dc-siege" disabled={!!reason} onClick={()=>{
    if (!battle.besiege(side,struct.slot,lane)) onChange()
  }}><Glyph name="flag"/><span><b>{s('攻坚令 · ','Assault · ') + lanes[lane].name[locale]}</b>
    <small>{tip}</small></span><Price value={SIEGE.price} short={own.gold < SIEGE.price}/></button>
}

export function StructSheet({ battle, side, locale, sheet, glow, struct, onUpgrade, onStudy, onRepair, onDemolish, onResearch, onChange, onClose }: Desk & {
  struct: Struct; onUpgrade: (path?: string) => void; onStudy: (id: string) => void; onRepair: () => void; onDemolish: () => void; onResearch: (id: string) => void; onChange: () => void; onClose: () => void
}) {
  const s = say(locale), own = battle.sides[side], mine = struct.side === side, { def } = struct
  const [sure, setSure] = useState(false), [way, setWay] = useState<string>()
  useEffect(() => { if (!sure) return; const id = setTimeout(() => setSure(false), 3000); return () => clearTimeout(id) }, [sure])
  const name = def ? def.name[locale] : struct.kind === 'core' ? (struct.side ? s('赤城核心', 'Red City core') : s('龙爪核心', 'Dragon claw core')) : struct.kind === 'bastion' ? BASTION.name[struct.side][locale] : struct.kind === 'gate' ? s('城门', 'Gate') : s('城墙', 'Wall')
  const share = struct.hp / struct.max, pace = Math.round(battle.efficiency(struct) * 100), price = battle.upgradePrice(struct)
  const lines: ReactNode[] = [], { path } = struct, perk = path && perkOf(path, struct.ranks)
  // The last level is a choice, and it is final.
  const ways = def && mine && struct.level === MAX_LEVEL - 1 ? pathsOf(def.id) : []
  if (path) lines.push(<span key="way" className="dc-way"><b>{path.name[locale]}</b> {path.tip[locale]}</span>)
  if (def?.unit) {
    const unit = unitById.get(def.unit)!, seconds = def.period! / battle.trainingRate(struct)
    // A squad of 9.9 means nine and, most of the time, a tenth.
    const squad = +(def.squad! * own.mods.squad * (1 + (perk?.squad ?? 0))).toFixed(2)
    lines.push(mine ? s(`每 ${seconds.toFixed(1)} 秒派出 ${squad} 名${unit.name.zh}`, `${squad} × ${unit.name.en} every ${seconds.toFixed(1)} s`) : def.tip[locale], unit.tip[locale])
    const rate = battle.convoyRate(struct)
    if (rate < 1) lines.push(<em key="convoy">{s(`车队补给 ${Math.min(99, Math.round(rate * 100))}%，第 ${CONVOY.full} 秒恢复满速`, `Convoy supply ${Math.min(99, Math.round(rate * 100))}%. Full speed at ${CONVOY.full}s.`)}</em>)
    if (battle.mobilizing) lines.push(<b key="mobilize" className="dc-charge">{s('会战动员，出兵加速', 'Muster speed') + ' ×' + battle.musterRate + ' · ' + Math.ceil(battle.mobilizedUntil - battle.time) + s(' 秒', 's')}</b>)
    if (unit.charge && !path) lines.push(struct.level >= unit.charge.level ? <b key="charge" className="dc-charge">{s('撞击：第一下弹开一片敌军', 'Charge: the first blow throws a crowd back')}</b>
      : s(`${unit.charge.level} 级起学会撞击，第一下弹开一片敌军`, `From level ${unit.charge.level} their first blow throws a crowd back`))
  } else if (def?.weapon) lines.push(PREY[def.weapon.prey][locale] + s('，', '. ') + def.tip[locale])
  else if (struct.kind === 'core') lines.push(mine ? s(`每秒产出 ${battle.income(side).toFixed(1)} 龙晶`, `Earns ${battle.income(side).toFixed(1)} crystals a second`) : s('攻下它就赢了', 'Take it to win'))
  else if (struct.kind === 'bastion') lines.push(PREY[BASTION_WEAPON[struct.side].prey][locale], s(`被毁后 ${BASTION.again} 秒自动重建，等级跟着核心走`, `Rises again ${BASTION.again} s after it falls and grows with the core`))
  else if (struct.wall) lines.push(s('地面部队要先打破它，飞行单位直接越过', 'Ground troops have to break it. Fliers pass over'))
  if (def && battle.sides[struct.side].towers) lines.push(struct.side ? s('旁边的火塔会反击', 'Guarded by a fire tower') : s('旁边的箭塔会反击', 'Guarded by an arrow tower'))
  if (mine && def && pace < 100) lines.push(<em key="slow">{battle.time < struct.snagUntil ? s(`正被围攻，工作速度只有 ${pace}%`, `Under attack: working at ${pace}% speed`) : s(`失修，工作速度只有 ${pace}%`, `Worn: working at ${pace}% speed`)}</em>)
  if (mine && struct.jamUntil > battle.time) {
    const left = Math.ceil(struct.jamUntil - battle.time)
    lines.push(<em key="jam">{s(`暂时停工，还剩 ${left} 秒`, `Work halted for ${left}s`)}</em>)
  }
  const operation = battle.sides[struct.side].siege
  if (operation?.camp === struct.id && battle.time < operation.until) lines.push(<b key="staging" className="dc-charge">{s('主攻营 · 摧毁后攻坚中断','Staging camp · Destroy it to break the assault')}</b>)
  if (mine && def && battle.underFire(struct)) lines.push(<em key="fire">{s('受袭，脱战 5 秒后恢复自动维修','Under fire. Auto-repair resumes after 5s out of combat.')}</em>)
  const tooHigh = def && own.core.level < coreForLevel(struct.level + 1)
  const spires = struct.kind === 'core' ? BASTIONS[Math.min(MAX_CORE - 1, struct.level)] : 0
  const nextLines = struct.kind === 'core' ? (spires ? s(`自动升起 ${spires} 座${BASTION.name[side].zh}，`, `Raises ${spires} ${BASTION.name[side].en}s. `) : '') + s(`产出 ×${(CORE_INCOME[Math.min(MAX_CORE - 1, struct.level)] / CORE_INCOME[struct.level - 1]).toFixed(1)}，回复耐久`, `Income ×${(CORE_INCOME[Math.min(MAX_CORE - 1, struct.level)] / CORE_INCOME[struct.level - 1]).toFixed(1)}, restores durability`)
    : ways.length ? (way ? s('方向：', 'Direction: ') + ways.find(p => p.id === way)!.name[locale] : s('先在下面选一个方向', 'Pick a direction below')) : def?.weapon ? s('伤害和耐久提高', 'More damage and durability') : def?.unit && unitById.get(def.unit)!.charge?.level === struct.level + 1 ? s('出兵更快，学会撞击', 'Faster, and troops learn to charge') : s('出兵更快，换上新装', 'Faster, with better gear')
  const hand = battle.repairPrice(struct), waiting = Math.max(0, struct.mendedAt + HAND_REPAIR_DELAY - battle.time)
  return <Sheet locale={locale} far={!mine} title={name + (struct.wall ? '' : ' · ' + s(struct.level + ' 级', 'level ' + struct.level))} onClose={onClose}
    pic={<Pic sheet={sheet} id={def ? atLevel(def.id, struct.level, path?.id) : (struct.kind === 'core' ? atLevel('core' + struct.side, struct.level) : struct.kind === 'bastion' ? 'bastion' + struct.side : 'bureau')} />}
    sub={<>{!mine && <b className="dc-foe">{s('敌方', 'Enemy')}</b>}{lines.map((line, i) => <span key={i}>{line}</span>)}</>}>
    <div className="dc-hp" data-low={share < SOUND || undefined}><i style={{ width: share * 100 + '%' }} /><span>{s('耐久 ', 'Durability ')}{Math.ceil(struct.hp)} / {Math.round(struct.max)}</span></div>
    {mine && <div className="dc-tools">
      {price !== null && <button type="button" className="dc-main" data-glow={glow('upgrade')} disabled={own.gold < price || !!tooHigh || ways.length > 0 && !way} onClick={() => onUpgrade(way)}><Glyph name="up" />
        <span><b>{s('升到 ' + (struct.level + 1) + ' 级', 'Upgrade to ' + (struct.level + 1))}</b><small>{tooHigh ? s('先把核心升到 ' + coreForLevel(struct.level + 1) + ' 级', 'Needs core level ' + coreForLevel(struct.level + 1)) : nextLines}</small></span><Price value={price} short={own.gold < price} /></button>}
      {ways.length > 0 && <Ways def={def!} ways={ways} way={way} locale={locale} sheet={sheet} onPick={setWay} />}
      {price === null && struct.kind !== 'support' && struct.kind !== 'bastion' && !struct.wall && <span className="dc-top-level">{s('已经满级', 'Top level')}</span>}
      {struct.kind === 'core' && <button type="button" className="dc-relief" aria-pressed={own.relief} data-charging={!battle.charged || undefined} style={{ '--done': battle.charge } as CSSProperties} onClick={() => { own.relief = !own.relief; onChange() }}><Glyph name={own.relief ? 'flag' : 'tower'} />
        <span><b>{s('核心援兵：', 'Core relief: ')}{own.relief ? s('开', 'on') : s('关，核心死守', 'off, last stand')}</b>
          <small>{!battle.charged && s(`充能 ${charge(battle)}，最少需要 ${PERIL.after / 60} 分钟。`, `Charging, ${charge(battle)}. It takes at least ${PERIL.after / 60} minutes. `)}{own.relief ? s(`兵力占比低于 ${RELIEF_SHARE * 100}% 时，核心从兵营抽调援兵，${MUSTER_CAMPS} 座兵营满员，现有 ${battle.camps(side)} 座。关掉它，核心改为死守`, `Below ${RELIEF_SHARE * 100}% of all troops the core calls help from your camps: ${MUSTER_CAMPS} camps send a full squad, you have ${battle.camps(side)}. Switch it off and the core fights for itself`)
            : s(`反击伤害 ×${STAND.power}、更快更远，核心受伤 −${Math.round((1 - STAND.hurt) * 100)}%，但不再派援兵`, `Strikes ×${STAND.power}, faster and further. Takes ${Math.round((1 - STAND.hurt) * 100)}% less damage, but sends no help`)}</small></span></button>}
      {struct.kind !== 'core' && <>
        <button type="button" data-glow={glow('hand')} disabled={share >= .995 || waiting > 0 || own.gold < hand} onClick={onRepair}><Glyph name="hammer" />
          <span><b>{s('手动维修', 'Repair')}</b><small>{share >= .995 ? s('完好无损', 'As good as new') : waiting > 0 ? s(`${Math.ceil(waiting)} 秒后再敲`, `Ready in ${Math.ceil(waiting)} s`) : battle.underFire(struct) ? s('战时抢修 12%', 'Field repairs 12%') : s('立刻修复四成', 'Restores 40% at once')}</small></span>{share < .995 && <Price value={hand} short={own.gold < hand} />}</button>
        <button type="button" aria-pressed={struct.auto} disabled={!own.auto} onClick={() => { struct.auto = !struct.auto; onChange() }}
          title={own.auto ? undefined : s('全军的自动维修已经关闭', 'Automatic repair is switched off for the whole army')}><Glyph name="auto" />
          <span><b>{s('自动维修这座', 'Auto-repair this')}</b><small>{!own.auto ? s('总开关已关', 'Main switch is off') : struct.auto ? s('开', 'On') : s('关', 'Off')}</small></span></button></>}
      {struct.slot >= 0 && <button type="button" className="dc-danger" data-glow={glow('demolish')} data-sure={sure || undefined} onClick={() => { if (sure) onDemolish(); else setSure(true) }}><Glyph name="wreck" />
        <span><b>{sure ? s('再点一次拆除', 'Press again to demolish') : s('拆除', 'Demolish')}</b><small>{s('退回 ' + battle.refund(struct) + ' 龙晶', 'Returns ' + battle.refund(struct) + ' crystals')}</small></span></button>}
      {def?.unit && battle.field.lanes.length > 1 && <div className="dc-lanes" role="group" aria-label={s('行军路线', 'Marching road')}><Glyph name="route" />
        {[-1, ...battle.field.lanes.keys()].map(lane => <button type="button" key={lane} aria-pressed={struct.lane === lane} onClick={() => { struct.lane = lane; onChange() }}>
          {lane < 0 ? s('就近', 'Nearest') : battle.field.lanes[lane].name[locale]}</button>)}</div>}
      {struct.kind === 'camp' && battle.time >= 120 && <SiegeOrder {...{battle,side,locale,struct,onChange}}/>}
    </div>}
    {path && (mine ? <Arts battle={battle} locale={locale} struct={struct} path={path} gold={own.gold} onStudy={onStudy} />
      : <p className="dc-note">{path.arts.some(art => struct.ranks[art.id]) ? s('已练成：', 'Learned: ') + path.arts.filter(art => struct.ranks[art.id]).map(art => art.name[locale] + (art.ranks > 1 ? ' ' + ROMAN[struct.ranks[art.id]] : '')).join(s('、', ', ')) : s('还没有练成独特技能', 'No unique skills learned yet')}</p>)}
    {mine && def?.research && <Research battle={battle} locale={locale} struct={struct} gold={own.gold} glow={glow} onResearch={onResearch} />}
  </Sheet>
}
const ROMAN = ['', 'I', 'II', 'III']
/** The two or three things a building can become at the last level. */
function Ways({ def, ways, way, locale, sheet, onPick }: { def: BuildDef; ways: readonly PathDef[]; way?: string; locale: Locale; sheet: Portraits | null; onPick: (id: string) => void }) {
  const s = say(locale)
  return <div className="dc-branch" role="group" aria-label={s('升级方向', 'Directions')}>
    <p className="dc-note">{s('选定后不能更改，每个方向有自己的独特技能。', 'The choice is final. Each has skills of its own.')}</p>
    {ways.map(path => <button type="button" key={path.id} className="dc-direction" aria-pressed={way === path.id} data-school={path.school} onClick={() => onPick(path.id)}>
      <Pic sheet={sheet} id={atLevel(def.id, MAX_LEVEL, path.id)} fallback={KIND_GLYPH[def.kind]} />
      <span><b>{path.name[locale]}</b><span>{path.tip[locale]}</span><small>{tell(path.perk, def, path)[locale]}</small><small className="dc-arts">{s('技能：', 'Skills: ')}{path.arts.map(art => art.name[locale]).join(s('、', ', '))}</small></span></button>)}
  </div>
}
/** What a building is working on and what comes after that. */
function Line({ struct, locale, pace, name }: { struct: Struct; locale: Locale; pace: number; name: (id: string) => string }) {
  const s = say(locale), { queue } = struct
  if (!queue.length) return null
  return <ol className="dc-line" aria-label={s('升级队列', 'Queue')}>{queue.map((p, i) => <li key={p.id + i} data-active={i === 0 || undefined} style={i ? undefined : { '--done': 1 - p.left / p.total } as CSSProperties}>
    <b>{i + 1}</b>{name(p.id)}<span>{Math.ceil(p.left / pace)}{s(' 秒', ' s')}</span></li>)}</ol>
}
/** The unique skills of the chosen direction. */
function Arts({ battle, locale, struct, path, gold, onStudy }: { battle: Battle; locale: Locale; struct: Struct; path: PathDef; gold: number; onStudy: (id: string) => void }) {
  const s = say(locale), def = struct.def!, study = battle.sides[struct.side].mods.study
  const card = (art: ArtDef) => {
    const known = struct.ranks[art.id] ?? 0, ordered = battle.rankOf(struct, art.id), price = battle.artPrice(struct, art.id), active = struct.queue[0]?.id === art.id
    return <button type="button" key={art.id} className="dc-project" data-done={known === art.ranks || undefined} data-active={active || undefined} disabled={price === null || gold < price} onClick={() => onStudy(art.id)}
      style={active ? { '--done': 1 - struct.queue[0].left / struct.queue[0].total } as CSSProperties : undefined}>
      <strong>{art.name[locale]}{art.ranks > 1 && <i className="dc-steps" aria-hidden="true">{Array.from({ length: art.ranks }, (_, i) => <i key={i} data-on={i < known || undefined} data-next={i >= known && i < ordered || undefined} />)}</i>}</strong>
      <small>{tell(times(art.perk, Math.min(art.ranks, ordered + 1)), def, path)[locale]}</small>
      <span>{price !== null ? <><Price value={price} short={gold < price} /> {Math.ceil(artSeconds(art, ordered) / study)}{s(' 秒', ' s')}</> : known === art.ranks ? s('✓ 已练成', '✓ Mastered') : s('已在队列里', 'In line')}</span>
    </button>
  }
  return <><p className="dc-note">{s('独特技能只对这座建筑有效，可以一次选好几项，按顺序练成。', 'These skills count for this building only. Pick as many as you can pay for; they are learned in turn.')}</p>
    <Line struct={struct} locale={locale} pace={study} name={id => { const { art } = artById.get(id)!; return art.name[locale] }} /><div className="dc-projects">{path.arts.map(card)}</div></>
}
/** Projects that build on one another share a card, which shows the step that comes next. */
function chains(def: BuildDef) {
  const lines: ResearchDef[][] = []
  for (const id of def.research!) {
    const project = researchById.get(id)!, line = lines.find(l => l[l.length - 1].id === project.after)
    if (line) line.push(project); else lines.push([project])
  }
  return lines
}
function Research({ battle, locale, struct, gold, glow, onResearch }: { battle: Battle; locale: Locale; struct: Struct; gold: number; glow: Desk['glow']; onResearch: (id: string) => void }) {
  const s = say(locale), { done, core, mods } = battle.sides[struct.side], [running] = struct.queue
  const here = (id?: string) => struct.queue.some(p => p.id === id), elsewhere = (id?: string) => !here(id) && battle.structs.some(o => o.side === struct.side && o.queue.some(p => p.id === id))
  const card = (line: ResearchDef[]) => {
    // The first step nobody has ordered yet; the ones before it may still be in line.
    const next = line.find(p => !done.has(p.id) && !here(p.id) && !elsewhere(p.id)), project = next ?? line[line.length - 1], active = line.some(p => p.id === running?.id)
    const finished = done.has(project.id), low = core.level < (project.core ?? 1), away = line.some(p => elsewhere(p.id))
    return <button type="button" key={line[0].id} className="dc-project" data-done={finished || undefined} data-active={active || undefined} data-glow={glow('research:' + project.id)}
      disabled={!next || away || low || gold < project.cost} onClick={() => onResearch(project.id)} style={active ? { '--done': 1 - running.left / running.total } as CSSProperties : undefined}>
      <strong>{project.name[locale]}{line.length > 1 && <i className="dc-steps" aria-hidden="true">{line.map(p => <i key={p.id} data-on={done.has(p.id) || undefined} data-next={here(p.id) || undefined} />)}</i>}</strong><small>{project.tip[locale]}</small>
      <span>{finished ? s('✓ 永久有效', '✓ Permanent') : away ? s('另一座正在研发', 'Under way in another hall') : !next ? s('已在队列里', 'In line')
        : low ? s('核心 ' + project.core + ' 级解锁', 'Needs core level ' + project.core) : <><Price value={project.cost} short={gold < project.cost} /> {Math.ceil(project.seconds / mods.study)}{s(' 秒', ' s')}</>}</span>
    </button>
  }
  // What is finished makes room for what is left.
  const all = chains(struct.def!), over = (line: ResearchDef[]) => Number(line.every(p => done.has(p.id)))
  all.sort((a, b) => over(a) - over(b))
  return <><p className="dc-note">{s('可以一次选好几项，按顺序研发。完成后永久有效，拆掉这座建筑也不受影响。', 'Pick as many as you can pay for; they are researched in turn. Finished research is permanent, even after this building is gone.')}</p>
    <Line struct={struct} locale={locale} pace={mods.study} name={id => researchById.get(id)!.name[locale]} /><div className="dc-projects">{all.map(card)}</div></>
}

// ------------------------------------------------------------------ cards over the field
const Stars = ({ n }: { n: number }) => <span className="dc-stars" aria-hidden="true">{[0, 1, 2].map(i => <i key={i} data-on={i < n || undefined}><Glyph name="star" size={30} /></i>)}</span>
export function StartCard({ level, locale, sheet, best, onStart, children }: { level: LevelSpec; locale: Locale; sheet: Portraits | null; best?: LevelRecord; onStart: () => void; children?: ReactNode }) {
  const s = say(locale), fresh = newcomers(level), map = mapById.get(level.config.map)!, twist = level.config.twist && TWISTS[level.config.twist]
  const start = useRef<HTMLButtonElement>(null)
  useEffect(() => { start.current?.focus({ preventScroll: true }) }, [])
  const button = <button type="button" ref={start} className="dc-go" onClick={onStart}><Glyph name="swords" size={22} />{s('开战', 'To battle')}</button>
  return <div className="dc-veil"><section className="dc-card-big" data-side={level.side} aria-label={level.name[locale]}>
    <p className="dc-kicker"><b>{level.side ? s('红方守城', 'Red holds the city') : s('蓝方攻城', 'Blue storms the city')}</b><span>{BANDS[level.band][locale]}</span>{best && <Stars n={best.stars} />}</p>
    <h2>{level.name[locale]}</h2><p>{level.story[locale]}</p>
    {children ?? <ul className="dc-facts">
      <li><Glyph name="route" size={18} /><span><b>{map.name[locale]}</b>{s('：', ': ')}{map.note[locale]}</span></li>
      {twist && <li data-twist><Glyph name="bolt" size={18} /><span><b>{twist.name[locale]}</b>{s('：', ': ')}{twist.tip[locale]}</span></li>}
      {level.n > 0 && <li><Glyph name="star" size={18} /><span>{s(`三星：获胜、核心保住七成、${clock(level.par)} 内结束`, `Stars: win, keep 70% of the core, finish within ${clock(level.par)}`)}{best && best.seconds < Infinity && s(`。最快 ${clock(best.seconds)}`, `. Best ${clock(best.seconds)}`)}</span></li>}
    </ul>}
    {(fresh.builds.length > 0 || fresh.aids.length > 0) && <div className="dc-fresh"><h3>{s('这一关新开放', 'New in this battle')}</h3><ul>
      {fresh.builds.map(id => { const def = BUILDS.find(b => b.id === id)!; return <li key={id}><Pic sheet={sheet} id={id} fallback={KIND_GLYPH[def.kind]} /><span><b>{def.name[locale]}</b>{def.tip[locale]}</span></li> })}
      {fresh.aids.map(id => { const def = AIDS.find(a => a.id === id)!; return <li key={id}><i className="dc-pic"><Glyph name={AID_GLYPH[def.effect]} size={26} /></i><span><b>{def.name[locale]}</b>{def.tip[locale]}</span></li> })}
    </ul></div>}
    {button}
  </section></div>
}
export function FreeForm({ setup, locale, onChange }: { setup: FreeSetup; locale: Locale; onChange: (setup: FreeSetup) => void }) {
  const s = say(locale)
  const choice = <T extends string | number>(label: string, value: T, options: readonly (readonly [T, string])[], set: (value: T) => void) =>
    <div className="dc-choice" role="group" aria-label={label}><span>{label}</span><div>{options.map(([id, name]) => <button type="button" key={id} aria-pressed={id === value} onClick={() => set(id)}>{name}</button>)}</div></div>
  const pick = (label: string, value: string, options: readonly (readonly [string, string])[], set: (value: string) => void) =>
    <label className="dc-choice"><span>{label}</span><select value={value} onChange={event => set(event.target.value)}>{options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
  return <div className="dc-free">
    {choice<Side>(s('阵营', 'Side'), setup.side, [[0, s('蓝方攻城', 'Blue')], [1, s('红方守城', 'Red')]], side => onChange({ ...setup, side }))}
    {choice(s('对手', 'Opponent'), setup.band, (['easy', 'medium', 'hard', 'expert'] as const).map(id => [id, BANDS[id][locale]] as const), band => onChange({ ...setup, band }))}
    {pick(s('地图', 'Map'), setup.map + (setup.mirror ? '/m' : ''), MAPS.flatMap(map => [[map.id, map.name[locale]], [map.id + '/m', map.name[locale] + s('（镜像）', ' (mirrored)')]] as const),
      value => onChange({ ...setup, map: value.replace('/m', ''), mirror: value.endsWith('/m') }))}
    {pick(s('战场变化', 'Conditions'), setup.twist, [['none', s('晴朗无事', 'None')], ...Object.entries(TWISTS).map(([id, twist]) => [id, twist.name[locale] + s('：', ': ') + twist.tip[locale]] as const)],
      twist => onChange({ ...setup, twist: twist as FreeSetup['twist'] }))}
  </div>
}
export const freeLevel = (setup: FreeSetup, session: number) => freeBattle(setup, 7001 + session * 131)

export interface Verdict { won: boolean; stars: number; core: boolean; fast: boolean; best?: LevelRecord; record?: boolean }
export function ResultCard({ battle, side, level, locale, verdict, nextHref, onAgain, onSetup }: Omit<Desk, 'sheet' | 'glow'> & { level: LevelSpec; verdict: Verdict; nextHref?: string; onAgain: () => void; onSetup?: () => void }) {
  const s = say(locale), own = battle.sides[side], foe = battle.sides[1 - side], { stats } = own
  const main = useRef<HTMLElement | null>(null)
  useEffect(() => { main.current?.focus({ preventScroll: true }) }, [])
  const tips: string[] = []
  if (!verdict.won) {
    const lost = stats.ruined
    if (lost > 2) tips.push(s(`有 ${lost} 座建筑变成了废墟。耐久掉到七成以下就会变慢，记得及时维修。`, `${lost} buildings fell to ruin. Below 70% durability they slow down, so repair in time.`))
    if (own.aids.length && own.points > 1) tips.push(s(`还剩 ${own.points} 点战略点数没用。顶不住的时候叫一次援军，或者封住敌营。`, `${own.points} strategy points were left. Call for help or halt the enemy camps when the line gives way.`))
    const camps = battle.structs.filter(b => b.side === side && b.def?.unit)
    if (!own.stats.made) tips.unshift(s('这一局没有派出一兵一卒。开战先点空地，建一两座兵营。', 'No troops marched this time. Start by tapping a free site and building a camp or two.'))
    if (camps.length > 2 && new Set(camps.map(b => b.def!.id)).size === 1) tips.unshift(s(`只出${unitById.get(camps[0].def!.unit!)!.name.zh}一种兵，很容易被克制。换两座别的兵营搭配着来。`, `An army of nothing but ${unitById.get(camps[0].def!.unit!)!.name.en}s is easy to counter. Mix in two other camps.`))
    const room = battle.slots[side].some(p => !p.struct) || battle.structs.some(b => b.side === side && battle.upgradePrice(b) !== null)
    if (own.gold > 400 && room) tips.push(s(`手里还有 ${Math.floor(own.gold)} 龙晶。空地建满后，把兵营和核心升级。`, `${Math.floor(own.gold)} crystals were unspent. With all sites full, upgrade camps and the core.`))
    if (own.core.level < 3 && battle.time > 150) tips.push(s('核心等级偏低。早一点升级，后面的龙晶会多很多。', 'The core stayed at a low level. An early upgrade pays off many times over.'))
    if (!tips.length) tips.push(s('看看敌人最多的是什么兵，再换一种克制它的兵营。', 'Look at what the enemy fields most and pick the camp that counters it.'))
  }
  const rows: [string, string][] = [
    [s('用时', 'Time'), clock(battle.time)], [s('派出兵力', 'Troops sent'), count(stats.made)], [s('击败敌军', 'Enemies defeated'), count(foe.stats.lost)],
    [s('摧毁建筑', 'Buildings razed'), String(stats.razed)], [s('获得龙晶', 'Crystals earned'), count(stats.earned)], [s('用掉战略点数', 'Strategy points used'), String(own.pointsTotal - own.points)]]
  return <div className="dc-veil dc-after"><section className="dc-card-big" data-side={side} data-won={verdict.won || undefined} role="status" aria-label={verdict.won ? s('胜利', 'Victory') : s('战败', 'Defeat')}>
    <h2>{verdict.won ? (side ? s('王城守住了！', 'The city stands!') : s('赤城攻下了！', 'The city has fallen!')) : side ? s('赤城失守', 'The city is lost') : s('军团溃散', 'The legion is broken')}</h2>
    {verdict.won && <><Stars n={verdict.stars} /><ul className="dc-checks"><li data-on>{s('攻下敌方核心', 'Take the enemy core')}</li><li data-on={verdict.core || undefined}>{s('己方核心保住七成', 'Keep 70% of your core')}</li>
      <li data-on={verdict.fast || undefined}>{s(clock(level.par) + ' 内结束', 'Finish within ' + clock(level.par))}</li></ul>{verdict.record && <p className="dc-record">{s('新的最快纪录！', 'A new best time!')}</p>}</>}
    <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {tips.length > 0 && <ul className="dc-tips">{tips.slice(0, 2).map(tip => <li key={tip}>{tip}</li>)}</ul>}
    <div className="dc-ways">
      {verdict.won && level.n > 0 && <a className="dc-go" ref={node => { main.current = node }} href={nextHref ?? '#minigames'}>{nextHref ? s('下一关', 'Next battle') : s('返回小游戏', 'All mini games')}<Icon name="next" /></a>}
      <button type="button" ref={node => { if (!verdict.won || level.n === 0) main.current = node }} className={verdict.won && level.n > 0 ? 'dc-plain' : 'dc-go'} onClick={onAgain}><Icon name="refresh" />{s('再战一次', 'Fight again')}</button>
      {onSetup && <button type="button" className="dc-plain" onClick={onSetup}>{s('更换设置', 'Change settings')}</button>}
    </div>
  </section></div>
}

// ------------------------------------------------------------------ guide
export function Codex({ battle, side, locale, sheet, onClose }: Omit<Desk, 'glow'> & { onClose: () => void }) {
  const s = say(locale), dialog = useRef<HTMLDialogElement>(null), [who, setWho] = useState<Side>(side), [page, setPage] = useState<'builds' | 'units' | 'orders'>('builds')
  useEffect(() => { const node = dialog.current; node?.showModal(); return () => node?.close() }, [])
  const own = battle.sides[who], open = (id: string) => !own.builds || own.builds.includes(id)
  const vs = (unit: (typeof UNITS)[number]) => (['light', 'ranged', 'heavy', 'air', 'building'] as const).map(kind => [kind, unit.vs?.[kind] ?? 1] as const)
  const names: Record<string, Text> = { ...ARMORS, ranged: { zh:'远程轻甲', en:'Ranged light' }, building: { zh: '建筑', en: 'Buildings' } }
  return <dialog ref={dialog} className="dc-codex" data-side={who} aria-label={s('科技图鉴', 'Tech guide')} onCancel={event => { event.preventDefault(); onClose() }} onKeyDown={event => event.stopPropagation()}>
    <header><h2>{s('科技图鉴', 'Tech guide')}</h2>
      <div className="dc-tabs" role="group" aria-label={s('阵营', 'Side')}>{([0, 1] as const).map(id => <button type="button" key={id} aria-pressed={who === id} data-side={id} onClick={() => setWho(id)}>{SIDES[id][locale]}</button>)}</div>
      <div className="dc-tabs" role="group" aria-label={s('内容', 'Contents')}>{([['builds', s('建筑与研发', 'Buildings')], ['units', s('兵种', 'Troops')], ['orders', s('技能与召唤', 'Skills')]] as const).map(([id, name]) =>
        <button type="button" key={id} aria-pressed={page === id} onClick={() => setPage(id)}>{name}</button>)}</div>
      <button type="button" className="dc-close" onClick={onClose} aria-label={s('关闭', 'Close')}><Icon name="close" size={20} /></button></header>
    <div className="dc-codex-body">
      {page === 'builds' && (['camp', 'battery', 'support'] as const).map(kind => <section key={kind}><h3><Glyph name={KIND_GLYPH[kind]} />{KINDS[kind][locale]}</h3><ul>
        {BUILDS.filter(b => b.side === who && b.kind === kind).map(def => <li key={def.id} data-shut={!open(def.id) || undefined}>
          <Pic sheet={sheet} id={def.id} fallback={KIND_GLYPH[kind]} /><div><p><b>{def.name[locale]}</b><Price value={def.cost} /></p><p>{def.tip[locale]}{s('。', '. ')}{def.research ? '' : gist(def, locale)}</p>
            <small>{!open(def.id) ? s('这一关没有开放', 'Not in this battle') : [def.core > 1 && s('核心 ' + def.core + ' 级', 'Core level ' + def.core), def.after && s('先建过', 'After ') + BUILDS.find(b => b.id === def.after)!.name[locale], def.limit && s('只能有一座', 'Only one')].filter(Boolean).join(' · ')}</small>
            {def.research && <ol>{def.research.map(id => { const r = researchById.get(id)!; return <li key={id} data-done={own.done.has(id) || undefined}><b>{r.name[locale]}</b> {r.tip[locale]}{r.core && <em>{s('核心 ' + r.core + ' 级', 'Core level ' + r.core)}</em>}<Price value={r.cost} /></li> })}</ol>}
            {pathsOf(def.id).length > 0 && <details className="dc-tree"><summary>{s(`5 级方向（${pathsOf(def.id).length} 选 1）`, `Level 5: ${pathsOf(def.id).length} directions`)}</summary>{pathsOf(def.id).map(path => <div key={path.id}><Pic sheet={sheet} id={atLevel(def.id, MAX_LEVEL, path.id)} fallback={KIND_GLYPH[kind]} />
              <div><b>{path.name[locale]}</b> {tell(path.perk, def, path)[locale]}<ul>{path.arts.map(art => <li key={art.id}><b>{art.name[locale]}</b> {tell(art.perk, def, path)[locale]}{art.ranks > 1 && <em>{s(`共 ${art.ranks} 级`, `${art.ranks} ranks`)}</em>}</li>)}</ul></div></div>)}</details>}</div></li>)}</ul></section>)}
      {page === 'units' && <section><ul>{UNITS.filter(u => u.side === who).map(unit => <li key={unit.id}><Pic sheet={sheet} id={'unit:' + unit.id} fallback="swords" /><div><p><b>{unit.name[locale]}</b><span>{ARMORS[unit.armor][locale]}</span></p><p>{unit.tip[locale]}</p>
        <small>{s(`体力 ${unit.hp} · 每秒伤害 ${unit.suicide ? '自爆 ' + unit.blast![0] : unit.dps} · 射程 ${unit.range} · 速度 ${unit.speed}`, `Health ${unit.hp} · damage ${unit.suicide ? 'blast ' + unit.blast![0] : unit.dps + '/s'} · reach ${unit.range} · speed ${unit.speed}`)}</small>
        {unit.charge && <p className="dc-charge">{s(`${unit.charge.level} 级兵营起：撞击，第一下弹开周围敌军`, `From level ${unit.charge.level} camps: a charge that throws a crowd back`)}</p>}
        <p className="dc-ranks">{[['', s('1 级', 'Level 1')], ['1', s('2 级起', 'From 2')], ['2', s('4 级起', 'From 4')]].map(([look, name]) => <span key={look}><Pic sheet={sheet} id={'unit:' + unit.id + look} fallback="swords" />{name}</span>)}</p>
        <p className="dc-versus">{vs(unit).filter(([, v]) => v !== 1).map(([kind, v]) => <span key={kind} data-good={v > 1 || undefined}>{s('对', 'vs ')}{names[kind][locale]} ×{v}</span>)}</p></div></li>)}</ul></section>}
      {page === 'orders' && <><section><h3>{s('会战动员','Mass mobilization')}</h3>
        <p>{s('开局 75 秒内，红方指挥官可能发现狼骑护车。两辆破城车和三名苍狼骑在同一路中段集结时，留意爆弹截击预警。分路或错开出兵能引开守军。', 'In the first 75 seconds, two rams and three wolf riders near midfield on the same road can alert a red commander. Watch for a bomber warning. Split or stagger your waves to draw the guards away.')}</p>
        <p>{s(`第 ${MOBILIZE.after} 至 ${DECISIVE} 秒之间，双方各有至少 ${MUSTER_CAMPS} 座兵营、各不少于 ${MOBILIZE.each} 人且合计达到 ${MOBILIZE.total} 人，所有兵营以 ${MOBILIZE.rate} 倍速度出兵 ${MOBILIZE.duration} 秒。晨露草原到第 ${OPEN_MUSTER.after} 秒还未动员时，人数要求降到各 ${OPEN_MUSTER.each} 人、合计 ${OPEN_MUSTER.total} 人，出兵速度提高到 ${OPEN_MUSTER.rate} 倍。每场仅一次，封营仍能阻断增援。`,
          `Between ${MOBILIZE.after}s and ${DECISIVE}s, each army needs ${MUSTER_CAMPS} camps and ${MOBILIZE.each} troops, with ${MOBILIZE.total} troops in total. Both sides train at ${MOBILIZE.rate}× speed for ${MOBILIZE.duration}s once per battle. On Dewy Meadow from ${OPEN_MUSTER.after}s, the troop requirement drops to ${OPEN_MUSTER.each} each and ${OPEN_MUSTER.total} total, and both armies train at ${OPEN_MUSTER.rate}× speed. Blockades still stop reinforcements.`)}</p>
        <p>{s(`晨露草原的雷霆巨弩和陨星炮从首轮攻坚起就能集火前哨标记的兵营。其他单路或单外城门战场从第 ${BREACH.after} 秒起开放集火。它们和黑龙、骨龙集火时装填速度翻倍。对标记兵营发射时，整轮攻城伤害提高 ${(BREACH.multiplier - 1) * 100}%，包括溅射和分裂弹。对士兵的伤害不变。击退前哨即可阻断集火。`,
          `Scouts can direct ballistas and meteor cannons onto camps from the first assault on Dewy Meadow, or from ${BREACH.after}s on other single-road or single-gate maps. These weapons and black and bone dragons reload twice as fast when focused. Firing at a marked camp boosts structure damage for the entire volley by ${(BREACH.multiplier - 1) * 100}%, including splash and split shots. Damage to troops stays the same. Drive back the scouts to break focus.`)}</p>
      </section><section><h3>{s('攻坚令 · 两座兵营起','Assault order · Requires two camps')}</h3>
        <p>{s('第 165 秒起，在兵营选择主攻路线并支付 140 龙晶。准备 10 秒后，同路部队移速提升 18%，常规攻击提升 25%，对建筑的普通攻击合计翻倍。持续 34 秒，下令后 70 秒可再次发动。','From 2:45 choose a camp and road, then spend 140 crystals. After 10s, troops on that road gain 18% speed, 25% regular attack and double normal damage against structures for 34s. Orders recharge in 70s.')}</p>
        <p>{s('兵力抵达桥头后，护核塔和可对付该目标的攻城火力会集中打击敌方兵营或炮台。封营能暂时压制攻坚，拆掉主攻营可中断。第 180 秒起，建筑受击后暂停自动维修 5 秒，手动维修降至 12%。','Hold the crossing to direct spires and compatible siege batteries at camps or batteries. Blockade suppresses the order. Destroying its camp cancels it. From 3:00 hits suspend auto-repair for 5s and limit hand repairs to 12%.')}</p></section>
        <section><h3>{s('后期破城', 'Late siege')}</h3>
          <p>{s(`第 ${OVERRUN.after} 秒起，战线越过中线至少 ${OVERRUN.lead} 格，或攻坚令有前哨引导时，对敌方城防和建筑的伤害翻倍。两项同时满足不叠加，核心和士兵不受影响。抢回中线并击退前哨可解除威胁。`,
            `From ${OVERRUN.after}s, advance ${OVERRUN.lead} tiles beyond midfield or keep scouts in position during an assault to double damage to walls and buildings. These bonuses do not stack. Cores and soldiers take normal damage. Retake midfield and drive back scouts to end the threat.`)}</p>
          <p>{s(`晨露草原等单路直通的战场上，满足上述条件时，击毁敌方兵营或炮台还会让其周围 ${DISRUPTION.radius} 格内的敌军兵营和炮台停工 ${DISRUPTION.duration} 秒。分散布置能降低损失。主动拆除不会触发停工。`,
            `On straight, single-road fields such as Dewy Meadow, destroying an enemy camp or battery under these conditions halts enemy camps and batteries within ${DISRUPTION.radius} tiles for ${DISRUPTION.duration}s. Spread them out to limit losses. Demolition has no such effect.`)}</p>
        </section>
        <section><h3>{s(`绝境技能（需要充能，最少 ${PERIL.after / 60} 分钟。充满后，己方人数低于全场 ${PERIL.share * 100}% 时开放）`, `Last resorts (they charge for at least ${PERIL.after / 60} minutes, then open with under ${PERIL.share * 100}% of all soldiers)`)}</h3><ul>{RESORTS.filter(x => x.side === who).map(def => <li key={def.id}><i className="dc-pic"><Glyph name={RESORT_GLYPH[def.effect]} size={28} /></i>
          <div><p><b>{def.name[locale]}</b><Price value={def.cost} /></p><p>{def.tip[locale]}</p><small>{def.cooldown ? s('冷却 ' + def.cooldown + ' 秒', def.cooldown + ' s recharge') : s('一局只能用一次', 'Once per battle')}</small></div></li>)}</ul></section><section><h3>{s('技能（在祭坛研发）', 'Skills (researched at the altar)')}</h3><ul>{SKILLS.filter(x => x.side === who).map(def => <li key={def.id}><i className="dc-pic"><Glyph name={SKILL_GLYPH[def.id]} size={28} /></i><div><p><b>{def.name[locale]}</b></p><p>{def.tip[locale]}</p><small>{s('冷却 ' + def.cooldown + ' 秒', def.cooldown + ' s recharge')}</small></div></li>)}</ul></section>
        <section><h3>{s('战略召唤（消耗战略点数）', 'Summons (cost strategy points)')}</h3><ul>{AIDS.filter(x => x.side === who).map(def => <li key={def.id} data-shut={!own.aids.includes(def.id) || undefined}>{def.unit ? <Pic sheet={sheet} id={'unit:' + def.unit} /> : <i className="dc-pic"><Glyph name={AID_GLYPH[def.effect]} size={28} /></i>}
          <div><p><b>{def.name[locale]}</b><span>{def.points} {s('点', 'pts')}</span></p><p>{def.tip[locale]}</p><small>{s('冷却 ' + def.cooldown + ' 秒', def.cooldown + ' s recharge')}</small></div></li>)}</ul></section></>}
    </div>
  </dialog>
}
