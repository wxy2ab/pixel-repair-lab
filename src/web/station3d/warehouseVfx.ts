import type { Camera } from 'three'
import { A3GameVfxPreset as preset, createVfxDirector } from '../../../.agents/skills/gamefactory-vfx/assets/runtime/vfx-kit.js'
import type { Position } from '../../shared/types'
import { warehouseDocked, warehouseTransition, type WarehouseCue } from '../warehouseFx'
import type { StationFrame } from './types'

type Event = { cue: WarehouseCue; at: number; sample: number; origin?: Position }
const slides = 7

/** One world unit per tile, with grid Y along world Z. The station renderer
 * owns the clock, camera and redrawing, including the last frame of a burst. */
export function createWarehouseVfx(camera: Camera, travelMs: number) {
  const fx = createVfxDirector({ presets: {
    'cargo-glow': {
      ...preset.MUZZLE_FLASH, maxParticles: 92, size: [.28, .43], speed: 0, lifetime: [.16, .25],
      opacityOverLife: [.66, 0], intensity: 1.1, renderOrder: 1,
    },
    'cargo-sparks': {
      ...preset.BULLET_IMPACT, maxParticles: 144, size: [.03, .064], speed: [.75, 2.1], lifetime: [.2, .4],
      gravity: [0, -4.5, 0], stretchBySpeed: { factor: 2.4, maxStretch: 3.6 }, appearance: 'circular',
      intensity: 1.3, renderOrder: 2,
    },
    'cargo-skids': {
      ...preset.SCRAPE_SPARK, maxParticles: 64, emissionOverTime: 0, size: .062, lifetime: .21, speed: .31,
      stretchBySpeed: { factor: 5, maxStretch: 6 }, drag: 0, gravity: [0, 0, 0],
      appearance: 'circular', blending: 'normal', intensity: 1.32, renderOrder: 1,
    },
    'cargo-dust': {
      ...preset.FOOT_DUST, maxParticles: 64, size: [.12, .27], lifetime: [.18, .34], speed: [.42, .88],
      gravity: [0, .22, 0], emitterRadius: [0, .045], opacityOverLife: [.55, 0],
      appearance: 'gradient', intensity: 1, renderOrder: 1,
    },
    'cargo-glints': {
      ...preset.PICKUP_SPARKLE, maxParticles: 104, size: [.061, .117], lifetime: [.42, .72], speed: [1.1, 2.14],
      emitterRadius: [0, .047], gravity: [0, -1.5, 0], rotation: [.3, 1.2], rotationSpeed: [-4, 4],
      appearance: 'default', blending: 'normal', intensity: 1.25, renderOrder: 2,
    },
  } })
  let pending: Event[] = []
  let last: number | undefined
  function clear() {
    for (const system of fx.systems.values()) system.clear()
    last = undefined
    pending.length = 0
  }

  function prepare(before: StationFrame, next: StationFrame, now: number, crateAt?: (cell: Position) => Position | undefined) {
    const change = warehouseTransition(before, next)
    if (change.clear) clear()
    pending = pending.filter(({ cue }) => cue.kind !== 'park' || warehouseDocked(next, cue))
    for (const cue of change.cues) {
      if (cue.kind === 'push' && cue.from) {
        const { x, y } = cue.from
        pending = pending.filter(e => e.cue.kind !== 'push' || e.cue.x !== x || e.cue.y !== y)
      }
      const origin = cue.kind === 'push' && cue.from ? crateAt?.(cue.from) : undefined
      pending.push({ cue, origin, at: now + (cue.kind === 'park' && cue.from ? travelMs : 0), sample: 0 })
    }
    if (pending.length > 24) pending = pending.slice(-24)
  }

  function emit({ cue, origin }: Event, sample: number) {
    const { kind, x, y, color, from } = cue
    const dx = from ? x - from.x : 0, dz = from ? y - from.y : 0
    if (kind === 'push' && from) {
      // Match the crate's smoothstep, even when it started mid-slide.
      const t = sample / (slides - 1), s = t * t * (3 - 2 * t)
      const start = origin ?? from
      for (const side of [-.40, .40]) {
        const position = [start.x + (x - start.x) * s - .25 * dx + side * dz, .11,
          start.y + (y - start.y) * s - .25 * dz - side * dx] as const
        fx.play('cargo-skids', { position, count: 1, colorStart: color, colorEnd: color,
          direction: [-dx, 0, -dz], spread: .018 })
        fx.play('cargo-glow', { position, count: 1, colorStart: color, colorEnd: color })
        fx.play('cargo-sparks', { position, count: 2, colorStart: [color, '#fff2b9'], colorEnd: color,
          direction: [-dx + side * dz, .58, -dz - side * dx], spread: .48, speed: [.56, 1.44] })
      }
    } else if (kind === 'park' || kind === 'portal') {
      const park = kind === 'park'
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6, u = Math.cos(a), v = Math.sin(a)
        const r = park ? .5 : .35
        const position = [x + r * u, park ? .35 : .12, y + r * v] as const
        fx.play('cargo-glow', { position, count: 1, size: .71, lifetime: .41, colorStart: color, colorEnd: color })
        fx.play('cargo-glints', { position, count: 2, direction: park ? [u * .72, 1, v * .72] : [-v, 1.4, u],
          spread: .34, colorStart: [color, park ? '#ffe68a' : '#f6daff'], colorEnd: color })
      }
    } else if (kind === 'step') {
      fx.play('cargo-dust', { position: [x - .88 * dx, .08, y - .88 * dz], count: 6,
        direction: [-dx, .34, -dz], spread: 1, colorStart: color, colorEnd: '#647e88' })
    } else {
      const position = [x - dx * .55, .34, y - dz * .55] as const
      fx.play('cargo-glow', { position, count: 2, size: .72, colorStart: color, colorEnd: color })
      fx.play('cargo-sparks', { position, count: 19, direction: [-dx, .65, -dz], spread: 1.12,
        colorStart: [color, '#fff6c9'], colorEnd: color, speed: [.86, 2.8] })
    }
  }

  function draw(now: number) {
    if (!pending.length && last === undefined) return false
    if (last !== undefined && now > last) fx.update((now - last) / 1000, camera)
    let emitted = false
    pending = pending.filter(event => {
      const total = event.cue.kind === 'push' ? slides : 1
      while (event.sample < total) {
        const age = now - event.at - event.sample * travelMs / (slides - 1)
        if (age < 0) return true
        if (age < 130) {
          emit(event, event.sample)
          emitted = true
        }
        event.sample++
      }
      return false
    })
    if (emitted) fx.update(0, camera)
    for (const system of fx.systems.values()) if (system.activeCount) {
      last = now
      return true
    }
    last = undefined
    return pending.length > 0
  }
  return { container: fx.container, prepare, draw, clear, dispose() { clear(); fx.dispose() } }
}
