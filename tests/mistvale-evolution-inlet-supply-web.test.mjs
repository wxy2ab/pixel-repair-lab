import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {limited} from '../scripts/mistvale-evolution-inlet-purse-web.mjs'
import {readModel,validate,origin,expected} from '../scripts/mistvale-evolution-inlet-supply-web-origin.mjs'
import {pack,sandbox,embedded,combine} from '../scripts/mistvale-evolution-inlet-supply-web.mjs'
import {fixtures} from '../scripts/mistvale-evolution-inlet-supply-web-check.mjs'

const bundle=await pack(true),model=readModel()
const js=readFileSync(join(bundle.folder,'supply.js'),'utf8')
const api=sandbox(js),refuse=()=>assert.fail('Unexpected access')

test('only the pinned live quote head is permitted, including its original threshold',()=>{
  assert.equal(digest(model),origin.hash)
  for(const edit of [m=>m.search={},m=>m.mode='full',m=>m.margin=.10,m=>m.head.pop(),
    m=>m.head[0][0]=NaN,m=>m.head[0][2]+=.01,m=>m.head[1].push(0),m=>m.head.reverse()]){
    const copy=structuredClone(model)
    edit(copy)
    assert.throws(()=>validate(copy))
  }
  assert.throws(()=>combine(bundle.original,{...model,results:[]}))
})
test('manual trial embeds supply-policy.launch inside the Grid controller and preserves unlimited policies',async()=>{
  const {folder,receipt,weights,original}=bundle
  const html=readFileSync(join(folder,receipt.file),'utf8')
  const M={v1312Model:{},v1312Turn:refuse}
  api.install(M)
  const keep=structuredClone(original)
  for(const k of limited)delete keep.grid.groups[k]
  assert.deepEqual(weights,{...keep,supply:model})
  assert.equal(Object.keys(weights.grid.groups).length,6)
  assert.equal(digest(M.v1313Model.weights.campaign),receipt.hash)
  assert.equal(M.qTrial,undefined)
  assert.equal(receipt.promotion,false)
  assert.equal(receipt.limited.selected,'base')
  assert.ok(html.includes(js)&&js.includes((await embedded()).js))
  assert.ok(html.includes("btn('largeModel:1313',T('采购预演试用版','Supply preview trial'))"))
  assert.doesNotMatch(js,/\b(import|export|fetch|process|require|WebSocket)\b|<\/script/i)
})
test('432 archived public observations reproduce the challenger including all six limited groups',()=>{
  const {games,inputs,arms,counts,decisions}=fixtures(bundle,api)
  assert.deepEqual(counts,{guild:114,line:54,base:264})
  assert.equal(decisions,432)
  assert.deepEqual(arms,expected().map(t=>t.arm))
  for(const [j,t] of inputs.entries()){
    assert.deepEqual(Object.keys(t),['rule','race','invest','enlist','offers'])
    assert.equal(api.quote({...t,get results(){return refuse()},get i(){return refuse()},get paid(){return refuse()}}),arms[j])
  }
  assert.deepEqual(games.slice(0,3).map(t=>t.arm),['base','guild','line'])
  for(const t of games.slice(0,3)){
    assert.deepEqual(t.routing.map(r=>r.value.round),[5])
    assert.equal(t.routing[0].value.arm,t.arm)
    if(t.arm!=='base')assert.ok(t.routing[0].value.offers[t.arm].metrics.bodies>0)
  }
  const open=games.at(-1)
  assert.ok(open.group.includes('/open/'))
  assert.equal(open.arm,open.previous)
})
test('launch consults chapter rules once, and falls back on missing opening or fifth round',async()=>{
  const {js}=await embedded()
  const windows=[]
  const launch=new Script(js+'\n;supplyDeploy.launch').runInNewContext({
    G0:(_,v,w)=>{windows.push([v.round,w]);return w==='invest'?{}:null},te:refuse,P0:{}
  },{contextCodeGeneration:{strings:false,wasm:false}})
  const config={stages:[{}],get victory(){return refuse()},get race(){return refuse()},get seed(){return refuse()}}
  let calls=0
  const M={stageConfig(c,i){calls++;assert.equal(c,config);assert.equal(i,2);return {victory:'leaders',race:3}}}
  const notes=[],step=round=>({config,chapter:2,round}),base=()=> 'base'
  const drive=launch(M,{},base,t=>notes.push(t),refuse,model)
  for(const round of [1,2,3,4,5,5,6])assert.equal(drive(step(round)),'base')
  assert.deepEqual(windows,[[1,'invest'],[5,'enlist']])
  assert.deepEqual(structuredClone(notes),[{stage:'supply',round:5,arm:'base',offers:null}])
  for(const turns of [[2,5,6],[1,6,7]]){
    const skip=launch(M,{},base,refuse,refuse,model)
    for(const round of turns)assert.equal(skip(step(round)),'base')
  }
  assert.equal(calls,1)
})
