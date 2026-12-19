// Nonwinning evidence: rerun the entire continued campaign, including the
// opponent policies, without the rank cache. Do not add it to a win index.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home} from './mistvale-evolution-sequence-hard-games.mjs'
import {keys} from './mistvale-evolution-sequence-hard-review.mjs'
import {run,press} from './mistvale-evolution-sequence-hard-press.mjs'
export function repeat(verify=false){
  const {db,summary,all,rows}=run({verify:true})
  assert.equal(summary.key,keys.press)
  const t=all.find(t=>t.task.arm==='press-3')
  const {job,task}=t,log=[],M=runtime(),undo=installKnownForts(M),model=frozen().model.x
  try{
    const data=match(M,job.proof,ctx=>press(M,ctx,model,task,log))
    const link=digest([t.key,data,log])
    assert.equal(link,rows.find(r=>r.arm===task.arm).link)
    const plan={revision:version([import.meta.url]),key:db.key,arm:task.arm,parent:task.parent}
    const dir=join(home,'repeat',digest(plan))
    write(dir,'receipt',{plan,link,hash:data.hash,result:data.result},verify)
    console.log(dir,link)
  }finally{undo()}
}
if(import.meta.main)repeat(process.argv.includes('--verify'))
