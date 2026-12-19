import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {digest,get,home} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {limited} from '../scripts/mistvale-evolution-inlet-purse-web.mjs'
import {readModel,validate,origin,expected} from '../scripts/mistvale-evolution-inlet-pivot-web-origin.mjs'
import {pack,sandbox,embedded,combine} from '../scripts/mistvale-evolution-inlet-pivot-web.mjs'
import {fixtures,routes,pick} from '../scripts/mistvale-evolution-inlet-pivot-web-check.mjs'
import {chooseOpen} from '../scripts/mistvale-evolution-inlet-pivot-policy.mjs'

const bundle=await pack(true),model=readModel()
const refuse=()=>assert.fail('Unexpected access')
test('only four finite arrays and a margin enter the experimental player',()=>{
  assert.equal(digest(model),origin.hash)
  for(const edit of [m=>m.history=[],m=>m.draft.arms.line.delta.pop(),m=>m.open.arms.foundry.delta[1]=NaN,
    m=>m.open.arms.caravan.keep=[],m=>m.margin=-1,m=>m.draft.map={} ]){
    const copy=structuredClone(model)
    edit(copy)
    assert.throws(()=>validate(copy))
  }
  assert.throws(()=>combine(bundle.original,{...model,margin:0}))
})
test('single-file browser keeps every unlimited arm, wraps the two windows, leaves manual selection',async()=>{
  const {folder,receipt,weights,original}=bundle
  const js=readFileSync(join(folder,'pivot.js'),'utf8')
  const html=readFileSync(join(folder,receipt.file),'utf8')
  const M={v1312Model:{},v1312Turn:refuse}
  sandbox(js).install(M)
  const keep=structuredClone(original)
  for(const group of limited)delete keep.grid.groups[group]
  assert.deepEqual(weights,{...keep,pivot:model})
  assert.equal(Object.keys(weights.grid.groups).length,6)
  assert.equal(digest(M.v1313Model.weights.campaign),receipt.hash)
  assert.equal(receipt.promotion,false)
  assert.equal(M.qTrial,undefined)
  assert.ok(html.includes(js)&&js.includes((await embedded()).js))
  assert.ok(html.includes("btn('largeModel:1313',T('第五回合调配试用版','Turn five draft trial'))"))
  assert.doesNotMatch(js,/\b(import|export|fetch|process|require|WebSocket)\b|<\/script/i)
})
test('all 432 post-selection training routes and both kinds of decision match the pinned chooser',()=>{
  const rows=routes(model)
  assert.equal(rows.length,1944)
  assert.deepEqual(rows.filter(t=>t.index>204).map(({i,seat,arm})=>({i,seat,arm})),expected())
  assert.deepEqual(new Set(rows.map(t=>t.group)),new Set(limited))
  assert.deepEqual(pick(rows).map(t=>t.arm),['guild','line','base','caravan','foundry'])
  assert.equal(rows.filter(t=>t.draft).length,807)
  const {games}=fixtures(bundle)
  assert.equal(games.length,6)
  for(const t of games){
    assert.equal(t.routing.at(-1).value.arm,t.arm)
    assert.equal(t.map.config.seed<0x80000000,true)
    if(t.group.includes('/open/'))assert.equal(t.arm,t.previous)
    if(['guild','line','base'].includes(t.arm))assert.deepEqual(t.routing.map(r=>r.value.round),[1,5])
  }
})
test('the bundled launch reads the current chapter and never reconstructs a missing turn one',async()=>{
  const {js}=await embedded()
  const dispatch=new Script(js+'\n;pivotDeploy.launch').runInNewContext({
    G0:(_,v,w)=>{assert.equal(w,'invest');return v.observation},te:refuse,P0:{}
  },{contextCodeGeneration:{strings:false,wasm:false}})
  const source=join(home,'pivot-data','51c98ce13f5132c16e0bd76bdbab1c2f6b67a7a6ff89fa7ea00c8641036ace05')
  const base=()=> 'base',make=arm=>()=>()=>arm
  let n=0
  for(let index=184;index<=210;index++)for(const {rule,race,invest} of get(source,'batch-'+index).rows){
    const root={stages:[{}],get victory(){return refuse()},get race(){return refuse()},get seed(){return refuse()}}
    const M={stageConfig(c,i){assert.equal(c,root);assert.equal(i,1);return {victory:rule,race}}}
    const notes=[],choose=dispatch(M,{},base,t=>notes.push(t),make,model)
    const v={config:root,chapter:1,round:1,observation:invest}
    const arm=chooseOpen(model,rule,race,invest)
    assert.equal(choose(v),arm)
    assert.equal(choose({...v,round:2}),arm)
    assert.equal(notes.length,1)
    assert.equal(notes[0].arm,arm)
    n++
  }
  assert.equal(n,1944)
  assert.equal(dispatch({}, {},base,refuse,refuse,model)({config:{},round:5}),'base')
})
