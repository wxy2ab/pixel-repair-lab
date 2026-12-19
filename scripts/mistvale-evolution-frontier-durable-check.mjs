// What happened between the proposed shield order and the next turn?
// Record only actual attacks. A missing attack does not prove deterrence.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {run} from './mistvale-evolution-frontier-durable-games.mjs'
import {evaluate} from './mistvale-evolution-frontier-follow-check.mjs'
const revision=version([import.meta.url,'mistvale-evolution-frontier-durable-games.mjs',
  'mistvale-evolution-frontier-follow-check.mjs','mistvale-v138-ffa.mjs'])
export async function report(verify=false){
  const db=await run({verify:true}),M=runtime(),undo=installKnownForts(M)
  try{
    const rows=db.all.flatMap(t=>{
      const {data}=packed(t.file)
      return data?evaluate(M,t.job,data):[]
    })
    const shots=rows.flatMap(t=>t.received)
    const estimates=db.rows.flatMap(t=>t.log.map(r=>r.estimate))
    assert.ok(estimates.every(e=>Number.isFinite(e.incoming)&&!e.unsafe))
    const summary={revision,parent:db.parent,hash:digest(rows),orders:rows.length,unopposed:estimates.filter(e=>!e.incoming).length,held:rows.filter(t=>t.held).length,
      targets:rows.reduce((n,t)=>n+t.targets.length,0),lines:rows.reduce((n,t)=>n+t.lines.length,0),
      guardAttacks:rows.reduce((s,t)=>s+t.onGuard,0),attacks:shots.length,physical:shots.filter(t=>t.physical).length,
      predicted:shots.filter(t=>t.expected&&t.physical).length,screened:shots.filter(t=>t.intercepted).length,
      expectedScreen:shots.filter(t=>t.expected&&t.intercepted).length,
      eventsWithCover:rows.filter(t=>t.received.some(r=>r.intercepted)).length}
    const key=digest(summary),dir=join(root,'training/mistvale/evolution/frontier-durable-check',key)
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({key,summary}))
  }finally{undo()}
}
if(import.meta.main)await report(process.argv.includes('--verify'))
