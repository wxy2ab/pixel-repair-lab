import { useCallback, useEffect, useState, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { playGameSound, setGameEffectsVolume } from '../../src/web/challengeSound'
import { attend, conclude } from './afterwards'
import Arena from './Arena'
import Brief from './Brief'
import Campaign from './Campaign'
import Codex from './Codex'
import Expedition from './Expedition'
import FreeSetup from './FreeSetup'
import Home, { useSound } from './Home'
import Honours from './Honours'
import { useOptions } from './options'
import Review from './Review'
import { type PageProps, type Route } from './route'
import Saves from './Saves'
import Settings from './Settings'
import { listSaves, trouble, type Save } from './store'
import { Front, newSeed, type Order } from './war'
import Watch from './Watch'
import { claims, honourName } from './laurels'
import { collect } from './codex/collection'
import { travel } from './expedition/run'
import { honour } from './honours/judge'
import { useHold } from '../../src/web/minigames/star-claw/hold'
import { whole } from '../../src/web/minigames/star-claw/whole'
import { stand } from './wayback'
import './theme.css'

// Everybody who writes something down after a battle. The honours come last: they look at what the others wrote.
attend(collect)
attend(travel)
attend(honour)

const PAGES: Partial<Record<Route['page'], ComponentType<PageProps>>> = { free: FreeSetup, settings: Settings, saves: Saves, watch: Watch, codex: Codex, honours: Honours, expedition: Expedition }
/** Steps from the title, for the back button of the browser and the back gesture of a phone. Every page that is not named here is one step away. */
const STEPS: Partial<Record<Route['page'], number>> = { home: 0, brief: 2, play: 2, review: 2 }
function App() {
  const options = useOptions(), { locale, volume, calm } = options, [route, setRoute] = useState<Route>({ page: 'home' }), [visit, setVisit] = useState(0), [saves, setSaves] = useState<Save[] | null>(null)
  // The title waits for a fresh look at the saves: those of the last visit may have been played to their end.
  const go = useCallback((next: Route) => { setRoute(next); setSaves(null); setVisit(n => n + 1); scrollTo(0, 0) }, [])
  // As long as somebody listens, the sound stays awake from one page to the next.
  useSound(); useHold()
  useEffect(() => { document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en'; document.title = locale === 'zh' ? '星爪军团' : 'Star Claw Legion' }, [locale])
  useEffect(() => { setGameEffectsVolume(volume) }, [volume])
  // The menu should not promise anything before it knows what is saved, nor a battle that cannot be taken up again. The page of the saves says what is wrong with those.
  useEffect(() => { if (route.page !== 'home') return; let gone = false; void listSaves().catch(() => []).then(all => { if (!gone) setSaves(all.filter(save => !trouble(save))) }); return () => { gone = true } }, [route])
  useEffect(() => stand(STEPS[route.page] ?? 1), [route])
  // A page that was enlarged with two fingers does not enlarge the next one.
  useEffect(whole, [route])
  const start = (order: Order) => go({ page: 'play', front: new Front(order.kind === 'level' ? { ...order, seed: newSeed() } : order) })
  const load = (save: Save) => { try { go({ page: 'play', front: new Front(save.order, save) }) } catch { go({ page: 'saves' }) } }
  const back = () => {
    if (route.page === 'brief') go({ page: 'campaign', n: route.n })
    else if (route.page === 'review') { const { order } = route.report; go(route.old ? { page: 'saves' } : order.kind === 'level' ? { page: 'campaign', n: order.n } : order.kind === 'free' ? { page: 'free' } : { page: 'expedition' }) }
    else go({ page: 'home' })
  }
  useEffect(() => { const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented && !['home', 'play'].includes(route.page) && !document.fullscreenElement && !document.querySelector('dialog[open]')) back() }; addEventListener('keydown', key); return () => removeEventListener('keydown', key) })
  const props: PageProps = { locale, go, back, start, load }, Simple = PAGES[route.page]
  return <main className="sl-root" data-page={route.page} data-calm={calm || undefined} onClick={event => { if (route.page !== 'play' && (event.target as Element).closest('button, a')) playGameSound('action') }}>
    {route.page === 'home' && saves && <Home {...props} saves={saves} badge={claims()} honour={honourName(locale)} />}
    {route.page === 'campaign' && <Campaign key={visit} {...props} race={route.race} n={route.n} />}
    {route.page === 'brief' && <Brief key={route.n} {...props} n={route.n} />}
    {route.page === 'play' && <Arena key={visit} front={route.front} locale={locale} onLoad={load} onLeave={() => go({ page: 'home' })} onAgain={route.front.order.kind === 'expedition' ? undefined : () => start(route.front.order)} onBrief={route.front.order.kind === 'level' ? () => go({ page: 'brief', n: route.front.plan.spec!.n }) : undefined} onOver={() => go({ page: 'review', report: conclude(route.front) })} />}
    {route.page === 'review' && <Review key={route.report.id} {...props} report={route.report} old={route.old} />}
    {Simple && <Simple key={visit} {...props} />}
  </main>
}
createRoot(document.getElementById('root')!).render(<App />)
