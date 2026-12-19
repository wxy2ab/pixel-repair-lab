import test from 'node:test'
import assert from 'node:assert/strict'
import {departure,team} from '../scripts/mistvale-evolution-inlet-column.mjs'
import {replace,learn} from '../scripts/mistvale-evolution-inlet-redirect.mjs'
import {performance} from '../scripts/mistvale-evolution-inlet-progress.mjs'
import {candidates} from '../scripts/mistvale-evolution-inlet-volley.mjs'
import {choice} from '../scripts/mistvale-evolution-inlet-exchange.mjs'

test('preserve the first movement, substitute before the refill, never fork on a rival turn',()=>{
  const trace=[[2,3,{kind:'move'}],[0,3,{kind:'move'}],[0,3,{kind:'use',item:'elixir'}],
    [0,3,{kind:'move'}],[0,3,{kind:'attack'}]]
  assert.deepEqual(departure(trace,0,4),{round:3,cut:2})
  assert.equal(departure(trace,2,4),undefined)
  assert.equal(departure(trace,0,1),undefined)
})
test('companion rankings respect armor and range, with no double assignment',()=>{
  const P={formation:u=>u.type,distance:()=>5}
  const line=['rider','armor','archer','leader'].map((type,i)=>({type,id:i,mp:2,hp:30}))
  const range=new Map(line.map(u=>[u,{mp:4,reach:u.type==='archer'?3:1,attacks:[{damage:8,strikes:3}]}]))
  const select=mode=>team(P,{line,range},line[0],{},mode)
  assert.deepEqual(select('solo'),[0])
  assert.deepEqual(select('screen'),[0,1])
  assert.deepEqual(select('bow'),[0,2])
  assert.deepEqual(select('column'),[0,1,2])
  line[1].acted=true
  assert.deepEqual(select('column'),[0,2])
})
test('an unreachable intervention can be replaced only when the prior has no event',()=>{
  const ranking=['stores','early','reserve'],trials=['selector','stores','wheel']
  assert.deepEqual(replace(trials,true,'prior',ranking),trials)
  assert.deepEqual(replace(trials,false,'stores',ranking),trials)
  assert.deepEqual(replace(trials,false,'prior',ranking),['early','stores','reserve'])
  assert.deepEqual(replace(['wheel','chase','cache'],false,'prior',ranking),ranking)
  assert.deepEqual(trials,['selector','stores','wheel'])
})
test('redirect ranking uses paid results, split by player count and original outcome',()=>{
  const prior={win:false,hash:'a'},extra={early:prior,reserve:{win:true,hash:'b'}}
  const history=[{players:3,prior,extra}]
  assert.equal(learn(history,3,false)[0],'reserve')
  assert.equal(learn(history,4,false)[0],'early')
  assert.equal(learn(history,3,true)[0],'early')
  const s=performance([{results:{base:prior,...extra},trials:['early','reserve'],calendar:'early',active:'base',duplicate:true}])
  assert.equal(s.first,0)
  assert.equal(s.additional,1)
})
test('target only incomplete kills and never count the same attack signature twice',()=>{
  const report={own:[{removed:true,offset:10},{left:8,round:3,offset:12},{left:4,round:4,offset:20}]}
  const picks=candidates([{report},{report},{report,duplicate:true}])
  assert.deepEqual(picks.map(t=>t.shots),[3,2])
  assert.equal(choice({preview:()=>null},{units:[{id:1},{id:2}]},{id:1,target:2}),undefined)
})
