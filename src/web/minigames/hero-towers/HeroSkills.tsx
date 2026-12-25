// The skills of a hero on one card. The two that nobody else has come first and in gold, because they are the reason to pick this
// hero; the ones below follow in the order of the number keys. Points are spent hero by hero, so the card says how many are left.
import type { CSSProperties } from 'react'
import { HERO_SKILLS, HEROES, restOf, type HeroId, type HeroSave, type HeroSkillId } from './hero'
import type { ArtEvent } from './heroArts'
import { GameIcon } from './icons'
import { tx, type Text } from './types'

export const OWN_SKILL = tx('专属', 'Own')
const seconds = (n: number) => String(Math.round(n * 10) / 10)

/** What the front rank calls out as it jumps clear. */
export const DODGE_WORD = tx('散开！', 'Scatter!')
/** The word that floats up when one of these skills has done something that is easy to miss. */
export function artWord(ev: ArtEvent, locale: 'zh' | 'en') {
  const zh = locale === 'zh'
  switch (ev.id) {
    case 'oathwall': return ev.on === 'burst' && ev.n ? (zh ? `还击 ${ev.n}` : `Returned ${ev.n}`) : ''
    case 'conversion': return zh ? '归顺' : 'Converted'
    case 'dawnHymn': return zh ? '重新站起' : 'Up again'
    case 'falcon': return ev.on === 'fall' ? (zh ? '坠地' : 'Grounded') : ''
    default: return ''
  }
}

/** Points a hero once put into skills that are no longer his: they are free again. */
export function refunded(id: HeroId, save?: HeroSave) {
  let n = 0
  for (const [skill, rank] of Object.entries(save?.ranks ?? {})) {
    const def = HERO_SKILLS[skill as HeroSkillId]
    if (def && !HEROES[id].skills.includes(def.id)) n += Math.max(0, (rank ?? 0) - def.base)
  }
  return n
}

export function HeroKit({ id, ranks, points, level, zh, rest, onLearn }: {
  id: HeroId; ranks: Partial<Record<HeroSkillId, number>>; points: number; level: number; zh: boolean
  /** Seconds between two casts, when the workshop has shortened them. */
  rest?: Partial<Record<HeroSkillId, number>>; onLearn?: (id: HeroSkillId) => void
}) {
  const L = (t: Text) => (zh ? t.zh : t.en)
  const kit = HEROES[id].skills
  return <div className="ht-kit" style={{ '--hc': HEROES[id].color } as CSSProperties} role="list" aria-label={zh ? '英雄技能' : 'Hero skills'}>
    {[...kit.filter(s => HERO_SKILLS[s].own), ...kit.filter(s => !HERO_SKILLS[s].own)].map(sk => {
      const def = HERO_SKILLS[sk], rank = ranks[sk] ?? 0, open = level >= def.unlock
      const can = !!onLearn && points > 0 && rank < def.maxRank && open
      const wait = seconds(rest?.[sk] ?? restOf(sk, rank, true))
      return <div key={sk} role="listitem" className="ht-kit-skill" data-own={def.own || undefined} data-locked={!open || undefined}>
        <GameIcon name={sk} size={24} />
        <span><strong>{L(def.name)}{def.own && <b>{L(OWN_SKILL)}</b>}
          <i className="ht-pips" aria-label={zh ? `${rank} 级，最高 ${def.maxRank} 级` : `Rank ${rank} of ${def.maxRank}`}>
            {Array.from({ length: def.maxRank }, (_, k) => <i key={k} data-on={k < rank || undefined} />)}</i></strong>
          <small>{L(def.desc(Math.max(1, rank)))}{zh ? '。' : '. '}<em>{!open ? (zh ? `英雄 ${def.unlock} 级解锁` : `Opens at hero level ${def.unlock}`)
            : zh ? `冷却 ${wait} 秒` : `Ready again after ${wait}s`}</em></small></span>
        {can && <button type="button" onClick={() => onLearn!(sk)} aria-label={(zh ? '学习 ' : 'Learn ') + L(def.name)}
          title={L(def.desc(rank + 1))}><GameIcon name="plus" size={16} /></button>}
      </div>
    })}
  </div>
}
