import type { Camera } from 'three'
import { A3GameVfxPreset as preset, createVfxDirector } from '../../.agents/skills/gamefactory-vfx/assets/runtime/vfx-kit.js'
import type { TowerDefenseConfig, TowerKind } from '../shared/towerDefense'
import { towerInterceptions, towerPadBursts, type TowerFrame } from './towerDefenseArt'
import { towerLamps, towerShotPoint, type Volley } from './towerDefenseVolley'

type Cue = { at: number; emit: () => void }

// Saturated edges keep the lamps' pale cores distinct even as additive shots overlap.
const glow: Record<TowerKind, string> = {
  pulse: '#ff960d', frost: '#16bcff', burst: '#ff4613', arc: '#8344ff', prism: '#74ee30',
  barracks: '#26ffbd', flak: '#38dfff', cannon: '#ff6510', rune: '#ff38ba',
}

/** One cell is one world unit. The map's Y axis runs along world Z. */
export function createTowerDefenseVfx(config: TowerDefenseConfig, camera: Camera) {
  const fx = createVfxDirector({ presets: {
    'tower-flash': {
      ...preset.MUZZLE_FLASH, maxParticles: 64, size: [.22, .41], speed: [.6, 1.5], lifetime: [.1, .18],
      intensity: 1.45, renderOrder: 2,
    },
    'tower-trace': {
      ...preset.BOOST_FLAME, maxParticles: 192, size: [.037, .084], speed: [.24, .72], lifetime: [.13, .25],
      colorEnd: '#7264cf', emitterShape: 'sphere', emitterRadius: [.02, .09], appearance: 'circular',
      opacityOverLife: [.88, 0], sizeOverLife: [1, .12], intensity: 1.1, renderOrder: 2,
    },
    'tower-light': {
      ...preset.MUZZLE_FLASH, maxParticles: 256, speed: 0, lifetime: [.12, .2], size: [.37, .46],
      opacityOverLife: [.54, 0], sizeOverLife: [1, .64], intensity: 1, renderOrder: 1,
    },
    'tower-sparks': {
      ...preset.BULLET_IMPACT, maxParticles: 192, size: [.033, .072], speed: [2.1, 4.7], lifetime: [.19, .39],
      stretchBySpeed: { factor: 3.2, maxStretch: 4 }, gravity: [0, -5.5, 0], appearance: 'circular',
      intensity: 1.35, renderOrder: 3,
    },
    'tower-shards': {
      ...preset.PICKUP_SPARKLE, maxParticles: 100, lifetime: [.25, .44], size: [.049, .093], speed: [.86, 1.9],
      emitterRadius: [.11, .27], appearance: 'default', rotation: [0, Math.PI], rotationSpeed: [-5, 5],
      gravity: [0, -2.8, 0], intensity: 1.2, renderOrder: 3,
    },
    'tower-blast': {
      ...preset.EXPLOSION, maxParticles: 88, lifetime: [.2, .38], size: [.42, .71], speed: [1.12, 1.95],
      emitterRadius: [.04, .17], colorStart: ['#ffbb45', '#ff6520', '#ff4518'], colorEnd: '#9a1f06',
      opacityOverLife: [.65, 0], appearance: 'gradient', intensity: 1.4, renderOrder: 1,
    },
  } })
  const cues: Cue[] = []
  let turn = -1, last = -1, next = 0

  function schedule({ previous, state }: TowerFrame, volley: Volley) {
    const stopped = towerInterceptions(config, previous, state, volley)
    const dense = volley.length > 6
    for (const { at, height, effect } of towerPadBursts(config, previous, state)) {
      const color = effect === 'lock' ? '#72ffdc' : effect === 'spark' ? '#fff572' : '#ffc36d'
      cues.push({ at: 0, emit: () => fx.play('tower-shards', {
        position: [at.x, height, at.y], count: 15, colorStart: color, colorEnd: '#fff5dd',
        direction: [0, 1, 0], spread: .68, speed: [1.2, 2.3],
      }) })
    }
    let lastPad = ''
    for (const hit of volley) {
      const { shot, launch, impact, splash } = hit
      const { kind } = shot
      const tint = towerLamps[kind]
      const source = towerShotPoint(config, hit, 0), target = towerShotPoint(config, hit, 1)
      const dx = target.x - source.x, dz = target.y - source.y
      const heavy = kind === 'burst' || kind === 'cannon'
      const air = kind === 'flak'
      const muzzle = !shot.from && kind !== 'barracks' && shot.pad !== lastPad
      lastPad = shot.pad
      if (muzzle) {
        cues.push({ at: launch, emit: () => {
          const angle = Math.atan2(dx, dz)
          for (const offset of air ? [-.13, .13] : [0]) {
            fx.play('tower-flash', {
              position: [source.x + offset * Math.cos(angle), source.height, source.y - offset * Math.sin(angle)],
              colorStart: tint, colorEnd: tint, direction: [dx, splash ? 1.4 : target.height - source.height, dz],
              spread: .42, count: heavy ? 6 : 3, scale: heavy ? 1.12 : .8,
            })
          }
        } })
      }
      // Splash contacts and a guard's close-range strike never launch another projectile.
      if ((!shot.from || kind === 'arc') && kind !== 'barracks') {
        const samples = Math.min(dense ? 24 : 36, Math.ceil(Math.hypot(dx, dz) * 10))
        for (let i = 1; i < samples; i++) {
          const progress = i / samples
          cues.push({ at: launch + progress * (impact - launch), emit: () => {
            const p = towerShotPoint(config, hit, progress)
            const position = [p.x, p.height, p.y] as const
            fx.play('tower-light', { position, count: 1, colorStart: glow[kind], colorEnd: glow[kind], scale: heavy ? 1.36 : 1 })
            if (!dense || i % 2) fx.play('tower-trace', { position, count: 1, colorStart: tint,
              colorEnd: glow[kind], scale: heavy ? 1.35 : 1 })
          } })
        }
      }
      cues.push({ at: impact, emit: () => {
        const position = [target.x, target.height, target.y] as const
        const kill = stopped.has(hit), blast = splash > 0 && !shot.from
        fx.play('tower-light', { position, count: 2, size: blast ? 1.48 : .88, colorStart: glow[kind], colorEnd: glow[kind] })
        if (kind === 'rune' || kind === 'frost') {
          fx.play('tower-shards', { position, colorStart: tint, colorEnd: kind === 'frost' ? '#32acff' : '#e35cfc',
            count: dense ? 6 : 12, direction: [0, 1, 0], spread: 1.8 })
        } else {
          fx.play('tower-sparks', { position, count: dense ? 6 : heavy || air ? 16 : 10, colorStart: tint,
            colorEnd: glow[kind], direction: [-dx, .62, -dz], spread: blast || air ? 2.2 : 1.24 })
        }
        if (blast || kill || (heavy && !shot.from)) {
          fx.play('tower-blast', { position, count: dense ? 6 : 10, scale: blast ? 1.28 : kill ? 1 : .66 })
        }
        if (kill) fx.play('tower-sparks', { position, count: dense ? 7 : 14, direction: [0, 1, 0],
          spread: 2.2, colorStart: ['#fff592', '#ff922f'], colorEnd: '#ff5118', speed: [2, 4.3] })
      } })
    }
    cues.sort((a, b) => a.at - b.at)
  }

  function paint(frame: TowerFrame, volley: Volley) {
    const { effects, state, previous } = frame
    if (!effects || state.turn !== previous.turn + 1 || previous.status !== 'playing') {
      if (turn !== -1) {
        for (const system of fx.systems.values()) system.clear()
        cues.length = 0
        turn = last = -1
      }
      return false
    }
    const { now, start, duration } = effects
    if (turn !== state.turn) {
      // An early manual step cancels unplayed hits. Already visible fragments keep drifting.
      if (turn !== -1 && state.turn !== turn + 1) for (const system of fx.systems.values()) system.clear()
      cues.length = next = 0
      schedule(frame, volley)
      turn = state.turn
    }
    if (last >= 0 && now > last) fx.update((now - last) / 1000, camera)
    last = now
    const first = next
    while (next < cues.length && cues[next].at <= frame.amount) {
      const cue = cues[next++]
      // Loading a 3D view halfway through a turn must not replay old shots.
      if (now - start - cue.at * duration < 120) cue.emit()
    }
    if (next !== first) fx.update(0, camera)
    for (const system of fx.systems.values()) if (system.activeCount) return true
    return false
  }
  return { container: fx.container, paint, dispose: () => fx.dispose() }
}
