import { createRoot } from 'react-dom/client'
import type { Locale } from '../../src/shared/types'
import { enterRealm } from '../../src/web/minigames/hero-towers/realm'
import KingdomTowers from '../../src/web/minigames/kingdom-towers/KingdomTowers'
import { Game } from '../hero-towers/Game'
// After the shared pages, so that its styles come after theirs.
import { edition } from './edition'

// Before anything is read from the browser's store: this is not Hero Towers.
enterRealm('kingdom-towers')

const query = new URLSearchParams(location.search), level = Number(query.get('level')) || 0
const tell = (type: 'won' | 'next') => window.parent.postMessage({ game: 'kingdom-towers', type, level }, location.origin === 'null' ? '*' : location.origin)
/** The game shelf shows one battle at a time in a frame and keeps the list of levels itself. */
const Framed = ({ locale }: { locale: Locale }) => <KingdomTowers locale={locale} level={level || undefined}
  onComplete={() => tell('won')} onNext={() => tell('next')} nextHref={query.get('next') === '1' ? '#next' : undefined}/>

createRoot(document.getElementById('root')!).render(query.has('embed') ? <Framed locale={query.get('lang') === 'en' ? 'en' : 'zh'}/> : <Game edition={edition}/>)
