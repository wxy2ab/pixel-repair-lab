import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {core} from '../scripts/mistvale-evolution-campaign-trials.mjs'
import {frozen} from '../scripts/mistvale-evolution-sentinel-fit.mjs'
import {candidate,render,kernel} from '../scripts/mistvale-evolution-sentinel-export.mjs'
import {publicOnly,observation,verifyProposal} from '../scripts/mistvale-evolution-sentinel-browser.mjs'

test('frozen Sentinel candidate is the only new model in both standalone pages',()=>{
  const {key,model}=frozen(),{shared}=core()
  assert.equal(key,candidate)
  const {html,ffa,hash}=render(shared,model)
  assert.equal(hash,digest({shared,gate:model}))
  for(const page of [html,ffa]){
    assert.ok(page.includes('name="mistvale-sentinel-model" content="'+hash+'"'))
    assert.equal(page.split('session.start??=sentinel(').length,2)
    assert.ok(page.includes("T('领主避险实验','Sentinel trial')"))
    assert.doesNotMatch(page,/<script\s+src=|search-[567]-\d+|\bsentinel-trials\b/i)
  }
  assert.doesNotMatch(html,/M\.marchFfaHeroes=/)
  assert.match(ffa,/M\.marchFfaHeroes=/)
  assert.throws(()=>render(shared,{...model,timing:true}))
  assert.throws(()=>render(shared,{...model,danger:{...model.danger,labels:[1]}}))
})
test('public proposal API can run without Node, a trace, a training alarm or a map registry',()=>{
  const M={v4Visible:v=>v,v1313Model:{weights:{campaign:{gate:{}}}}}
  const source=kernel()
  assert.doesNotMatch(source,/\b(require|import|workerData|readFileSync|frozen|timing|simulator|traceHash)\b/)
  runInNewContext(source,{M})
  assert.equal(M.sentinelProposal({side:0,round:2}),null)
  assert.equal(M.sentinelProposal({side:1,round:10}),null)
})
test('send only visible seats and a neutral generator, rejecting hidden fields even when nested',()=>{
  const v={seed:125,ffaId:1,side:0,seat:0,config:{seed:119,fog:'off'},
    units:[{id:10},{id:11}],gold:[22,0],eco:{stocks:[{gem:2},{gem:0}]},
    commands:[{points:3},{points:0,used:false}]}
  let visible=0
  const M={v4Visible:s=>{visible++;return {...s,units:s.units.slice(0,1)}}}
  const clean=observation(M,v)
  assert.equal(visible,1)
  assert.deepEqual(clean.units,[{id:10}])
  assert.deepEqual([clean.seed,clean.config.seed,v.seed,v.config.seed],[0,0,125,119])
  for(const invalid of [{rng:0},{seat:1},{fog:{}},{gold:[22,19]},
    {eco:{stocks:[{gem:2},{gem:4}]}},{eco:{...v.eco,rng:44}}])
    assert.throws(()=>observation(M,{...v,...invalid}))
  for(const secret of ['labels','winner','rng','trace','events','proof','replay','seed','weights','timing'])
    assert.throws(()=>publicOnly({nested:[{[secret]:123}]}))
})
test('matching a legal movement alone cannot hide different risk, gain or observation features',()=>{
  const action={kind:'move',id:2,x:5,y:8,z:0}
  const proposal={action,gain:1.5,risk:.48,x:[1.25,2,.45]}
  const event={...proposal,original:{kind:'end'},offset:74}
  assert.equal(verifyProposal({action,proposal},event),digest(proposal))
  for(const delta of [{risk:1},{gain:1},{x:[1,2,.45]},{action:{...action,x:7}}])
    assert.throws(()=>verifyProposal({action,proposal:{...proposal,...delta}},event))
  assert.throws(()=>verifyProposal({action:{...action,id:3},proposal},event))
})
