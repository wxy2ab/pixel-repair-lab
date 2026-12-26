// The codex: who is who among the fifty, each with a page and a stage of his own, who answers whom, everything there is to know about
// buildings, places, skies and rules, and the notebooks of the five on the night shift. Nothing here ever writes to the save.
import { useEffect, useState, type ReactNode } from 'react'
import { unitById } from '../content'
import { say } from '../desk'
import { Glyph, type GlyphName } from '../glyphs'
import type { RaceId } from '../types'
import type { Desk } from './App'
import { PEOPLES } from './codex/facts'
import { Journal } from './codex/Journal'
import { Met, questionOf } from './codex/Met'
import { Builds, isKlass, Rules, Sites, Skies, Wheel } from './codex/Places'
import { isPart, Roster } from './codex/Roster'
import { Soldier } from './codex/Soldier'
import { write } from './router'
import './codex.css'

type Leaf = 'troops' | 'met' | 'wheel' | 'builds' | 'sites' | 'skies' | 'rules' | 'diary'
const LEAVES: readonly [id: Leaf, zh: string, en: string, glyph: GlyphName][] = [['troops', '兵种', 'Troops', 'swords'], ['met', '我遇到了谁', 'I’ve met ...', 'aim'], ['wheel', '克制轮', 'Counters', 'scale'], ['builds', '建筑', 'Buildings', 'camp'], ['sites', '资源点', 'Places', 'ore'], ['skies', '天象', 'Skies', 'flare'], ['rules', '规则', 'Rules', 'dice'], ['diary', '日志', 'Notebooks', 'book']]
/** The address is `met.rhino.human.7`, `builds.dark`, `wheel.sniper`, `diary.lingqi`, a people, or simply the name of a soldier. */
const leafOf = (id = ''): Leaf => { const head = id.split('.')[0]; return LEAVES.find(o => o[0] === head)?.[0] ?? 'troops' }

export function Codex({ desk: outer, id }: { desk: Desk; id?: string }) {
  const { locale } = outer, s = say(locale), [at, setAt] = useState(id), [asked, setAsked] = useState(id)
  if (asked !== id) { setAsked(id); setAt(id) }
  /** Another choice on the same page: the address follows, but the way back still leads to where one came from. */
  const turn = (next: string) => { history.replaceState(history.state, '', location.pathname + location.search + write({ at: 'archive', shelf: 'codex', id: next })); setAt(next) }
  /** Whoever is asked for from inside the book may be the one it was opened at, before the leaves were turned. */
  const desk: Desk = { ...outer, go: route => { outer.go(route); if (route.at === 'archive' && route.shelf === 'codex') setAt(route.id) } }, { go } = desk
  const leaf = leafOf(at), [, more] = (at ?? '').split('.'), unit = leaf === 'troops' && at ? unitById.get(at) : undefined
  useEffect(() => { if (unit) document.querySelector('.cx-title')?.scrollIntoView({ block: 'nearest' }) }, [unit])
  const page: Record<Leaf, () => ReactNode> = {
    troops: () => unit ? <Soldier desk={desk} unit={unit} onTurn={turn} /> : <Roster desk={desk} part={at && isPart(at) ? at : undefined} onTurn={turn} />,
    met: () => <Met key={asked} desk={desk} first={questionOf(at)} onTurn={turn} />, wheel: () => <Wheel desk={desk} first={more && isKlass(more) ? more : undefined} onTurn={turn} />,
    builds: () => <Builds desk={desk} race={PEOPLES.includes(more as RaceId) ? more as RaceId : 'human'} onTurn={turn} />, sites: () => <Sites desk={desk} />, skies: () => <Skies desk={desk} />, rules: () => <Rules desk={desk} />, diary: () => <Journal desk={desk} who={more} onTurn={turn} />,
  }
  return <div className="cx" data-leaf={unit ? 'unit' : leaf} data-testid="interstellar-codex"><nav className="cx-leaves" aria-label={s('图鉴的内容', 'What is in the codex')}>{LEAVES.map(([one, zh, en, glyph]) => <button type="button" key={one} aria-pressed={one === leaf} onClick={() => go({ at: 'archive', shelf: 'codex', ...one !== 'troops' && { id: one } })}><Glyph name={glyph} size={17} />{s(zh, en)}</button>)}</nav>
    {page[leaf]()}</div>
}
