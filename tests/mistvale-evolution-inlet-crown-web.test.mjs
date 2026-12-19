import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {digest,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {pack,sandbox} from '../scripts/mistvale-evolution-inlet-crown-web.mjs'
import {fixtures,seal} from '../scripts/mistvale-evolution-inlet-crown-web-check.mjs'
import {sha} from '../scripts/mistvale-evolution-inlet-crown-web-bundle.mjs'

const eq=assert.deepEqual
const build=pack(true)
test('Crown runs only the three public gameplay modules in the live page',async()=>{
  const {receipt,folder}=await build
  eq([receipt.split,receipt.promotion],['search',false])
  eq(Object.keys(receipt.inputs).sort(),['contact-field','entry','inlet-crown-command','inlet-crown-threat'])
  for(const k of Object.keys(receipt.inputs).filter(k=>k!=='entry')){
    const src=new URL('../scripts/mistvale-evolution-'+k+'.mjs',import.meta.url)
    eq(sha(readFileSync(src)),receipt.inputs[k])
  }
  const js=readFileSync(join(folder,'crown.js'),'utf8')
  assert.doesNotMatch(js,/7335|MistvaleGrid|MistvaleFord|\.seed\b|\.rng\b|crown-trial|node:/)
  const api=sandbox(js),M={v1312Model:{},v1312Turn(){}}
  api.install(M)
  eq(M.v1313Model.version,'Inlet Crown trial')
  eq(digest(M.v1313Model.weights.campaign),digest({arm:'rush'}))
  assert.ok(Object.isFrozen(M.v1313Model.weights.campaign))
})
test('non-leaders and campaigns use the existing V13.12 memory, rejecting stale requests',async()=>{
  const {folder}=await build
  const api=sandbox(readFileSync(join(folder,'crown.js'),'utf8'))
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
test('both complete offline matches agree with sealed SEARCH, including the return to base',async()=>{
  const {key,folder}=await build
  const hash='024c07e2f28e023c647c3c7ca11ee7ebcee376337645ca64c0b05048b4e9b099'
  const report=get(folder,'browser-'+hash)
  eq(digest(report),hash)
  eq([report.bundle,report.seal,report.requests,report.split,report.promotion],[key,seal,0,'search',false])
  const games=fixtures()
  eq([games.length,report.matches.length,report.commands],[2,2,1033])
  for(const [j,{row,data}] of games.entries()){
    const r=report.matches[j]
    eq([r.i,r.seat,r.source,r.link,r.base,r.actual,r.launch,r.issued],
      [row.i,j,row.source,row.rush.link,row.base,row.rush.y,row.rush.launch,row.rush.commands])
    eq([r.commands,r.browser,r.opponent],[data.trace.length,...[j,1-j].map(k=>data.trace.filter(t=>t[0]===k).length)])
  }
  const [rescue,idle]=report.matches
  eq([rescue.seen,rescue.launch.offset,rescue.base.win,rescue.actual.win,rescue.issued.length],[1,178,false,true,6])
  eq(rescue.hits.map(t=>[t.offset,t.id,t.hp,t.after]),[[179,5,48,34],[181,6,34,27],[183,13,27,3],[195,2,3,0]])
  eq([idle.seen,idle.actual,idle.issued],[0,idle.base,[]])
  eq(idle.actual.hash,rescue.base.hash)
})
