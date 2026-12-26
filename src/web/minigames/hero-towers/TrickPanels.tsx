// What the player is told about the newcomers: a word over somebody's head when his trick goes off, a card for each of them on
// the level where he turns up first, and the intel book's page about what he does and what stops him.
import type { CSSProperties } from 'react'
import type { Locale } from '../../../shared/types'
import { ENEMIES, TROOP_ORDER } from './enemies'
import { gradeOf, GRADES, PERK_TEXT, perkOf } from './grades'
import { GameIcon } from './icons'
import type { TrickEvent, TrickShow } from './trickArts'
import { isTrick, TRICK_FILES, TRICK_ORDER, type TrickKind } from './tricks'
import { tx, type Text } from './types'

/** Most tricks are called by their name. These say more: what has just changed, or what to do about it now. */
const WORDS: Partial<Record<TrickShow, Text>> = {
  topple: tx('摔下来了！', 'Down he comes!'), crack: tx('硬壳裂了！', 'The crust cracks!'), bellbreak: tx('钟碎了！', 'The bell breaks!'), return: tx('钱夺回来了！', 'Got it all back!'),
  steal: tx('抓贼！', 'Thief!'), fall: tx('快放倒另一个！', 'Now the other one!'), rise: tx('又站起来了！', 'Back on his feet!'), ash: tx('打碎那颗蛋！', 'Break that egg!'),
  reborn: tx('重生！', 'Reborn!'), spin: tx('它在结茧！', 'It spins a cocoon!'), eat: tx('吃掉了！', 'Gulp!'), ring: tx('星环挡住！', 'Ring of stars!'), stoop: tx('扑下来了！', 'Here it comes!'),
  drop: tx('空降兵！', 'Paratroops!'), swap: tx('换位！', 'Swapped!'), raise: tx('魂归来！', 'Come back!'), up: tx('还没死！', 'Not dead yet!'), halt: tx('停下了！', 'Stopped!'),
}
const SHEDS: Record<string, Text> = { platebearer: tx('掉甲！更快了', 'Lighter and faster!'), chariot: tx('倒了一匹！', 'A horse is down!'), twinhead: tx('发狂！', 'Berserk!') }
export function trickWord(ev: TrickEvent, locale: Locale): string {
  if (ev.show === 'phase') return (ev.n ? tx('不怕兵器了！', 'Proof against weapons!') : tx('不怕法术了！', 'Proof against spells!'))[locale]
  if (ev.show === 'shed') return SHEDS[ev.kind]?.[locale] ?? ''
  const word = WORDS[ev.show]
  if (word) return word[locale]
  return isTrick(ev.kind) ? TRICK_FILES[ev.kind].art[locale] + (locale === 'zh' ? '！' : '!') : ''
}
/** What somebody does to a tower for as long as he stays near it. */
const HARM = { hush: tx('法术变慢了', 'Spells slowed'), stitch: tx('打得慢了', 'Slowed down'), stare: tx('看不远了', 'Shorter reach') }
export const towerWord = (how: keyof typeof HARM, locale: Locale) => HARM[how][locale]

/** A face from the sheet drawn by scripts/build-hero-towers-portraits.mjs: twelve to a row, in the order of TRICK_ORDER. */
export function TrickFace({ kind, size = 44 }: { kind: TrickKind; size?: number }) {
  const at = TRICK_ORDER.indexOf(kind)
  return <i className="ht-trick-face" aria-hidden="true" style={{ '--col': at % 12, '--row': Math.floor(at / 12), '--size': size + 'px' } as CSSProperties} />
}

/** The face of one of the older troops, twelve to a row in the order of TROOP_ORDER. */
export function TroopFace({ kind, size = 44 }: { kind: string; size?: number }) {
  const at = TROOP_ORDER.indexOf(kind)
  return at < 0 ? null : <i className="ht-troop-face" aria-hidden="true" style={{ '--col': at % 12, '--row': Math.floor(at / 12), '--size': size + 'px' } as CSSProperties} />
}

/** The start card's list of everybody who marches here for the first time. */
export function Newcomers({ kinds, label, locale }: { kinds: readonly string[]; label: string; locale: Locale }) {
  return <div className="ht-roster ht-newcomers"><span>{label}</span>
    <div>{kinds.map(kind => {
      const { name, blurb } = ENEMIES[kind], file = isTrick(kind) ? TRICK_FILES[kind] : null
      return <article key={kind} className="ht-newcomer">
        {file ? <TrickFace kind={kind as TrickKind} size={54} /> : <TroopFace kind={kind} size={54} />}
        <div>
          <h3>{name[locale]}{file && <small>{file.art[locale]}</small>}</h3>
          <p>{blurb![locale]}</p>
          {file && <p className="ht-newcomer-counter"><GameIcon name="sword" size={15} />{file.counter[locale]}</p>}
        </div>
      </article>
    })}</div></div>
}

/** The start card's line about familiar faces who come back tougher. */
export function Promotions({ kinds, level, locale }: { kinds: readonly string[]; level: number; locale: Locale }) {
  if (!kinds.length) return null
  // The highest rank first: that is where the next surprise comes from.
  const list = kinds.map(kind => ({ kind, grade: gradeOf(kind, level) })).sort((a, b) => b.grade - a.grade)
  return <div className="ht-roster ht-promotions"><span>{locale === 'zh' ? '打老了的兵' : 'Old hands'}</span>
    <div>{list.map(({ kind, grade }) => <span key={kind} title={PERK_TEXT[perkOf(kind)]?.(grade)?.[locale]}><Chevrons grade={grade} /><b>{ENEMIES[kind].name[locale]}</b> {GRADES[grade].name[locale]}</span>)}
      <small>{locale === 'zh' ? '跟你交手多了，升了衔：更耐打，下手也更重。' : 'They have fought you long enough to be promoted: tougher, and harder hitting.'}</small></div></div>
}

/** The intel book's page about a newcomer. */
export function TrickEntry({ kind, locale }: { kind: TrickKind; locale: Locale }) {
  const file = TRICK_FILES[kind]
  return <section className="ht-trick-file">
    <h4><TrickFace kind={kind} size={46} />{file.art[locale]}</h4>
    <p className="ht-guide-counter"><GameIcon name="sword" size={16} />{file.counter[locale]}</p>
  </section>
}

/** The bars somebody wears for long service. */
export function Chevrons({ grade, size = 13 }: { grade: number; size?: number }) {
  return <i className="ht-chevrons" data-grade={grade} aria-hidden="true" style={{ '--size': size + 'px' } as CSSProperties}>{Array.from({ length: grade }, (_, i) => <b key={i} />)}</i>
}
/** How long this kind has been in the field, and what that makes of it. */
export function GradeLine({ kind, grade, locale }: { kind: string; grade: number; locale: Locale }) {
  if (grade <= 0) return null
  const { name, hp, dmg } = GRADES[grade], more = (k: number) => '+' + Math.round((k - 1) * 100) + '%', zh = locale === 'zh', perk = PERK_TEXT[perkOf(kind)]?.(grade)
  return <p className="ht-grade"><Chevrons grade={grade} /><strong>{name[locale]}</strong>
    <span>{zh ? '生命' : 'health'} {more(hp)} · {zh ? '伤害' : 'damage'} {more(dmg)}{perk ? ' · ' + perk[locale] : ''}</span></p>
}
