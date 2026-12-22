import { Vector3, type Camera } from 'three'
import { A3GameTrailRibbon, A3GameVfxPreset as preset, createVfxDirector } from '../../.agents/skills/gamefactory-vfx/assets/runtime/vfx-kit.js'
import { RUNNER_GEOMETRY, RUNNER_TICK_MS, type RunnerFrame, type RunnerState } from '../shared/runner'
import type { RunnerTrack } from '../shared/types'
import { laneX } from './runner3dTrack'

const mint = '#66ffdf', blue = '#299bff', gold = '#ffbf48'

/** World-space effects for the live runner only. Forward on either course is -Z. */
export function createRunnerVfx(track: RunnerTrack, camera: Camera) {
  const vertical = track.orientation === 'vertical'
  const fx = createVfxDirector({ presets: {
    'runner-wake': {
      ...preset.BOOST_FLAME, maxParticles: 48, size: [1.1, 2.4], lifetime: [.14, .3], speed: [14, 32],
      colorStart: [mint, '#93f8ff'], colorEnd: blue, appearance: 'circular', intensity: 1.1,
      emitterShape: 'sphere', emitterRadius: [1, 3], opacityOverLife: [.84, 0],
    },
    'runner-dust': {
      ...preset.FOOT_DUST, maxParticles: 40, size: [6, 12], speed: [18, 44], lifetime: [.19, .36],
      colorStart: ['#d5fff1', '#b6e6ff'], colorEnd: '#9cbed0', appearance: 'gradient', opacityOverLife: [.58, 0],
    },
    'runner-sparks': {
      ...preset.SCRAPE_SPARK, maxParticles: 96, size: [1.3, 2.5], speed: [45, 103], lifetime: [.19, .42],
      colorStart: ['#ffd948', '#ff641b'], colorEnd: '#ff3205', sizeOverLife: [1, .45],
      gravity: [0, -165, 0], stretchBySpeed: { factor: 3.4, maxStretch: 4.4 },
      appearance: 'circular', intensity: 1.4, renderOrder: 2,
    },
    'runner-glints': {
      ...preset.PICKUP_SPARKLE, maxParticles: 96, size: [2, 4.2], speed: [47, 94], lifetime: [.3, .5],
      emitterRadius: [5, 10], gravity: [0, -100, 0], rotationSpeed: [-7, 7], intensity: 1.6, renderOrder: 2,
      appearance: 'default', blending: 'normal', sizeOverLife: [1, .48], opacityOverLife: [1, .1], colorEnd: '#ff9612',
    },
  } })
  const trails = [-1, 1].map(side => {
    const ribbon = new A3GameTrailRibbon({ name: 'runner-trail', segments: 10, width: side < 0 ? 2.8 : 1.6 })
    ribbon.object3D.visible = false
    ribbon.material.toneMapped = false
    fx.container.add(ribbon.object3D)
    return { side, ribbon }
  })
  const point = new Vector3()
  let history: readonly RunnerFrame[] | undefined
  let previous = 0, lastTrail = -Infinity

  function sole(state: RunnerState, side: number, slide: boolean) {
    const height = slide ? 2.1 : 5
    return point.set(laneX(state.lanePosition) + side * 5, state.y + height + (vertical ? 0 : side * height * .55), 5 - state.x)
  }

  function motion({ before, after, executed }: RunnerFrame) {
    const x = laneX(after.lanePosition), z = -after.x
    const slide = before.slideTicks > 0 || after.slideTicks > 0
    const shift = before.lanePosition !== after.lanePosition
    const landing = before.jumpTick > 0 && !after.jumpTick
    const side = after.tick % 2 ? -1 : 1
    if (executed === 'jump' || landing || executed === 'slide') {
      const at = landing ? after : before
      fx.play('runner-dust', { position: [0, 2, -at.x], count: 12, direction: [0, .32, 1], spread: 1.3 })
      fx.play('runner-sparks', { position: [0, 2, -at.x], count: 11, direction: [0, .48, 1],
        spread: .75, colorStart: slide ? gold : mint, colorEnd: slide ? '#ff6714' : blue })
    }
    if (slide || shift || after.jumpTick || landing) {
      for (const { side, ribbon } of trails) {
        if (lastTrail !== before.tick || executed !== 'run') {
          ribbon.color.set(slide ? gold : mint)
          ribbon.endColor.set(slide ? '#ff6010' : blue)
          ribbon.reset(sole(before, side, slide))
        }
        ribbon.push(sole(after, side, slide), camera)
      }
      lastTrail = after.tick
      if (slide) {
        fx.play('runner-sparks', { position: [side * 4, 1.8, z + 5], count: 4, direction: [0, .32, 1], spread: .4 })
      } else {
        fx.play('runner-wake', { position: sole(after, side, false), count: 4,
          direction: [laneX(before.lanePosition) - x, .4, 6], spread: .75 })
      }
    } else if (Math.floor(before.x / 12) !== Math.floor(after.x / 12)) {
      const foot = Math.floor(after.x / 12) % 2 ? -5 : 5
      fx.play('runner-wake', { position: [x + foot, 3, z + 6], count: 3, direction: [0, .4, 1], spread: .55 })
      fx.play('runner-dust', { position: [x + foot, 1, z + 4], count: 2, direction: [0, .55, 1], spread: .55 })
    }
  }

  function emit(frame: RunnerFrame) {
    const { after, collision, collected } = frame
    const x = laneX(after.lanePosition), z = -after.x
    if (!collision) motion(frame)
    else if (collision === 'gap') {
      fx.play('runner-sparks', { position: [x, 2, z], direction: [0, -1, 0], spread: 1.3, count: 19 })
    } else {
      const height = collision === 'beam' ? Math.max(after.y + 6, RUNNER_GEOMETRY.beamBottom + 4) : after.y + 9
      // Put sparks just outside the near face of the wide side-view obstacle.
      const face = vertical ? x : collision === 'beam' ? 35 : 28
      fx.play('runner-sparks', { position: [face, height, z - 4], count: 28, direction: [0, .58, 1], spread: 1.45,
        speed: [65, 146], size: [1.7, 3.2], colorStart: ['#ffdb49', '#ff6122'], colorEnd: '#ff2e14' })
    }
    for (const index of collected) {
      const cell = track.cells[index]
      const cx = 'lane' in cell ? laneX(cell.lane) : 0, cy = 'y' in cell ? cell.y : 17
      fx.play('runner-glints', { position: [cx, cy, -cell.x], count: 19, direction: [0, 1, 0], spread: 1.6 })
    }
    if (after.status === 'finished') {
      for (const side of [-1, 1]) {
        fx.play('runner-glints', { position: [x + side * 12, 8, z - side * 11], count: 29,
          direction: [side * .43, 1, -side * .45], spread: .56, speed: [106, 191], lifetime: [.5, .72],
          colorStart: [mint, gold, '#ff7791'], colorEnd: [blue, '#ffd23e'], size: [2.5, 4.5] })
      }
    }
  }

  function paint(frames?: readonly RunnerFrame[], time?: number) {
    if (history && (frames !== history || time === undefined || time < previous)) {
      for (const system of fx.systems.values()) system.clear()
      for (const { ribbon } of trails) ribbon.object3D.visible = false
      previous = 0
      lastTrail = -Infinity
      history = undefined
    }
    if (!frames || time === undefined || time === previous) return
    history = frames
    // Match the sound cues' catch-up window. Never burst an entire stalled lap at once.
    const tick = Math.floor(time)
    let cursor = previous
    for (let i = Math.max(Math.floor(previous), tick - 3); i < Math.min(tick, frames.length); i++) {
      fx.update((i + 1 - cursor) * RUNNER_TICK_MS / 1000, camera)
      cursor = i + 1
      emit(frames[i])
    }
    for (const { ribbon } of trails) {
      ribbon.object3D.visible = time - lastTrail < 5
      ribbon.material.opacity = .85 * Math.max(0, 1 - Math.max(0, time - lastTrail - 1) / 4)
    }
    fx.update((time - cursor) * RUNNER_TICK_MS / 1000, camera)
    previous = time
  }

  return { container: fx.container, paint, dispose() {
    for (const { ribbon } of trails) ribbon.dispose()
    fx.dispose()
  } }
}
