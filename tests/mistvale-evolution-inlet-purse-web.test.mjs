import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {stage,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {readModel,projected,terms,liveModel,frozen} from '../scripts/mistvale-evolution-inlet-purse-frozen.mjs'
import {routes} from '../scripts/mistvale-evolution-inlet-purse-policy.mjs'
import {pack,embedded,sandbox,validate} from '../scripts/mistvale-evolution-inlet-purse-web.mjs'

const models=readModel(),fixtures=stage(199)
const make=new Script(embedded()).runInNewContext({},{contextCodeGeneration:{strings:false,wasm:false}})
const reject=()=>assert.fail('Unexpected access')

test('Purse 200 deploys only quota and army, rejecting private or deferred model data',()=>{
  validate(models)
  for(const corrupt of [m=>m.history=[],m=>m.army.defer=true,m=>m.quota.draft={},
    m=>m.army.open.weights['map/1']={},m=>m.quota.open.weights['army/1']=m.quota.open.weights.all,
    m=>m.army.open.weights.all.guild=NaN,m=>m.army.open.arms.reverse()]){
    const copy=structuredClone(models)
    corrupt(copy)
    assert.throws(()=>validate(copy))
  }
})

test('Public opening only, all six limited groups and all five routes match the frozen driver',()=>{
  const arms=new Set(),groups=new Set(),counts=new Set()
  for(const {i,group,seat,rule,race,invest} of fixtures.data){
    const c=fixtures.maps.get(i).config
    const arm=projected(models,c,seat)
    arms.add(arm);groups.add(group);counts.add(invest.actions)
    const expected=terms(c)
    for(const [k,v] of Object.entries(expected))assert.equal(invest[k],v,k)
    const input=new Proxy(expected,{get(t,k){assert.ok(Object.hasOwn(t,k),String(k));return t[k]}})
    const config=new Proxy({race,victory:rule},{get(t,k){assert.ok(Object.hasOwn(t,k),String(k));return t[k]}})
    // The embedded chooser can see no other attributes, including seat,
    // private player lists, stock, combat stream and map metadata.
    const base=v=>'base'+v.round,build=a=>()=>v=>a+v.round
    const votes=[],events=[]
    let lookups=0
    const driver=make({}, {},base,e=>votes.push(e),build,(_,v,w)=>{
      assert.equal(v.round,1);assert.equal(w,'invest');lookups++
      return input
    },models)
    const reference=liveModel(models,()=>invest,build)({}, {},base,e=>events.push(e))
    for(const round of [1,1,2,4,5,5,6,7,10]){
      const v=round===1?{round,config}:{round,get config(){return reject()}}
      assert.equal(driver(v),reference(v))
    }
    assert.equal(lookups,1)
    assert.equal(events.length,1)
    assert.equal(votes.length,1)
    const e=votes[0]
    assert.deepEqual([e.stage,e.window,e.round,e.arm,e.victory,e.race],['routing','invest',1,arm,rule,race])
  }
  assert.equal(groups.size,6)
  assert.deepEqual([...counts].sort(),[1,2,3,4])
  assert.deepEqual([...arms].sort(),[...routes].sort())
})

test('A fresh attachment after the opening cannot infer a route from a later snapshot',()=>{
  const driver=make({}, {},v=>v.round,reject,reject,reject,models)
  for(const round of [2,5,6])assert.equal(driver({round}),round)
})

test('The immutable trial validates its inputs, installs the exact two heads and keeps all open groups',()=>{
  const {folder,receipt,weights,original}=pack(true)
  const js=readFileSync(join(folder,'purse.js'),'utf8')
  const M={v1312Model:{},v1312Turn:reject}
  sandbox(js).install(M)
  assert.equal(digest(M.v1313Model.weights.campaign),receipt.hash)
  assert.equal(receipt.promotion,false)
  assert.equal(receipt.limited.key,frozen)
  assert.deepEqual(weights.purse,models)
  const keep=structuredClone(original)
  for(const group of receipt.replaced)delete keep.grid.groups[group]
  assert.equal(Object.keys(keep.grid.groups).length,6)
  assert.deepEqual(weights,{...keep,purse:models})
  assert.ok(js.includes(embedded()))
  assert.doesNotMatch(js,/\b(require|process|WebSocket|fetch|XMLHttpRequest|import|export)\b|<\/script/i)
})
