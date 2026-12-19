// The first development build recorded a queued item before the outer wait
// rule returned end instead. Retain the reproducer for that rejected trace,
// separately from all admissible results. Never register it as a victory.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup,pursuit} from './mistvale-evolution-outrider-pursuit.mjs'

export function record(verify=false){
  const db=setup()
  assert.deepEqual(read(join(db.dir,'plan.json')),db.plan)
  const p=db.plan.parents[0]
  const {stock,axis}=db.plan.search[0]
  const spec={open:p.policy,wait:true,next:{...p.policy,stock,axis,start:p.turn+1,launch:p.turn+stock+3,stop:p.turn+16}}
  const job=db.jobs.find(t=>t.id===p.id)
  const file=join(db.dir,'rejected.json.gz')
  const revision=version([import.meta.url,'mistvale-evolution-outrider-pursuit.mjs'])
  if(!existsSync(file)){
    assert.ok(!verify)
    const M=runtime(),restore=installKnownForts(M)
    installRankCache(M)
    try{
      const log=[],data=match(M,job.proof,ctx=>pursuit(M,ctx,spec,log))
      compress(file,{data,log})
    }finally{restore()}
  }
  const {data,log}=packed(file)
  assert.throws(()=>check(job,data),{code:'ERR_ASSERTION'})
  const rejected=data.events.filter(e=>digest(e.action)!==digest(data.trace[e.offset][2]))
  assert.ok(rejected.length>0)
  const first=rejected[0]
  assert.equal(first.action.item,'tailwind')
  assert.deepEqual(data.trace[first.offset],[job.proof.row.seat,first.round,{kind:'end'}])
  const summary={revision,admissible:false,id:p.id,key:db.key,hash:digest([data,log]),count:rejected.length,
    action:data.trace[first.offset],proposal:first.action,offset:first.offset}
  write(db.dir,'rejected',summary,verify||existsSync(join(db.dir,'rejected.json')))
  console.log(JSON.stringify(summary))
}
if(import.meta.main)record(process.argv.includes('--verify'))
