import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v10-runtime.mjs'
import {wide10} from '../scripts/mistvale-v10-drills.mjs'

// Use only training/development openings. No score or evaluation files are read.
const openings=[12000,12049,14000,12052,12066]
function masked(source){
  const s=structuredClone(source)
  function deny(object,key){
    Object.defineProperty(object,key,{get(){assert.fail('Read private '+key)}})
  }
  deny(s,'seed')
  deny(s,'rng')
  deny(s.eco,'rng')
  for(const u of s.units){
    if(!u.side||M.explored(s,u))continue
    for(const key of ['type','hp','xp','branch','gear','training','mp'])deny(u,key)
  }
  return s
}

// Like the browser, replace the live object after each legal order. Read
// actual limits before handoff because the engine resets counters on end.
function orders(start,turn,protect=false){
  assert.ok(turn)
  const limits=M.townLimits(start),commands=[]
  let live=structuredClone(start)
  while(live.phase==='playing'&&!live.side&&live.round===start.round){
    const next=structuredClone(live)
    const a=turn.next(protect?masked(live):live)
    assert.deepEqual(live,next)
    assert.ok(a&&commands.length<6*live.units.length+150)
    if(a.kind==='economy')assert.ok(M.economy.quote(live,a))
    assert.ok(M.act(next,a),JSON.stringify(a))
    assert.ok(M.valid(next))
    if(!next.side){
      const used=M.townCounts(next)
      assert.ok(!limits.actions||used.actions<=limits.actions)
      assert.ok(!limits.trade||used.trade<=limits.trade)
    }
    commands.push(a)
    live=next
  }
  assert.ok(commands.length)
  assert.equal(turn.next(live),null)
  return commands
}

test('V10 opens with its published model and only needs visible features and orders',()=>{
  assert.ok(M.v10Model)
  assert.equal(M.v10Names[0],'reserve')
  const weights=JSON.stringify(M.v10Model)
  for(const index of openings){
    const {s}=wide10(index),before=structuredClone(s)
    assert.equal(s.config.fog,'all')
    assert.equal(s.gold.length,4)
    const enemies=s.units.filter(u=>u.side)
    assert.ok(enemies.length&&enemies.every(u=>!M.explored(s,u)))
    const x=M.v10Context(masked(s))
    assert.ok(x.length&&x.every(Number.isFinite))
    assert.deepEqual(x,M.v10Context(s))
    const normal=M.v10Turn(s),guarded=M.v10Turn(masked(s),M.v10Model,true)
    assert.ok(normal&&guarded)
    assert.ok(Number.isInteger(normal.index)&&M.v10Names[normal.index])
    assert.equal(normal.plan.name,M.v10Names[normal.index])
    assert.equal(guarded.index,normal.index)
    assert.deepEqual(orders(s,guarded,true),orders(s,normal))
    assert.deepEqual(s,before)
  }
  assert.equal(JSON.stringify(M.v10Model),weights)
})

test('V10 risk estimates only see friendly units at unopened fog boundaries',()=>{
  for(const index of openings){
    const {s}=wide10(index)
    function risks(live){
      const c=M.v7Context(M.v4Visible(live))
      assert.equal(c.foes.length,0)
      assert.ok(c.line.length)
      return c.line.map(u=>M.v10RiskFactors(c,u))
    }
    const features=risks(masked(s))
    assert.ok(features.every(row=>row.length&&row.every(Number.isFinite)))
    assert.deepEqual(features,risks(s))
  }
})

test('V10 keeps V9 orders on open, partial-fog and three-army maps',()=>{
  const {s:base}=wide10(12000)
  for(const override of [{fog:'off'},{fog:'partial'},{sides:3}]){
    const s=M.createExpedition({...base.config,...override})
    assert.ok(M.v7Supported(s))
    const prior=orders(s,M.v9Turn(s))
    assert.deepEqual(orders(s,M.v10Turn(s)),prior)
  }
})

test('V10 reserves and supply guides respect a partially spent town and trade budget',()=>{
  const {s}=wide10(12049)
  assert.deepEqual([M.townLimits(s).actions,M.townLimits(s).trade],[2,1])
  const buy={kind:'economy',op:'buy',type:'wood',amount:1}
  assert.ok(M.act(s,buy))
  assert.deepEqual([M.townCounts(s).actions,M.townCounts(s).trade],[1,1])
  assert.ok(M.townBlocked(s,'trade'))
  const prior=orders(s,M.v9Turn(s))
  let spentLastSlot=false
  for(let k=0;k<=6;k++){
    const turn=M.v10Guide(masked(s),k)
    assert.equal(turn.index,k)
    assert.equal(turn.plan.name,M.v10Names[k])
    const commands=orders(s,turn,true)
    if(!k)assert.deepEqual(commands,prior)
    const town=commands.filter(a=>a.kind==='economy')
    assert.ok(town.length<=1)
    assert.ok(town.every(a=>a.op!=='buy'&&a.op!=='sell'))
    if(town.length)spentLastSlot=true
  }
  assert.ok(spentLastSlot)
  assert.deepEqual([M.townCounts(s).actions,M.townCounts(s).trade],[1,1])
})

test('V10 can stop reserve search after planning has begun',async()=>{
  const {s}=wide10(12000),before=structuredClone(s)
  let checks=0
  const turn=await M.v10Guide(s,0,()=>++checks<2)
  assert.equal(turn,null)
  assert.ok(checks>=2)
  assert.deepEqual(s,before)
})

test('V10 cancellation leaves the live army untouched and resume matches synchronous play',async()=>{
  const {s}=wide10(14000),before=structuredClone(s)
  assert.equal(await M.v10Turn(s,M.v10Model,true,()=>false),null)
  for(const k of [0,3,5,6])assert.equal(await M.v10Guide(s,k,()=>false),null)
  assert.deepEqual(s,before)
  const live=await M.v10Turn(s,M.v10Model,true,()=>true)
  const normal=M.v10Turn(s)
  assert.equal(live.index,normal.index)
  assert.deepEqual(orders(s,live),orders(s,normal))
  assert.deepEqual(s,before)
})
