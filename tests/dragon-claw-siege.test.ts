import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Front, type Order } from '../games/dragon-claw/ledger'
import { Battle, PERIL, SIEGE } from '../src/web/minigames/dragon-claw/engine'
import { Commander } from '../src/web/minigames/dragon-claw/commander'
import { freeBattle } from '../src/web/minigames/dragon-claw/levels'

const order = { free:{side:0,band:'medium',map:'bridges',mirror:false,twist:'none'},seed:8138,general:'red-fort' } satisfies Order
function field() {
  const spec = freeBattle(order.free,order.seed)
  const b = new Battle(spec.config,spec.seed)
  for (const own of b.sides) own.gold=1000
  b.time=SIEGE.after
  return b
}

test('assault orders require a camp, route, second camp and payment on either side',()=>{
  for (const side of [0,1] as const) {
    const b=field(), own=b.sides[side], hall=side?'wardens':'talons'
    assert.equal(b.build(side,0,hall),null)
    assert.equal(b.siegeState(side,0,0),'camps')
    assert.equal(b.build(side,1,hall),null)
    assert.equal(b.besiege(side,1,-1),'unknown')
    assert.equal(b.besiege(side,2,0),'unknown')
    b.time-=.1
    assert.equal(b.besiege(side,0,1),'cooling')
    b.time=SIEGE.after
    own.gold=SIEGE.price-1
    assert.equal(b.besiege(side,0,1),'gold')
    own.gold++
    const camp=b.slots[side][0].struct!
    camp.jamUntil=b.time+1
    assert.equal(b.besiege(side,0,1),'busy')
    b.time++
    const paid=own.stats.spent
    assert.equal(b.besiege(side,0,1),null)
    assert.equal(own.stats.spent-paid,140)
    assert.equal(own.gold,0)
    assert.equal(camp.lane,1)
    assert.equal(b.assault(side),undefined)
    b.time+=SIEGE.prepare
    assert.ok(b.assault(side))
    own.jamUntil=b.time+2
    assert.equal(b.assault(side),undefined)
    b.time+=2
    assert.ok(b.assault(side))
    assert.equal(b.demolish(camp),null)
    own.gold=500
    assert.equal(b.build(side,0,hall),null)
    assert.ok(own.siege?.broken)
    assert.equal(b.assault(side),undefined)
    assert.equal(b.besiege(side,0,1),'cooling')
    b.time=own.siege.ready
    assert.equal(b.besiege(side,0,1),null)
    b.time+=SIEGE.prepare+SIEGE.duration
    assert.equal(b.assault(side),undefined)
  }
})

test('only the attacking road can spot a building. Losing the observers removes focus and the core is never marked',()=>{
  const b=field()
  for (const i of [0,1]) assert.equal(b.build(0,i,'talons'),null)
  assert.equal(b.build(1,0,'wardens'),null)
  const camp=b.slots[1][0].struct!
  assert.equal(b.besiege(0,0,1),null)
  b.time+=SIEGE.prepare
  const spot=()=>{for(let i=0;i<6;i++)b.step();return b.assault(0)!}
  b.spawn('colossus',0,42,b.field.lanes[0].way[0][1],0)
  assert.equal(spot().spotted,false)
  const i=b.spawn('colossus',0,42,b.field.lanes[1].way[0][1],1)
  assert.equal(spot().target,camp.id)
  b.hp[i]=0
  assert.equal(spot().spotted,false)
  assert.equal(b.demolish(camp),null)
  b.spawn('colossus',0,42,b.field.lanes[1].way[0][1],1)
  assert.equal(spot().spotted,true)
  assert.equal(spot().target,-1)
})

test('under fire only suppresses late repairs and charges for the amount repaired',()=>{
  const b=field()
  assert.equal(b.build(0,0,'talons'),null)
  const s=b.slots[0][0].struct!
  s.hp=s.max*.3
  s.hurtAt=b.time
  const full=b.repairPrice(s)
  assert.equal(b.repairShare(s),.4)
  b.time=PERIL.after+1
  s.hurtAt=b.time
  const spent=b.sides[0].stats.spent, initial=s.hp
  b.step()
  assert.ok(s.hp<initial)
  const price=b.repairPrice(s), damaged=s.hp
  assert.ok(price<full)
  assert.equal(b.repair(s),null)
  assert.equal(b.sides[0].stats.spent-spent,price)
  assert.ok(Math.abs(s.hp-damaged-s.max*.12)<1e-8)
  b.time=s.hurtAt+SIEGE.repairDelay
  assert.equal(b.repairShare(s),.4)
  const before=s.hp
  b.step()
  assert.ok(s.hp>before)
})

test('a normal commander refits and pays, broadcasts the order and resumes the same assault after saving',()=>{
  const meadow = {...order,seed:8142,free:{...order.free,map:'meadow'}}
  const front=new Front(meadow,undefined,true)
  function until(f:Front,seconds:number) {
    while(f.battle.time<seconds && f.battle.winner===null) {
      f.general.update()
      f.aide.update()
      f.battle.step()
      f.observe(f.battle.fx)
      f.battle.fx.length=0
    }
  }
  until(front,150)
  assert.equal(front.offensives.length,0)
  until(front,190)
  const {general,battle}=front
  assert.equal(general.reports.at(-1)?.phase,'siege')
  assert.deepEqual(front.offensives.map(o=>o.side),[0,1])
  assert.ok(battle.assault(0))
  assert.equal(battle.assault(1),undefined)
  const save=front.snapshot()
  assert.equal(save.kind,'battle')
  const loaded=new Front(meadow,save.snapshot)
  until(front,215)
  until(loaded,215)
  assert.ok(loaded.general.reports.some(r=>r.phase==='push'))
  assert.deepEqual(loaded.offensives,front.offensives)
  assert.equal(loaded.offensives.length,2)
  until(front,320)
  until(loaded,320)
  assert.ok(battle.mobilizedUntil > 0)
  assert.ok(general.reports.some(r=>r.phase==='refit' && r.text.zh.includes('陨星炮')))
  assert.ok(loaded.battle.sides[1].built.has('meteors'))
  assert.deepEqual(loaded.offensives,front.offensives)
  assert.deepEqual(loaded.general.state(),general.state())
  assert.deepEqual(loaded.battle.checkpoint(),battle.checkpoint())
})

test('a stalled army trades a duplicate for a paid long-range battery, keeping the other camps',()=>{
  for (const side of [0,1] as const) {
    const b=field(), own=b.sides[side], hall=side?'wardens':'talons'
    own.gold=5000
    own.points=0
    assert.equal(b.upgrade(own.core),null)
    for (const site of b.slots[side]) assert.equal(b.build(side,site.index,hall),null)
    const first=b.slots[side][0].struct!
    const refund=b.refund(first)
    const slots=b.camps(side)
    for (let i=0;i<40;i++) b.spawn(side?'warden':'talon',side,side?48:36,12,0)
    b.step()
    const ai=new Commander(b,side,{general:side?'red-fort':'blue-fort',wit:.6,seed:8138})
    b.time=420
    const price=side?270:260
    own.gold=price-b.refund(first)-1
    ai.update()
    assert.ok(first.alive)
    assert.equal(ai.state().siege?.batteryUntil,442)
    b.time+=5
    own.gold++
    assert.equal(b.refund(first),refund)
    ai.update()
    assert.equal(own.gold,0)
    assert.equal(first.alive,false)
    assert.equal(b.camps(side),slots-1)
    assert.equal(b.slots[side][0].struct?.def?.id,side?'meteors':'storms')
    assert.equal(ai.state().siege?.batteryUntil,0)
    assert.equal(ai.reports.at(-1)?.phase,'refit')
  }
})

test('an assault doubles direct structure damage on its own road only',()=>{
  function bite(lane:number,active:boolean) {
    const b=field(), core=b.sides[1].core
    for(const i of [0,1]) assert.equal(b.build(0,i,'talons'),null)
    if(active) assert.equal(b.besiege(0,0,1),null)
    b.time+=SIEGE.prepare
    b.spawn('talon',0,core.x-3.8,core.y,lane)
    const hp=core.hp
    for(let i=0;i<8 && core.hp===hp;i++) b.step()
    assert.ok(core.hp<hp)
    return hp-core.hp
  }
  assert.equal(bite(0,true),bite(0,false))
  assert.ok(Math.abs(bite(1,true)/bite(1,false)-2)<1e-6)
})
