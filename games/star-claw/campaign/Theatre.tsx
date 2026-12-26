// The battlefield as it will be when the battle begins: the real thing, seen from high above, with a mark on every place.
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { Locale } from '../../../src/shared/types'
import { Battle } from '../../../src/web/minigames/star-claw/engine'
import { Glyph, siteGlyph } from '../../../src/web/minigames/star-claw/glyphs'
import { H, W } from '../../../src/web/minigames/star-claw/maps'
import { librariesOf } from '../../../src/web/minigames/star-claw/models'
import { Terrain } from '../../../src/web/minigames/star-claw/panels'
import { portraits, type Portraits } from '../../../src/web/minigames/star-claw/portraits'
import { BattleView } from '../../../src/web/minigames/star-claw/render'
import type { SiteKind } from '../../../src/web/minigames/star-claw/types'
import { fineScreen, options, qualityOf } from '../options'
import { words } from '../route'
import { planOf } from '../war'

/** The battle of a level, not begun yet. Everything the briefing says about places is read from it. */
export const fieldOf = (n: number) => { const { config, battleSeed } = planOf({ kind: 'level', n, seed: 1 }); return new Battle(config, battleSeed) }

export function Theatre({ battle, seed, locale, room, chosen, onChoose, onSheet }: { battle: Battle; seed: number; locale: Locale; /** The part of the page that is kept free for the map. */ room: RefObject<HTMLElement | null>; chosen: SiteKind | null; onChoose: (kind: SiteKind | null) => void; onSheet: (sheet: Portraits | null) => void }) {
  const s = words(locale), box = useRef<HTMLDivElement>(null), marks = useRef<HTMLDivElement>(null), flat = useRef<HTMLDivElement>(null), [state, setState] = useState<'wait' | 'live' | 'flat'>('wait'), { config, field, contest } = battle
  const spots = useMemo(() => [...field.cores.map(([x, y], side) => ({ x, y, high: 15, kind: null, owner: side })), ...contest.sites.map(({ x, y, def, owner }) => ({ x, y, high: 10, kind: def.id, owner }))], [field, contest])
  useEffect(() => {
    const node = box.current!, war = node.closest('.sm-war')!
    let gone = false, view: BattleView | null = null, canvas: HTMLCanvasElement | null = null, raf = 0, last = 0, seen = -1, drawn = 0
    const put = (project: (x: number, y: number, high: number) => readonly [number, number]) => spots.forEach(({ x, y, high }, k) => { const mark = marks.current?.children[k] as HTMLElement | undefined, [sx, sy] = project(x, y, high); if (mark) mark.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)` })
    const fit = () => {
      const width = node.clientWidth, height = node.clientHeight, free = room.current!.getBoundingClientRect(), svg = flat.current!.firstElementChild as SVGElement | null, k = Math.min(free.width / (W + 12), free.height / (H + 12)), left = free.left + (free.width - (W + 12) * k) / 2, top = free.top + (free.height - (H + 12) * k) / 2
      if (svg) Object.assign(svg.style, { left: left + 'px', top: top + 'px', width: (W + 12) * k + 'px', height: (H + 12) * k + 'px' })
      if (view) { view.resize(width, height, { top: free.top, left: free.left, right: width - free.right, bottom: height - free.bottom }); view.lookAt(W / 2, H / 2, 1); seen = -1; drawn = 0 } else put((x, y) => [left + (x + 6) * k, top + (y + 6) * k])
    }
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!view) return
      const still = options().calm, real = last ? (now - last) / 1000 : 1 / 30
      // Nothing fights here, so half the usual pictures will do, and one is enough for whoever wants no motion.
      if (still ? drawn > 2 : real < .03) return
      last = now; drawn++; view.calm = still; view.frame(still ? 0 : Math.min(.1, real), Math.min(real, 1 / 60), 1)
      if (seen !== view.revision) { seen = view.revision; const picture = view; put((x, y, high) => picture.project(x, y, high)) }
    }
    const wake = () => { cancelAnimationFrame(raf); last = 0; if (!document.hidden && view) raf = requestAnimationFrame(frame) }
    const watch = new ResizeObserver(fit); watch.observe(node); watch.observe(room.current!); fit()
    const open = async () => {
      const libraries = await librariesOf(config.sides.map(side => side.race))
      if (gone) return
      // The pictures come from a context of their own that is gone before the field gets one.
      const sheet = await portraits(libraries, [config.sides[0].race, config.sides[1].race])
      if (gone) return
      onSheet(sheet)
      canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); node.prepend(canvas)
      view = new BattleView(canvas, battle, libraries, 0, seed, fineScreen(), qualityOf(options())); view.clean = true; view.calm = options().calm
      fit(); view.stepped(); view.settle(); view.frame(0, .016, 1); setState('live'); wake()
    }
    const drop = () => { if (view) { view.dispose(); view.renderer.forceContextLoss(); view = null } canvas?.remove(); canvas = null }
    open().catch(() => { if (!gone) { drop(); fit(); setState('flat') } })
    document.addEventListener('visibilitychange', wake)
    return () => { gone = true; cancelAnimationFrame(raf); watch.disconnect(); document.removeEventListener('visibilitychange', wake); drop(); war.removeAttribute('data-live') }
  }, [battle, seed, config, spots, room, onSheet])
  useEffect(() => { const war = box.current!.closest('.sm-war')!; war.toggleAttribute('data-live', state === 'live'); war.toggleAttribute('data-flat', state === 'flat') }, [state])
  const whose = (owner: number) => owner === 0 ? s('我方占着', 'held by us') : owner === 1 ? s('敌方占着', 'held by the enemy') : s('有守军，还没人占', 'guarded, nobody holds it')
  return <>
    <div className="sm-field" ref={box}><div className="sm-sheet" ref={flat}><Terrain map={config.map} layout={config.layout!} /></div></div>
    <div className="sm-marks" ref={marks} role="group" aria-label={s('战场上的地点', 'Places on the field')}>{spots.map(({ kind, owner }, k) => {
      if (!kind) return <div key={k} className="sm-mark" data-core data-owner={owner} style={{ pointerEvents: 'none' }}><span>{owner ? s('敌方核心', 'Enemy core') : s('我方核心', 'Our core')}</span></div>
      const name = contest.sites[k - 2].def.name[locale]
      return <button type="button" key={k} className="sm-mark" data-owner={owner} aria-pressed={kind === chosen} aria-label={`${name}${s('，', ', ')}${whose(owner)}`} onClick={() => onChoose(kind === chosen ? null : kind)}><i><Glyph name={siteGlyph(kind)} size={16} /></i><span>{name}</span></button>
    })}</div>
  </>
}
