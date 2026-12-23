import assert from 'node:assert/strict'
import test from 'node:test'
import { Engine, projectOnPath, samplePath } from '../src/web/minigames/hero-towers/engine'
import { getLevel } from '../src/web/minigames/hero-towers/levels'

// Exercise real tower purchases and combat ticks without unrelated enemies from a wave.
function garrison(rank:number, active=1, classic=false) {
  const engine = new Engine(getLevel(1,'normal',false,!classic))
  engine.gold = 10000
  engine.hero.unit.stunT = 60
  assert.ok(engine.build(0,'barracks'))
  const tower = engine.towers[0]!
  if (rank) {
    for (let i=0;i<3;i++) assert.ok(engine.upgrade(tower.id))
    assert.ok(engine.chooseSpec(tower.id,'guardian'))
    for (let i=0;i<rank;i++) assert.ok(engine.upgradeSkill(tower.id,'taunt'))
  }
  const path = engine.paths[0]
  const {along} = projectOnPath(path,tower.rallyX,tower.rallyZ)
  const point = samplePath(path,along)
  const soldiers = engine.units.filter(u=>u.tower===tower.id)
  soldiers.forEach((u,i)=>{
    u.x = point.x
    u.z = point.z
    u.stunT = i<active ? 0 : 60
    u.attackT = 0
  })
  function spawn(offset=0, kind='grunt') {
    const e = engine.spawnEnemy(kind,0,along+offset,0)
    e.pauseT = 60
    e.attackT = 60
    return e
  }
  return {engine,tower,soldiers,spawn}
}

test('guardians pin up to their trained capacity while striking only the primary target',()=>{
  for (const [rank,capacity] of [[0,1],[1,2],[2,2],[3,3]]) {
    const {engine,soldiers:[guard],spawn} = garrison(rank)
    const enemies = [spawn(),spawn(-.1),spawn(-.2),spawn(-.3)]
    engine.step()
    assert.equal(guard.capacity,capacity)
    assert.equal(guard.engaged.length,capacity)
    assert.equal(guard.engaged[0],enemies[0].id)
    assert.deepEqual(enemies.filter(e=>e.blockUnit===guard.id).map(e=>e.id),guard.engaged)
    assert.deepEqual(enemies.map(e=>e.hp<e.maxHp),[true,false,false,false])
    assert.equal(engine.drainEvents().filter(e=>e.t==='melee').length,1)
    engine.step()
    assert.equal(engine.drainEvents().filter(e=>e.t==='melee').length,0)
    assert.equal(new Set(guard.engaged).size,capacity)
  }
})

test('a spare slot takes a new arrival, promotes the next target on death and releases all foes on sale',()=>{
  const {engine,tower,soldiers:[guard],spawn} = garrison(1)
  const first = spawn()
  engine.step()
  const second = spawn(-.2), next = spawn(-.5)
  engine.step()
  assert.deepEqual(guard.engaged,[first.id,second.id])
  assert.equal(next.blockUnit,-1)
  engine.damage(first,first.hp+1,'true',null,0)
  engine.step()
  assert.deepEqual(guard.engaged,[second.id,next.id])
  assert.equal(guard.target,second.id)
  assert.ok(engine.sell(tower.id))
  assert.equal(second.blockUnit,-1)
  assert.equal(next.blockUnit,-1)
  assert.deepEqual(guard.engaged,[])
})

test('assisting soldiers break off to intercept unclaimed arrivals without taking a comrade’s opponent',()=>{
  const {engine,soldiers:[guard,helper],spawn} = garrison(0,2)
  const first = spawn()
  engine.step()
  assert.equal(first.blockUnit,guard.id)
  assert.equal(helper.target,first.id)
  assert.deepEqual(helper.engaged,[])
  const next = spawn(-.5)
  engine.step()
  assert.equal(first.blockUnit,guard.id)
  assert.equal(next.blockUnit,helper.id)
  assert.equal(helper.target,next.id)
  assert.deepEqual(helper.engaged,[next.id])
})

test('a full shield line shares a dense group of enemies without double counting or exceeding its limit',()=>{
  const {engine,soldiers,spawn} = garrison(3,4)
  const foes = Array.from({length:100},(_,i)=>spawn(-i*.006))
  for (let tick=0;tick<5;tick++) engine.step()
  assert.equal(soldiers.length,4)
  assert.equal(foes.filter(e=>e.blockUnit>=0).length,12)
  for (const u of soldiers) {
    assert.equal(u.engaged.length,3)
    assert.deepEqual(new Set(u.engaged),new Set(foes.filter(e=>e.blockUnit===u.id).map(e=>e.id)))
  }
})

test('spare blocks respect charge immunity, walls, flyers, spirits and melee reach',()=>{
  const {engine,soldiers:[guard],spawn} = garrison(3)
  const first = spawn()
  engine.step()
  const bat = spawn(0,'bat'), spirit = spawn(0,'wraith'), charging = spawn(0,'banditChief')
  charging.chargeT = 1
  const walled = spawn(-.3)
  engine.barriers.push({id:600,kind:'barricade',x:walled.x,z:walled.z,rot:0,hp:100,maxHp:100,
    armor:0,charges:0,tickT:0,block:[walled.dist],cds:[],aims:[]})
  walled.blockBarrier = 600
  const distant = spawn(-2), nearby = spawn(-.6)
  engine.step()
  assert.deepEqual(guard.engaged,[first.id,nearby.id])
  for (const foe of [bat,spirit,charging,walled,distant]) assert.equal(foe.blockUnit,-1,foe.kind)
  assert.equal(walled.blockBarrier,600)
  charging.chargeT=0
  engine.step()
  assert.equal(charging.blockUnit,guard.id)
})

test('legacy combat preserves the old single block and assisting target lock',()=>{
  const {engine,soldiers:[guard,helper],spawn} = garrison(3,2,true)
  assert.ok(engine.classicTowers)
  const first = spawn()
  engine.step()
  const newcomer = spawn(-.25)
  engine.step()
  assert.equal(guard.capacity,3)
  assert.deepEqual(guard.engaged,[first.id])
  assert.deepEqual(helper.engaged,[])
  assert.equal(helper.target,first.id)
  assert.equal(newcomer.blockUnit,-1)
})
