// Small things several parts of the laboratory show: the letter of a squad, its faces, what has been set up.
import { UNITS, unitIndex } from '../../content'
import { say } from '../../desk'
import { campOf, type Post, type Setup, type Team } from '../../lab'
import type { Locale } from '../../../../../shared/types'
import { Portrait } from '../codex/faces'

/** Both squads fight in blue, so a letter tells them apart: a ring for A, a full disc for B. */
export const Letter = ({ post, locale }: { post: Post; locale: Locale }) => <i className="lb-letter" data-post={post} aria-hidden="true">{post === 'foe' ? say(locale)('敌', 'E') : post.toUpperCase()}</i>
export function Faces({ team, side, counts = true }: { team: Team; side: 0 | 1; counts?: boolean }) {
  return <span className="df-squad-faces lb-faces">{campOf(team).crew.troops.map(({ unit, count }) => <span key={unit}><Portrait unit={UNITS[unitIndex.get(unit)!]} level={team.level} side={side} />{counts && <b>×{count}</b>}</span>)}</span>
}
/** Camp level and drill rank, as far as there is anything to say about them. */
export function Gear({ team: { level, rank }, locale }: { team: Team; locale: Locale }) {
  const s = say(locale)
  return level > 1 || rank > 0 ? <span className="lb-tags">{level > 1 && <i>{s(`兵营 ${level} 级`, `Camp level ${level}`)}</i>}{rank > 0 && <i>{s(`练兵 ${rank} 级`, `Drill ${rank}`)}</i>}</span> : null
}
export const placeName = (place: Setup['place'], locale: Locale) => place === 'road' ? say(locale)('开阔大道', 'Open road') : say(locale)('窄桥', 'Narrow bridge')
/** Who against whom, in one line. */
export function Versus({ setup, locale }: { setup: Setup; locale: Locale }) {
  const s = say(locale), { squads, place, match, seed } = setup
  const side = (post: Post) => <span><Letter post={post} locale={locale} />{campOf(setup[post]).crew.name[locale]}{post === 'foe' && squads > 1 && ` ×${squads}`}<Gear team={setup[post]} locale={locale} /></span>
  return <p className="lb-versus">{side('a')}{side('b')}<em>{s('对', 'against')}</em>{side('foe')}
    <small>{placeName(place, locale)} · {match === 'time' ? s('同样的出兵时间', 'equal time') : s('同样的人数', 'equal heads')} · {s('种子 ', 'seed ')}{seed}</small></p>
}
