import { Vector3, type Camera } from 'three'
import { A3GameVfxPreset as preset, createVfxDirector } from '../../../.agents/skills/gamefactory-vfx/assets/runtime/vfx-kit.js'
import type { ArenaEvent } from '../../shared/advanced'
import { gridOffsets } from '../../shared/gridDevices'
import { arenaPulseTravel, type ArenaTurnMotion } from '../arenaTurnMotion'

export type ArenaPulsePath = {
  event: ArenaEvent
  start: Vector3
  end: Vector3
  flight: number
  tint: number
}

const shield = '#69cbff'
const amber = '#ffae42'

/** One cell is one world unit. The pulse meshes still show the exact ray and the robot's hand. */
export function createArenaVfx(camera: Camera) {
  const fx = createVfxDirector({ presets: {
    'arena-flash': {
      ...preset.MUZZLE_FLASH, maxParticles: 48, size: [.19, .38], speed: [.7, 2.2],
      lifetime: [.13, .25], intensity: 1.3, renderOrder: 2,
    },
    'arena-trace': {
      ...preset.BOOST_FLAME, maxParticles: 144, size: [.046, .10], speed: [.4, 1.1],
      emitterShape: 'sphere', emitterRadius: [.04, .11],
      lifetime: [.18, .4], appearance: 'circular', sizeOverLife: [1, .12],
      opacityOverLife: [.91, 0], intensity: 1.25, drag: 1.3, renderOrder: 2,
    },
    'arena-sparks': {
      ...preset.BULLET_IMPACT, maxParticles: 172, size: [.039, .075], speed: [1.45, 3.3],
      lifetime: [.27, .59], gravity: [0, -4.1, 0], stretchBySpeed: { factor: 3.2, maxStretch: 4 },
      appearance: 'circular', intensity: 1.55, renderOrder: 3,
    },
    'arena-burst': {
      ...preset.EXPLOSION, maxParticles: 80, speed: [.86, 1.96], emitterRadius: [.03, .18],
      lifetime: [.25, .54], size: [.36, .68], colorStart: ['#ffb83e', '#ff690c', '#ff4415'],
      colorEnd: '#b12306', opacityOverLife: [.63, 0], depthTest: false, intensity: 1.3, renderOrder: 1,
    },
    'arena-motes': {
      ...preset.PICKUP_SPARKLE, maxParticles: 104, lifetime: [.26, .46], speed: [1.12, 2.2],
      size: [.062, .12], emitterRadius: [.32, .53], appearance: 'circular', intensity: 1.2, renderOrder: 2,
    },
  } })
  let previous = -1
  const sample = new Vector3()

  function clear() {
    previous = -1
    for (const system of fx.systems.values()) system.clear()
  }

  function action(turn: ArenaTurnMotion, event: ArenaEvent) {
    const actor = turn.to.find(robot => robot.id === event.actorId)
    if (!actor) return
    if (event.action === 'pick' && event.itemId && !event.blocked) {
      const color = event.buff === 'shield' ? shield : event.buff === 'power' ? amber : '#72ffba'
      fx.play('arena-motes', { position: [actor.x, .25, actor.y], count: 16, colorStart: color, colorEnd: '#ffffff' })
      for (const gate of event.opened ?? []) {
        fx.play('arena-motes', { position: [gate.x, .08, gate.y], count: 10, colorStart: '#76ffe1' })
      }
    } else if (event.action === 'guard') {
      fx.play('arena-motes', { position: [actor.x, .16, actor.y], count: 18, colorStart: shield, colorEnd: '#69faff' })
    } else if (event.action === 'move' && event.direction && !event.blocked) {
      const d = gridOffsets[event.direction]
      fx.play('arena-trace', { position: [actor.x - d.x * .42, .07, actor.y - d.y * .42], count: 6,
        direction: [-d.x, .45, -d.y], spread: .83, speed: [.4, 1.1], lifetime: [.15, .29],
        colorStart: actor.id === 'player' ? '#72fdd0' : '#ff9da9', colorEnd: '#635972' })
    }
  }

  function pulse({ event, start, end, flight, tint }: ArenaPulsePath, turn: ArenaTurnMotion, since: number, now: number) {
    if (!event.direction) return
    const d = gridOffsets[event.direction]
    const age = now - turn.fireAtMs, before = since - turn.fireAtMs
    if (before < 0 && age >= 0) {
      fx.play('arena-flash', { position: start, direction: [d.x, 0, d.y], spread: .3,
        count: 6, colorStart: tint, colorEnd: tint, scale: event.path?.length ? 1 : .48 })
      if (event.path?.length) fx.play('arena-sparks', { position: start, direction: [d.x, 0, d.y],
        spread: .54, count: 7, colorStart: tint, colorEnd: tint, lifetime: [.18, .36], scale: .78 })
    }
    // Sample the same eased flight as the head. Spacing stays consistent across frame rates.
    if (event.path?.length && age > 0 && before < flight) {
      const interval = 42 / turn.attackSpeed
      const first = Math.max(1, Math.floor(before / interval) + 1)
      for (let n = first; n * interval < flight && n * interval <= age; n++) {
        sample.lerpVectors(start, end, arenaPulseTravel(n * interval / flight))
        fx.play('arena-trace', { position: sample, count: 2, direction: [-d.x, 0, -d.y],
          spread: 1.36, colorStart: tint, colorEnd: tint })
      }
    }
    if (before >= flight || age < flight) return
    const normal = [-d.x, .38, -d.y] as const
    if (event.absorbed) {
      fx.play('arena-sparks', { position: end, count: 14, direction: normal, spread: .88,
        colorStart: shield, colorEnd: '#426bff', speed: [.88, 1.92] })
    }
    if (event.damage) {
      fx.play('arena-sparks', { position: end, count: 15, direction: normal, spread: 1.48,
        colorStart: ['#fff4ae', amber], colorEnd: '#ff5d13', scale: event.damage > 1 ? 1.16 : 1 })
    } else if (!event.path?.length) {
      fx.play('arena-sparks', { position: end, count: 5, direction: normal, colorStart: tint, scale: .45 })
    }
  }

  return {
    container: fx.container,
    clear,
    draw(turn: ArenaTurnMotion, elapsed: number, shots: readonly ArenaPulsePath[], shutdowns: ReadonlyMap<string, number>, reduced: boolean) {
      if (elapsed < previous || (reduced && fx.container.visible)) clear()
      fx.container.visible = !reduced
      if (reduced || elapsed === previous) { previous = elapsed; return }
      // A board mounted mid-replay must not re-fire spent shots. Rebased clocks can hold the same time.
      const since = Math.max(previous, elapsed - 125)
      const rate = turn.fireAtMs ? turn.attackSpeed : 1
      const delta = (elapsed - Math.max(0, previous)) * rate / 1000
      previous = elapsed
      // On a slow frame, age the old particles first so a 2× muzzle flash still gets a frame.
      const fresh = Math.min(delta, .04)
      if (delta > fresh) fx.update(delta - fresh, camera)
      for (const event of turn.events) {
        const at = event.action === 'move' ? turn.moveMs * .5 : 0
        if (since < at && at <= elapsed && event.action !== 'shoot') action(turn, event)
      }
      for (const shot of shots) pulse(shot, turn, since, elapsed)
      // A target struck from several sides shuts down only once, at the last damaging contact.
      for (const [id, at] of shutdowns) {
        const burstAt = at + turn.shutdownMs * .32
        if (since >= burstAt || elapsed < burstAt) continue
        const actor = turn.to.find(robot => robot.id === id)
        if (!actor) continue
        const position = [actor.x, .48, actor.y] as const
        fx.play('arena-burst', { position, count: 12 })
        fx.play('arena-sparks', { position, count: 19, speed: [1.4, 3.35], direction: [0, .64, 0], spread: 1.2 })
      }
      fx.update(fresh, camera)
    },
    dispose() { fx.dispose() },
  }
}
