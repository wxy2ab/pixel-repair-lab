// A fixed four-block development panel. No scores, labels or blind panels.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read,fingerprint} from './mistvale-v13-auto-jobs.mjs'
import {empty,schedule,M} from './mistvale-v13-auto-search.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {campaignPanel} from './mistvale-evolution-campaign-panel.mjs'
import {schedule as oldPanel} from './mistvale-evolution-arena.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {disjoint} from './mistvale-evolution-guardrail-games.mjs'
import {portable} from './mistvale-evolution-campaign-shared.mjs'
import {frozen} from './mistvale-evolution-beacon-cycle.mjs'
import {frozen as stages} from './mistvale-evolution-maneuver-intent-fit.mjs'

const base=join(root,'training/mistvale/evolution')
export const home=join(base,'beacon-retest')
export const indices=Object.freeze([43,44,45,46])
export const candidate='9719427c6bfa91e0299aa6d5f7db65196679b1b57a2345850a53d8ac6bdcbcbd'
export const opponent='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'
export const revision=version([import.meta.url,...['beacon-cycle','beacon-control','beacon-orders',
  'rank-boards','routing-boards','campaign-panel','arena','campaign-shared','campaign-trials',
  'guardrail-games','maneuver-intent-fit'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export function rules(){
  const {shared:policy}=core(),training=frozen(3),fit=stages()
  assert.equal(digest(policy),opponent)
  assert.equal(training.key,candidate)
  assert.equal(digest(training.model),'5d16886953c6eaf26b1482f75652701485188d751cd279ea720f982caf62fb10')
  assert.equal(training.plan.intent,fit.seal.key)
  assert.deepEqual(training.model.intent,fit.model.x)
  return {policy,model:training.model,used:[...fit.plan.terrains,...training.maps]}
}
export function panel(index,worker=true){
  assert.ok(indices.includes(index))
  const raw=boards(index,{worker})
  const load=t=>{
    const proof=raw.load(t),{row,pool}=proof
    assert.equal(row.split,'dev')
    assert.equal(row.rival,'v1312')
    assert.deepEqual(pool.champion,empty())
    row.rival='shared'
    return proof
  }
  return {index,hash:raw.hash,tasks:raw.tasks,load}
}
// Only the exclusion hashes of older episodes are needed. Regenerate the
// original maps, never consult past winners or any final panel. The prior
// manifest is also checked group by group, including stages still in flight
// when it was sealed. The candidate cannot affect map selection.
const parent='04bd84710674ab0efff80c6a6576b1de0b4493d0690170dfbe7381ff93510c36'
function manifest(envs){
  const previous=read(join(base,'beacon-arena','manifest.json'))
  assert.equal(digest(previous),parent)
  const used=new Set(),sources=[]
  function register(group,rows,n){
    const keys=[...new Set(rows.map(t=>t.terrain))].sort()
    assert.equal(keys.length,n,group)
    for(const k of keys){assert.match(k,/^[0-9a-f]{64}$/);used.add(k)}
    sources.push({group,n,hash:digest(keys)})
  }
  function generated(group,panel,n=36){
    const rows=panel.tasks.filter(t=>!t.seat).map(t=>panel.load(t).row)
    register(group,rows,n)
    return rows
  }
  function terrain({config}){
    const game=open(config)
    try{return {terrain:digest(M.mapOf(game.view()).tiles)}}finally{game.dispose()}
  }
  for(let i=0;i<=24;i++)generated('search-'+i,trainingBoards(i))
  for(let i=0;i<=42;i++){
    const rows=generated('dev-'+i,boards(i))
    if(i>=41)assert.deepEqual(rows.map(({i:j,terrain,config:{seed}})=>({index:i,i:j,terrain,seed})),
      previous.maps.filter(t=>t.index===i))
  }
  for(let i=1;i<=26;i++)register('river-'+i,
    read(join(base,'river','stage-'+String(i).padStart(6,'0'),'maps.json')),192)
  function scheduled(cfg,stage){
    return ['search','arena'].flatMap(split=>schedule(cfg,stage,split)).map(terrain)
  }
  const original=read(join(base,'../q-v13-auto/main/config.json'))
  for(let i=1;i<=5;i++)register('auto-main-'+i,scheduled(original,i),192)
  generated('campaign-dev',campaignPanel(),24)
  // refit4-once and refit4-dev share the same panel (seed 1).
  for(const [seed,maps] of [[1,12],[2,12],[3,24],[101,12]]){
    const jobs=oldPanel({seed,maps,streams:1,split:'dev'}).filter(t=>t.seat===0)
    register('legacy-dev-'+seed,jobs.map(terrain),3*maps)
  }
  const cfg=read(join(base,'river','config.json'))
  for(let i=27;i<=36;i++)register('river-'+i,scheduled(cfg,8192+i),192)
  for(const t of previous.sources)assert.deepEqual(sources.find(s=>s.group===t.group),t)
  assert.equal(used.size,previous.excluded+72)
  // Also reserve upcoming training batches beyond the previous manifest.
  for(let i=25;i<=32;i++)generated('search-'+i,trainingBoards(i))
  for(let i=37;i<=40;i++)register('river-'+i,scheduled(cfg,8192+i),192)
  assert.equal(sources.length,new Set(sources.map(t=>t.group)).size)
  const maps=envs.flatMap(e=>e.tasks.filter(t=>!t.seat).map(task=>{
    const {terrain,config:{seed}}=e.load(task).row
    return {index:e.index,i:task.i,terrain,seed}
  }))
  assert.equal(maps.length,144)
  disjoint(maps,used)
  const {policy,model,used:trained}=rules()
  disjoint(maps,new Set(trained))
  assert.equal(portable({verify:true}).model,digest({shared:policy,gate:true}))
  return {revision,engine:fingerprint(),parent,sources,excluded:used.size,maps,
    candidate,model:digest(model),opponent,indices,boards:envs.map(e=>e.hash),stream:0}
}
export function prepare(verify=false){
  const release=verify?()=>{}:lock(home)
  try{
    const data=manifest(indices.map(i=>panel(i)))
    write(home,'manifest',data,verify)
    return {key:digest(data),indices,excluded:data.excluded,n:data.maps.length}
  }finally{release()}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(prepare(values.verify)))
}
