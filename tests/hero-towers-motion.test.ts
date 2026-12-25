import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { Engine } from '../src/web/minigames/hero-towers/engine'
import { endlessLevel } from '../src/web/minigames/hero-towers/endless'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import { BossEntrance, Footprints, HeroStride, strangeTree } from '../src/web/minigames/hero-towers/motion'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests'
import { BattleVfx } from '../src/web/minigames/hero-towers/vfx'

test('a single true final boss from chapter five shakes the camera, pauses with it and settles', () => {
  const before = getLevel(16), first = getLevel(17), last = getLevel(80)
  const entrance = new BossEntrance()
  assert.equal(entrance.arrive(before, before.waves.length, 3, false), false)
  assert.equal(entrance.arrive(first, first.waves.length - 1, 3, false), false)
  assert.equal(entrance.arrive(first, first.waves.length, 3, true), false)
  const endless = endlessLevel({ seed:2, lanes:1, biome:'random' })
  assert.equal(entrance.arrive(endless, endless.waves.length, 3, false), false)
  assert.equal(entrance.arrive(first, first.waves.length, 3, false), true)
  const e = new Engine(last)
  e.wave = e.waveCount
  const double = new BossEntrance()
  const shocks = []
  for (const kind of ['hogBoss','doomWyrm','demonKing','demonKing']) {
    e.spawnEnemy(kind, 0, 0)
    for (const ev of e.drainEvents()) if (ev.t === 'boss') shocks.push(double.arrive(last, e.wave, ev.tier, false))
  }
  assert.deepEqual(shocks, [false, false, true, false])
  const offset = () => Math.hypot(entrance.x, entrance.y, entrance.roll)
  entrance.update(1/30)
  const initial = offset()
  assert.ok(initial > .01 && initial < .03)
  entrance.update(0)
  assert.equal(offset(), initial)
  entrance.update(.35)
  assert.ok(offset() < initial * .08)
  entrance.update(.1)
  assert.equal(offset(), 0)
  assert.equal(entrance.arrive(first, first.waves.length, 3, false), false)
})

test('one unusual apple tree is harvestable in the second orchard, independent of difficulty and separate from missions', () => {
  for (const difficulty of ['easy','normal','hard','expert'] as const) {
    const e = new Engine(getLevel(2, difficulty))
    const node = e.nodes[strangeTree(e.level)]
    assert.equal(node.kind, 'wood')
    assert.equal(e.level.map.decor[node.decor].model, 'appletree')
    assert.ok(e.harvestNode(node.id))
  }
  assert.equal(strangeTree(getLevel(1)), -1)
  assert.equal(strangeTree(questLevel(QUESTS[0])), -1)
})

test('running alternates feet by distance, ignores teleports and turns across the yaw seam', () => {
  const advance = (hz: number) => {
    const stride = new HeroStride(0,0)
    const steps = []
    for (let i = 1; i <= hz; i++) {
      const foot = stride.move(4 * i / hz, 0, Math.PI - .01, true, false, 1/hz)
      if (foot) steps.push(foot)
    }
    const left = stride.facing
    assert.equal(stride.move(30, 0, -Math.PI + .01, true, false, 1/30), 0)
    assert.ok(Math.abs(left - stride.facing) < .02)
    const before = { ...stride }
    stride.move(30, 0, 0, true, false, 0)
    assert.deepEqual({...stride}, before)
    return steps
  }
  assert.deepEqual(advance(30), [1,-1,1,-1,1])
  assert.deepEqual(advance(120), advance(30))
})

test('pooled scuffs and wingtip trails stay bounded, pause, fade and respect reduced motion', () => {
  const fx = new BattleVfx(), camera = new PerspectiveCamera()
  camera.position.set(0,20,10)
  camera.lookAt(0,0,0)
  const marks = new Footprints('snow', 4)
  for (let i = 0; i < 200; i++) marks.step(fx, i, 1, .7, 1, true)
  marks.update(.1)
  assert.equal(marks.mesh.visible, true)
  const { position, color } = marks.mesh.geometry.attributes
  assert.equal(position.count, 32)
  const alpha = color.getW(0)
  assert.ok(alpha > 0)
  marks.update(0)
  assert.equal(color.getW(0), alpha)
  const drawn = () => fx.group.children.filter(o => o !== fx.director.container && o.visible).length
  const fly = () => {
    for (let step=0; step<8; step++) {
      for (const i of [-1,1]) fx.shot(i, 'wingtip', new Vector3(i, 2, step), null, 1/30)
      fx.update(1/30, camera)
    }
  }
  fly()
  assert.equal(drawn(), 2)
  fx.landed(-1)
  fx.landed(1)
  fx.update(0, camera)
  assert.equal(drawn(), 2)
  fx.update(.3, camera)
  assert.equal(drawn(), 0)
  marks.update(2)
  assert.equal(marks.mesh.visible, false)
  fx.reduced = true
  fly()
  marks.step(fx, 1, 1, .7, 1, true)
  marks.update(.1)
  assert.equal(marks.mesh.visible, false)
  assert.equal(drawn(), 0)
  marks.mesh.geometry.dispose()
  marks.mesh.material.dispose()
  fx.dispose()
})

test('what blinks without end over the battlefield only fades or moves, so that the browser need not paint the panels anew for every frame', () => {
  // The stars of stars.css shine on the victory card, when nobody fights any more.
  const css = ['acts', 'hero-towers', 'signatures', 'tricks'].map(name => readFileSync(new URL(`../src/web/minigames/hero-towers/${name}.css`, import.meta.url), 'utf8')).join('\n')
  const frames = new Map([...css.matchAll(/@keyframes ([\w-]+) \{((?:[^{}]*\{[^{}]*\})*)/g)].map(m => [m[1], [...m[2].matchAll(/([\w-]+):/g)].map(p => p[1])]))
  const endless = [...new Set([...css.matchAll(/animation: ([\w-]+)[^;}]*\binfinite\b/g)].map(m => m[1]))]
  assert.ok(endless.length > 3 && frames.size > 8, 'the styles are read as expected')
  for (const name of endless) for (const property of frames.get(name) ?? ['no keyframes']) assert.ok(['opacity', 'transform', 'scale', 'rotate', 'translate', 'filter'].includes(property), `${name} changes ${property}`)
})
