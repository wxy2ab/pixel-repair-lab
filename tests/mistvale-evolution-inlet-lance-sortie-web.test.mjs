import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {pack,choose,route,publicModel,player} from '../scripts/mistvale-evolution-inlet-lance-sortie-web.mjs'
import {warm} from '../scripts/mistvale-evolution-inlet-lance-sortie-fit.mjs'
import {old,decide} from '../scripts/mistvale-evolution-inlet-lance-sortie-pick.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const {model}=warm(),table=publicModel(model)
const v={round:1,seat:1,side:0,config:{sides:2,victory:'leaders',mode:'city',size:24,
  race:5,richness:1,fog:'partial',townLimits:{actions:2}}}

test('compressed policy preserves actual votes and strict positive support',()=>{
  assert.deepEqual(table.map((_,k)=>choose(table,k)),['base','base','base','base','base','arrow'])
  for(const {x} of model.rows)assert.equal(choose(table,x.race),decide(model,x,old).routes.auto)
  assert.equal(choose([[0,0]],0),'base')
  assert.equal(choose([[.2,.2]],0),'arrow')
  assert.equal(choose([[.2,.3]],0),'column')
  assert.throws(()=>publicModel({...model,pick:'guarded'}))
})
test('route listens only to the opening seat on limited leader duels',()=>{
  const config={...v.config,get seed(){throw Error('private')},get races(){throw Error('other seats')}}
  assert.equal(route(table,{...v,config}),'arrow')
  for(const change of [{race:2},{sides:3},{sides:4},{townLimits:null},{townLimits:{actions:0}},
    {stages:[{}]},{victory:'eliminate'},{race:6}])
    assert.equal(route(table,{...v,config:{...v.config,...change}}),'base')
  for(const change of [{side:1},{seat:2},{round:2}])assert.equal(route(table,{...v,...change}),'base')
})
test('a chosen fallback persists for the game and consumes no other seat state',()=>{
  const votes=[],ctx={vote:a=>votes.push(a)}
  const next=player(null,table)({},ctx,()=>17)
  assert.equal(next({...v,config:{...v.config,race:2}}),17)
  assert.equal(next(v),17)
  assert.deepEqual(votes,['base'])
})
test('signed standalone bundle rebuilds exactly and excludes raw labels and replay data',async()=>{
  const {folder,model:weights}=await pack(true)
  assert.deepEqual(weights,table)
  assert.ok(weights.length===6&&weights.every(pair=>pair.length===2&&pair.every(Number.isFinite)))
  assert.doesNotMatch(readFileSync(join(folder,'sortie.js'),'utf8'),
    /\b(?:trials|labels|swing|training|replay|winner|trace|terrainHash)\b/i)
})
