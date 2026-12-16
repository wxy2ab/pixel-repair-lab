import assert from 'node:assert/strict'
import {panel,json,trainJob} from './mistvale-v1311-data.mjs'
import {drill} from './school-mistvale-v1311.mjs'
import {episode} from './learn-mistvale-v1311.mjs'
import {reconstruct} from './strikes-mistvale-v1311.mjs'
import {battle,load,schedule} from './arena-mistvale-v1311.mjs'
import {M} from './mistvale-v1311-runtime.mjs'
import {src,sha} from './mistvale-parallel.mjs'
const check=(a,b,key)=>{
  assert.equal(sha(JSON.stringify(a)),sha(JSON.stringify(b)),key)
  console.log('Native replay verified',key)
}
assert.equal(sha(src(new URL('../games/mistvale/v1311-weights.js',import.meta.url))),json('fit').sha)
check(M.v1311Weights,json('fit').weights,'weights')
for(const set of ['school','exam']){
  const rows=panel(set)
  for(let i=0;i<8;i++)check(drill(set,i),rows[i],set+'/'+i)
}
for(const set of ['train','holdout']){
  // Reproduce one entire match with all of its recorded alternatives.
  // Prefer a small game with both skill families for routine verification.
  const count=t=>t.turns.reduce((n,b)=>n+b.slots.reduce((k,f)=>k+f.rows.length,0),0)
  const list=panel(set).filter(t=>new Set(t.turns.flatMap(b=>b.slots.flatMap(f=>
    f.rows.slice(1).map(r=>r.kind)))).size===2).sort((a,b)=>count(a)-count(b))
  const t=list[0]
  check(episode(trainJob(set,t.i),set),t,set+'/'+t.i)
  if(set==='holdout'){
    const hits=panel('strikes')
    const f=list.find(g=>hits[g.i].turns.length>0)
    check(reconstruct(f),hits[f.i],'strikes/'+f.i)
  }
}
for(const key of ['head','transfer']){
  await load('final')
  const t=panel(key+'/final')[0]
  // Use the same serialized job order as the archived arena record.
  check(battle(schedule(key)[0],key,'final'),t,key+'/final/0')
}
