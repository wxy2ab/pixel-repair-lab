import type { CSSProperties } from 'react'
import type { Locale } from '../../../shared/types'
import { breakPercent, type BossArt, type BossProfile } from './bossDuels'
import { BOSS_GLYPHS, BOSS_HUES } from './bossGlyphs'
import type { Enemy } from './engine'
import { GameIcon } from './icons'
import { T } from './text'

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

// The most imminent spell takes precedence, even if a higher-tier boss is also present.
export function bossSnapshot(enemies: readonly Enemy[]) {
  let main: Enemy | undefined, count = 0
  for (const e of enemies) {
    if (!e.def.boss || e.dead) continue
    count++
    const remaining = e.duel?.cast?.remaining ?? Infinity
    const current = main?.duel?.cast?.remaining ?? Infinity
    if (!main || remaining < current || (remaining === current && e.def.boss > (main.def.boss ?? 0))) main = e
  }
  if (!main) return null
  const duel = main.duel
  return {
    id: main.id, name: main.def.name, tier: main.def.boss!, hp: main.hp, maxHp: main.maxHp, count,
    phase: duel?.phase, profile: duel?.profile, ascending: !!duel && duel.ascendT > 0,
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

type BossInfo = NonNullable<ReturnType<typeof bossSnapshot>>
export function BossHud({ boss, requested, locale, inspect }: {
  boss: BossInfo; requested: number; locale: Locale; inspect: () => void
}) {
  const zh = locale === 'zh'
  const { tier, name, hp, maxHp, profile, phase, ascending, cast, cap } = boss
  const health = Math.max(0, Math.min(1, hp / maxHp))
  const title = (tier === 3 ? T.bossFinal : tier === 2 ? T.bossBig : T.bossMini)[locale]
  const open = name[locale] + (zh ? ' · 查看技能与对策' : ' · Abilities and counters')
  return <div className="ht-boss" data-tier={tier} data-phase={phase} data-ascending={ascending || undefined}
    style={{ '--boss-hue': profile && BOSS_HUES[profile.aspect] } as CSSProperties}>
    <header>
      <button type="button" onClick={inspect} aria-label={open} title={open} aria-haspopup="dialog"><GameIcon name="skull" size={18} /></button>
      <small>{title}</small><strong>{name[locale]}</strong>
      {boss.count > 1 && <span>+{boss.count - 1}</span>}
      {profile && <em>{phase === 1 ? 'Ⅰ' : 'Ⅱ'}</em>}
      <span className="ht-boss-hp">{Math.ceil(hp)} / {Math.ceil(maxHp)}</span>
      <b>{Math.ceil(health * 100)}%</b>
    </header>
    <div className="ht-boss-life" role="meter" aria-label={name[locale]} aria-valuenow={Math.ceil(health * 100)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: health * 100 + '%' }} />
    </div>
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
  </div>
}

export function BossMechanics({ profile, tier, live, locale, rate }: {
  profile: BossProfile; tier: number; live?: Enemy; locale: Locale; rate: number
}) {
  const zh = locale === 'zh'
  const percent = breakPercent(tier, profile.chapter)
  const skills = [profile.first, profile.second]
  if (profile.siege) skills.push(profile.siege)
  return <div className="ht-duel-guide" style={{ '--boss-hue': BOSS_HUES[profile.aspect] } as CSSProperties}>
    <p>{zh ? '半血进入「' + profile.form.zh + '」形态，Ⅱ阶段技能取代Ⅰ阶段技能。移速提高 10%，攻击更快。'
      : 'At half health the boss takes a new form, ' + profile.form.en + ', and switches to the second skill. It moves 10% faster and attacks more often.'}</p>
    <p>{zh ? '蓄力时累计造成最大生命 ' + percent + '% 的伤害即可打断。' + (tier === 1 ? '眩晕也能打断。' : '免疫眩晕。')
      : 'Deal ' + percent + '% of max HP during the windup to interrupt. ' + (tier === 1 ? 'Stuns also interrupt.' : 'Immune to stuns.')}</p>
    {skills.map((skill, i) => <section key={i} data-current={(live?.duel?.cast ? live.duel.cast.skill === skill : live?.duel?.phase === i + 1) || undefined}>
      <h4><BossGlyph art={skill.art} />{i === 2 ? (zh ? '攻城' : 'Siege') : i ? 'Ⅱ' : 'Ⅰ'} · {skill.name[locale]} <small>{zh ? '蓄力 ' : 'Windup '}{seconds(skill.windup, locale)}</small></h4>
      <p>{skill.detail[locale]}</p>
      <p className="ht-guide-counter"><GameIcon name="sword" size={16} />{skill.counter[locale]}</p>
      {live?.duel?.cast && live.duel.cast.skill.name.en === skill.name.en && <p className="ht-duel-live">
        {seconds(live.duel.cast.remaining / rate, locale)} · {zh ? '打断还需 ' + toBreak(live) + ' 伤害' : 'Deal ' + toBreak(live) + ' more damage to interrupt'}
      </p>}
    </section>)}
  </div>
}
