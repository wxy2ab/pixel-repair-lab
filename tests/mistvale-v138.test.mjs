import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v138-runtime.mjs'
import {sample,schedule,panel,json} from '../scripts/mistvale-v138-maps.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {reward} from '../scripts/fit-mistvale-v138.mjs'

test('Procedural tasks use independent streams, cover all factions and balance rotating seats',()=>{
  const cases=Array.from({length:120},(_,i)=>sample(1,i))
  assert.deepEqual(cases,Array.from({length:120},(_,i)=>sample(1,i)))
  assert.notEqual(cases[0].config.seed,sample(2,0).config.seed)
  const boards=schedule('random')
  for(const n of [2,3,4]){
    const jobs=boards.filter(t=>t.config.sides===n)
    for(let r=0;r<6;r++)for(let k=0;k<n;k++)
      assert.equal(jobs.filter(t=>t.seat===k&&t.config.races[k]===r).length,6)
  }
  assert.ok(schedule('tide').every(t=>t.config.races[t.seat]===4))
  assert.ok(schedule('shift').every(t=>t.config.fog==='all'&&t.config.townLimits.trade===1))
})

test('A surviving timeout has less value than a win and more than elimination',()=>{
  const result={winner:null,outAt:[null,30],reason:'timeout'}
  assert.ok(reward(result,0)<reward({...result,winner:0},0))
  assert.ok(reward(result,0)>reward(result,1))
  assert.equal(reward({...result,winner:1,reason:'expedition'},0),0)
})

test('The forest can pick different plans in the same round, without a seed, seat or race',()=>{
  const f={round:18,pressure:1,troops:4,slot:1,left:9,contact:2,threats:1}
  const w={trees:{levy:[['pressure',1,.2,0]],intercept:[['pressure',1,.1,.4]]}}
  assert.equal(M.v138Pick(f,w),'levy')
  assert.equal(M.v138Pick({...f,pressure:4},w),'intercept')
  assert.equal(M.v138Pick({...f,contact:0,pressure:4},w),'reserve')
  assert.equal(M.v138Pick({...f,contact:0,pressure:4,seed:1,seat:2,race:0},w),'reserve')
})

test('A plan survives cloned turns, ignores duplicate queries and cancels before issuing orders',async()=>{
  const game=open(sample(1,0).config)
  try{
    let v=game.view()
    const calls=[],model={choose:x=>{calls.push(x);return 'guard'}}
    for(let round=5;round<=10;round++){
      const next=structuredClone(v)
      next.round=round
      M.v138Carry(v,next)
      v=next
      assert.equal(M.v138Turn(v,model).plan.name,'guard')
      assert.equal(M.v138Turn(v,model).plan.name,'guard')
    }
    assert.deepEqual(calls.map(t=>t.round),[5,10])
    M.v138Carry(v)
    assert.equal(await M.v138Turn(v,model,true,()=>false),null)
    let running=true
    const driver=await M.v138Turn(v,model,true,()=>running)
    running=false
    assert.equal(driver.next(v),null)
    assert.equal(calls.length,3)
    for(const x of calls)for(const k of ['seed','terrainHash','map','race','seat','enemy','winner','rng'])
      assert.ok(!(k in x))
  }finally{game.dispose()}
})

test('The shipped policy is bounded and makes genuine switches in actual games',()=>{
  assert.ok(JSON.stringify(M.v138Model.weights).length<180000)
  const games=panel('random/final')
  const traces=games.map(t=>t.trace.filter(x=>x.round>=5))
  assert.ok(traces.some(a=>new Set(a.map(t=>t.name)).size>1))
  assert.ok(traces.some(a=>a.some(t=>t.round>35&&t.name!=='reserve')))
  assert.deepEqual(M.v138Model.weights,json('repair/model-'+M.v138Model.weights.repairs).weights)
})
