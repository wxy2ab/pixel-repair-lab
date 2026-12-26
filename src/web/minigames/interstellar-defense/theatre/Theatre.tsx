// A long scene on the whole screen: the picture, the words below it, and the three ways to get on. A click or a tap anywhere is the
// next line; whoever has no graphics card for it reads the scene like a book.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import type { Locale } from '../../../../shared/types'
import type { Quality } from '../scene/stage'
import { speakerOf } from '../story/voices'
import type { Line, Scene } from '../story/types'
import { fittingQuality } from '../quality'
import { Play } from './script'
import { Stage } from './stage'
import './theatre.css'

export interface TheatreProps {
  scene: Scene
  locale: Locale
  /** As in the battle, 0 to 3. Left out, it is what fits the machine. */
  quality?: Quality
  /** No drifting camera and gentle cuts. Left out, the system's own wish decides. */
  calm?: boolean
  /** Holds the scene, for a dialog on top of it. */
  paused?: boolean
  onDone: (skipped: boolean) => void
  /** Whenever a line begins, and null when a picture without words does. */
  onLine?: (line: Line | null) => void
  /** Whenever a new picture begins, by its number in the scene: for sounds that go with what is seen. */
  onShot?: (shot: number) => void
  /** Once the picture is there, for whoever works on it. `null` when there is no graphics card for it. */
  onOpen?: (stage: Stage | null, play: Play) => void
}
/** Seconds the words wait for the picture at most. */
const PATIENCE = 6
const Sign = ({ path }: { path: string }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={path} /></svg>
const NEXT = 'M9 5l7 7-7 7', QUICK = 'M4 6l7 6-7 6zM13 6l7 6-7 6z', PAST = 'M5 5l10 7-10 7zM19 5v14'

export function Theatre({ scene, locale, quality, calm, paused = false, onDone, onLine, onShot, onOpen }: TheatreProps) {
  const zh = locale === 'zh', root = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null), foot = useRef<HTMLDivElement>(null), bar = useRef<HTMLElement>(null), over = useRef(false), held = useRef(paused)
  const play = useMemo(() => new Play(scene, locale), [scene]) // eslint-disable-line react-hooks/exhaustive-deps
  const [at, setAt] = useState({ k: 0, spoken: false }), [fast, setFast] = useState(false)
  const told = useRef({ onDone, onLine, onShot, onOpen }); told.current = { onDone, onLine, onShot, onOpen }; held.current = paused
  const done = useCallback((skipped: boolean) => { if (over.current) return; over.current = true; told.current.onDone(skipped) }, [])
  const show = useCallback(() => { const { k, spoken } = play; setAt(before => before.k === k && before.spoken === spoken ? before : { k, spoken }) }, [play])
  const next = useCallback(() => { play.next(); show() }, [play, show]), hurry = useCallback(() => { play.fast = !play.fast; setFast(play.fast) }, [play]), skip = useCallback(() => { play.skip(); done(true) }, [play, done])

  useEffect(() => { play.speak(locale); show() }, [play, locale, show])
  useEffect(() => { over.current = false; play.fast = false; setFast(false) }, [play])
  // ---- the picture and the clock. The words begin when there is something to be seen, or when it is clear that there will not be.
  useEffect(() => {
    let frame = 0, last = performance.now(), waited = 0, stage: Stage | null = null, open = false, closed = false
    const canvas = document.createElement('canvas'), box = host.current!
    canvas.className = 'th-canvas'; canvas.setAttribute('aria-hidden', 'true'); box.append(canvas)
    const measure = () => { if (!stage) return; const { clientWidth: w, clientHeight: h } = box; stage.foot = Math.min(.5, ((foot.current?.offsetHeight ?? 0) - (w < h ? 90 : 40)) / (h || 1)); stage.resize(w, h, devicePixelRatio || 1) }, drop = () => { stage?.dispose(); stage = null; canvas.remove() }, seen = new ResizeObserver(measure)
    // The screen has to show that something is coming before the heavy work begins.
    const start = setTimeout(() => {
      if (closed) return
      try { stage = new Stage(canvas, play, { quality: quality ?? fittingQuality(), calm: calm ?? matchMedia('(prefers-reduced-motion: reduce)').matches }); stage.view.engine.onContextLostObservable.add(() => setTimeout(drop)); measure(); seen.observe(box) } catch (error) { console.warn('theatre: no picture', error); drop(); open = true; told.current.onOpen?.(null, play) }
    }, 40)
    const turn = (now: number) => {
      frame = requestAnimationFrame(turn)
      const real = (now - last) / 1000, dt = Math.min(.1, real); last = now
      if (!open) { waited += dt; if (stage?.ready || waited > PATIENCE) { open = true; if (stage) { canvas.dataset.on = ''; told.current.onOpen?.(stage, play) } } }
      play.paused = held.current || document.hidden || !open
      const gone = play.tick(dt)
      if (stage) { stage.lag = dt; stage.tick(gone, dt); stage.draw(); if (open && stage.took(real)) measure() }
      show()
      if (bar.current) bar.current.style.transform = `scaleX(${play.done})`
      if (play.over) done(false)
    }
    frame = requestAnimationFrame(turn)
    return () => { closed = true; clearTimeout(start); cancelAnimationFrame(frame); seen.disconnect(); drop() }
  }, [play, quality, calm, show, done])
  // ---- the keyboard, also when nothing on the page has the focus
  useLayoutEffect(() => { const before = document.activeElement as HTMLElement | null; root.current?.focus({ preventScroll: true }); return () => before?.focus?.({ preventScroll: true }) }, [])
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || paused) return
      // The page below is not to be reached before the scene is over.
      if (event.key === 'Tab') { const keys = [...root.current!.querySelectorAll('button')], n = keys.length, at = keys.indexOf(document.activeElement as HTMLButtonElement); keys[event.shiftKey ? at < 1 ? n - 1 : at - 1 : (at + 1) % n].focus(); event.preventDefault(); return }
      const go = event.key === ' ' || event.key === 'Enter', on = event.target instanceof HTMLButtonElement
      if (go && on) return
      if (go) { if (!event.repeat) next() } else if (event.key === 'f' || event.key === 'F') { if (!event.repeat) hurry() } else if (event.key === 'Escape') skip(); else return
      event.preventDefault(); event.stopPropagation()
    }
    addEventListener('keydown', press, true)
    return () => removeEventListener('keydown', press, true)
  }, [next, hurry, skip, paused])

  const beat = play.course.beats[at.k], words = at.spoken ? beat?.words ?? null : null, home = scene.actors.find(a => a.figure === 'crew')?.race, who = words && speakerOf(words, home), name = who?.name[locale]
  useEffect(() => { told.current.onLine?.(words) }, [words])
  useEffect(() => { if (beat) told.current.onShot?.(beat.shot) }, [beat?.shot, play]) // eslint-disable-line react-hooks/exhaustive-deps
  const tap = (event: MouseEvent) => { if (!(event.target as HTMLElement).closest('button')) next() }
  return <div ref={root} className="th-root" role="dialog" aria-modal="true" aria-label={scene.title[locale]} tabIndex={-1} lang={zh ? 'zh' : 'en'} data-testid="theatre" onClick={tap}>
    <div ref={host} className="th-picture" inert />
    <h2 className="th-title">{scene.title[locale]}</h2>
    <div ref={foot} className="th-foot" data-quiet={beat && !scene.shots[beat.shot].lines.length ? '' : undefined}>
      <div className="th-words" aria-live="polite" aria-atomic="true" style={{ '--th-tone': who?.tone ?? '#dfe8ff' } as CSSProperties} data-who={words?.who} data-mood={words?.mood}>
        {words && <p key={at.k}>{name && <b>{name}<i>{zh ? '：' : ': '}</i></b>}<span>{words.say[locale]}</span></p>}
      </div>
      <div className="th-keys">
        <button type="button" className="th-next" onClick={next} title={zh ? '空格或回车' : 'Space or Enter'}><span>{zh ? '下一句' : 'Next'}</span><Sign path={NEXT} /></button>
        <button type="button" aria-pressed={fast} onClick={hurry} title="F"><Sign path={QUICK} /><span>{zh ? '快进' : 'Fast'}</span></button>
        <button type="button" onClick={skip} title="Esc"><Sign path={PAST} /><span>{zh ? '跳过' : 'Skip'}</span></button>
      </div>
      <div className="th-bar" aria-hidden="true"><i ref={bar} /></div>
    </div>
  </div>
}
