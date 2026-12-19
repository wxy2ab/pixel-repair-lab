// The dev games are independently sealed before aggregation. Materialize
// the benchmark plan first, so the CSV writer has an existing destination
// on a fresh checkout. No rekeying of sealed games is required.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup as bank,sealed} from './mistvale-evolution-delta-control.mjs'
import {home} from './mistvale-evolution-delta-games.mjs'
import {editions,setup,compare} from './mistvale-evolution-delta-trial.mjs'
export async function prepare(pid=0){
  const db=bank('open'),stamp=sealed(db).seal
  const arms=Object.keys(editions).map(name=>setup(name,db))
  const {revision,protocol}=arms[0].plan
  const experts=[]
  for(const a of arms){
    while(pid&&!existsSync(join(a.dir,'receipt.json'))){process.kill(pid,0);await wait(250)}
    const r=get(a.dir,'receipt')
    assert.deepEqual(r,{key:a.key,n:db.tasks.length,hash:digest(get(a.dir,'entries'))})
    experts.push(r)
  }
  const plan={revision,protocol,stamp,experts}
  const key=digest(plan),dir=join(home,'benchmark',key)
  write(dir,'plan',plan,existsSync(join(dir,'plan.json')))
  return {key,dir,db}
}
if(import.meta.main){
  const follow=process.argv[2]==='--follow'
  const {key,db}=await prepare(follow?Number(process.argv[3]):0)
  if(follow)console.log(JSON.stringify({key}))
  else assert.equal(compare(process.argv.includes('--verify'),db).key,key)
}
