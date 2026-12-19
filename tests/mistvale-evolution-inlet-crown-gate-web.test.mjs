import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {digest,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {pack,sandbox,frozen,load,bundle} from '../scripts/mistvale-evolution-inlet-crown-gate-web.mjs'
import {fixtures,seal} from '../scripts/mistvale-evolution-inlet-crown-gate-web-check.mjs'
import {sha} from '../scripts/mistvale-evolution-inlet-crown-gate-web-bundle.mjs'

const eq=assert.deepEqual
const build=pack(true)
test('Crown gate runs only the six public gameplay modules in the live page',async()=>{
  const {receipt,folder}=await build
  eq([receipt.split,receipt.promotion],['search',false])
  eq(Object.keys(receipt.inputs).sort(),['contact-field','entry','inlet-crown-board','inlet-crown-command','inlet-crown-estimate','inlet-crown-gate','inlet-crown-threat'])
  for(const k of Object.keys(receipt.inputs).filter(k=>k!=='entry')){
    const src=new URL('../scripts/mistvale-evolution-'+k+'.mjs',import.meta.url)
    eq(sha(readFileSync(src)),receipt.inputs[k])
  }
  const js=readFileSync(join(folder,'crown-gate.js'),'utf8')
  assert.doesNotMatch(js,/MistvaleGrid|MistvaleFord|\.seed\b|\.rng\b|crown-trial|node:/)
  const api=sandbox(js),M={v1312Model:{},v1312Turn(){}}
  api.install(M)
  eq(M.v1313Model.version,'Inlet CrownGate trial')
  eq(digest(M.v1313Model.weights.campaign),frozen)
  assert.ok(Object.isFrozen(M.v1313Model.weights.campaign))
})
test('non-leaders and campaigns use the existing V13.12 memory, rejecting stale requests',async()=>{
  const {folder}=await build
  const api=sandbox(readFileSync(join(folder,'crown-gate.js'),'utf8'))
  const start=[],M={v1312Model:{},v1312Turn(v,m){
    start.push(m.memory)
    return {next:()=>({kind:'end'})}
  },scenarioMap(){},moves(){},wildAt(){},wildUnits:()=>[],mapOf:()=>({}),v7Supported:()=>true,
    v4Visible:()=>assert.fail('No focus search in this mode')}
  api.install(M)
  for(const config of [{victory:'eliminate'},{victory:'leaders',stages:3}]){
    const v={phase:'playing',config,side:0,ffaId:1,seat:0,round:1}
    const model={...M.v1313Model,memory:{}}
    const current=M.v1313Turn(v,model)
    eq([current.next(v),current.route,current.sentryVote.length,current.sentryChange.length],[{kind:'end'},null,0,0])
    eq(current.next({...v,side:1}),null)
    eq(await M.v1313Turn(v,model,true,()=>false),null)
    const next=M.v1313Turn({...v,round:2},model)
    eq(next.next(),{kind:'end'})
    eq(current.next(v),null)
    assert.equal(start.at(-1),start.at(-2))
  }
  eq(start.length,4)
  assert.notEqual(start[0],start[2])
})
test('the three context heads match verified public features and fail closed if changed',async()=>{
  const {folder}=await build,{weights}=load(),{examples}=fixtures()
  const api=sandbox(readFileSync(join(folder,'crown-gate.js'),'utf8'))
  eq(examples.length,19)
  for(const {q,x} of examples)eq({...api.evaluate(x)},q)
  for(const n of [2,3,4]){
    assert.ok(examples.some(t=>t.x.players===n))
    const changed=structuredClone(weights)
    changed[n].weights[0]+=.01
    await assert.rejects(()=>bundle(changed))
  }
})
test('decision, veto, command stream and terminal agree with the native SEARCH receipts',async()=>{
  const {key,folder}=await build
  const hash='22c382902fbd7b569e1e8b52f85ec55b86d4e64a4dca28fe0709be748ea5dfb9'
  const report=get(folder,'browser-'+hash)
  eq(digest(report),hash)
  eq([report.bundle,report.seal,report.requests,report.split,report.promotion],[key,seal,0,'search',false])
  const {games}=fixtures()
  eq([games.length,report.matches.length,report.commands],[2,2,696])
  for(const [j,{row,data,q,link,seat}] of games.entries()){
    const r=report.matches[j]
    eq([r.i,r.seat,r.source,r.link,r.base,r.actual,r.launch,r.issued,r.q],
      [row.i,seat,row.source,link,row.base,q.allow?row.rush.y:row.base,row.rush.launch,q.allow?row.rush.commands:[],q])
    eq([r.commands,r.browser,r.opponent],[data.trace.length,...[seat,1-seat].map(k=>data.trace.filter(t=>t[0]===k).length)])
  }
  const [veto,rescue]=report.matches
  eq([veto.seen,veto.q.allow,veto.launch.offset,veto.issued,veto.actual],[1,false,431,[],veto.base])
  eq([rescue.seen,rescue.q.allow,rescue.launch.offset,rescue.base.win,rescue.actual.win,rescue.issued.length],[1,true,178,false,true,6])
  eq(rescue.hits.map(t=>[t.offset,t.id,t.hp,t.after]),[[179,5,48,34],[181,6,34,27],[183,13,27,3],[195,2,3,0]])
})
