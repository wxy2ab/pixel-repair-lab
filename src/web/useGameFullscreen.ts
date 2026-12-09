import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { advancingMapStages, mapStageSelector } from './ArenaMapMode'
import { useHarmonyFullscreen } from './useHarmonyFullscreen'

type Session = { surface: HTMLElement; scrollX: number; scrollY: number; native: boolean }

function sessionFor(surface: HTMLElement): Session {
  return { surface, scrollX: window.scrollX, scrollY: window.scrollY, native: document.fullscreenElement === surface }
}

export function useGameFullscreen() {
  const hostRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const session = useRef<Session | null>(null)
  const exiting = useRef<Promise<void> | null>(null)
  const [fullscreen, setFullscreen] = useState(false)

  const exitNative = useCallback((surface: HTMLElement) => {
    if (document.fullscreenElement !== surface || exiting.current) return
    const done = document.exitFullscreen().catch(() => {})
    exiting.current = done
    void done.then(() => { exiting.current = null })
  }, [])

  const leave = useCallback((restoreFocus = true) => {
    const previous = session.current
    if (!previous) return
    session.current = null
    setFullscreen(false)
    exitNative(previous.surface)
    if (restoreFocus) requestAnimationFrame(() => {
      if (!toggleRef.current?.isConnected || session.current) return
      window.scrollTo({ left: previous.scrollX, top: previous.scrollY, behavior: 'instant' })
      toggleRef.current.focus({ preventScroll: true })
    })
  }, [exitNative])

  const harmonyFullscreen = useHarmonyFullscreen(fullscreen, leave)

  async function requestNative(entry: Session) {
    try {
      await entry.surface.requestFullscreen()
    } catch {
      return // The game is already filling the application viewport.
    }
    if (session.current === entry) {
      entry.native = true
      if (document.fullscreenElement !== entry.surface) leave()
    } else if (!session.current && !advancingMapStages.has(entry.surface)
      && !entry.surface.querySelector('[data-runner-fullscreen], [data-tower-fullscreen], [data-survival-fullscreen], [data-flight-fullscreen], [data-map-fullscreen]')) {
      // Entry completed after a rapid exit or unmount. A successor may already own the same stage.
      exitNative(entry.surface)
    }
  }

  function toggleFullscreen() {
    if (session.current) return leave()
    const element = hostRef.current
    if (!element) return
    const entry = sessionFor(element.closest<HTMLElement>(mapStageSelector) ?? element)
    if (exiting.current) entry.native = false
    session.current = entry
    setFullscreen(true)
    if (!harmonyFullscreen && !entry.native && !exiting.current && document.fullscreenEnabled && typeof entry.surface.requestFullscreen === 'function') {
      void requestNative(entry)
    }
    element.focus({ preventScroll: true })
  }

  useLayoutEffect(() => {
    const element = hostRef.current
    const stage = element?.closest<HTMLElement>(mapStageSelector)
    if (element && stage && advancingMapStages.delete(stage)) {
      session.current = sessionFor(stage)
      setFullscreen(true)
      element.focus({ preventScroll: true })
    }
    return () => {
      const previous = session.current
      if (!previous) return
      if (advancingMapStages.has(previous.surface)) {
        session.current = null
        return
      }
      // An effect can reconnect to the same game. Release its native stage after a real detach.
      queueMicrotask(() => {
        if (hostRef.current || session.current !== previous) return
        session.current = null
        exitNative(previous.surface)
      })
    }
  }, [exitNative])

  useLayoutEffect(() => {
    const element = hostRef.current
    const entry = session.current
    if (!fullscreen || !element || !entry) return

    const outside: HTMLElement[] = []
    for (let branch: HTMLElement | null = element; branch && branch !== document.body; branch = branch.parentElement) {
      for (const sibling of Array.from(branch.parentElement?.children ?? [])) {
        if (sibling instanceof HTMLElement && sibling !== branch && !sibling.inert && !sibling.matches('script, style, link')) {
          sibling.inert = true
          outside.push(sibling)
        }
      }
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || element.querySelector('dialog[open]')) return
      if (event.key === 'Escape') {
        event.preventDefault()
        leave()
      } else if (event.key === 'Tab') {
        const controls = Array.from(element.querySelectorAll<HTMLElement>(
          'button:enabled, input:enabled, select:enabled, textarea:enabled, [href], summary, [tabindex="0"]',
        )).filter(node => node.getClientRects().length && getComputedStyle(node).visibility === 'visible')
        const first = controls[0], last = controls.at(-1)
        const focused = document.activeElement
        if (first && last && (!element.contains(focused) || (event.shiftKey ? focused === first || focused === element : focused === last))) {
          event.preventDefault()
          const destination = event.shiftKey ? last : first
          destination.focus()
        }
      }
    }
    const onFullscreenChange = () => {
      if (session.current !== entry || exiting.current) return
      if (document.fullscreenElement === entry.surface) entry.native = true
      else if (entry.native) leave()
    }
    const onNavigate = () => leave(false)
    // A retained challenge can be detached from its stage without unmounting React.
    const observer = new MutationObserver(() => { if (!element.isConnected) leave(false) })
    observer.observe(entry.surface, { childList: true })
    document.addEventListener('keydown', onKey)
    document.addEventListener('fullscreenchange', onFullscreenChange)
    window.addEventListener('hashchange', onNavigate)
    window.addEventListener('popstate', onNavigate)
    return () => {
      observer.disconnect()
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('fullscreenchange', onFullscreenChange)
      window.removeEventListener('hashchange', onNavigate)
      window.removeEventListener('popstate', onNavigate)
      outside.forEach(sibling => { sibling.inert = false })
    }
  }, [fullscreen, leave])

  return { hostRef, toggleRef, fullscreen, toggleFullscreen }
}
