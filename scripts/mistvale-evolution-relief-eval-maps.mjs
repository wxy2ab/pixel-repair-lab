// No outcome files are needed to exclude the older and reserved panels.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read,fingerprint} from './mistvale-v13-auto-jobs.mjs'
import {schedule,M} from './mistvale-v13-auto-search.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {campaignPanel} from './mistvale-evolution-campaign-panel.mjs'
import {schedule as legacy} from './mistvale-evolution-arena.mjs'
import {disjoint} from './mistvale-evolution-guardrail-games.mjs'

export const indices=Object.freeze([47,48])
const base=join(root,'training/mistvale/evolution')
export const home=join(base,'relief-eval')
const prior='b95265b5754c424999d025aa5d6866218f58a4b00d045b3327e1ba1ca0f64cd9'
const revision=version([import.meta.url,...['rank-boards','routing-boards','campaign-panel','arena',
  'guardrail-games'].map(n=>'mistvale-evolution-'+n+'.mjs')])
function record(index,raw){
  return raw.tasks.filter(t=>!t.seat).map(t=>{
    const {terrain,config:{seed}}=raw.load(t).row
    return {index,i:t.i,terrain,seed}
  })
}
export function terrainPlan(){
  const old=read(join(base,'beacon-retest/manifest.json'))
  assert.equal(digest(old),prior)
  assert.equal(old.engine,fingerprint())
  const all=new Set(),sources=[]
  const ingest=(group,rows,n)=>{
    const keys=[...new Set(rows.map(r=>r.terrain))].sort()
    assert.equal(keys.length,n,group)
    for(const k of keys){assert.match(k,/^[0-9a-f]{64}$/);all.add(k)}
    sources.push({group,n,hash:digest(keys)})
  }
  const original=read(join(base,'../q-v13-auto/main/config.json')),river=read(join(base,'river/config.json'))
  const terrain=({config})=>{
    const g=open(config)
    try{return {terrain:digest(M.mapOf(g.view()).tiles)}}finally{g.dispose()}
  }
  const auto=(cfg,stage)=>['search','arena'].flatMap(split=>schedule(cfg,stage,split)).map(terrain)
  for(const src of old.sources){
    const {group,n}=src,j=Number(group.split('-').at(-1))
    let rows
    if(group.startsWith('search-'))rows=record(j,trainingBoards(j))
    else if(group.startsWith('dev-'))rows=record(j,boards(j))
    else if(group.startsWith('river-'))rows=j<=26?
      read(join(base,'river','stage-'+String(j).padStart(6,'0'),'maps.json')):auto(river,8192+j)
    else if(group.startsWith('auto-main-'))rows=auto(original,j)
    else if(group.startsWith('legacy-dev-'))rows=legacy({seed:j,maps:n/3,streams:1,split:'dev'})
      .filter(t=>!t.seat).map(terrain)
    else{assert.equal(group,'campaign-dev');rows=record(0,campaignPanel())}
    ingest(group,rows,n)
    assert.deepEqual(sources.at(-1),src)
  }
  assert.equal(all.size,old.excluded)
  for(const j of old.indices){
    const rows=record(j,boards(j))
    assert.deepEqual(rows,old.maps.filter(t=>t.index===j))
    ingest('dev-'+j,rows,36)
  }
  assert.equal(all.size,old.excluded+144)
  const blocks=indices.map(index=>boards(index)),maps=blocks.flatMap((b,k)=>record(indices[k],b))
  assert.equal(maps.length,72)
  disjoint(maps,all)
  return {revision,prior,engine:old.engine,indices,excluded:all.size,sources,maps,boards:blocks.map(b=>b.hash)}
}
export function manifest(){
  const data=read(join(home,'manifest.json'))
  assert.equal(data.prior,prior)
  assert.equal(data.revision,revision)
  assert.equal(data.engine,fingerprint())
  assert.deepEqual(data.indices,indices)
  assert.equal(data.excluded,11724)
  assert.equal(data.maps.length,72)
  const raw=indices.map(k=>boards(k,{worker:true}))
  assert.deepEqual(raw.map(t=>t.hash),data.boards)
  assert.deepEqual(raw.flatMap((b,k)=>record(indices[k],b)),data.maps)
  disjoint(data.maps,new Set())
  return {key:digest(data),data,raw}
}
if(import.meta.main){
  const {values:{verify}}=parseArgs({options:{verify:{type:'boolean'}}})
  const release=verify?()=>{}:lock(home)
  try{
    write(home,'manifest',terrainPlan(),verify)
    const {data,key}=manifest()
    console.log({key,excluded:data.excluded,maps:data.maps.length})
  }finally{release()}
}
