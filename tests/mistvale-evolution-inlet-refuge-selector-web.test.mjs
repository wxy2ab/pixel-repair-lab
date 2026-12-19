import test from 'node:test'
import assert from 'node:assert/strict'
import {compile,names,project} from '../scripts/mistvale-evolution-inlet-refuge-selector-web.mjs'
import {fixture,compare} from '../scripts/mistvale-evolution-inlet-refuge-selector-web-check.mjs'
import {boundary,fit} from '../scripts/mistvale-evolution-inlet-refuge-selector-web-fit.mjs'
import {select} from '../scripts/mistvale-evolution-inlet-refuge-retry-learn.mjs'
import {sandbox} from '../scripts/mistvale-evolution-inlet-watchtower-web.mjs'
import {sha} from '../scripts/mistvale-evolution-inlet-harbor-pair-web.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'

const weights=()=>Object.fromEntries(names.map(k=>[k,{live:Array(31).fill(0)}]))
const load=js=>sandbox(js,'MistvaleRefugeSelector')
test('only complete SEARCH prefixes inside the fixed pilot boundary are accepted',()=>{
  for(const i of [-1,1.5,72,359,NaN])assert.throws(()=>boundary(i))
  assert.deepEqual(boundary(71).sort((a,b)=>a-b),Array.from({length:72},(_,i)=>i))
  assert.deepEqual(boundary(52).slice(0,4),[54,18,27,0])
  assert.ok(!boundary(52).includes(53))
})
test('inference requires exactly twelve finite 31-element live heads',()=>{
  const model=weights()
  assert.notEqual(project(model).v1.live,model.v1.live)
  for(const bad of [{winner:0},{v0:{...model.v0,search:[]}}, {v5:{live:Array(31)}},
    {v2:{live:[NaN,...model.v2.live.slice(1)]}},{v3:{live:model.v3.live.slice(1)}}])
    assert.throws(()=>project({...model,...bad}))
})
test('every tactic can win the live selection, with strict threshold and stable ties',async()=>{
  const model=weights()
  for(const [i,k] of names.entries())model[k].live[i]=1
  const api=load(await compile(model))
  assert.equal(api.decide(null),'base')
  for(const [i,k] of names.entries()){
    const v=Array(31).fill(0)
    v[i]=.04
    assert.equal(api.decide(v),'base')
    v[i]=.041
    assert.equal(api.decide(v),k)
    v[0]=.041
    assert.equal(api.decide(v),names[0])
  }
})
test('relearn from closed map 52 and compare the exact inference weights, without encoding the next map',async()=>{
  const {model,receipt}=fit(52)
  assert.equal(receipt.seats,23)
  assert.equal(receipt.maps.length,8)
  assert.equal(receipt.weights,'d292a4972d36a72de8908e2681b27c2655baa5de8617f1cccb367a008fce7db6')
  const js=await compile(model),api=load(js)
  for(const x of [js,fixture()]){
    for(const token of [receipt.chain,receipt.rows,receipt.full,'468053','1453407427','refuge-retry','ticket','checkpoint'])
      assert.ok(!x.includes(token),token)
  }
  const M={v1312Model:{version:'13.12'},v1312Turn(){}}
  api.install(M)
  const installed=M.v1313Model.weights.campaign
  assert.equal(digest(installed),receipt.weights)
  assert.ok(Object.isFrozen(installed)&&Object.isFrozen(installed.v5.live))
  for(let i=0;i<80;i++){
    const v=Array.from({length:31},(_,q)=>Math.sin((q+1)*(i+1)))
    assert.equal(api.decide(v),select(model,v))
  }
})
test('the match comparison checks the selected tactic and every opposing command',()=>{
  const tiles=['...'],action={kind:'move',id:1,x:1,y:0},trace=[[0,4,action],[1,4,{kind:'end'}]]
  const orders=[[{stage:'command/vanguard',index:1,round:4,action,offset:0}],[]]
  const result={winner:1,commands:[1,1]},hash=sha(trace.map(a=>JSON.stringify(a)+'\n').join(''))
  const one={data:{combat:10,terrain:digest(tiles),trace,hash,result},orders}
  const actual={tiles,combat:10,trace,result,orders,controlled:1}
  assert.equal(compare(one,actual,0,'v1').events,1)
  assert.throws(()=>compare(one,actual,0,'v3'))
  const bad=structuredClone(actual)
  bad.trace[1][2].kind='move'
  assert.throws(()=>compare(one,bad,0,'v1'))
})
