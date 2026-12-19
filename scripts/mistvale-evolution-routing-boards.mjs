// New full-seat training maps. Only the combinatorial design is shared
// with ranking development. Never call its board or terrain constructors.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {rng} from './mistvale-v138-maps.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {M,empty} from './mistvale-v13-auto-search.mjs'
import {digest,fingerprint} from './mistvale-v13-auto-jobs.mjs'

const panel='routing-training-1',rival='v1312',count=36
const design='3b1e00b9d638eab0cd24d86fa7d68af04851449b4bf56b85e06b2bd497c126c0'
const url=new URL('./mistvale-evolution-rank-boards.mjs?routing-design',import.meta.url).href
// Expose the two pure samplers in a private import with an independent
// random namespace. The archived development module remains unchanged.
const hook=registerHooks({load(id,context,next){
  const mod=next(id,context)
  if(id!==url)return mod
  const source=mod.source.toString().replaceAll('\r\n','\n')
  assert.equal(digest(source),design,'Changed rule and faction sampler')
  return {...mod,source:source.replace("const panel='rank-dev-1'","const panel='"+panel+"'")+
    '\nexport {rules,teams}\n'}
}})
let sampler
try{sampler=await import(url)}finally{hook.deregister()}

function seed(batch,j){
  // Same bijection as V13 schedule(seed=1313). gcd(104729,2147483646)=1.
  // In its first 8192 blocks, positions 8192..8263 avoid the original
  // training prefix and arena half. River starts at block 8192, even
  // when extended to its full map count. Evaluation-only seeds >=2^31.
  const index=Math.floor(batch/2)*32768+8192+count*(batch%2)+j
  return 1+((Math.imul(1313,48271)>>>0)+index*104729)%2147483646
}

export function trainingBoards(batch=0,{worker=false}={}){
  assert.ok(Number.isSafeInteger(batch)&&batch>=0&&batch<16384,'Invalid routing training batch')
  const start=count*batch,configs=[],tasks=[],champion=empty()
  for(const n of [2,3,4]){
    const teams=sampler.teams(n,(...keys)=>rng([panel,batch,n,...keys]))
    for(const [k,rule] of sampler.rules(batch,n).entries()){
      const j=3*k+n-2,team=teams[k]
      configs[j]={seed:seed(batch,j),sides:n,races:team,race:team[0],...rule}
    }
  }
  assert.equal(new Set(configs.map(c=>c.seed)).size,count)
  for(const [j,{sides:players}] of configs.entries())
    for(let seat=0;seat<players;seat++)tasks.push({i:start+j,players,seat})
  const hash=digest({panel,design,batch,engine:fingerprint(),champion,rival,configs,tasks})
  const terrains=new Map(),seen=new Set()
  function terrain(j){
    if(!terrains.has(j)){
      const game=open(configs[j])
      try{
        const value=digest(M.mapOf(game.view()).tiles)
        assert.ok(!seen.has(value),'Repeated routing training terrain')
        seen.add(value)
        terrains.set(j,value)
      }finally{game.dispose()}
    }
    return terrains.get(j)
  }
  if(!worker)for(const j of configs.keys())terrain(j)
  function load({i,players,seat}){
    const j=i-start
    assert.ok(Number.isSafeInteger(i)&&j>=0&&j<count&&players===configs[j].sides&&
      Number.isSafeInteger(seat)&&seat>=0&&seat<players,'Task outside routing training batch')
    const row={i,split:'search',seat,rival,config:structuredClone(configs[j]),terrain:terrain(j)}
    return {row,pool:{champion:structuredClone(champion)}}
  }
  return {hash,tasks,load}
}
