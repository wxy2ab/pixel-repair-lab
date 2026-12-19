import test from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {distinct,simulationKey,receipt} from '../scripts/mistvale-evolution-harbor-river-distinct.mjs'

const model={schema:1,stage:4,strategyLimit:1,heads:{strategy:{
  margin:.25,trees:[['achoice_battery',0,0,['bchoice_levy',0,0,['ahall',0,1,0]]]]}}}
const item={engine:digest('engine'),driver:digest('game'),terrain:digest('terrain'),
  config:{seed:331,sides:3,fog:'all',races:[2,3,4],victory:'leaders'},
  opponents:[digest('enemy-1'),digest('enemy-2')],seat:1,combat:0,model}
const requests=items=>items.map((input,i)=>({id:'r'+i,input}))
test('only known inactive stage and note metadata can be elided',()=>{
  const a=structuredClone(item),b=structuredClone(item),c=structuredClone(item)
  a.model.heads.strategy.trees[0][3][3][0]='arisk'
  b.model.heads.strategy.margin=.2500000000000001
  c.model.strategyLimit=2
  const d={...item,model:{...model,note:'separately fitted',stage:24}}
  const p=distinct(requests([item,a,b,c,d]))
  assert.equal(p.queue.length,4)
  assert.deepEqual(p.labels.map(t=>t.job),[0,1,2,3,0])
  assert.equal(p.labels[4].id,'r4')
  assert.equal(p.queue[0].input.model.stage,4)
  assert.equal(d.model.stage,24)
})
test('new opponents, position, engine, observation rules, random seeds and streams always retain their own simulation',()=>{
  const changed=[
    {engine:digest('other')},{driver:digest('different version')},{seat:0},{combat:1},
    {terrain:digest('second')},{opponents:item.opponents.toReversed()},
    {opponents:[item.opponents[0],digest('unknown')]},{extra:{replayEpoch:2}},
    ...[{seed:332},{fog:'partial'},{races:[4,2,3]},{victory:'eliminate'},{townLimits:{actions:1}}]
      .map(overrides=>({config:{...item.config,...overrides}}))
  ].map(t=>({...item,...t}))
  assert.equal(distinct(requests([item,...changed])).queue.length,changed.length+1)
})
test('reuse a checked receipt only in the same context and reject damaged or conflicting records',()=>{
  const past=receipt(item,{link:digest('native replay')})
  const d={...item,model:{...model,stage:24}}
  const fresh={...item,combat:256}
  const work=requests([d,fresh,fresh])
  const out=distinct(work,[past])
  assert.equal(out.queue.length,1)
  assert.deepEqual(out.labels[0].evidence,past.evidence)
  assert.deepEqual(out.labels.slice(1).map(t=>t.job),[0,0])
  assert.throws(()=>distinct(work,[{...past,input:fresh}]),/Stale receipt/)
  assert.throws(()=>distinct(work,[{...past,evidence:{link:digest('other')}}]),/Stale receipt/)
  assert.throws(()=>distinct(work,[past,receipt(item,{link:digest('wrong')})]),/Conflicting evidence/)
})
test('reject keys with missing context and lossy values before assigning jobs',()=>{
  for(const q of [{seat:-1},{seat:3},{opponents:[]},{combat:-1},{engine:'unknown'},
    {model:{...model,drop:undefined}},{model:{...model,tree:()=>1}},{extra:Number.NaN},
    {extra:1n},{extra:new Map()},{extra:Infinity},{extra:-0},{config:{...item.config,seed:0}}])
    assert.throws(()=>simulationKey({...item,...q}))
  const [p]=requests([item])
  assert.throws(()=>distinct([p,p]),/Repeated request id/)
})
