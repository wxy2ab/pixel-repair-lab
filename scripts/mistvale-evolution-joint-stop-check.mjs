import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {trials as student} from './mistvale-evolution-joint-student-games.mjs'
import {trials as once} from './mistvale-evolution-joint-stop.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'

export function common(a,b,seat){
  const start=a.events[0]?.round
  assert.deepEqual(a.events.filter(t=>t.round===start),b.events)
  const cycle=a.trace.findIndex(([k,r])=>k===seat&&r>start)
  if(cycle>=0)assert.equal(traceHash(a.trace.slice(0,cycle)),traceHash(b.trace.slice(0,cycle)))
  const next=a.events.find(e=>e.round!==start)
  if(!next)assert.equal(a.hash,b.hash)
  else{
    assert.ok(cycle>=0&&cycle<=next.offset)
    assert.equal(traceHash(a.trace.slice(0,next.offset)),traceHash(b.trace.slice(0,next.offset)))
  }
  return {start:start??null,next:next?.round??null}
}
export function audit(verify=false){
  const group='dev-19'
  const a=student.readTrial(group,'student'),b=once.readTrial(group,'once')
  assert.deepEqual(a.plan.tasks,b.plan.tasks)
  const plan={revision:version([import.meta.url,'mistvale-evolution-campaign-stats.mjs']),
    group,student:a.summary.hash,once:b.summary.hash}
  const key=digest(plan),dir=join(trained().dir,group,'stop',key)
  const rows=a.jobs.map((job,i)=>{
    const full=student.unpack(job),one=once.unpack(b.jobs[i])
    assert.deepEqual(full.row,a.rows[i])
    assert.deepEqual(one.row,b.rows[i])
    const {seat,players,results}=full.row
    assert.deepEqual(results.control,one.row.results.control)
    return {i:full.row.i,seat,players,...common(full.data,one.data,seat),
      results:{control:results.control,once:one.row.results.trial,full:results.trial}}
  })
  const changed=rows.filter(r=>r.next!=null)
  const summary={key,hash:digest(rows),stats:report(rows,['control','once','full']),continuations:changed.length,
    saved:changed.filter(t=>t.results.full.win&&!t.results.once.win).map(t=>[t.i,t.seat]),
    spoiled:changed.filter(t=>t.results.once.win&&!t.results.full.win).map(t=>[t.i,t.seat])}
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({key,continuations:changed.length,arms:summary.stats.all.arms,
    pair:summary.stats.all.pairs.fullVsOnce,saved:summary.saved,spoiled:summary.spoiled}))
}
if(import.meta.main)audit(process.argv.includes('--verify'))
