import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {home,get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {sandbox} from '../scripts/mistvale-evolution-inlet-watchtower-web.mjs'
import {parent,sha} from '../scripts/mistvale-evolution-inlet-harbor-pair-web.mjs'
import {compile,publicModel,title} from '../scripts/mistvale-rl-options-web.mjs'

const release=join(home,'../rl/options-release-v1'),folder=join(release,'browser')
const weights=get(join(home,'../inlet-shoal-web',parent),'weights')
const model=get(release,'model'),stamp=get(release,'frozen')
const eq=assert.deepEqual

test('only validated live weights can enter the standalone script',()=>{
  const projected=publicModel(model,weights)
  eq(projected,model)
  eq(digest(projected),stamp.model)
  assert.notEqual(projected.opening,model.opening)
  for(const change of [
    m=>m.orders=[],
    m=>m.opening.search={},
    m=>m.opening.schema[1]='rng',
    m=>m.opening.scale.indices.push(-1),
    m=>m.opening.agents.duel.arms[0]='unknown',
    m=>m.opening.agents.multi.actor[0].pop(),
    m=>m.opening.agents.siege.value[0][0]=Infinity,
    m=>m.harbor.board.seed=1,
    m=>m.duet.attack.trace=[]
  ]){
    const t=structuredClone(model)
    change(t)
    assert.throws(()=>publicModel(t,weights))
  }
})

test('published policy compiles without native imports and yields fresh per-seat sessions',async()=>{
  const {code,sources}=await compile()
  const api=new Script(code+'\n;optionsLive').runInNewContext({structuredClone},
    {contextCodeGeneration:{strings:false,wasm:false}})
  const start=api.compose({observe:()=>null},weights,model)
  const base=v=>v.round
  const a=start({},null,base),b=start({},null,base)
  assert.notEqual(a,b)
  eq([a({config:{sides:2},round:8}),b({config:{sides:2},round:3})],[8,3])
  const manifest=get(folder,'manifest')
  eq([sha(code),sources],[manifest.policy,manifest.sources])
})

test('bundle advertises the combined model and removes the Shoal-only decision method',()=>{
  const js=readFileSync(join(folder,'options.js'),'utf8'),m=get(folder,'manifest')
  eq([m.model,m.js,m.base,m.promotion],[stamp.model,sha(js),stamp.release,false])
  eq(get(folder,'student'),model)
  const api=sandbox(js,'MistvaleOptions'),host={v1312Model:{},v1312Turn(){}}
  eq([api.modelHash,typeof api.driver,typeof api.install,api.decide],[stamp.model,'function','function',undefined])
  api.install(host)
  eq([host.v1313Model.version,digest(host.v1313Model.weights.campaign)],[title,stamp.release])
})
