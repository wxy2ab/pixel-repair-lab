// The page for working on the long scenes: figures one by one (`?show=cendeng`), their portraits (`?faces`), and every scene of the story (`?scene=prologue`).
// `window.theatre.go(seconds)` goes on to a moment at once, so that a picture can be taken of it.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Locale } from '../../../src/shared/types'
import type { Quality } from '../../../src/web/minigames/interstellar-defense/scene/stage'
import { SCENES } from '../../../src/web/minigames/interstellar-defense/story'
import type { Scene } from '../../../src/web/minigames/interstellar-defense/story/types'
import { propOf } from '../../../src/web/minigames/interstellar-defense/theatre/props'
import type { Play } from '../../../src/web/minigames/interstellar-defense/theatre/script'
import type { Stage } from '../../../src/web/minigames/interstellar-defense/theatre/stage'
import { Theatre } from '../../../src/web/minigames/interstellar-defense/theatre/Theatre'
import { studio } from './faces'
import { gallery } from './gallery'

const ask = new URLSearchParams(location.search), root = document.getElementById('root')!, scenes: readonly Scene[] = [...SCENES.values()], locale = (ask.get('lang') ?? 'zh') as Locale, quality = ask.has('quality') ? Number(ask.get('quality')) as Quality : undefined
/** Plays on to a moment without showing what lies between. */
const reach = (stage: Stage, play: Play, till: number) => { const { paused } = play; play.paused = false; while (play.time < till - 1e-4 && !play.over) { const gone = play.tick(Math.min(.05, till - play.time)); stage.tick(gone, gone) } play.paused = paused }
function Page() {
  const [id, setId] = useState(ask.get('scene')), scene = scenes.find(s => s.id === id), hold = ask.has('hold')
  if (scene) return <Theatre key={id} scene={scene} locale={locale} quality={quality} calm={ask.has('calm') || undefined} paused={hold} onDone={skipped => { document.body.dataset.done = String(skipped); if (!hold) setId(null) }} onOpen={(stage, play) => {
    Object.assign(window, { theatre: { stage, play, scene, go: (till: number) => stage && reach(stage, play, till) } }); document.body.dataset.ready = String(Math.round(performance.now()))
  }} />
  return <main style={{ padding: 24, font: '16px system-ui', display: 'grid', gap: 8, maxWidth: 640 }}>{scenes.map(s => <button key={s.id} type="button" onClick={() => setId(s.id)} style={{ textAlign: 'left', padding: '10px 14px' }}>{s.title[locale]} <small>{s.id}</small></button>)}</main>
}
if (ask.has('faces')) void studio(root, ask)
else if (ask.has('show')) { const canvas = document.createElement('canvas'); canvas.style.cssText = 'display:block;width:100%;height:100%'; root.append(canvas); gallery(canvas, ask, (id, seed, race) => propOf(id, race, seed)) } else createRoot(root).render(<Page />)
