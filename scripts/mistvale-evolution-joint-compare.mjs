// Development only. Standalone policies each get one attempt. The two
// offline books get exactly one extra finish per seat, even on base wins.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {trials as first} from './mistvale-evolution-duty-first-games.mjs'
import {trials as student,unseen} from './mistvale-evolution-joint-student-games.mjs'
import {readPanel} from './mistvale-evolution-routing-games.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'

export function preferred(a,b){
  if(a.win!==b.win)return a.win?a:b
  if(!a.win)return a
  return a.rounds<b.rounds||a.rounds===b.rounds&&a.losses<=b.losses?a:b
}
function partition(rows,key){
  return Object.fromEntries([...Map.groupBy(rows,key)].map(([k,set])=>{
    const count=f=>set.filter(t=>f(t.results)).length
    return [k,{seats:set.length,control:count(r=>r.shared.win),trial:count(r=>r.student.win),
      gained:count(r=>!r.shared.win&&r.student.win),lost:count(r=>r.shared.win&&!r.student.win)}]
  }))
}
export function compare({index=19,verify=false}={}){
  const group='dev-'+index
  unseen(group)
  const {book}=readPanel('dev',index)
  const a=first.readTrial(group,'first'),b=student.readTrial(group,'student')
  assert.deepEqual(a.plan.tasks,b.plan.tasks)
  const {key:studentKey,dir:home}=trained()
  const plan={revision:version([import.meta.url,'mistvale-evolution-campaign-stats.mjs']),
    group,book:book.hash,old:a.summary.hash,current:b.summary.hash,studentKey}
  const key=digest(plan),dir=join(home,group,key)
  const rows=b.jobs.map((job,i)=>{
    const {row,data}=student.unpack(job),prev=first.unpack(a.jobs[i]).row
    assert.deepEqual(row,b.rows[i])
    assert.deepEqual(prev,a.rows[i])
    const {terrain,seat,players}=row
    const {base,shared}=book.rows[i]
    assert.deepEqual([terrain,seat,players],[book.rows[i].terrain,book.rows[i].seat,book.rows[i].players])
    for(const t of [row,prev])assert.equal(t.results.control.hash,shared.hash)
    const roles=prev.results.trial,trial=row.results.trial
    const edits=[...Map.groupBy(data.events,t=>t.round)].map(([round,events])=>{
      const {proposal:{mode,score},x}=events[0]
      assert.ok(events.every(t=>t.proposal.mode===mode))
      return {round,mode,score,near:x.nearby,chance:x.chance,orders:events.length}
    })
    if(edits.length)assert.ok(edits.at(-1).round<edits[0].round+5)
    return {terrain,i:row.i,seat,players,edits,
      results:{base,shared,first:roles,student:trial,oldBook:preferred(shared,roles),newBook:preferred(shared,trial)}}
  })
  const stats=report(rows,['base','shared','first','student','oldBook','newBook'])
  const summary={key,hash:digest(rows),stats,initial:partition(rows,t=>t.edits[0]?.mode??'unchanged'),
    repeated:partition(rows,t=>t.edits.length),start:partition(rows,t=>{
      const e=t.edits[0]
      return !e?'none':e.near?'contact':'forecast'
    })}
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  const {arms,pairs}=stats.all
  const wins=arms=>Object.values(arms).map(r=>r.wins)
  console.log(JSON.stringify({dir,arms:Object.keys(arms),wins:wins(arms),
    groups:Object.fromEntries(Object.entries(stats.byPlayers).map(([n,d])=>[n,wins(d.arms)])),
    single:pairs.studentVsShared,books:pairs.newBookVsOldBook,initial:summary.initial,start:summary.start}))
  return {plan,summary,dir,rows}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string'},verify:{type:'boolean'}}})
  compare({index:Number(v.index??19),verify:v.verify})
}
