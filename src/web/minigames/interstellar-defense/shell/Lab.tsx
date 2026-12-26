// The laboratory: the same enemy, once against A and once against B, with the same dice. Everything that has been set up stands in the
// address, so a page loaded anew, the back button and a copied link all lead to the very same two fights. What comes out counts for nothing.
import { useEffect, useState } from 'react'
import { say } from '../desk'
import { codeOf, GROUNDS, setupOf, stageOf, type Setup, type Stage, type Who } from '../lab'
import { buildField } from '../maps'
import { newSession } from '../plan'
import type { Desk } from './App'
import { Bench } from './lab/Bench'
import { Result } from './lab/Result'
import { Show } from './lab/Show'
import { copy } from './parts'
import { read } from './router'
import './lab.css'

interface At {
  /** What the address asked for last. Tinkering changes the address without asking anew. */
  asked: string | undefined
  setup: Setup; stage: Stage
  /** Which fight is watched first, and whether the result was there before. */
  first: Who; known: boolean
  /** The seed several others are put beside, once somebody wants to see them. */
  base: number; seeds: boolean
}
/** What was looked at last, for whoever comes back without an address. */
let latest: Setup | null = null
const start = (asked: string | undefined, setup: Setup, stage: Stage): At => ({ asked, setup, stage, first: 'a', known: false, base: setup.seed, seeds: false })
const arrive = (id: string | undefined, before: At | null): At => {
  if (id === undefined && (before || latest)) return start(id, before?.setup ?? latest!, 'set')
  const setup = setupOf(id, before?.setup.seed ?? newSession()), next = start(id, setup, stageOf(id))
  // Another seed of the same two fights: the ones that have been worked out stay beside it.
  return before?.seeds && codeOf({ ...before.setup, seed: 1 }) === codeOf({ ...setup, seed: 1 }) ? { ...next, base: before.base, seeds: true } : next
}

export function Lab({ desk, id }: { desk: Desk; id?: string }) {
  const { locale, go, back } = desk, s = say(locale), [at, setAt] = useState(() => arrive(id, null)), [word, setWord] = useState<{ good: boolean; text: string } | null>(null), { setup, stage, first, known, base, seeds } = at
  if (id !== at.asked) { setAt(arrive(id, at)); setWord(null) }
  const code = codeOf(setup, stage)
  useEffect(() => { latest = setup; const hash = '#archive/lab/' + code; if (location.hash !== hash) history.replaceState(history.state, '', location.pathname + location.search + hash) })
  // An address typed by hand may ask for what it asked for before.
  useEffect(() => { const turn = () => { const to = read(location.hash); if (to.at === 'archive' && to.shelf === 'lab') setAt(now => codeOf(now.setup, now.stage) === to.id ? now : arrive(to.id, now)) }; window.addEventListener('hashchange', turn); return () => window.removeEventListener('hashchange', turn) }, [])
  // The ways across a ground take a moment each. They are worked out one by one while the two fights are being set up.
  useEffect(() => {
    if (stage !== 'set') return
    const { map, layout } = GROUNDS[setup.place], chores: (() => void)[] = [() => { const field = buildField(map, layout); for (const who of [0, 1]) field.lanes.forEach((_, k) => chores.push(() => field.lane(who, k))) }]
    let timer = setTimeout(function next() { chores.shift()?.(); if (chores.length) timer = setTimeout(next, 24) }, 700)
    return () => clearTimeout(timer)
  }, [setup.place, stage])

  /** On to something else, one step farther from the back button. */
  const move = (to: Setup, next: Stage, more: Partial<At> = {}) => { const asked = codeOf(to, next); setWord(null); setAt({ ...arrive(asked, at), asked, ...more }); go({ at: 'archive', shelf: 'lab', id: asked }) }
  const share = async () => setWord(await copy(location.href) ? { good: true, text: s('链接复制好了，打开就是同样的两场', 'The link has been copied. It opens the very same two fights') } : { good: false, text: s('没能写进剪贴板，请从地址栏复制', 'It could not be copied. Please take it from the address bar') })
  const inside = () => !!(history.state as { inside?: boolean } | null)?.inside
  if (stage === 'look') return <Show key={codeOf(setup)} desk={desk} setup={setup} first={first} onDone={() => { if (known && inside()) back(); else setAt({ ...at, stage: 'sum' }) }} onClose={() => { if (inside()) back(); else setAt({ ...at, stage: known ? 'sum' : 'set' }) }} />
  if (stage === 'sum') return <Result key={codeOf({ ...setup, seed: 1 })} setup={setup} base={base} open={seeds} locale={locale} word={word} onWatch={who => move(setup, 'look', { first: who, known: true, base, seeds })} onSetup={() => move(setup, 'set')} onCopy={() => void share()} onSeeds={() => setAt({ ...at, base: setup.seed, seeds: true })} onSeed={seed => { if (seed !== setup.seed) move({ ...setup, seed }, 'sum', { base, seeds: true }) }} onStop={() => { if (inside()) back(); else setAt({ ...at, stage: 'set' }) }} />
  return <Bench setup={setup} locale={locale} word={word} onChange={next => { setWord(null); setAt({ ...at, setup: next, base: next.seed, seeds: false }) }} onAsk={next => move(next, 'set')} onWatch={() => move(setup, 'look')} onWork={() => move(setup, 'sum')} onCopy={() => void share()} />
}
