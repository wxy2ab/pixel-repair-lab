import assert from 'node:assert/strict'
import test from 'node:test'
import {width} from '../scripts/mistvale-evolution-inlet-splice-timing-policy.mjs'
import {compile,publicModel,frozen,trained} from '../scripts/mistvale-evolution-inlet-splice-timing-web.mjs'
import {contest} from '../scripts/mistvale-evolution-inlet-splice-timing-web-check.mjs'
import {sandbox} from '../scripts/mistvale-evolution-inlet-watchtower-web.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'

test('only a dense, finite 289-feature student and margin are accepted',()=>{
  const {model,receipt}=frozen()
  assert.equal(width,289)
  assert.equal(digest(model),receipt.model)
  assert.notEqual(model.weights,publicModel(model).weights)
  for(const bad of [{seat:2},{winner:3},{margin:Infinity},{weights:Array(width)},
    {weights:model.weights.slice(0,49)},{weights:[NaN,...model.weights.slice(1)]}])
    assert.throws(()=>publicModel({...model,...bad}))
})
test('no SEARCH map id, choice index, label or reference in the inference bundle',async()=>{
  const {model,receipt}=frozen()
  const js=await compile(model)
  for(const token of [trained,receipt.source,'468050','strike-17-protect','selfplay-loop','labels.json'])
    assert.ok(!js.includes(token))
  assert.doesNotMatch(contest.toString(),/468050|3326|strike-17|replay|archive|checkpoint/)
  const M={v1312Model:{version:'13.12'},v1312Turn(){}}
  sandbox(js,'MistvaleTiming').install(M)
  assert.equal(digest(M.v1313Model.weights.campaign),receipt.model)
})
test('an interaction term can defer a legal choice across rounds, then spend the budget once',async()=>{
  const weights=Array(width).fill(0)
  // phase times agreement of the trade/protect proposals
  weights[49+7*24]=1
  const api=sandbox(await compile({margin:.5,weights}),'MistvaleTiming')
  const a={kind:'attack',id:1,target:2,attack:0}
  const M={v7Supported:()=>true,v1312Model:{version:'13.12'},v1312Turn:()=>({next:()=>a}),
    v4Visible:x=>x,mapOf:()=>({tiles:['...'],w:3,h:1}),scenarioMap(){},moves(){},wildUnits:()=>[],wildAt(){},
    stats:()=>({reach:2,attacks:[{reach:2}]}),distance:(u,v)=>Math.abs(u.x-v.x),sight:()=>true,
    preview:()=>({}),forecast:()=>({}),formation:()=> 'line',
    exchangeOdds:(_u,t)=>({dealt:t.id===3?24:1,taken:0,kill:0,loss:0,revive:0,enemyRevive:0})}
  api.install(M)
  const state={round:1,config:{sides:2,fog:'off'},ffaId:1,side:0,seat:0,phase:'playing',
    units:[1,2,3].map((id,x)=>({id,x,y:0,hp:40,side:+!!x}))}
  const late={...state,round:30}
  for(const object of [state.config,state,late]){
    for(const key of ['seed','rng','winner','outAt','ordinal','offset'])
      Object.defineProperty(object,key,{get(){throw Error('Forbidden '+key)}})
  }
  const early=M.v1313Turn(state)
  assert.equal(early.next(state).target,2)
  M.v1313Carry(state,late)
  const turn=M.v1313Turn(late)
  assert.equal(turn.next(late).target,3)
  assert.equal(turn.changes.length,1)
  assert.equal(early.next(state),null)
  assert.equal(M.v1313Turn(late).next(late).target,2)
  assert.equal(api.opponent(M)(late).next(late).target,2)
})
