import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, OrthographicCamera, type Mesh, type InstancedBufferGeometry } from 'three'
import { Engine } from '../src/web/minigames/hero-towers/engine'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import { ENEMY_GLYPHS, enemyStatuses } from '../src/web/minigames/hero-towers/enemyGlyphs'
import type { TacticEvent } from '../src/web/minigames/hero-towers/enemyTactics'
import { EnemyVfx } from '../src/web/minigames/hero-towers/enemyVfx'
import { BattleVfx } from '../src/web/minigames/hero-towers/vfx'

const fixture = (reduced = false) => {
  const engine = new Engine(getLevel(33))
  const e = engine.spawnEnemy('crossbow', 0, 4)
  const vfx = new BattleVfx()
  vfx.reduced = reduced
  const rings: number[] = []
  const foe = new EnemyVfx({ vfx, reduced, rune() {}, ring(_x, _z, _from, to) { rings.push(to) } })
  const [badges, ranges] = foe.group.children.map(o => (o as Mesh<InstancedBufferGeometry>).geometry)
  const show = (kind: TacticEvent['kind'], stage: TacticEvent['stage'], targets: number[] = []) =>
    foe.event({ t: 'tactic', kind, stage, by: e.id, x: e.x, y: e.y, z: e.z, r: 3, targets }, engine)
  const draw = (dt = 0) => {
    foe.begin(dt, 1200, 780, engine.enemies.length, 32)
    for (const unit of engine.enemies) foe.draw(unit, unit.x, unit.y + 2, unit.z)
    foe.end()
  }
  const glyph = (i = 0) => Object.keys(ENEMY_GLYPHS)[badges.getAttribute('info').getZ(i)]
  const particles = () => [...vfx.director.systems.values()].reduce((n, s) => n + s.activeCount, 0)
  const dispose = () => { foe.dispose(); vfx.dispose() }
  return { e, engine, vfx, foe, badges, ranges, rings, show, draw, glyph, particles, dispose }
}

test('all live buffs and debuffs have distinct crests, including when hurt and protected at once', () => {
  const { e, badges, draw, glyph, dispose } = fixture()
  assert.deepEqual(enemyStatuses(e), [])
  Object.assign(e, { stunT: 1, rootT: 1, markT: 1, aura: .8, burnT: 1, poisonT: 1, shredT: 1, mrShredT: 1, shieldT: 1, guard: .2, chargeT: 1, mendT: 1 })
  Object.assign(e.combat!, { focusT: 1, wardT: 1, frenzyT: 1, barrierT: 1 })
  const expected = ['stun','root','mark','slow','burn','poison','shred','sunder','focus','warcry','veil','bastion','march','heal']
  draw()
  assert.deepEqual(enemyStatuses(e), expected)
  assert.deepEqual(Array.from({ length: badges.instanceCount }, (_, i) => glyph(i)), expected)
  assert.equal(new Set(Object.values(ENEMY_GLYPHS).map(icon => icon.path)).size, Object.keys(ENEMY_GLYPHS).length)
  e.dead = true
  draw()
  assert.equal(badges.instanceCount, 0)
  dispose()
})

test('cast progress follows the live caster and disappears on interruption, even in reduced motion', () => {
  const { e, show, draw, glyph, badges, ranges, particles, dispose } = fixture(true)
  e.combat!.cast = { kind: 'focus', remaining: .5, duration: 1, r: 1.1 }
  // Restored mid-cast: no windup event required.
  draw()
  assert.equal(glyph(), 'focus')
  assert.equal(badges.getAttribute('info').getW(0), .5)
  assert.equal(ranges.instanceCount, 1)
  assert.ok(Math.abs(ranges.getAttribute('anchor').getW(0) - 1.1) < 1e-5)
  e.x = 8
  show('shock','resist')
  draw()
  assert.equal(ranges.getAttribute('anchor').getX(0), 8)
  assert.equal(glyph(0), 'focus')
  assert.equal(glyph(1), 'shock')
  e.combat!.cast = undefined
  show('focus','interrupt')
  draw()
  assert.equal(ranges.instanceCount, 0)
  assert.equal(glyph(), 'interrupt')
  draw(.8)
  assert.equal(badges.instanceCount, 0)
  show('poison','resist')
  e.poisonT = 1
  draw()
  assert.equal(badges.instanceCount, 2)
  assert.equal(badges.getAttribute('info').getW(0), -1)
  assert.equal(badges.getAttribute('info').getW(1), 2)
  assert.equal(particles(), 0)
  dispose()
})

test('every tactic ignites the shared pools and its release reaches allies', () => {
  const { engine, vfx, foe, ranges, badges, show, draw, rings, particles, glyph, dispose } = fixture()
  const ally = engine.spawnEnemy('crossbow', 0, 6)
  for (const kind of ['focus','warcry','bastion','purge','veil','march'] as const) {
    rings.length = 0
    show(kind,'windup')
    assert.ok(particles() > 0)
    vfx.clear()
    show(kind,'release',kind === 'focus' ? [] : [ally.id])
    draw()
    assert.equal(glyph(), kind)
    assert.equal(rings[0], 3)
    assert.ok(particles() > 0)
    if (kind !== 'focus') assert.ok(vfx.director.systems.get('mote')!.activeCount > 0)
    vfx.clear()
    foe.clear()
  }
  assert.equal(badges.instanceCount, 0)
  assert.equal(ranges.instanceCount, 0)
  const parent = new Group().add(foe.group)
  let destroyed = 0
  for (const geometry of [badges, ranges]) geometry.addEventListener('dispose', () => destroyed++)
  dispose()
  assert.equal(destroyed, 2)
  assert.equal(parent.children.length, 0)
})

test('compressed ranks share nearby matching badges but keep officers, distant troops and other effects distinct', () => {
  const { engine, foe, badges, dispose } = fixture()
  const camera = new OrthographicCamera(-10, 10, 10, -10, .1, 40)
  camera.position.z = 10
  camera.updateMatrixWorld()
  const draw = (kind: string, x: number, haste = true) => {
    const unit = engine.spawnEnemy(kind, 0, 5)
    if (haste) unit.hasteT = 2
    else unit.stunT = 1
    foe.draw(unit, x, 2, 0)
  }
  foe.begin(.1, 960, 960, 40, 32, camera)
  draw('grunt', 0)
  draw('grunt', .16)
  draw('windbanner', .17)
  draw('grunt', .2, false)
  draw('grunt', 3)
  foe.end()
  const info = badges.getAttribute('info')
  assert.deepEqual(Array.from({length: 5}, (_, i) => info.getW(i)), [-1, -2, -1, -1, -1])
  foe.begin(0, 960, 960, 40, 32, camera)
  draw('grunt', 0)
  foe.end()
  assert.equal(info.getW(0), -1)
  dispose()
})

test('300 troops sharing a poison cloud stay in two draws with bounded spark costs', () => {
  const { engine, foe, badges, vfx, draw, dispose } = fixture()
  while (engine.enemies.length < 300) engine.spawnEnemy('crossbow', 0, 5)
  for (const unit of engine.enemies) {
    unit.stunT = unit.burnT = unit.poisonT = unit.shieldT = 1
    foe.event({ t: 'tactic', kind: 'poison', stage: 'resist', by: unit.id, x: unit.x, y: 0, z: unit.z, r: .6, targets: [] }, engine)
  }
  draw()
  assert.equal(foe.group.children.length, 2)
  assert.equal(badges.instanceCount, 300 * 4)
  assert.ok(vfx.director.systems.get('spark')!.activeCount <= 40)
  draw(1)
  assert.equal(badges.instanceCount, 300 * 3)
  dispose()
})
