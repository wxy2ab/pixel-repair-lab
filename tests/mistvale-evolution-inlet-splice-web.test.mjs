import test from 'node:test'
import assert from 'node:assert/strict'
import {width} from '../scripts/mistvale-evolution-inlet-splice-student.mjs'
import {publicModel,compile} from '../scripts/mistvale-evolution-inlet-splice-web.mjs'
import {compare} from '../scripts/mistvale-evolution-inlet-splice-web-check.mjs'
import {sandbox} from '../scripts/mistvale-evolution-inlet-watchtower-web.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'

const model={weights:[1,...new Array(width-1).fill(0)],margin:.1}
test('reject hidden metadata, sparse or malformed coefficients',()=>{
  const m=publicModel(model)
  assert.notEqual(m.weights,model.weights)
  assert.deepEqual(m,model)
  for(const patch of [{seat:0},{weights:new Array(width)},{weights:model.weights.slice(1)},
    {weights:[Infinity,...model.weights.slice(1)]},{margin:NaN}])
    assert.throws(()=>publicModel({...model,...patch}))
})
test('bare V13.12 rivals and a single retarget across board copies and rounds',async()=>{
  const code=await compile(model),api=sandbox(code,'MistvaleSplice')
  assert.doesNotMatch(code,/Shoal|468004|splice-lab|new-1/)
  const v={config:{sides:2,fog:'off'},ffaId:1,side:0,seat:0,phase:'playing',round:1,
    units:[1,2,3].map((id,x)=>({id,x,y:0,hp:40,side:+!!x}))}
  const memories=new Set(),base={kind:'attack',id:1,target:2,attack:0}
  const M={v7Supported:()=>true,v1312Model:{version:'13.12'},v1312Turn(_v,rival){
    memories.add(rival.memory)
    return {next:()=>base}
  },mapOf:()=>({tiles:['...'],w:3,h:1}),scenarioMap(){},moves(){},wildUnits:()=>[],wildAt(){},
    distance:(a,b)=>Math.abs(a.x-b.x),stats:()=>({attacks:[{reach:2}],reach:2}),formation:()=> 'line',
    v4Visible:x=>x,sight:()=>true,preview:()=>({}),forecast:()=>({}),
    exchangeOdds:(_u,t)=>({dealt:t.id===3?22:1,taken:0,kill:0,loss:0,revive:0,enemyRevive:0})}
  api.install(M)
  const turn=M.v1313Turn(v)
  assert.equal(turn.next(v).target,3)
  assert.equal(turn.changes.length,1)
  const copy=structuredClone(v)
  M.v1313Carry(v,copy)
  assert.equal(M.v1313Turn(copy).next(copy).target,2)
  copy.round++
  assert.equal(M.v1313Turn(copy).next(copy).target,2)
  assert.equal(turn.next(v),null)
  assert.equal(memories.size,1)
  assert.equal(api.opponent(M)(copy).next(copy).target,2)
  assert.equal(memories.size,2)
  M.v1313Carry(copy)
  assert.equal(M.v1313Turn(copy).next(copy).target,3)
})
test('parity requires opponent turns, event records and the entire final result',()=>{
  const action={kind:'attack',id:7,target:6},trace=[[0,3,action],[1,3,{kind:'end'}]]
  const orders=[[{stage:'command/watchtower',why:'trade',event:{prior:{}},round:3,offset:0,action}],[]]
  const tiles=['..'],result={commands:[1,1],winner:0},combat=3
  const one={orders,data:{trace,result,combat,terrain:digest(tiles),hash:'example'}}
  const sample={trace,result,orders,combat,tiles,controlled:1}
  assert.equal(compare(one,sample,0).total,2)
  for(const patch of [{trace:trace.slice(0,1)},{orders:[[],[]]},{controlled:0},
    {result:{...result,winner:1}}])assert.throws(()=>compare(one,{...sample,...patch},0))
})
