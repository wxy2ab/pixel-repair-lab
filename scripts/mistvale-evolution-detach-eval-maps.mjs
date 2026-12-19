// Generate geometry only. No results from any allocation are inputs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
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
import {manifest as prior} from './mistvale-evolution-relief-eval-maps.mjs'

const base=join(root,'training/mistvale/evolution')
export const home=join(base,'detach-eval')
export const indices=Object.freeze([49,50])
const parent='44c66d6f821e8dddce707ea828615690b628af2272958195c7392ad09c4ddc3e'
const revision=version([import.meta.url,...['rank-boards','routing-boards','campaign-panel','arena',
  'guardrail-games','relief-eval-maps'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export function validate(maps,excluded){
  disjoint(maps,excluded)
  for(const index of indices){
    const subset=maps.filter(t=>t.index===index)
    assert.equal(subset.length,36)
    assert.deepEqual(subset.map(t=>t.i),Array.from({length:36},(_,i)=>index*36+i))
    for(const players of [2,3,4]){
      const group=subset.filter(t=>t.players===players)
      assert.equal(group.length,12)
      assert.equal(group.filter(t=>t.victory==='leaders').length,6)
      assert.equal(group.filter(t=>t.victory==='eliminate').length,6)
      for(const mode of ['partial','all','off'])assert.equal(group.filter(t=>t.fog===mode).length,4)
    }
  }
  assert.equal(maps.length,72)
}
function terrain({config}){
  const g=open(config)
  try{return {terrain:digest(M.mapOf(g.view()).tiles)}}finally{g.dispose()}
}
function allocated(raw){
  return raw.tasks.filter(t=>!t.seat).map(t=>raw.load(t).row)
}
function exclusion(){
  const {key,data}=prior()
  assert.equal(key,parent)
  const auto=read(join(base,'../q-v13-auto/main/config.json')),river=read(join(base,'river/config.json'))
  const scheduled=(cfg,k)=>['search','arena'].flatMap(split=>schedule(cfg,k,split)).map(terrain)
  const used=new Set()
  for(const {group,n,hash} of data.sources){
    const j=Number(group.split('-').at(-1))
    let rows
    if(group.startsWith('search-'))rows=allocated(trainingBoards(j))
    else if(group.startsWith('dev-'))rows=allocated(boards(j))
    else if(group.startsWith('river-'))rows=j<=26?
      read(join(base,'river','stage-'+String(j).padStart(6,'0'),'maps.json')):scheduled(river,8192+j)
    else if(group.startsWith('auto-main-'))rows=scheduled(auto,j)
    else if(group.startsWith('legacy-dev-'))rows=legacy({seed:j,maps:n/3,streams:1,split:'dev'})
      .filter(t=>!t.seat).map(terrain)
    else{assert.equal(group,'campaign-dev');rows=allocated(campaignPanel())}
    const keys=[...new Set(rows.map(r=>r.terrain))].sort()
    assert.equal(keys.length,n,group)
    assert.equal(digest(keys),hash,group)
    for(const h of keys)used.add(h)
  }
  assert.equal(used.size,data.excluded)
  disjoint(data.maps,used)
  for(const m of data.maps)used.add(m.terrain)
  assert.equal(used.size,11796)
  return [...used].sort()
}
function records(){
  return indices.flatMap(index=>allocated(boards(index)).map(({i,config,terrain,split})=>{
    assert.equal(split,'dev')
    const {seed,sides:players,victory,fog}=config
    return {index,i,seed,players,victory,fog,terrain,config}
  }))
}
export function manifest(){
  const data=read(join(home,'manifest.json')),old=read(join(home,'excluded.json'))
  assert.equal(data.parent,parent)
  assert.equal(data.revision,revision)
  assert.equal(data.engine,fingerprint())
  assert.equal(data.excluded,digest(old))
  assert.equal(new Set(old).size,11796)
  assert.deepEqual(data.indices,indices)
  assert.deepEqual(data.maps,records())
  validate(data.maps,new Set(old))
  return {key:digest(data),data}
}
export function generate(verify=false){
  const release=verify?()=>{}:lock(home)
  try{
    if(!verify&&!existsSync(join(home,'manifest.json'))){
      for(const j of indices)assert.ok(!existsSync(join(base,'routing/dev/batch-'+j)),'Reserved batch '+j)
    }
    const old=exclusion(),maps=records()
    validate(maps,new Set(old))
    const data={revision,parent,engine:fingerprint(),indices,excluded:digest(old),maps}
    write(home,'excluded',old,verify)
    write(home,'manifest',data,verify)
    console.log({key:digest(data),home,excluded:old.length,maps:maps.length})
  }finally{release()}
}
if(import.meta.main)generate(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
