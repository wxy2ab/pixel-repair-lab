import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { cardless, QUALITIES } from '../../src/web/minigames/interstellar-defense/quality'
import { ask, asked, listen, picture } from '../../src/web/minigames/kingdom-towers/picture'
import type { Quality } from '../../src/web/minigames/kingdom-towers/scene/stage'

/** How finely the kingdom is drawn: by itself, or as the player says. */
export function PictureButton({ zh }: { zh: boolean }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), wish = useSyncExternalStore(listen, asked), now = picture(), say = (t: { zh: string; en: string }) => zh ? t.zh : t.en
  useEffect(() => {
    if (!open) return; const away = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false) }
    addEventListener('pointerdown', away); addEventListener('keydown', away); return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', away) }
  }, [open])
  if (cardless()) return null
  const title = zh ? '画质' : 'Picture quality', options: { q: Quality | null; name: string; tip: string }[] = [
    { q: null, name: zh ? '自动' : 'Automatic', tip: zh ? '按显卡来选' : 'As the graphics card allows' }, ...[...QUALITIES.entries()].reverse().map(([q, { name, tip }]) => ({ q: q as Quality, name: say(name), tip: say(tip) }))]
  return <div className="kt-picture" ref={box}>
    <button className="round" aria-label={title} title={`${title}${zh ? '：' : ': '}${say(QUALITIES[now].name)}`} aria-expanded={open} onClick={() => setOpen(!open)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d="M3 5h18v14H3Z"/><path d="M4 17l5-6 4 4 3-3 4 5"/><circle cx="15.500" cy="8.800" r="1.200" fill="currentColor"/></svg>
    </button>
    {open && <div className="kt-pictures frame" role="group" aria-label={title}>
      {options.map(({ q, name, tip }) => <button key={String(q)} aria-pressed={wish === q} onClick={() => { ask(q); setOpen(false) }}><b>{name}</b><small>{tip}</small></button>)}
      <p>{zh ? '战场从下一次出征起换新画质。' : 'Battlefields change from the next march on.'}</p>
    </div>}
  </div>
}
