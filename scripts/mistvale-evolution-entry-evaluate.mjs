// Never fit a chooser to these rows. Reconstruct every acceptance and
// refusal from the shared prefix. The comparison includes no-op seats.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'
import {trials as student} from './mistvale-evolution-joint-student-games.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {readPanel} from './mistvale-evolution-routing-games.mjs'
import {frozen} from './mistvale-evolution-entry-fit.mjs'
import {entryChoice} from './mistvale-evolution-entry-policy.mjs'
import {fresh,trials} from './mistvale-evolution-entry-live.mjs'
import {recoverInput} from './mistvale-evolution-entry-data.mjs'

export function inspect(M,model,job,initial,candidate,gate){
  const e=initial.events[0],accepted=candidate.events[0]
  const input=e?recoverInput(M,job,e,model):null
  const choice=input?entryChoice(input,gate):0
  if(!choice||!accepted)assert.equal(candidate.hash,job.base.hash)
  if(!choice)assert.equal(accepted,undefined)
  if(choice===1){
    assert.equal(candidate.hash,initial.hash)
    assert.ok(accepted)
  }
  if(accepted){
    assert.equal(accepted.choice,choice)
    assert.deepEqual(accepted.decided.input,input)
    assert.deepEqual(accepted.decided.action,e.action)
    if(choice===2)assert.ok(accepted.round>e.round)
  }
  return {choice,offered:e?.round??null,used:accepted?.round??null,mode:accepted?.proposal.mode??null}
}
export function evaluate(indices=[20,21],verify=false){
  const {dir,gate,key}=frozen()
  const M=runtime(),restore=installKnownForts(M),{model}=loadModel()
  const revision=version([import.meta.url,...['entry-live','entry-data','joint-compare','campaign-stats']
    .map(t=>'mistvale-evolution-'+t+'.mjs')])
  const rows=[],sources=[]
  try{
    for(const index of indices){
      const group='dev-'+index
      fresh(group)
      const a=student.readTrial(group,'student'),b=trials.readTrial(group,'entry')
      const {book}=readPanel('dev',index)
      assert.deepEqual(a.plan.tasks,b.plan.tasks)
      assert.equal(b.plan.source,book.hash)
      sources.push({index,base:book.hash,student:a.summary.hash,entry:b.summary.hash})
      for(const [j,job] of a.jobs.entries()){
        const left=student.unpack(job),right=trials.unpack(b.jobs[j])
        assert.deepEqual(left.row,a.rows[j])
        assert.deepEqual(right.row,b.rows[j])
        const {i,seat,players,terrain,results:{control,trial:now}}=left.row
        assert.deepEqual(control,right.row.results.control)
        const {base,shared}=book.rows[j]
        assert.equal(control.hash,shared.hash)
        const entry=right.row.results.trial
        const outcome=inspect(M,model,job,left.data,right.data,gate)
        rows.push({i,seat,players,terrain,index,...outcome,results:{base,shared,now,entry,
          nowBook:preferred(shared,now),entryBook:preferred(shared,entry)}})
      }
    }
  }finally{restore()}
  assert.equal(new Set(rows.map(t=>t.terrain)).size,indices.length*36)
  const plan={revision,key,sources},id=digest(plan)
  const folder=join(dir,'arena',id)
  const stats=report(rows,['base','shared','now','entry','nowBook','entryBook'])
  const by=cb=>Object.fromEntries([...Map.groupBy(rows,cb)].map(([name,items])=>[name,{
    count:items.length,used:items.filter(t=>t.used).length,
    wins:['shared','now','entry'].map(a=>items.filter(t=>t.results[a].win).length),
    gained:items.filter(t=>!t.results.shared.win&&t.results.entry.win).length,
    lost:items.filter(t=>t.results.shared.win&&!t.results.entry.win).length}]))
  const summary={id,hash:digest(rows),stats,batches:by(t=>t.index),
    choice:by(t=>!t.offered?'inactive':['keep','now','defer'][t.choice])}
  write(folder,'plan',plan,verify)
  write(folder,'rows',rows,verify)
  write(folder,'summary',summary,verify)
  const compact=t=>Object.values(t.arms).map(x=>x.wins)
  console.log(JSON.stringify({id,arms:Object.keys(stats.all.arms),totals:compact(stats.all),
    players:[2,3,4].map(k=>compact(stats.byPlayers[k])),batches:summary.batches,choices:summary.choice,
    live:stats.all.pairs.entryVsShared,planner:stats.all.pairs.entryBookVsNowBook}))
  return {folder,plan,summary,rows}
}
if(import.meta.main){
  const {values:o}=parseArgs({options:{indices:{type:'string'},verify:{type:'boolean'}}})
  evaluate((o.indices??'20,21').split(',').map(Number),o.verify)
}
