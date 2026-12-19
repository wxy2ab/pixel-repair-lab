// Diagnose the first barrier to a different command using only existing
// evaluations. Counts are per game, never per menu or per individual rule.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {dir,harness} from './mistvale-evolution-polish-run.mjs'
import {keyOf,apply} from './mistvale-evolution-polish-policy.mjs'
import {panel} from './mistvale-evolution-polish-curve.mjs'

export function barrier(policy,events,changed){
  const state={phase:0}
  let reason=policy.rules.length?'noContext':'noRule'
  for(const e of events){
    assert.equal(apply(policy,state,e),e.choice)
    if(state.phase>0) return changed?'changed':'sameCommands'
    for(const r of policy.rules){
      if(r.phase!==0||r.mode!==e.mode||r.role!==e.role)continue
      if(reason==='noContext')reason='differentMenu'
      if(e.options.some((_,j)=>keyOf({...e,phase:0},j)===r.key))reason='threshold'
    }
  }
  assert.ok(!changed,'Commands diverged before any local rule fired')
  return reason
}

export function coverage(until=12){
  const {rounds,streams}=panel(until)
  const folder=join(dir,'curve','round-'+until)
  const config=read(join(folder,'config.json')),report=read(join(folder,'summary.json'))
  const {tasks,job,load,key}=harness({verify:true})
  assert.equal(digest(config),report.key)
  assert.equal(config.keys[0],key)
  assert.deepEqual(config.rounds,rounds)
  assert.deepEqual(config.streams,streams)
  assert.equal(report.heldOut.length,tasks.length*streams.length)
  return rounds.slice(1).map((round,index)=>{
    const byReason={},byMap={}
    for(const [i,task] of tasks.entries())for(const stream of streams){
      const row=report.heldOut.find(g=>g.i===task.i&&g.stage===task.stage&&g.stream===stream)
      const base=load(job(i,stream)),policy=config.policies[index+1][i]
      const trial=load(job(i,stream,policy))
      assert.equal(base.link,row.games[0].link)
      assert.equal(trial.link,row.games[index+1].link)
      const reason=barrier(policy,trial.events,base.hash!==trial.hash)
      const group=byReason[reason]??={games:0,gained:0,lost:0}
      group.games++
      group.gained+=Number(trial.win&&!base.win)
      group.lost+=Number(base.win&&!trial.win)
      const outcomes=byMap[task.stage+'-'+task.i]??=[]
      outcomes.push(reason)
    }
    return {round,byReason,byMap}
  })
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'}}})
  console.log(JSON.stringify(coverage(v.until===undefined?12:Number(v.until))))
}
