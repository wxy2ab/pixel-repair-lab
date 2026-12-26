// Where it goes from here after a battle.
import type { GlyphName } from '../../src/web/minigames/star-claw/glyphs'
import { LEVEL_COUNT } from '../../src/web/minigames/star-claw/levels'
import { t, type Text } from '../../src/web/minigames/star-claw/types'
import type { Report } from './chronicle'
import { current } from './expedition/run'
import type { Route } from './route'

export function onward({ id, order, won }: Report): { name: Text; to: Route; glyph: GlyphName } | null {
  if (order.kind === 'expedition') {
    const run = current(), mine = run?.id === order.run ? run : null
    // An old save, played to its end after the voyage has moved on, changes nothing there.
    if (mine && !mine.fought.includes(id)) return { name: t('回到远征，这一仗不计入', 'To the voyage; this battle does not count'), to: { page: 'expedition' }, glyph: 'map' }
    const name = mine?.phase === 'boost' ? t('挑选强化', 'Choose a boost') : mine?.phase === 'over' ? t('查看远征总结', 'See how the voyage went') : mine ? t('继续远征', 'On with the expedition') : t('前往远征', 'To the expedition')
    return { name, to: { page: 'expedition' }, glyph: mine?.phase === 'boost' ? 'star' : 'map' }
  }
  if (order.kind === 'free') return { name: t('更换设置', 'Change the rules'), to: { page: 'free' }, glyph: 'flag' }
  return won && order.n < LEVEL_COUNT ? { name: t('下一关', 'Next battle'), to: { page: 'brief', n: order.n + 1 }, glyph: 'march' } : null
}
