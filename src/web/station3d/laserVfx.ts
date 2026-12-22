import type { Camera } from 'three'
import { A3GameVfxPreset as preset, createVfxDirector } from '../../../.agents/skills/gamefactory-vfx/assets/runtime/vfx-kit.js'
import { createLaserTimeline, laserPulse, type LaserBurst, type LaserPath } from '../laserFx'
import type { StationFrame } from './types'

export function createLaserVfx(camera: Camera, travelMs: number) {
  const timeline = createLaserTimeline(travelMs)
  const fx = createVfxDirector({ presets: {
    'laser-bloom': {
      ...preset.MUZZLE_FLASH, maxParticles: 128, speed: 0, sizeOverLife: 1, opacityOverLife: .32,
      colorStart: '#ff137b', intensity: 1, renderOrder: 1,
    },
    'laser-core': {
      ...preset.MUZZLE_FLASH, maxParticles: 48, speed: 0, sizeOverLife: 1, opacityOverLife: .94,
      colorStart: '#ffeafa', intensity: 1.5, renderOrder: 2,
    },
    'laser-ring': {
      ...preset.SHOCK_RING, maxParticles: 8, size: .61, lifetime: .32,
      sizeOverLife: [.56, 2.35], opacityOverLife: [.68, 0], intensity: 1, renderOrder: 1,
    },
    'laser-sparks': {
      ...preset.BULLET_IMPACT, maxParticles: 112, size: [.043, .091], speed: [1.1, 2.65], lifetime: [.29, .53],
      stretchBySpeed: { factor: 1.8, maxStretch: 3.7 }, gravity: [0, -4.6, 0], appearance: 'circular',
      intensity: 1.22, renderOrder: 2,
    },
  } })
  const bloom = fx.get('laser-bloom')!, core = fx.get('laser-core')!
  const sparks = fx.get('laser-sparks')!, ring = fx.get('laser-ring')!
  const fired = new WeakSet<LaserBurst>()
  let last: number | undefined

  // Keep the pickable hazard mesh underneath. Only the light around it
  // travels, following the same distance through both sides of the mirror.
  function illuminate({ points, length }: LaserPath, pulse: number) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i]
      const dx = Math.sign(b.x - a.x), dz = Math.sign(b.y - a.y)
      const steps = Math.ceil((b.distance - a.distance) * 9)
      for (let j = 0; j < steps; j++) {
        const d = (j + .5) * (b.distance - a.distance) / steps
        const x = a.x + dx * d, z = a.y + dz * d, tail = pulse - a.distance - d
        const light = Math.max(0, 1 - Math.abs(tail) / (tail < 0 ? .12 : .78))
        bloom.emit(1, { position: [x, .29, z], size: .41 + .28 * light })
        if (light) core.emit(1, { position: [x, .31, z], size: .11 + .24 * light })
      }
    }
    for (const { x, y, distance } of points) {
      const flare = Math.max(0, 1 - Math.abs(distance - pulse) * 2.3)
      const height = distance === 0 || distance === length ? .31 : .55
      const position = [x, height, y] as const
      bloom.emit(3, { position, size: .69 + .28 * flare })
      core.emit(2, { position, size: .24 + .23 * flare })
      // A few motes peel away from the glass as the pulse turns. Sampling
      // them by distance keeps the reflection still during a replay pause.
      const t = (pulse - distance) / 1.32
      if (distance > 0 && distance < length && t >= 0 && t < 1) {
        for (let i = 0; i < 5; i++) {
          const a = i * 2.4, r = (.24 + .07 * i) * t
          core.emit(1, { position: [x + Math.cos(a) * r, height + t * (.73 - .45 * t), y + Math.sin(a) * r],
            size: .16 * (1 - t) })
        }
      }
    }
  }

  function ignite({ x, y, kind, color }: LaserBurst) {
    const hit = kind === 'hit', off = kind === 'off'
    const height = kind === 'door' ? .72 : off ? .38 : .29
    fx.play('laser-ring', { position: [x, height, y], count: 1, colorStart: color, colorEnd: color })
    const rays = hit ? 16 : 10
    for (let i = 0; i < rays; i++) {
      const angle = (i + .5) * Math.PI * 2 / rays, u = Math.cos(angle), v = Math.sin(angle)
      const radius = off ? .5 : .37, direction = off ? -1 : 1
      fx.play('laser-sparks', {
        position: [x + radius * u, height, y + radius * v], count: 2,
        direction: [u * direction, hit ? .4 : 1.2, v * direction], spread: .35,
        colorStart: [color, '#fff5d2'], colorEnd: color, speed: hit ? [1.6, 3.5] : [.88, 2.1],
      })
    }
  }

  function clearParticles() {
    for (const system of fx.systems.values()) system.clear()
    last = undefined
  }
  function prepare(frame: StationFrame, now: number) {
    if (timeline.prepare(frame, now)) clearParticles()
  }
  function draw(now: number) {
    const { paths, seconds, bursts, moving } = timeline.sample(now)
    // Resample the beam directly so a paused frame never accumulates light
    // and cutting power cannot leave a pink trail in a now-safe cell.
    bloom.clear()
    core.clear()
    if (last !== undefined && (sparks.activeCount || ring.activeCount)) fx.update((now - last) / 1000, camera)
    for (const path of paths) illuminate(path, laserPulse(seconds, path))
    for (const burst of bursts) if (!fired.has(burst)) {
      fired.add(burst)
      ignite(burst)
    }
    fx.update(0, camera)
    last = now
    return moving || sparks.activeCount > 0 || ring.activeCount > 0
  }
  function clear() { timeline.clear(); clearParticles() }
  return { container: fx.container, prepare, draw, clear, dispose() { clear(); fx.dispose() } }
}
