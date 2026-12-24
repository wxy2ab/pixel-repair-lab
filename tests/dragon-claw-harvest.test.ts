import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Commander } from '../src/web/minigames/dragon-claw/commander'
import { Battle, DISRUPTION, OVERRUN, SIEGE } from '../src/web/minigames/dragon-claw/engine'
import type { Side } from '../src/web/minigames/dragon-claw/types'
import { freeBattle } from '../src/web/minigames/dragon-claw/levels'
import { W } from '../src/web/minigames/dragon-claw/maps'

function field(map:string) {
  const spec=freeBattle({side:0,map,band:'medium',mirror:false,twist:'none'},8549)
  const b=new Battle(spec.config,spec.seed)
  for (const state of b.sides) { state.gold=5000; state.points=0 }
  return b
}

function convoy(map='bridges', general='red-trade') {
  const b=field(map)
  const ai=new Commander(b,1,{wit:.6,seed:8549,general})
  for(const side of b.sides) assert.equal(b.upgrade(side.core),null)
  for(const [i,id] of ['rams','wolves','galers'].entries()) assert.equal(b.build(0,i,id),null)
  for(const [i,id] of ['wardens','wardens','gunners','bombers','bombers'].entries()) assert.equal(b.build(1,i,id),null)
  for(let i=0;i<80;i++) b.spawn('warden',1,32,34,1)
  for(const id of ['ram','ram','wolf','wolf','wolf']) b.spawn(id,0,39,34,1)
  b.front=W/2-6
  b.time=80
  return {b,ai,own:b.sides[1]}
}

test('Jin Sui needs both a real interception and a sustained supply of rams and riders',()=>{
  for(const [map,general,expected] of [['bridges','red-trade',true],['fork','red-trade',true],
    ['double','red-trade',false],['pass','red-trade',false],['bridges','red-fort',false]] as const) {
    const {b,ai}=convoy(map,general)
    assert.equal(ai['mixedConvoy'](),false)
    ai.restore({...ai.state(),foughtConvoy:true})
    assert.equal(ai['mixedConvoy'](),expected)
    if(expected) {
      // The troops are at y=34, on the south road even if their camp is marked for road 1.
      assert.equal(ai['frontage']('trade'),map==='fork'?2:1)
      assert.equal(b.demolish(b.slots[0][1].struct!),null)
      assert.equal(ai['mixedConvoy'](),false)
    }
  }
})

test('a secured bridge buys the bureau and furnace on separate decisions at normal prices, including after resume',()=>{
  const {b,ai,own}=convoy()
  ai.restore({...ai.state(),foughtConvoy:true})
  const price=b.upgradePrice(own.core)!
  own.gold=price-1
  ai.update()
  assert.equal(own.gold,price-1)
  assert.equal(own.core.level,2)
  own.gold++
  b.time+=4
  ai.update()
  assert.equal(own.core.level,3)
  assert.equal(own.gold,0)
  assert.equal(b.unlocked(1,'magmas'),'after')
  b.time+=4
  own.gold=460
  ai.update()
  assert.equal(own.gold,320)
  assert.ok(own.built.has('bureau') && !own.built.has('magmas'))
  assert.match(ai.reports.at(-1)!.text.zh,/城防司/)
  const copy=Battle.resume(b.checkpoint())
  const loaded=new Commander(copy,1,{wit:.6,seed:8549,general:'red-trade'})
  loaded.restore(ai.state())
  for(const [battle,leader] of [[b,ai],[copy,loaded]] as const) {
    battle.time+=4
    leader.update()
    assert.equal(battle.sides[1].gold,0)
    assert.equal(battle.structs.find(s=>s.def?.id==='magmas')!.lane,1)
    assert.match(leader.reports.at(-1)!.text.en,/magma giants/)
  }
  assert.deepEqual(copy.checkpoint(),b.checkpoint())
  assert.deepEqual(loaded.state(),ai.state())
})

test('cutting supplies, losing pressure or losing the screen releases the savings for ordinary defence',()=>{
  const {b,ai,own}=convoy()
  own.starveUntil=81
  assert.equal(ai['fundCounterattack'](),false)
  b.time=81
  b.front=W/2
  assert.equal(ai['fundCounterattack'](),false)
  b.front=W/2-5
  assert.equal(b.demolish(b.slots[1][0].struct!),null)
  assert.equal(ai['fundCounterattack'](),false)
  assert.equal(own.core.level,2)
})

function line(side:Side, map='meadow') {
  const b=field(map)
  b.drawing=true
  for(const [i,id] of (side?['wardens','wardens','flames','court','wardens','furnace']:
      ['talons','talons','wyverns','council','talons','smith']).entries()) {
    assert.equal(b.build(side,i,id),null)
  }
  const [camp,far,battery,hall,other]=b.slots[side].map(slot=>slot.struct!)
  const foe=side?0:1
  for(let i=0;i<2;i++) assert.equal(b.build(foe,i,side?'talons':'wardens'),null)
  b.front=W/2+(side?1:-1)*OVERRUN.lead
  b.time=OVERRUN.after
  return {b,camp,far,battery,hall,other,foe} as const
}

test('only a lethal hit on the straight road disrupts nearby military sites, for either army',()=>{
  for (const side of [0,1] as const) {
    const {b,camp,battery,hall,other,far,foe}=line(side)
    hall.x=camp.x+4; hall.y=camp.y
    other.x=camp.x+DISRUPTION.radius; other.y=camp.y
    battery.jamUntil=b.time+16
    b['batter'](camp,1)
    assert.equal(other.jamUntil,-1)
    b['batter'](camp,camp.hp)
    assert.equal(other.jamUntil,b.time+DISRUPTION.duration)
    assert.equal(far.jamUntil,-1)
    assert.equal(hall.jamUntil,-1)
    assert.equal(battery.jamUntil,b.time+16)
    assert.equal(b.sides[side].core.jamUntil,-1)
    assert.equal(b.sides[foe].stats.razed,1)
    assert.equal(b.fx.find(e=>e.k==='raze')?.b,1)
    assert.equal(Battle.resume(b.checkpoint()).structById(other.id)!.jamUntil,other.jamUntil)
  }
})

test('a marked assault can disrupt a neighbouring camp without a lead, but losing its scouts removes that option',()=>{
  for(const visible of [true,false]) {
    const {b,camp,battery,foe}=line(1)
    b.time-=SIEGE.prepare
    b.front=W/2
    assert.equal(b.besiege(foe,0,0),null)
    b.time+=SIEGE.prepare
    const scout=b.spawn('colossus',foe,W/2,23,0)
    b['spot'](foe)
    assert.ok(b.assault(foe)?.spotted)
    if(!visible){ b.x[scout]=8; b['spot'](foe) }
    b['batter'](battery,battery.hp)
    assert.equal(camp.jamUntil>0,visible)
  }
})

test('an early kill, shared road detour, sale, wear or loss of a support hall cannot halt production',()=>{
  for(const cause of ['early','pass','bridges','sale','wear','hall']){
    const {b,camp,battery,hall}=line(1,cause==='pass'||cause==='bridges'?cause:'meadow')
    if(cause==='early') b.time-=1
    if(cause==='sale') assert.equal(b.demolish(camp),null)
    else if(cause==='wear') b['raze'](camp,false)
    else if(cause==='hall') {hall.x=camp.x;hall.y=camp.y;b['batter'](hall,hall.hp)}
    else b['batter'](camp,camp.hp)
    assert.equal(battery.jamUntil,-1,cause)
  }
})
