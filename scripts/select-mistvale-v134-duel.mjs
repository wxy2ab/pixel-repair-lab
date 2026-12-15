// A paired comparison per clan. The 72 dedicated boards include 36 per
// clan. The eight other duels per clan come from V13.3 development only.
import {rows,src,sha,output} from './mistvale-parallel.mjs'
import {dir} from './mistvale-v133-runtime.mjs'
import assert from 'node:assert/strict'
const base=new URL('../q-v134/duel/',dir)
const trials=['base','prior','blend','academy']
const source=(name,pair)=>pair?new URL('pair-'+name+'.jsonl',base):
  name==='prior'||name==='base'?new URL('dev/'+(name==='base'?'surge':name)+'.jsonl',dir):
  new URL(name+'.jsonl',base)
const hashes={},groups={}
for(const name of trials)for(const pair of [false,true]){
  const path=source(name,pair),key=(pair?'pair':'dev')+'/'+name
  hashes[key]=sha(src(path))
  groups[key]=rows(path).filter(t=>t.config.sides===2&&[1,4].includes(t.config.races[t.seat]))
}
const development=groups['dev/base']
const paired=groups['pair/base']
assert.equal(paired.length,72)
const old=new Set(development.map(g=>g.terrainHash))
for(const row of paired){
  assert.ok(!old.has(row.terrainHash))
  old.add(row.terrainHash)
}
const win=r=>r.seat===r.result.winner
const digest=(name,race,split)=>{
  const all=groups[split+'/'+name],reference=groups[split+'/base']
  assert.equal(all.length,reference.length)
  const data=all.map((t,i)=>{
    const p=reference[i]
    assert.deepEqual([t.config,t.seat,t.openingHash],[p.config,p.seat,p.openingHash])
    return {p,t}
  }).filter(({t})=>t.config.races[t.seat]===race)
  const gained=data.filter(({p,t})=>!win(p)&&win(t)).length,lost=data.filter(({p,t})=>win(p)&&!win(t)).length
  return {games:data.length,wins:data.filter(({t})=>win(t)).length,gained,lost,delta:gained-lost}
}
const results={},choice={}
for(const race of [1,4]){
  const scores=trials.map(name=>{
    const dev=digest(name,race,'dev'),pair=digest(name,race,'pair')
    return {name,dev,pair,delta:dev.delta+pair.delta}
  })
  results[race]=scores
  // Each seat has equal weight. Ties favour V13.3. Record a separate
  // consistency test to expose sensitivity to the eight-map sample.
  choice[race]=scores.slice().sort((a,b)=>b.delta-a.delta)[0].name
}
const stable=Object.fromEntries(Object.entries(results).map(([race,scores])=>[race,
  scores.filter(r=>Math.min(r.dev.delta,r.pair.delta)>=0).sort((a,b)=>b.delta-a.delta)[0].name]))
output(new URL('selection.json',base),JSON.stringify({hashes,results,choice,stable},null,2)+'\n')
console.log(JSON.stringify({results,choice}))
