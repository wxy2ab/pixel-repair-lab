import type { Camera } from 'three'
import { A3GameVfxPreset as preset, createVfxDirector } from '../../../.agents/skills/gamefactory-vfx/assets/runtime/vfx-kit.js'
import { createFerryTimeline, type FerryBurst, type FerryPulse, type FerrySample } from '../ferryFx'
import type { StationFrame } from './types'

export function createFerryVfx(camera: Camera, travelMs: number) {
  const timeline = createFerryTimeline(travelMs)
  const fx = createVfxDirector({ presets: {
    'ferry-light': {
      ...preset.MUZZLE_FLASH, maxParticles: 64, speed: 0, sizeOverLife: 1, opacityOverLife: .63,
      intensity: 1.1, renderOrder: 1,
    },
    'ferry-foam': {
      ...preset.LIGHT_ARROW_CORE, maxParticles: 96, emissionOverTime: 0, emitterRadius: 0, speed: 0,
      appearance: 'circular', sizeOverLife: 1, opacityOverLife: .85, intensity: 1.1, renderOrder: 2,
    },
    'ferry-sparks': {
      ...preset.BULLET_IMPACT, maxParticles: 96, size: [.044, .083], lifetime: [.24, .48],
      gravity: [0, -5.2, 0], stretchBySpeed: { factor: 1.6, maxStretch: 3.5 }, appearance: 'circular',
      intensity: 1.25, renderOrder: 2,
    },
    'ferry-ring': {
      ...preset.SHOCK_RING, maxParticles: 8, lifetime: .34, sizeOverLife: [.7, 2.4],
      opacityOverLife: [.61, 0], intensity: 1, renderOrder: 1,
    },
  } })
  const light = fx.get('ferry-light')!, foam = fx.get('ferry-foam')!
  const sparks = fx.get('ferry-sparks')!, ring = fx.get('ferry-ring')!
  const emitted = new WeakSet<FerryBurst>()
  let last: number | undefined
  let ready = false

  function landing({ dock: { x, y }, seconds, boarded, departed }: FerrySample) {
    if (departed) return
    const tint = boarded ? '#70ffc5' : '#41eaff'
    // Two broken crests ripple from the waterline. Leave the bow and the
    // front planks unobstructed, including when Sprout stands on the dock.
    for (const side of [-1, 1]) {
      const t = (seconds * .73 + (side > 0 ? .5 : 0)) % 1
      if (t === 0) continue
      for (let i = -4; i <= 4; i++) {
        const a = i * .25, r = .4 + .25 * t
        const position = [x + side * r * Math.cos(a), .115, y + r * .78 * Math.sin(a)] as const
        foam.emit(1, { position, size: .083 * Math.sin(Math.PI * t) * (1 - Math.abs(i) * .1), colorStart: tint })
        if (i % 2 === 0) light.emit(1, { position, size: .31 * Math.sin(Math.PI * t), colorStart: tint })
      }
    }
    if (!boarded) for (let i = 0; i < 3; i++) {
      const t = (seconds * .84 + i / 3) % 1
      if (t === 0) continue
      // Steam above the little orange stack on makeFerryDock.
      light.emit(1, { position: [x - .19 - .24 * t * t, .5 + t * .59, y - .046],
        size: .29 * Math.sin(Math.PI * t), colorStart: '#caf4ff' })
    }
  }

  function fire({ from, to, progress }: FerryPulse) {
    const dx = to.x - from.x, dz = to.y - from.y, length = Math.hypot(dx, dz)
    const muzzle = [from.x, .35, from.y] as const
    light.emit(2, { position: muzzle, size: .42 + .72 * Math.max(0, 1 - progress * 4), colorStart: '#ff8a19' })
    // Keep all dangerous cells lit. The hot core and its tail never extend
    // past the last cell or linger on the bridge after the firing turn.
    for (let i = 0; i < length * 6; i++) {
      const d = i / (length * 6)
      light.emit(1, { position: [from.x + d * dx, .37, from.y + d * dz], size: .29, colorStart: '#ff791a' })
    }
    const fade = Math.min(1, (1 - progress) * 4)
    for (let i = 0; i <= 12; i++) {
      const d = progress - .086 * i / length
      if (d < 0 || (i > 0 && !fade)) break
      const position = [from.x + d * dx, .39, from.y + d * dz] as const
      const intensity = (1 - i / 13) * (i === 0 ? .56 + .44 * fade : fade)
      light.emit(1, { position, size: .73 * intensity, colorStart: '#ff8617' })
      foam.emit(1, { position, size: .17 * intensity, colorStart: '#fff6cd' })
    }
  }

  function burst({ x, y, kind, color, from }: FerryBurst) {
    const hit = kind === 'hit' || kind === 'blocked', board = kind === 'board'
    if (kind === 'step' && from) {
      fx.play('ferry-sparks', { count: 5, position: [from.x, .1, from.y], colorStart: color, colorEnd: '#3686ab',
        direction: [from.x - x, .7, from.y - y], spread: .85, speed: [.46, 1.06], size: .045, lifetime: .26 })
      return
    }
    fx.play('ferry-ring', { count: 1, position: [x, hit ? .4 : .2, y], colorStart: color, colorEnd: color,
      size: hit ? .82 : .6 })
    if (kind === 'wait') return
    const rays = board || hit ? 16 : 8
    for (let i = 0; i < rays; i++) {
      const a = Math.PI * 2 * i / rays, u = Math.cos(a), v = Math.sin(a)
      fx.play('ferry-sparks', {
        count: 2, position: [x + .33 * u, .32, y + .33 * v], direction: [u, hit ? .68 : 1.55, v],
        speed: hit ? [1.6, 3.6] : [.98, 2.35], spread: .42, colorStart: [color, board ? '#ffe673' : '#fff6cc'],
        colorEnd: color, lifetime: board ? [.37, .63] : [.23, .41],
      })
    }
  }

  function clearParticles() {
    for (const system of fx.systems.values()) system.clear()
    last = undefined
  }
  function clear() { ready = false; timeline.clear(); clearParticles() }
  function prepare(frame: StationFrame, now: number) {
    if (!frame.ferry) return clear()
    if (timeline.prepare(frame.ferry, now)) clearParticles()
    ready = true
  }
  function draw(now: number) {
    if (!ready) return false
    const sample = timeline.sample(now)
    light.clear()
    foam.clear()
    if (last !== undefined && (sparks.activeCount || ring.activeCount)) fx.update((now - last) / 1000, camera)
    landing(sample)
    for (const pulse of sample.pulses) fire(pulse)
    for (const event of sample.bursts) if (!emitted.has(event)) {
      emitted.add(event)
      burst(event)
    }
    fx.update(0, camera)
    last = now
    return sample.moving || sparks.activeCount > 0 || ring.activeCount > 0
  }
  return { container: fx.container, prepare, draw, clear, dispose() { clear(); fx.dispose() } }
}
