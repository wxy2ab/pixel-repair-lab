import type { Camera, Scene } from 'three'
import { A3GameVfxPreset as preset, createVfxDirector } from '../../.agents/skills/gamefactory-vfx/assets/runtime/vfx-kit.js'
import { SURVIVAL_EFFECT_TICKS, SURVIVAL_STEP_MS, type SurvivalShot, type SurvivalState } from '../shared/survival'
import type { Position } from '../shared/types'
import { survivalMuzzle } from './survivalSceneArt'

const step = SURVIVAL_STEP_MS / 1000
const muzzleColors = {
  pulse: '#5fffe4', turret: '#89ffad', scatter: '#ffb94e', mortar: '#ffad53', rail: '#b8a0ff', seeker: '#ff973e',
}

/** All weapons and waves share five batches. The canvas above them owns range and threat markers. */
export function createSurvivalVfx(scene: Scene, camera: Camera) {
  const fx = createVfxDirector({ presets: {
    muzzle: {
      ...preset.MUZZLE_FLASH, maxParticles: 54, lifetime: [.1, .17], speed: [36, 126], size: [13, 24],
      intensity: 1.5, depthTest: false, renderOrder: 3,
    },
    spark: {
      ...preset.BULLET_IMPACT, maxParticles: 240, lifetime: [.18, .34], speed: [100, 208], size: [2.2, 3.8],
      appearance: 'circular', stretchBySpeed: { factor: 4.2, maxStretch: 5 },
      gravity: [0, -210, 0], drag: 2, intensity: 1.7, depthTest: false, renderOrder: 4,
    },
    fire: {
      ...preset.EXPLOSION, maxParticles: 144, lifetime: [.2, .34], speed: [55, 122], size: [20, 34],
      emitterRadius: [2, 9], colorStart: ['#ffb92f', '#ff6518', '#ff390e'], colorEnd: '#ba2406',
      opacityOverLife: [.67, 0], intensity: 1.26, renderOrder: 1,
    },
    shock: {
      ...preset.SHOCK_RING, maxParticles: 20, size: 64, lifetime: .26, intensity: 1.25,
      sizeOverLife: [.18, 1.55], opacityOverLife: [.46, 0], renderOrder: 2,
    },
    pickup: {
      ...preset.PICKUP_SPARKLE, maxParticles: 84, lifetime: [.25, .45], speed: [54, 102], size: [3, 5],
      emitterRadius: [14, 24], appearance: 'circular', gravity: [0, 22, 0], intensity: 1.38, renderOrder: 5,
    },
  } })
  scene.add(fx.container)
  let run: SurvivalState | undefined
  let lastTick = -1

  function explode({ x, y }: Position, scale: number) {
    const position = [x, 11 * scale, y] as const
    fx.play('fire', { position, scale, count: 12 })
    fx.play('shock', { position, scale, count: 1, colorStart: '#ffd576', colorEnd: '#ff5925' })
    fx.play('spark', { position, scale, count: 13, speed: [164, 310] })
  }

  function shoot(shot: SurvivalShot, visible: (point: Position) => boolean) {
    const { kind, from, to } = shot
    if (kind === 'nova') {
      // Keep the rays parallel to the floor inside the expanding ground indicator.
      const speed = (shot.radius ?? 100) / .21
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6 + shot.id
        fx.play('spark', { position: [from.x, 9, from.y], count: 2, speed: [speed * .72, speed],
          direction: [Math.cos(angle), 0, Math.sin(angle)], spread: .08,
          colorStart: '#baffff', colorEnd: '#35acff', lifetime: [.14, .22] })
      }
    } else if (kind === 'coil' || kind === 'blade') {
      if (visible(to)) fx.play('muzzle', { position: [to.x, 11, to.y], count: 3,
        colorStart: kind === 'coil' ? '#c59aff' : '#62ffcb', colorEnd: '#61beff' })
    } else {
      if (visible(from)) {
        const { x, y, height, dx, dy } = survivalMuzzle(shot)
        const color = muzzleColors[kind]
        fx.play('muzzle', { position: [x, height, y], direction: [dx, 0, dy], spread: .22,
          count: kind === 'scatter' ? 2 : 5, colorStart: color, colorEnd: color })
      }
    }
  }

  function emit(state: SurvivalState, tick: number, visible: (point: Position) => boolean) {
    const { player } = state
    for (const shot of state.shots) {
      if (state.tick - Math.round(shot.age / step) !== tick) continue
      shoot(shot, visible)
      if (shot.kind === 'mortar' && visible(shot.to)) {
        const lethal = state.effects.some(e => e.tick === tick && e.kind === 'burst' && e.x === shot.to.x && e.y === shot.to.y)
        if (!lethal) explode(shot.to, 1.15)
      }
    }
    for (const hazard of state.threats) {
      if (hazard.fireTick === tick && hazard.phase === 'active' &&
          (hazard.kind === 'blast' || hazard.kind === 'artillery') && visible(hazard.to)) {
        explode(hazard.to, hazard.radius / 46)
      }
    }
    for (const effect of state.effects) {
      if (effect.tick !== tick || !visible(effect)) continue
      if (effect.kind === 'burst') {
        explode(effect, Math.min(1.75, effect.radius / 14))
      } else if (effect.kind === 'hit') {
        fx.play('spark', { position: [effect.x, effect.radius, effect.y], count: 8, colorStart: ['#afffff', '#fff4ad'] })
      } else if (effect.kind === 'hurt') {
        const position = [effect.x, 18, effect.y] as const
        const color = effect.blocked ? '#83caff' : '#ff6555'
        fx.play('shock', { position, count: 1, colorStart: color, colorEnd: color })
        fx.play('spark', { position, count: 14, colorStart: color, colorEnd: color })
      } else if (effect.kind === 'loot') {
        const position = [effect.x, 9, effect.y] as const
        if (effect.coins) fx.play('pickup', { position, count: 5, colorStart: '#ffdf60' })
        if (effect.parts) fx.play('pickup', { position, count: 5, colorStart: '#74ffcc', colorEnd: '#1fdde0' })
      }
    }
    if (state.lastSupply?.tick === tick) {
      const position = [player.x, 17, player.y] as const
      const color = state.lastSupply.quality === 'rare' ? '#dea2ff' : '#8dffcf'
      fx.play('pickup', { position, count: 18, scale: 1.36, colorStart: color, colorEnd: '#ffffff' })
      fx.play('shock', { position, count: 1, colorStart: color })
    }
  }

  return {
    paint(state: SurvivalState | undefined, reduced: boolean, visible: (point: Position) => boolean) {
      if (run !== state || (state && state.tick < lastTick) || (reduced && fx.container.visible)) {
        for (const system of fx.systems.values()) system.clear()
        run = state
        lastTick = state ? state.tick - 1 : -1
      }
      fx.container.visible = !reduced
      if (!state) return
      if (reduced) { lastTick = state.tick; return }
      // The patrol can advance multiple steps per draw. Repaints during menus consume no ticks.
      const start = Math.max(lastTick, state.tick - SURVIVAL_EFFECT_TICKS)
      if (start > lastTick) fx.update((start - lastTick) * step, camera)
      for (let tick = start + 1; tick <= state.tick; tick++) {
        emit(state, tick, visible)
        fx.update(step, camera)
      }
      lastTick = state.tick
    },
    dispose() { fx.dispose() },
  }
}
