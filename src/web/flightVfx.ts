import { Vector3, type Camera, type Scene } from 'three'
import { A3GameTrailRibbon, A3GameVfxPreset as preset, createVfxDirector } from '../../.agents/skills/gamefactory-vfx/assets/runtime/vfx-kit.js'
import { FLIGHT_HZ } from '../shared/flightConstants'
import type { FlightEffect, FlightShot, FlightState } from '../shared/flight'

type Project = (out: Vector3, x: number, y: number, lift?: number) => Vector3

/** The transparent WebGL layer sits under projectiles, pickups and the cockpit indicators. */
export function createFlightVfx(scene: Scene, camera: Camera, project: Project) {
  const fx = createVfxDirector({ presets: {
    thruster: {
      ...preset.BOOST_FLAME, maxParticles: 48, lifetime: [.12, .23], size: [8, 15],
      colorStart: ['#b2ffec', '#4cffe5'], colorEnd: '#00a6c9', intensity: 1.15,
      speed: [140, 225], drag: 1.6, sizeOverLife: [1, .25], opacityOverLife: [.68, 0],
    },
    exhaust: {
      ...preset.BOOST_FLAME, maxParticles: 140, lifetime: [.14, .26], size: [16, 23],
      colorStart: ['#58eaff', '#409eff'], colorEnd: '#3235ed', intensity: 1.1,
      speed: [10, 29], sizeOverLife: [1, .55], opacityOverLife: [.48, 0],
    },
    spark: {
      ...preset.BULLET_IMPACT, maxParticles: 240, lifetime: [.15, .38], size: [2, 3.6],
      speed: [125, 230], stretchBySpeed: { factor: 4.8, maxStretch: 6 },
      appearance: 'circular', gravity: [0, -86, 0], drag: 2, renderOrder: 4,
    },
    fire: {
      ...preset.EXPLOSION, maxParticles: 144, lifetime: [.18, .38], size: [15, 32],
      colorStart: ['#ffc239', '#ff7023', '#ff3710'], colorEnd: '#bf1904',
      speed: [44, 120], emitterRadius: [0, 7], intensity: 1.4, opacityOverLife: [.72, 0], renderOrder: 2,
    },
    shock: {
      ...preset.SHOCK_RING, maxParticles: 24, lifetime: .27, size: 81,
      colorStart: '#ffb24d', colorEnd: '#ff5623', intensity: 1.25,
      sizeOverLife: [.12, 1.45], opacityOverLife: [.4, 0], renderOrder: 3,
    },
    smoke: {
      ...preset.SMOKE_PLUME, maxParticles: 80, lifetime: [.34, .65], size: [19, 31],
      emitterShape: 'sphere', emitterRadius: [3, 10], startPositionAsDirection: true,
      colorStart: '#ad6848', colorEnd: '#293153', speed: [14, 44],
      opacityOverLife: [.55, 0], gravity: [0, 48, 0], renderOrder: 1,
    },
  } })
  scene.add(fx.container)
  const point = new Vector3()
  const direction = new Vector3()
  const active = new Map<number, A3GameTrailRibbon>()
  const free: A3GameTrailRibbon[] = []
  let run: FlightState | undefined
  let lastTick = -1

  function release(id: number, trail: A3GameTrailRibbon) {
    active.delete(id)
    trail.object3D.visible = false
    free.push(trail)
  }

  function thrust(state: FlightState) {
    const { x, y, bank } = state.player
    const boosted = state.loadout.overdriveUntil > state.tick
    // Leave the wake below the hull, even when the pilot dives back through it.
    direction.set(-bank * .24, -1, 0)
    fx.play('thruster', { position: project(point, x - bank * 2, y + 15, -8),
      direction, spread: .12, count: boosted ? 4 : 3, scale: boosted ? 1.45 : 1 })
    for (const side of [-1, 1]) {
      fx.play('thruster', { position: project(point, x - bank * 2 + side * 10, y + 14, -8),
        direction, spread: .08, count: 1, scale: boosted ? .85 : .62 })
    }
  }

  function missile(shot: FlightShot, ticks: number) {
    const speed = Math.hypot(shot.vx, shot.vy) || 1
    const dx = shot.vx / speed, dy = shot.vy / speed
    const x = shot.x - dx * 5, y = shot.y - dy * 5
    let trail = active.get(shot.id)
    if (!trail) {
      trail = free.pop() ?? new A3GameTrailRibbon({
        segments: 10, width: 5, color: '#cffaff', endColor: '#3165ff', opacity: .86,
      })
      if (!trail.object3D.parent) scene.add(trail.object3D)
      active.set(shot.id, trail)
      trail.reset(project(point, x - shot.vx / FLIGHT_HZ, y - shot.vy / FLIGHT_HZ))
      trail.object3D.visible = true
    }
    trail.push(project(point, x, y), camera)
    direction.set(-dx, dy, 0)
    fx.play('exhaust', { position: point, direction, spread: .42, count: Math.min(4, 2 * ticks) })
  }

  function emit(event: FlightEffect) {
    const position = project(point, event.x, event.y)
    if (event.kind === 'impact') {
      direction.set(event.nx, -event.ny, 0)
      fx.play('spark', { position, direction, count: event.missile ? 12 : 5, spread: 1.1, scale: event.missile ? 1 : .72 })
      if (event.missile) {
        fx.play('fire', { position, count: 6, scale: .65 })
        fx.play('shock', { position, count: 1, scale: .65 })
      }
    } else if (event.kind === 'burst') {
      const scale = Math.min(1.85, event.radius / 18)
      fx.play('smoke', { position, count: 6, scale })
      fx.play('fire', { position, count: 13, scale })
      fx.play('shock', { position, count: 1, scale })
      fx.play('spark', { position, count: 16, scale, speed: [155, 318] })
    } else if (event.kind === 'hit') {
      fx.play('spark', { position, count: 10, colorStart: '#ff9669', speed: [95, 180] })
    } else if (event.kind === 'pulse') {
      fx.play('spark', { position, count: 34, colorStart: '#a1ffff', colorEnd: '#2f99df',
        speed: [290, 460], lifetime: [.2, .36] })
    } else if (event.kind === 'bomb') {
      // The existing full-screen wave remains the range cue.
      fx.play('spark', { position, count: 26, colorStart: '#fff5bd', speed: [170, 320] })
    }
  }

  return {
    paint(state: FlightState) {
      if (run !== state || state.tick < lastTick) {
        for (const system of fx.systems.values()) system.clear()
        for (const [id, trail] of active) release(id, trail)
        run = state
        lastTick = state.tick - 1
      }
      const ticks = state.tick - lastTick
      if (!ticks) return // Resize, pause and shop redraws must not advance time.
      lastTick = state.tick
      for (const [id, trail] of active) {
        if (ticks > 5 || !state.shots.some(shot => shot.id === id)) release(id, trail)
      }
      // Effects stay in creation order. Catch up to each new event without replaying old hits.
      let remaining = ticks
      for (const event of state.effects) {
        const age = Math.round(event.age * FLIGHT_HZ)
        if (age >= ticks) continue
        if (remaining > age + 1) fx.update((remaining - age - 1) / FLIGHT_HZ, camera)
        remaining = age + 1
        emit(event)
      }
      if (remaining > 1) fx.update((remaining - 1) / FLIGHT_HZ, camera)
      if (state.tick > 0 && state.player.hp > 0) thrust(state)
      for (const shot of state.shots) {
        if (shot.kind === 'missile') missile(shot, ticks)
      }
      fx.update(1 / FLIGHT_HZ, camera)
    },
    dispose() {
      for (const trail of active.values()) trail.dispose()
      for (const trail of free) trail.dispose()
      active.clear()
      free.length = 0
      fx.dispose()
    },
  }
}
