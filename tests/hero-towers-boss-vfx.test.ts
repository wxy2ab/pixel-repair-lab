import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Group, Matrix4, PerspectiveCamera, type InstancedMesh, type Mesh, type InstancedBufferGeometry } from 'three'
import { BOSSES } from '../src/web/minigames/hero-towers/bosses'
import { bossProfile, type BossArt, type BossDuel, type BossEvent } from '../src/web/minigames/hero-towers/bossDuels'
import { BOSS_GLYPHS, BOSS_HUES } from '../src/web/minigames/hero-towers/bossGlyphs'
import { bossBody, extentOf } from '../src/web/minigames/hero-towers/bosslook'
import { BossVfx } from '../src/web/minigames/hero-towers/bossVfx'
import { BattleVfx } from '../src/web/minigames/hero-towers/vfx'
import { ModelLibrary, type Shapes } from '../src/web/minigames/hero-towers/models'

const shapes = JSON.parse(readFileSync(new URL('../src/web/minigames/hero-towers/sculpts.generated.json', import.meta.url), 'utf8')) as Shapes
const library = new ModelLibrary(shapes)
function unit(kind: string) {
  const def = BOSSES[kind]
  const body = bossBody(def, extentOf(library, def.model))
  const duel: BossDuel = { profile: bossProfile(kind)!, phase: 2, ascendT: 0, casts: 0, cooldown: 0 }
  const pose = new Matrix4().makeScale(body.scale,body.scale,body.scale).setPosition(0,body.lift,0)
  return {body,duel,pose}
}

function fixture(reduced = false) {
  const vfx = new BattleVfx(), rings: number[] = []
  vfx.reduced = reduced
  const fx = new BossVfx({ vfx, reduced, rune() {}, ring(_x,_z,_from,to) { rings.push(to) } })
  const mantle = fx.group.children[0] as InstancedMesh
  const geometry = (i: number) => (fx.group.children[i] as Mesh<InstancedBufferGeometry>).geometry
  const zones = geometry(1), crests = geometry(2)
  const show = (stage: BossEvent['stage'], art: BossArt) => fx.event({
    t:'duel',stage,art,by:1,kind:'demonKing',tier:3,chapter:true,aspect:'void',phase:2,x:0,y:0,z:0,
    duration:1.25,zones:[{x:1,z:2,r:3},{x:4,z:5,r:1.5}],
  })
  const active = () => [...vfx.director.systems.values()].reduce((n,s) => n+s.activeCount,0)
  const dispose = () => {fx.dispose(); vfx.dispose()}
  return {vfx,fx,rings,mantle,zones,crests,show,active,dispose}
}

test('every boss has a second silhouette, with finite geometry in all ten schools and one shared draw', () => {
  const {fx,mantle,dispose} = fixture()
  const aspects = new Set(), shapes = new Set<string>()
  const chapters: string[] = []
  for (const kind of Object.keys(BOSSES)) {
    const {duel,pose,body} = unit(kind)
    if (duel.profile.chapter) chapters.push(kind)
    aspects.add(duel.profile.aspect)
    fx.begin(0,960,640)
    duel.phase = 1
    fx.body(kind,duel,body,pose)
    fx.end()
    assert.equal(mantle.count,0)
    duel.phase = 2
    fx.begin(0,960,640)
    fx.body(kind,duel,body,pose)
    fx.end()
    assert.ok(mantle.count >= 8,kind)
    const transform = mantle.instanceMatrix.array.slice(0,mantle.count*16)
    assert.ok(transform.every(Number.isFinite),kind)
    shapes.add(transform.join(','))
  }
  assert.equal(chapters.length,20)
  assert.equal(aspects.size, Object.keys(BOSS_HUES).length)
  assert.ok(shapes.size >= 10)
  fx.begin(0,960,640)
  for (const kind of chapters) {
    const {duel,pose,body} = unit(kind)
    fx.body(kind,duel,body,pose)
  }
  fx.end()
  assert.ok(mantle.count > 300 && mantle.count < mantle.instanceMatrix.count)
  assert.equal(fx.group.children.filter(o=>o.visible).length,1)
  dispose()
})

test('restored telegraphs follow real target circles, stay through a charge and vanish on break', () => {
  const {fx,show,crests,zones,dispose} = fixture()
  const {duel} = unit('abyssMinotaur')
  const area = [{x:2,z:3,r:1.5},{x:5,z:7,r:2}]
  const draw = (dt = 0) => {
    fx.begin(dt,960,640)
    fx.marker(1,duel,8,5,6,3)
    fx.end()
  }
  duel.cast = {skill:duel.profile.second,remaining:.5,duration:2,zones:area,broken:0,threshold:40}
  draw()
  assert.equal(crests.getAttribute('info').getW(0),.75)
  assert.equal(zones.instanceCount,2)
  assert.equal(zones.getAttribute('anchor').getX(1),5)
  assert.equal(zones.getAttribute('anchor').getZ(1),7)
  assert.equal(zones.getAttribute('anchor').getW(0),1.5)
  duel.cast = undefined
  duel.rush = {from:0,to:4,t:.5,zones:area}
  draw()
  assert.equal(zones.instanceCount,2)
  assert.equal(crests.instanceCount,0)
  duel.rush = undefined
  show('interrupt','charge')
  draw()
  assert.equal(zones.instanceCount,0)
  assert.equal(crests.instanceCount,1)
  draw(1)
  assert.equal(crests.instanceCount,0)
  dispose()
})

test('all 12 boss arts play and expire, with a delayed charge impact and no ribbons left on disposal', () => {
  const {fx, vfx, show, rings, active, dispose} = fixture()
  const camera = new PerspectiveCamera()
  camera.position.set(0,20,15)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  const scene = new Group().add(fx.group,vfx.group)
  for (const art of Object.keys(BOSS_GLYPHS) as BossArt[]) {
    rings.length = 0
    show('release',art)
    if (art === 'charge') {
      assert.equal(rings.length,0)
      show('impact',art)
    }
    assert.ok(rings.includes(3) && rings.includes(1.5),art)
    assert.ok(active() > 0,art)
    vfx.clear()
  }
  for (const stage of ['enter','transform','windup','interrupt','death'] as const) {
    show(stage,'storm')
    assert.ok(active() > 0)
    for (let i=0; i<150; i++) vfx.update(1/30,camera)
    assert.equal(active(),0)
  }
  dispose()
  assert.equal(scene.children.length,0)
})

test('reduced motion keeps the new silhouette, readable skill clocks and impact range without eruptions', () => {
  const {fx,show,rings,active,zones,mantle,dispose} = fixture(true)
  const {duel,body,pose} = unit('demonKing')
  duel.cast = {skill:duel.profile.second,remaining:1,duration:2,zones:[{x:3,z:2,r:1}],broken:0,threshold:40}
  for (const stage of ['enter','transform','windup','release','interrupt','death'] as const) show(stage,'storm')
  fx.begin(.06,960,640)
  fx.body('demonKing',duel,body,pose)
  fx.marker(1,duel,1,2,3,3)
  fx.end()
  assert.ok(mantle.count > 40)
  assert.equal(zones.instanceCount,1)
  assert.deepEqual(rings,[3,1.5])
  assert.equal(active(),0)
  fx.clear()
  assert.equal(zones.instanceCount,0)
  assert.equal(mantle.count,0)
  dispose()
})
