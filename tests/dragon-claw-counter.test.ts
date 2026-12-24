import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle } from '../src/web/minigames/dragon-claw/engine'
import { Commander, playOut } from '../src/web/minigames/dragon-claw/commander'
import { aidById, unitById } from '../src/web/minigames/dragon-claw/content'
import { freeBattle, getLevel } from '../src/web/minigames/dragon-claw/levels'

function setup(side:0|1, general?:string, wit=.6) {
  const spec = freeBattle({side, band:'medium', map:'bridges', mirror:false, twist:'none'},8001)
  const b = new Battle(spec.config,spec.seed)
  const foe = new Commander(b,side ? 0 : 1,{seed:spec.seed,wit,general})
  return {b,foe}
}

test('riders retain their light backline bonus without shredding shield troops', () => {
  const hit = (target:string) => {
    const {b}=setup(0)
    b.spawn('wolf',0,38,12)
    const defender=b.spawn(target,1,39,12)
    for (let i=0;i<8 && b.hp[defender]===b.max[defender];i++) b.step()
    const dealt=b.max[defender]-b.hp[defender]
    assert.ok(dealt>0)
    return dealt
  }
  const shield=hit('warden')
  assert.ok(Math.abs(hit('gunner')/shield - 1.25)<.0001)
  assert.ok(Math.abs(hit('boar')/shield - 1)<.0001)
  assert.equal(unitById.get('wolf')!.vs?.building,.4)
})

function charge(b:Battle,stables=2) {
  assert.equal(b.summon(0,'wolfpack'),null)
  for(let i=0;i<stables;i++) assert.equal(b.build(0,i,'wolves'),null)
}

test('a lone stable with summoned riders does not trigger the emergency screen, nor does classic or easy AI', () => {
  for(const [name,wit,count] of [['red-rush',.6,1],[undefined,1,2],['red-sky',.3,2]] as const) {
    const {b,foe}=setup(0,name,wit)
    charge(b,count)
    playOut(b,[foe],18)
    assert.ok(!foe.reports.some(r=>r.phase==='watch'))
  }
})

test('a rush draws scouts before a paid counter. A feint withdrawn during the warning cancels it', () => {
  const {b,foe}=setup(0,'red-fort')
  charge(b)
  playOut(b,[foe],4,()=>foe.reports.at(-1)?.phase==='watch')
  const screen=foe.state().screen!
  assert.ok(screen.ready>b.time && !screen.active)
  assert.equal(b.demolish(b.slots[0][1].struct!),null)
  playOut(b,[foe],12)
  assert.ok(foe.reports.some(r=>r.phase==='release'))
  assert.ok(!foe.reports.some(r=>r.phase==='counter'))
  assert.equal(foe.state().screen,null)
})

test('a blocked camp can still call a paid reserve. Scouting survives a save and affects only new squads', () => {
  const {b,foe}=setup(0,'red-fort')
  charge(b)
  assert.equal(b.summon(0,'blockade'),null)
  playOut(b,[foe],4,()=>foe.reports.at(-1)?.phase==='watch')
  const guardLane=1-foe.state().screen!.lane
  const veteran=b.spawn('warden',1,72,12,guardLane)
  const loaded=Battle.resume(b.checkpoint())
  const other=new Commander(loaded,1,{general:'red-fort',wit:.6,seed:8001})
  other.restore(foe.state())
  const points=b.sides[1].points
  playOut(b,[foe],13,()=>foe.reports.at(-1)?.phase==='counter')
  const response=foe.state().screen!
  assert.ok(response.active)
  assert.ok(b.time>=response.ready && b.time < b.sides[1].jamUntil)
  assert.ok(b.sides[1].aidReady.giants && b.sides[1].aidReady.sabotage)
  assert.equal(points-b.sides[1].points,aidById.get('giants')!.points+aidById.get('sabotage')!.points)
  assert.ok(response.previous.length>0)
  for(const [id] of response.previous) assert.equal(b.structById(id)?.lane,response.lane)
  assert.ok(b.alive[veteran])
  const snapshot=b.checkpoint().state
  assert.ok('lane' in snapshot && snapshot.lane instanceof Uint8Array)
  assert.equal(snapshot.lane[veteran],guardLane)
  playOut(b,[foe],50)
  playOut(loaded,[other],50)
  assert.equal(foe.reports.filter(r=>r.phase==='counter').length,1)
  assert.ok(foe.reports.some(r=>r.phase==='release'))
  assert.deepEqual(foe.state(),other.state())
  assert.deepEqual(b.checkpoint(),loaded.checkpoint())
  const legacy=other.state()
  delete legacy.screen
  other.restore(legacy)
  assert.equal(other.state().screen,null)
})

test('blue scouts check explosive columns but allow two supporting bomb works', () => {
  for(const camps of [2,3]) {
    const {b,foe}=setup(1,'blue-fort')
    assert.equal(b.summon(1,'treasury'),null)
    for(let i=0;i<camps;i++) assert.equal(b.build(1,i,'bombers'),null)
    playOut(b,[foe],22)
    assert.equal(foe.reports.some(r=>r.phase==='counter'),camps===3)
    if(camps===3) {
      const {built,aidReady}=b.sides[0]
      assert.ok(built.has('galers') && built.has('wyverns'))
      assert.ok(aidReady.statues && aidReady.blockade && aidReady.airdrop)
      assert.ok(!aidReady.wolfpack)
    }
  }
})

test('a veteran pays for a blockade against a standing shield and crossbow line, not against unsupported shields', () => {
  for (const n of [21,25]) {
    const spec=getLevel(n)
    const b=new Battle(spec.config,spec.seed)
    const pilot=new Commander(b,0,{seed:spec.seed+17,wit:1,steward:true})
    const before=b.sides[0].points
    playOut(b,[pilot],1.2)
    assert.equal(!!b.sides[0].aidReady.blockade,n===25)
    if(n===25) assert.equal(before-b.sides[0].points,aidById.get('blockade')!.points)
    playOut(b,[pilot],5)
    assert.equal(!!b.sides[0].aidReady.famine,n===25)
    if(n===25) {
      assert.ok(b.sides[1].starveUntil > b.time && b.sides[1].jamUntil > b.time)
      assert.equal(before-b.sides[0].points,aidById.get('blockade')!.points + aidById.get('famine')!.points)
    }
  }
})
