import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { Mesh, PerspectiveCamera, Scene, type InstancedBufferGeometry } from 'three'
import { createRunnerState, stepRunner, type RunnerAction, type RunnerFrame } from '../src/shared/runner'
import type { HorizontalRunnerTrack, RunnerTrack } from '../src/shared/types'
import { laneX } from '../src/web/runner3dTrack'
import { createRunnerVfx } from '../src/web/runnerVfx'

const empty: HorizontalRunnerTrack = {
  id: 'test', label: { zh: '测试', en: 'Test' }, length: 600, maxHits: 2, obstacles: [], cells: [],
}

function setup(t: TestContext, track: RunnerTrack = empty) {
  const camera = new PerspectiveCamera()
  camera.position.set(100, 80, 50)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const fx = createRunnerVfx(track, camera)
  const scene = new Scene()
  scene.add(fx.container)
  t.after(() => {
    fx.dispose()
    assert.equal(scene.children.length, 0)
    assert.equal(fx.container.children.length, 0)
  })
  const frames: RunnerFrame[] = []
  function step(action: RunnerAction = 'run') {
    const frame = stepRunner(track, frames.at(-1)?.after ?? createRunnerState(), { action })
    frames.push(frame)
    fx.paint(frames, frame.after.tick)
    return frame
  }
  const batch = (name: string) => (fx.container.getObjectByName('runner-' + name) as Mesh<InstancedBufferGeometry>).geometry
  const trail = fx.container.getObjectByName('runner-trail') as Mesh
  return { fx, frames, step, batch, trail }
}

test('takeoff, rejected slide, pause, landing and a new lap follow actual physics frames', t => {
  const { fx, frames, step, batch, trail } = setup(t)
  step('jump')
  assert.ok(trail.visible)
  const dust = batch('dust')
  assert.ok(dust.instanceCount > 0)
  const count = dust.instanceCount
  assert.equal(step('slide').executed, 'run')
  assert.equal(dust.instanceCount, count)
  fx.paint(frames, 2.5)
  const frozen = dust.getAttribute('aOffset').array.slice()
  fx.paint(frames, 2.5)
  assert.deepEqual(dust.getAttribute('aOffset').array, frozen)
  while (frames.length < 23) step()
  assert.equal(dust.instanceCount, 0)
  step()
  assert.ok(dust.instanceCount > 0)
  fx.paint([], 0)
  assert.equal(dust.instanceCount, 0)
  assert.equal(trail.visible, false)
})

test('lane ribbons follow the intermediate position and clear when the sensor view takes over', t => {
  const { fx, frames, step, batch, trail } = setup(t, { ...empty, orientation: 'vertical', obstacles: [], cells: [] })
  step('right')
  step()
  const { after } = step()
  const vertices = trail.geometry.getAttribute('position')
  const head = (vertices.getX(vertices.count - 1) + vertices.getX(vertices.count - 2)) / 2
  assert.ok(Math.abs(head - (laneX(after.lanePosition) - 5)) < .01)
  assert.ok(batch('wake').instanceCount > 0)
  fx.paint(frames, undefined)
  assert.equal(trail.visible, false)
  assert.equal(batch('wake').instanceCount, 0)
})

test('sliding sheds sparks below a beam and a jump into a gap never emits landing dust', t => {
  const slide = setup(t, { ...empty, obstacles: [{ kind: 'beam', x: 14, width: 40 }] })
  slide.step('slide')
  assert.equal(slide.step().collision, undefined)
  assert.ok(slide.batch('sparks').instanceCount > 0)
  const gap = setup(t, { ...empty, obstacles: [{ kind: 'gap', x: 142, width: 40 }] })
  gap.step('jump')
  while (gap.frames.length < 23) gap.step()
  assert.equal(gap.step().collision, 'gap')
  assert.equal(gap.batch('dust').instanceCount, 0)
  assert.ok(gap.batch('sparks').instanceCount > 0)
})

test('simultaneous impact, multiple pickups and a finish play once, then settle without advancing the race', t => {
  const { fx, frames, step, batch } = setup(t, { ...empty, length: 6,
    obstacles: [{ kind: 'crate', x: 5, width: 1 }], cells: [{ x: 5, y: 14 }, { x: 6, y: 24 }] })
  const frame = step()
  assert.equal(frame.after.status, 'finished')
  assert.equal(frame.collision, 'crate')
  assert.deepEqual(frame.collected, [0, 1])
  const original = structuredClone(frame)
  const glints = batch('glints'), sparks = batch('sparks')
  assert.ok(sparks.instanceCount > 0)
  const burst = glints.instanceCount
  const finishOnly = setup(t, { ...empty, length: 6 })
  finishOnly.step()
  const pickup = setup(t, { ...empty, cells: [{ x: 5, y: 14 }] })
  pickup.step()
  assert.ok(finishOnly.batch('glints').instanceCount > 0)
  assert.ok(pickup.batch('glints').instanceCount > 0)
  assert.equal(burst, finishOnly.batch('glints').instanceCount + 2 * pickup.batch('glints').instanceCount)
  fx.paint(frames, 1.1)
  assert.equal(glints.instanceCount, burst)
  fx.paint(frames, 20)
  assert.equal(glints.instanceCount + sparks.instanceCount, 0)
  assert.deepEqual(frame, original)
})
