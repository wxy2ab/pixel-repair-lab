// Prepare the CSV directory for a fresh checkout before invoking the
// original content-addressed comparison. No candidate game is rescored
// until all three signed submissions are present.
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-bay-complete.mjs'
import {arms,setup,compare} from './mistvale-evolution-bay-trial.mjs'
import {setup as bank,sealed} from './mistvale-evolution-bay-control.mjs'

export function run(verify=false){
  const db=bank('open')
  const choices=Object.keys(arms).map(name=>setup(name,db))
  const {revision,protocol}=choices[0].plan
  const stamp=sealed(db).seal
  const experts=choices.map(c=>{
    assert.deepEqual([c.plan.revision,c.plan.protocol],[revision,protocol])
    const r=get(c.dir,'receipt')
    assert.deepEqual(r,{key:c.key,n:db.tasks.length,hash:digest(get(c.dir,'entries'))})
    return r
  })
  const plan={revision,protocol,stamp,experts}
  const dir=join(home,'benchmark',digest(plan))
  if(!verify)mkdirSync(dir,{recursive:true})
  compare(verify)
  assert.deepEqual(get(dir,'plan'),plan)
}
if(import.meta.main)run(process.argv.includes('--verify'))
