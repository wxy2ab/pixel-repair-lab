import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import type { GameEvent } from '../src/web/minigames/hero-towers/engine'
import { REWARD_BY_ID } from '../src/web/minigames/hero-towers/rewards'
import { towerShotScale, TowerPower } from '../src/web/minigames/hero-towers/towerPower'
import { BattleVfx } from '../src/web/minigames/hero-towers/vfx'

const camera = new PerspectiveCamera()
camera.position.set(0,18,12)
camera.lookAt(0,0,0)
camera.updateMatrixWorld()
const beat = 1/30
const from = {x:1,y:2,z:1}, to = [{x:5,y:1,z:3},{x:6,y:2,z:2}], color = '#8ebdee'
const shot = (style:string):GameEvent=>({t:'shot',style,...from,tx:5,ty:1,tz:3,color})
const impact = (style:string):GameEvent=>({t:'impact',style,x:5,z:3,r:2,color})
const chain:GameEvent = {t:'chain',pts:[from,...to],color}
const pulse:GameEvent = {t:'pulse',x:1,z:2,r:4,color}
const bind:GameEvent = {t:'bind',from,to,color}
const alive = (fx:BattleVfx) => [...fx.director.systems.values()].reduce((n,s)=>n+s.activeCount,0)
const ribbons = (fx:BattleVfx) => fx.group.children.filter(o=>o!==fx.director.container)
const drawn = (fx:BattleVfx) => ribbons(fx).filter(o=>o.visible).length

test('all weapon families gain effects on each upgrade while level one and unrelated events stay unchanged',()=>{
  const fx = new BattleVfx(), power = new TowerPower(fx)
  assert.deepEqual([undefined,0,1,2,3,4,5].map(towerShotScale),[1,1,1,1.1,1.22,1.36,1.45])
  const events = [shot('arrow'),shot('bolt'),shot('magic'),shot('rocket'),shot('flame'),
    impact('bomb'),impact('rat'),impact('element'),impact('arrows'),chain,pulse,bind]
  for (const name of ['earthspike','frostnova','lightning','arrows','impact','portal','overdrive']) {
    events.push({t:'fx',towerKind:'elemental',name,x:0,z:0,r:1.5})
  }
  const effects = [
    ...events.map(ev=>(level:number)=>power.event(ev,level)),
    (level:number)=>power.melee(level,from,.27),
    (level:number)=>power.hit('bolt',from,level),
    (level:number)=>power.hit('boneBolt',from,level),
  ]
  for (const effect of effects) {
    let count = -1
    for (const level of [1,2,3,4,5]) {
      fx.clear()
      power.clear()
      effect(level)
      fx.update(beat,camera)
      if (level===1) assert.equal(alive(fx)+drawn(fx),0)
      assert.ok(alive(fx)>count)
      count = alive(fx)
    }
  }
  fx.clear()
  power.event(shot('gun'),undefined)
  power.event({t:'fx',name:'heal',x:0,z:0},4)
  power.event({t:'defeat'},4)
  assert.equal(alive(fx)+drawn(fx),0)
  power.dispose()
  fx.dispose()
})

test('specialisation adds a small gold cross with its own limit, keeping the elemental spell visible',t=>{
  const fx = new BattleVfx(), power = new TowerPower(fx)
  const play = t.mock.method(fx,'play')
  for (let i=0;i<8;i++) power.hit('element',from,5,undefined,color)
  const glints = play.mock.calls.filter(c=>c.arguments[1].colorEnd==='#f39111')
  assert.equal(glints.length,4*4)
  assert.equal(new Set(glints.map(c=>String(c.arguments[1].direction))).size,4)
  assert.equal(play.mock.calls.filter(c=>c.arguments[1].colorEnd===color).length,8)
  power.dispose()
  fx.dispose()
})

test('flame jets and lightning forks end at their real targets and rain only explodes on impact',t=>{
  const fx = new BattleVfx(), power = new TowerPower(fx)
  const streak = t.mock.method(fx,'streak')
  power.event(shot('flame'),4)
  power.event(chain,4)
  assert.equal(streak.mock.callCount(),4)
  const v = new Vector3()
  for (const [i,call] of streak.mock.calls.entries()) {
    const path = call.arguments[4]
    path(0,v)
    assert.ok(v.distanceTo(from)<1e-6)
    if (i>=2) {
      path(.5,v)
      assert.ok(v.distanceTo(to[0])<1e-6)
    }
    path(1,v)
    assert.ok(v.distanceTo(to[i<2 ? 0 : 1])<1e-6)
  }
  power.clear()
  fx.clear()
  power.event({t:'fx',towerKind:'cannon',name:'blast',x:5,z:3,r:2},4)
  fx.update(beat,camera)
  assert.ok(fx.director.systems.get('mote')!.activeCount>0)
  assert.equal(drawn(fx),0)
  assert.equal(fx.director.systems.get('spark')!.activeCount,0)
  power.event(impact('blast'),4)
  fx.update(beat,camera)
  assert.equal(drawn(fx),3)
  assert.ok(fx.director.systems.get('spark')!.activeCount>0)
  power.dispose()
  fx.dispose()
})

test('skin trim respects elemental colours and legendary orbits are not duplicated',t=>{
  const fx = new BattleVfx(), power = new TowerPower(fx)
  const legendary = REWARD_BY_ID.get('trinity-3')!, ordinary = REWARD_BY_ID.get('kinds-40')!
  const play = t.mock.method(fx,'play')
  power.event(shot('magic'),4,ordinary)
  power.event(shot('element'),4,ordinary)
  power.hit('element',from,4,legendary,color)
  assert.deepEqual(play.mock.calls.map(c=>c.arguments[1].colorEnd),[ordinary.colors[0],color,color])
  assert.deepEqual(play.mock.calls[1].arguments[1].colorStart,[ordinary.colors[1],ordinary.colors[2]])
  power.clear()
  fx.clear()
  const shotTrail = t.mock.method(fx,'shot')
  const point = new Vector3()
  for (let i=0;i<5;i++) {
    point.set(i,2,1)
    power.follow(20,'element',point,4,.4,beat,legendary,color)
    power.follow(21,'element',point,4,.4,beat,ordinary,color)
    assert.deepEqual(point.toArray(),[i,2,1])
  }
  assert.equal(shotTrail.mock.callCount(),5)
  for (const call of shotTrail.mock.calls) {
    assert.equal(call.arguments[0],'power21')
    assert.equal(call.arguments[3],ordinary.colors[1])
  }
  assert.equal(drawn(fx),1)
  power.dispose()
  fx.update(.5,camera)
  assert.equal(drawn(fx),0)
  fx.dispose()
})

test('trail samples follow motion, sleep when paused, and stop on reduced motion or landing',()=>{
  const fx = new BattleVfx(), power = fx.power
  const p = new Vector3()
  const sample = (dt:number)=>power.follow(7,'rocket',p,4,.3,dt)
  sample(beat)
  p.z=1.5
  sample(beat)
  assert.equal(drawn(fx),1)
  const count = alive(fx)
  assert.ok(count>0)
  for (let i=0;i<40;i++) { sample(beat); fx.update(0,camera) }
  p.z=2.5
  sample(0)
  assert.equal(alive(fx),count)
  power.land(7)
  power.land(7)
  fx.update(.5,camera)
  assert.equal(drawn(fx),0)
  sample(beat)
  p.z=4
  sample(beat)
  fx.reduced=true
  fx.update(1,camera)
  sample(beat)
  power.event(pulse,4)
  power.hit('arrow',p,4)
  power.melee(4,p,0)
  fx.update(beat,camera)
  assert.equal(alive(fx)+drawn(fx),0)
  fx.dispose()
})

test('a crowded volley has separate bounded trail, hit and stroke allowances and clears for a new battle',()=>{
  const fx = new BattleVfx(), power = new TowerPower(fx)
  const volley = () => {
    for (let i=0;i<300;i++) {
      power.follow(i,'arrow',new Vector3(i,1,0),4,0,beat)
      power.follow(i,'arrow',new Vector3(i,1,1),4,0,beat)
    }
    assert.equal(drawn(fx),4)
    assert.equal(alive(fx),24)
    for (let i=0;i<300;i++) power.melee(4,from,0)
    fx.update(beat,camera)
    assert.equal(drawn(fx),9)
    assert.equal(fx.director.systems.get('spark')!.activeCount,20*6)
    power.update(0)
    power.event(pulse,4)
    assert.equal(fx.director.systems.get('spark')!.activeCount,20*6)
    power.update(.25)
    power.event(pulse,4)
    assert.ok(fx.director.systems.get('spark')!.activeCount>20*6)
    for (let i=0;i<300;i++) power.land(i)
    fx.update(1,camera)
    fx.update(1,camera)
    assert.equal(alive(fx)+drawn(fx),0)
  }
  volley()
  const allocated = ribbons(fx).length
  power.clear()
  fx.clear()
  volley()
  assert.equal(ribbons(fx).length,allocated)
  power.dispose()
  fx.dispose()
})
