import type { CSSProperties } from 'react'
import type { Locale } from '../../../shared/types'
import { breakPercent, type BossArt, type BossProfile, type BossSkill } from './bossDuels'
import { BOSS_GLYPHS, BOSS_HUES } from './bossGlyphs'
import type { Enemy } from './engine'
import { FINISHER_HP, type BossBond, type EndlessEncounter } from './endlessBosses'
import { GameIcon } from './icons'
import { T } from './text'
import { WEARY } from './weary'

// The player's selected rate is never changed. A second caster can only slow things further.
export function warningSpeed(enemies: readonly Enemy[], requested: number) {
  if (requested <= 1) return requested
  for (const e of enemies) {
    if (e.dead || !e.duel?.cast) continue
    if (e.def.boss !== 1 || e.duel.profile.chapter) return 1
    requested = Math.min(1.5, requested)
  }
  return requested
}

type Member = EndlessEncounter['members'][number]
const roles = {
  leader: { zh: '主将', en: 'Leader' },
  shield: { zh: '盾卫', en: 'Shieldguard' },
  herald: { zh: '号令官', en: 'Herald' },
}
export function bossRole(member: Member, locale: Locale) {
  return roles[member.role][locale]
}
export const chapterTitle = { zh: '章节首领', en: 'Chapter boss' }
const finalThreshold = FINISHER_HP * 100 + '%'
function pendingFinisher(bond?: BossBond) {
  return bond?.member.role === 'leader' && !bond.finisherUsed ? bond.encounter.finisher : undefined
}
export function encounterTitle(encounter: EndlessEncounter, tier: number | undefined, locale: Locale) {
  const count = encounter.members.length
  const team = count === 3 ? (locale === 'zh' ? '三首领' : 'Boss trio') : count === 2 ? (locale === 'zh' ? '双首领' : 'Boss duo') : ''
  if (tier === 3) return [chapterTitle[locale], team].filter(Boolean).join(' · ')
  return team || (tier === 2 ? T.bossBig : T.bossMini)[locale]
}

// A real windup always takes the main bar. When two spells tie, show the chapter boss first.
function bossPriority(a: Enemy, b: Enemy) {
  return (a.duel?.cast?.remaining ?? Infinity) - (b.duel?.cast?.remaining ?? Infinity)
    || Number(!!b.duel?.profile.chapter) - Number(!!a.duel?.profile.chapter)
    || (b.def.boss ?? 0) - (a.def.boss ?? 0)
    || Number(b.duel?.bond?.member.role === 'leader') - Number(a.duel?.bond?.member.role === 'leader')
}
const percentHp = (hp: number, max: number) => Math.max(0, Math.min(100, Math.ceil(100 * hp / max)))
const buffs = (e: Enemy) => ({ ward:e.wardT > 0, haste:e.hasteT > 0 })
export function bossSnapshot(enemies: readonly Enemy[]) {
  const bosses = enemies.filter(e => e.def.boss && !e.dead).sort(bossPriority)
  const main = bosses[0]
  if (!main) return null
  const duel = main.duel
  const bond = duel?.bond
  const finisher = pendingFinisher(bond)
  // Keep the compact "+N" from classic encounters. Never imply a bond across waves.
  const others = bond ? bosses.filter(e => e !== main && e.duel?.bond?.wave === bond.wave).slice(0, 2).map(e => {
    const { phase, cast, profile, ascendT, bond } = e.duel!
    return { id:e.id, name:e.def.name, health:percentHp(e.hp, e.maxHp), member:bond!.member, aspect:profile.aspect,
      linked:duel.cast?.partners?.includes(e.id), finisher:pendingFinisher(bond),
      phase, buffs:buffs(e), ascending:ascendT > 0, skill:cast?.skill, remaining:cast?.remaining }
  }) : []
  return {
    id: main.id, name: main.def.name, tier: main.def.boss!, hp: main.hp, maxHp: main.maxHp, count:bosses.length,
    member:bond?.member, buffs:buffs(main), others, finisher,
    weary: main.weary ?? 0, phase: duel?.phase, profile: duel?.profile, ascending: !!duel && duel.ascendT > 0,
    cast: duel?.cast && { ...duel.cast, needed: toBreak(main) }, cap: duel?.cast ? warningSpeed(enemies, 3) : 3,
  }
}

// A phase transition cancels a cast too, even before the regular break threshold.
function toBreak(enemy: Enemy) {
  const cast = enemy.duel?.cast
  if (!cast) return 0
  const cutoff = enemy.duel?.phase === 1 ? enemy.hp - enemy.maxHp / 2 : enemy.hp
  return Math.max(0, Math.ceil(Math.min(cast.threshold - cast.broken, cutoff)))
}
const seconds = (t: number, locale: Locale) => (Math.ceil(t * 10) / 10).toFixed(1) + (locale === 'zh' ? ' 秒' : 's')
export function BossGlyph({ art }: { art: BossArt }) {
  const glyph = BOSS_GLYPHS[art]
  return <svg viewBox="0 0 20 20" className="ht-boss-glyph" aria-hidden="true">
    <path d={glyph.path} fill={glyph.color} fillRule="evenodd" />
  </svg>
}
function BossBuffs({ active, zh }: { active: ReturnType<typeof buffs>; zh: boolean }) {
  return <>
    {active.ward && <span className="ht-boss-buff" role="img" aria-label={zh ? '减伤' : 'Damage reduction'}><BossGlyph art="ward" /></span>}
    {active.haste && <span className="ht-boss-buff" role="img" aria-label={zh ? '加速' : 'Haste'}><BossGlyph art="haste" /></span>}
  </>
}

type BossInfo = NonNullable<ReturnType<typeof bossSnapshot>>
export function BossHud({ boss, requested, locale, inspect }: {
  boss: BossInfo; requested: number; locale: Locale; inspect: () => void
}) {
  const zh = locale === 'zh'
  const { tier, name, hp, maxHp, profile, phase, ascending, cast, cap } = boss
  const health = Math.max(0, Math.min(1, hp / maxHp))
  const title = boss.member && profile?.chapter ? chapterTitle[locale] : (tier === 3 ? T.bossFinal : tier === 2 ? T.bossBig : T.bossMini)[locale]
  const hidden = boss.count - boss.others.length - 1
  const open = name[locale] + (zh ? ' · 查看技能与对策' : ' · Abilities and counters')
  return <div className="ht-boss" data-tier={tier} data-phase={phase} data-ascending={ascending || undefined}
    style={{ '--boss-hue': profile && BOSS_HUES[profile.aspect] } as CSSProperties}>
    <header>
      <button type="button" onClick={inspect} aria-label={open} title={open} aria-haspopup="dialog"><GameIcon name="skull" size={18} /></button>
      <small>{title}</small>
      {boss.member && <span className="ht-boss-role">{bossRole(boss.member, locale)}</span>}
      <strong>{name[locale]}</strong>
      {hidden > 0 && <span>+{hidden}</span>}
      {boss.member && <BossBuffs active={boss.buffs} zh={zh} />}
      {boss.weary >= .05 && <span className="ht-boss-weary" title={zh ? '打得太久，喘不过气了。挨打越来越疼，也没力气喊援军。' : 'Out of breath after a long fight. Every blow hurts more and more, and there is no air left to shout for help.'}>
        {zh ? '力竭' : 'Winded'} +{Math.round(boss.weary * 100)}%</span>}
      {profile && <em>{phase === 1 ? 'Ⅰ' : 'Ⅱ'}</em>}
      <span className="ht-boss-hp">{Math.ceil(hp)} / {Math.ceil(maxHp)}</span>
      <b>{Math.ceil(health * 100)}%</b>
    </header>
    <div className="ht-boss-life" role="meter" aria-label={name[locale]} aria-valuenow={Math.ceil(health * 100)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: health * 100 + '%' }} />
      {boss.finisher && <span className="ht-boss-quarter" style={{ left:finalThreshold }} />}
    </div>
    {boss.others.length > 0 && <div className="ht-boss-team">
      {boss.others.map(other => {
        const role = bossRole(other.member, locale)
        const timer = other.remaining !== undefined ? seconds(other.remaining / Math.min(requested, cap), locale) : ''
        const state = other.linked ? (zh ? '联手' : 'Linked') : other.ascending ? (zh ? '变身' : 'Shifting') : other.phase === 1 ? 'Ⅰ' : 'Ⅱ'
        const label = [role, other.name[locale], state, other.skill?.name[locale], timer].filter(Boolean).join(' · ')
        return <div className="ht-boss-ally" key={other.id} data-casting={!!other.skill || undefined} data-linked={other.linked || undefined} title={label}
          style={{ '--boss-hue': BOSS_HUES[other.aspect] } as CSSProperties}>
          <span className="ht-boss-role">{role}</span><strong>{other.name[locale]}</strong>
          <BossBuffs active={other.buffs} zh={zh} />
          {other.skill ? <time><BossGlyph art={other.skill.art} />{timer}</time> : <span>{state}</span>}
          <b>{other.health}%</b>
          <div className="ht-boss-life" role="meter" aria-label={label} aria-valuenow={other.health} aria-valuemin={0} aria-valuemax={100}>
            <i style={{ width: other.health + '%' }} />
            {other.finisher && <span className="ht-boss-quarter" style={{ left:finalThreshold }} />}
          </div>
        </div>
      })}
    </div>}
    {cast && <div className="ht-boss-cast" data-art={cast.skill.art} style={{ '--art-hue': BOSS_GLYPHS[cast.skill.art].color } as CSSProperties}>
      <span className="ht-cast-clock">
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" strokeWidth="3" pathLength="100"
            strokeDasharray="100" strokeDashoffset={100 * cast.remaining / cast.duration} />
        </svg>
        <BossGlyph art={cast.skill.art} />
      </span>
      <strong><span role="alert">{cast.skill.name[locale]}</span> <time>{seconds(cast.remaining / Math.min(requested, cap), locale)}</time></strong>
      <span className="ht-boss-break">{zh ? '打断还需 ' : 'Break · '}{cast.needed}{zh ? ' 伤害' : ' dmg'}
        <progress value={cast.broken} max={Math.max(1, cast.broken + cast.needed)} aria-label={zh ? '打断进度' : 'Interrupt damage'} /></span>
      <span className="ht-boss-counter">{cast.skill.counter[locale]}</span>
      {requested > cap && <small>{cap}× → {requested}×</small>}
    </div>}
    {ascending && profile && !cast && <div className="ht-boss-change" role="status">
      <BossGlyph art={profile.second.art} />{profile.form[locale]} · {profile.second.name[locale]}
    </div>}
    {boss.finisher && health <= FINISHER_HP + .15 && !cast && !ascending && <div className="ht-boss-judgment" role="status">
      <BossGlyph art={boss.finisher.art} />
      {zh ? finalThreshold + ' 生命触发终裁' : 'Final strike at ' + finalThreshold + ' HP'} · {boss.finisher.name[locale]}
    </div>}
  </div>
}

export function BossMechanics({ profile, tier, live, locale, rate, member, finisher, tires }: {
  profile: BossProfile; tier: number; live?: Enemy; locale: Locale; rate: number; member?: Member; finisher?: BossSkill; tires?: boolean
}) {
  const zh = locale === 'zh'
  const percent = breakPercent(tier, profile.chapter)
  const skills: { label:string; skill:BossSkill; phase?:number }[] = []
  if (member) skills.push({ label:bossRole(member, locale), skill:member.skill })
  if (finisher && member?.role === 'leader') skills.push({
    label:zh ? '终裁 · ' + finalThreshold + ' 生命' : 'Final strike · ' + finalThreshold + ' HP', skill:finisher,
  })
  skills.push({label:'Ⅰ', skill:profile.first, phase:1}, {label:'Ⅱ', skill:profile.second, phase:2})
  if (profile.siege) skills.push({label:zh ? '攻城' : 'Siege', skill:profile.siege})
  const cast = live?.duel?.cast
  return <div className="ht-duel-guide" style={{ '--boss-hue': BOSS_HUES[profile.aspect] } as CSSProperties}>
    <p>{zh ? '半血进入「' + profile.form.zh + '」形态，Ⅱ阶段技能取代Ⅰ阶段技能。移速提高 10%，攻击更快。'
      : 'At half health the boss takes a new form, ' + profile.form.en + ', and switches to the second skill. It moves 10% faster and attacks more often.'}</p>
    <p>{zh ? '蓄力时累计造成最大生命 ' + percent + '% 的伤害即可打断。' + (tier === 1 ? '眩晕也能打断。' : '免疫眩晕。')
      : 'Deal ' + percent + '% of max HP during the windup to interrupt. ' + (tier === 1 ? 'Stuns also interrupt.' : 'Immune to stuns.')}</p>
    {tires && <p>{zh ? '在路上撑过 ' + WEARY.after + ' 秒就会力竭：喊不来援军，每过一秒挨打再疼 ' + WEARY.step * 100 + '%。'
      : 'Out of breath after ' + WEARY.after + ' seconds on the road: no more calls for help, and every further second makes blows hurt ' + WEARY.step * 100 + '% more.'}</p>}
    {skills.map(({label, skill, phase}) => <section key={label} data-current={(cast ? cast.skill === skill : phase && live?.duel?.phase === phase) || undefined}>
      <h4><BossGlyph art={skill.art} />{label} · {skill.name[locale]} <small>{zh ? '蓄力 ' : 'Windup '}{seconds(skill.windup, locale)}</small></h4>
      <p>{skill.detail[locale]}</p>
      <p className="ht-guide-counter"><GameIcon name="sword" size={16} />{skill.counter[locale]}</p>
      {live && cast?.skill === skill && <p className="ht-duel-live">
        {seconds(cast.remaining / rate, locale)} · {zh ? '打断还需 ' + toBreak(live) + ' 伤害' : 'Deal ' + toBreak(live) + ' more damage to interrupt'}
      </p>}
    </section>)}
  </div>
}
