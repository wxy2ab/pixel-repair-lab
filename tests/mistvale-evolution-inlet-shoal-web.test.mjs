import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {menu} from '../scripts/mistvale-evolution-inlet-grid.mjs'
import {scene} from '../scripts/mistvale-evolution-inlet-shoal-meter.mjs'
import {pick} from '../scripts/mistvale-evolution-inlet-shoal-player.mjs'
import {observe,launch} from '../scripts/mistvale-evolution-inlet-shoal-web-policy.mjs'
import {fixtures,force} from '../scripts/mistvale-evolution-inlet-shoal-web-fixtures.mjs'
import {pack,sandbox,hash} from '../scripts/mistvale-evolution-inlet-shoal-web.mjs'

const eq=assert.deepEqual
const view=()=>({round:1,seat:2,side:0,config:{race:5,sides:4,victory:'leaders',mode:'city',
  size:4,richness:2,fog:'all',townLimits:{actions:2,trade:1,craft:1}}})
test('only public setup and own seat faction may be projected',()=>{
  const v=view(),expected=scene({...v.config,races:[1,3,5,0]},2)
  for(const target of [v,v.config])for(const k of ['seed','rng','races','units','winner','map'])
    Object.defineProperty(target,k,{get(){throw Error('private read '+k)}})
  eq(observe(v),expected)
  eq(expected.first,0)
  for(const delta of [{side:1},{seat:4},{seat:-1},{round:5}])eq(observe({...v,...delta}),null)
  for(const delta of [{race:null},{race:6},{stages:[{}]},{size:undefined},{townLimits:{actions:6}}])
    eq(observe({...v,config:{...v.config,...delta}}),null)
})
test('one choice for a seat, base and midgame joins retain the same V13.12 memory',()=>{
  const calls=[],logs=[],base=v=>{calls.push(v.round);return v.round}
  const w={rule:{mode:'base'},purse:{army:{open:{kind:'army',arms:[],weights:{}}}}}
  const begin=()=>launch({}, {},base,t=>logs.push(t),w,'leaders/limited/4')
  const play=begin(),v=view()
  // Midgame attachment must never consult a model head.
  const late=begin()
  eq(late({...v,round:6}),6)
  eq(late(v),1)
  eq(logs,[])
  const mismatched=launch({}, {},base,assert.fail,{},'leaders/open/4')
  eq(mismatched(v),1)
  eq(play(v),1)
  eq(play({...v,round:2}),2)
  eq(calls,[6,1,1,1,2])
  eq(logs,[{stage:'routing',window:'opening',round:1,arm:'base',c:observe(v)}])
})
test('reconstruct pinned HTML and check every SEARCH seat and family-arm path in the VM',async()=>{
  const {receipt,weights,folder}=await pack(true)
  eq([receipt.hash,digest(weights),receipt.promotion],[hash,hash,false])
  const api=sandbox(readFileSync(join(folder,'shoal.js'),'utf8')),M={v1312Model:{},v1312Turn(){}}
  api.install(M)
  const w=M.v1313Model.weights.campaign
  const {inputs,choices,cases}=fixtures(weights)
  eq(inputs.map(v=>api.decide(v)),choices)
  eq(choices.length,648)
  const ids=new Set()
  for(const t of cases){
    const {arm,category,group,forced}=t
    const head=category==='town'?weights.town:weights.groups[category]
    eq(['base',...head.arms].sort(),menu(group).sort())
    const v=inputs.find(x=>digest(observe(x))===digest(t.c))
    assert.ok(v)
    const next=structuredClone(weights)
    if(forced)force(next,category,arm)
    eq(pick(next,t.c),arm)
    Object.assign(w,next)
    eq(api.decide(v),arm)
    ids.add(category+'/'+arm)
  }
  eq(ids.size,30)
  Object.assign(w,weights)
  eq(digest(w),hash)
})
test('browser receipts bind every seat command digest, family and mode to this bundle',async()=>{
  const {folder,key}=await pack(true)
  const labels=readdirSync(folder).filter(k=>/^browser-[0-9a-f]{64}\.json$/.test(k))
  assert.ok(labels.length)
  for(const label of labels){
    const r=JSON.parse(readFileSync(join(folder,label),'utf8'))
    eq('browser-'+digest(r)+'.json',label)
    eq([r.bundle,r.split,r.matched,r.requests,r.promotion],[key,'search',648,0,false])
    eq(new Set(r.matches.map(t=>t.category+'/'+t.arm)).size,30)
    eq(r.matches.length,r.natural+r.forced)
    eq(r.commands,r.matches.reduce((s,t)=>s+t.commands,0))
    for(const t of r.matches){
      eq(t.forced,t.chosen!==t.arm)
      assert.ok(t.commands>0&&/^[0-9a-f]{64}$/.test(t.exact)&&/^[0-9a-f]{64}$/.test(t.trace))
    }
  }
})
