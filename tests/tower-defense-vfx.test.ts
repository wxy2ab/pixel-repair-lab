import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { Mesh, OrthographicCamera, Scene, type InstancedBufferGeometry } from 'three'
import { createTowerState, stepTowerDefense, type TowerDefenseConfig, type TowerShot, type TowerState } from '../src/engine/towerDefense'
import { towerFireEffects, towerInterceptions } from '../src/web/towerDefenseArt'
import { towerShotPoint, towerVolley } from '../src/web/towerDefenseVolley'
import { createTowerDefenseVfx } from '../src/web/towerDefenseVfx'

const config: TowerDefenseConfig = {
  width: 6, height: 2, path: Array.from({ length: 6 }, (_, x) => ({ x, y: 1 })),
  pads: [{ id: 'A', x: 1, y: 0 }], credits: 12, core: 3,
  waves: [{ start: 1, interval: 1, count: 4, hp: 3, speed: .5, bounty: 1 }],
  allowedTowers: ['pulse', 'burst', 'arc', 'barracks', 'flak', 'cannon', 'prism', 'rune', 'frost'],
}

function setup(t: TestContext) {
  const camera = new OrthographicCamera()
  const scene = new Scene()
  const fx = createTowerDefenseVfx(config, camera)
  scene.add(fx.container)
  t.after(() => {
    fx.dispose()
    assert.equal(scene.children.length, 0)
    assert.equal(fx.container.children.length, 0)
  })
  const batch = (name: string) => (fx.container.getObjectByName('tower-' + name) as Mesh<InstancedBufferGeometry>).geometry
  function paint(previous: TowerState, state: TowerState, start: number, elapsed: number, motion = true) {
    const effects = motion ? { start, now: start + elapsed, duration: 560 } : undefined
    return fx.paint({ previous, state, selected: null, amount: Math.min(1, elapsed / 560), effects },
      towerVolley(state.shots, state.towers))
  }
  return { paint, batch }
}

test('a real volley fires once, early stepping cancels pending hits and a restart clears every batch', t => {
  const { paint, batch } = setup(t)
  const initial = createTowerState(config)
  const one = stepTowerDefense(config, initial, 'pulse:A')
  const two = stepTowerDefense(config, one, 'wait')
  const snapshot = structuredClone(two)
  paint(initial, one, 0, 0)
  assert.ok(batch('flash').instanceCount > 0 && batch('shards').instanceCount > 0)
  paint(initial, one, 0, 140)
  const trail = batch('trace').instanceCount
  assert.ok(trail > 0)
  paint(initial, one, 0, 140)
  assert.equal(batch('trace').instanceCount, trail)
  paint(one, two, 150, 0)
  paint(one, two, 150, 220)
  assert.equal(batch('sparks').instanceCount, 0)
  paint(one, two, 150, 335)
  assert.ok(batch('blast').instanceCount > 0)
  assert.deepEqual(two, snapshot)
  assert.equal(paint(two, initial, 520, 0), false)
  assert.equal(batch('blast').instanceCount + batch('sparks').instanceCount, 0)
  assert.equal(paint(initial, one, 600, 0, false), false)
})

test('the same arc connects airborne and ground hits, including a direct vertical hop', () => {
  const first: TowerShot = { pad: 'A', kind: 'arc', target: 1, airborne: true, at: { x: 2, y: 1 } }
  const volley = towerVolley([first, { ...first, airborne: false, from: first.at, target: 2 }])
  const [head, hop] = volley
  assert.deepEqual(towerShotPoint(config, head, 1), towerShotPoint(config, hop, 0))
  const mid = (hop.launch + hop.impact) / 2
  const beams = towerFireEffects(config, volley, mid).filter(mark => mark.kind === 'beam')
  const tip = beams.at(-1)!.b
  assert.ok(Math.abs(tip.height - .65) < 1e-6)
  assert.equal(tip.x, first.at.x)
  assert.equal(tip.y, first.at.y)
})

test('shockwave splashes have a single arcing shell and no secondary launch, even on overlapping enemies', t => {
  const { paint, batch } = setup(t)
  const before = stepTowerDefense(config, createTowerState(config), 'wait')
  const after = stepTowerDefense(config, before, 'burst:A')
  const volley = towerVolley(after.shots, after.towers)
  const [shell, splash] = volley
  assert.equal(splash.launch, shell.impact)
  assert.ok(towerShotPoint(config, shell, .5).height > 1)
  const marks = towerFireEffects(config, volley, shell.impact * .5)
  assert.equal(marks.filter(m => m.kind === 'orb').length, 1)
  paint(before, after, 0, 0)
  paint(before, after, 0, 260)
  assert.equal(batch('flash').instanceCount, 0)
  assert.ok(batch('blast').instanceCount > 0)
  const [, overlap] = towerVolley([shell.shot, { ...splash.shot, at: shell.shot.at }], after.towers)
  assert.equal(overlap.launch, overlap.impact)
})

test('damage resolves by impact time, with just one interception even if a slower shot follows', () => {
  const before = createTowerState(config)
  const state = stepTowerDefense(config, before, 'prism:A')
  const shot = state.shots[0]
  const volley = towerVolley([{ ...shot, kind: 'pulse', damage: 2 }, shot], state.towers)
  assert.ok(volley[0].impact > volley[1].impact)
  assert.deepEqual([...towerInterceptions(config, before, state, volley)], [volley[1]])
  assert.equal(towerInterceptions(config, before, { ...state, kills: 0, escaped: 1 }, []).size, 0)
})

test('a guard strikes at its checkpoint late in the turn and leaves a brief afterglow without firing a shot', t => {
  const { paint, batch } = setup(t)
  const before = stepTowerDefense(config, createTowerState(config), 'barracks:A')
  const after = stepTowerDefense(config, before, 'wait')
  assert.equal(after.shots[0].kind, 'barracks')
  paint(before, after, 0, 0)
  paint(before, after, 0, 510)
  assert.equal(batch('trace').instanceCount + batch('flash').instanceCount + batch('sparks').instanceCount, 0)
  assert.equal(paint(before, after, 0, 560), true)
  const sparks = batch('sparks')
  assert.ok(sparks.instanceCount > 0)
  assert.equal(sparks.getAttribute('aOffset').getX(0), after.shots[0].at.x)
  assert.equal(paint(before, after, 0, 1100), false)
})
