import { DataTexture, LinearFilter, OrthographicCamera, Scene, WebGLRenderer } from 'three'
import { A3GameVfxPreset as preset, createVfxDirector } from '../../.agents/skills/gamefactory-vfx/assets/runtime/vfx-kit.js'
import { vaultHz } from '../shared/pinRescue'
import { pinColors, type PinCue } from './pinRescueFx'

// Four tapering rays give a glint a different silhouette from the round water spray.
function glintTexture() {
  const size = 32, pixels = new Uint8Array(size * size * 4).fill(255)
  for (let i = 0; i < size * size; i++) {
    const x = Math.abs((i % size + .5) / size * 2 - 1)
    const y = Math.abs((Math.floor(i / size) + .5) / size * 2 - 1)
    pixels[4 * i + 3] = 255 * Math.max(0, 1 - Math.max(x, y) - x * y * 10)
  }
  const map = new DataTexture(pixels, size, size)
  map.magFilter = LinearFilter
  map.needsUpdate = true
  return map
}

export function createPinParticles() {
  const camera = new OrthographicCamera(0, 360, 0, -420, 1, 500)
  camera.position.z = 200
  camera.updateMatrixWorld()
  const map = glintTexture()
  const fx = createVfxDirector({ presets: {
    mist: {
      ...preset.SMOKE_PLUME, maxParticles: 36, size: [21, 38], lifetime: [.44, .72], speed: [45, 95],
      gravity: [0, 33, 0], emitterShape: 'box', emitterSize: [9, 2, 0], opacityOverLife: [.48, 0],
      colorStart: '#edffff', colorEnd: '#68cbeb', turbulence: null, emissionOverTime: 0,
    },
    light: {
      ...preset.MUZZLE_FLASH, maxParticles: 64, lifetime: [.14, .3], size: [15, 29], speed: [7, 18],
      opacityOverLife: [.68, 0], intensity: 1.2, renderOrder: 1,
    },
    sparks: {
      ...preset.BULLET_IMPACT, maxParticles: 144, size: [1.6, 3.5], speed: [68, 179], lifetime: [.24, .46],
      appearance: 'circular', gravity: [0, -330, 0], drag: .75, intensity: 1.45, renderOrder: 2,
      stretchBySpeed: { factor: 2.5, maxStretch: 3.7 },
    },
    spray: {
      ...preset.PICKUP_SPARKLE, maxParticles: 120, size: [2, 5], lifetime: [.18, .43], speed: [46, 142],
      emitterShape: 'box', emitterSize: [9, 2, 0], gravity: [0, -269, 0], appearance: 'circular',
      intensity: 1.45, renderOrder: 2,
    },
    glints: {
      ...preset.PICKUP_SPARKLE, maxParticles: 72, size: [14, 25], lifetime: [.44, .72], speed: [102, 217],
      emitterShape: 'box', emitterSize: [9, 3, 0], gravity: [0, -190, 0], rotationSpeed: [-2, 2],
      colorStart: ['#fffdd3', '#ffdb51'], colorEnd: '#ff9c16', appearance: 'default', map,
      intensity: 1.8, renderOrder: 3,
    },
  } })

  function emit({ kind, material, x, y }: PinCue) {
    // The orthographic view maps board pixels directly to world units, with Y reversed.
    const position = [x, -y, 0] as const, up = [0, 1, 0] as const
    const water = material === 'water', gold = material === 'gold'
    const tint = pinColors[material]
    const bright = water ? '#aaffff' : gold ? '#fff6af' : '#ffad2e'
    if (kind === 'flow') {
      fx.play('light', { position, count: 1, size: 31, colorStart: tint, colorEnd: tint })
      fx.play(gold ? 'glints' : 'spray', { position, count: gold ? 1 : 3, colorStart: bright, colorEnd: tint,
        direction: up, spread: 1.6, speed: [30, 86], size: gold ? [7, 13] : [1.5, 3.6], lifetime: [.14, .34] })
    } else if (kind === 'ember') {
      fx.play('spray', { position, count: 3, colorStart: '#ffdc47', colorEnd: '#ff3309',
        direction: up, spread: .51, speed: [82, 138], size: [1.4, 3.2], lifetime: [.29, .58] })
    } else if (kind === 'pull') {
      for (const side of [-1, 1]) {
        const lip = [x + side * 27, -y, 0] as const
        fx.play('light', { position: lip, count: 2, colorStart: bright, colorEnd: tint })
        fx.play('sparks', { position: lip, count: 8, direction: [side, .48, 0], spread: .84,
          colorStart: ['#fff3b2', bright], colorEnd: tint, speed: [47, 135] })
      }
    } else if (kind === 'splash') {
      fx.play(water ? 'spray' : gold ? 'glints' : 'sparks', { position, count: gold ? 7 : 19,
        direction: up, spread: 1.64, colorStart: bright, colorEnd: tint })
    } else if (kind === 'quench') {
      fx.play('mist', { position, count: 6, direction: up, spread: .62 })
      fx.play('sparks', { position, count: 11, direction: up, spread: 1.24, colorEnd: '#fe3f0f' })
    } else if (kind === 'melt') {
      fx.play('mist', { position, count: 15, direction: up, spread: .5, colorStart: '#ff7f34', colorEnd: '#3b1425' })
      fx.play('sparks', { position, count: 40, direction: up, spread: 1.35, speed: [95, 219], colorEnd: '#ff1706' })
    } else if (kind === 'ready') {
      fx.play('glints', { position, count: 13, direction: up, spread: 1.5, colorStart: '#96ffcd', colorEnd: '#31f7ba' })
    } else {
      fx.play('glints', { position, count: kind === 'win' ? 25 : 5, direction: up, spread: 1.15 })
      if (kind === 'win') fx.play('sparks', { position, count: 27, direction: up, spread: 1.1,
        colorStart: '#fff7bf', colorEnd: '#ffb516', speed: [126, 252] })
    }
  }

  function advance() {
    for (const system of fx.systems.values()) if (system.activeCount) {
      fx.update(1 / vaultHz, camera)
      return true
    }
    return false
  }
  function clear() { for (const system of fx.systems.values()) system.clear() }
  return { camera, container: fx.container, emit, advance, clear, dispose() { fx.dispose(); map.dispose() } }
}

export function createPinRescueVfx(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { alpha: true, depth: false })
  if (!context) return
  const renderer = new WebGLRenderer({ canvas, context, alpha: true })
  const scene = new Scene(), particles = createPinParticles()
  scene.add(particles.container)
  return {
    emit: particles.emit,
    advance: particles.advance,
    paint() { renderer.render(scene, particles.camera) },
    clear() { particles.clear(); renderer.clear() },
    dispose() { particles.dispose(); renderer.dispose() },
  }
}
