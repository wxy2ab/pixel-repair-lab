// Additional post-selection check, never used for fitting. Subsequent
// stages use the same baseline and genuine search schedule.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {stagePath,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,unpack} from './mistvale-evolution-jobs.mjs'
import {training} from './mistvale-evolution-compass-river.mjs'
import {environmentKey} from './mistvale-evolution-quota-source.mjs'
import {load,localRow,river,prefix} from './mistvale-evolution-rank-repair-cohort.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {context,first,commit,test,loadBlock} from './mistvale-evolution-tempo-duel-source.mjs'
import {frozen,vote,evaluate,diagnose} from './mistvale-evolution-tempo-duel.mjs'
const revision=version([import.meta.url,'mistvale-evolution-compass-river.mjs','mistvale-evolution-tempo-duel.mjs'])
const key='01f191f98bb98a361d3175d9fb68dcd0d6cf5c577f77ac0e4aa1acc6eb650506'
const indices=[27,28,29]
const score=({win,hash,timeout,score},cost)=>({win,hash,timeout,score,cost})
export function extract(k,env){
  assert.ok(indices.includes(k))
  const old=load(k-1,'summary'),now=load(k,'summary'),plan=load(k,'plan')
  assert.equal(now.stage,k)
  assert.equal(now.hashes.prev,digest(old))
  assert.equal(env.source,now.source)
  const {pool,search,play,jobs}=training(k,env)
  assert.equal(old.hashes.model,digest(pool.previous))
  assert.equal(now.hashes.proposal,digest(load(k,'planner')))
  assert.equal(plan.plans.length,1)
  const rows=jobs.filter(t=>t.config.sides===2).map(job=>{
    const {probe,...task}=job
    const {seat,i,rival}=job
    const r=localRow(k,job,search)
    const out={k,i,seat,rival,terrain:r.terrain,ctx:context(job,plan),root:prefix(r,plan).root,base:score(r.root,r.trace.length)}
    for(const [arm,name,w] of [['program','0',{...pool.champion,program:plan.plans[0]}],
      ['patch','experiment',{...pool.champion,...plan.experiment.patch}]]){
      const key=digest([play,'play',task,w,undefined])
      const game=unpack({key,file:join(stagePath(river,k),'program',i+'-'+name+'.json.gz'),job:task})
      assert.equal(game.terrain,r.terrain)
      assert.equal(traceHash(game.trace),game.outcome.hash)
      assert.equal(game.outcome.win,game.result.winner===seat)
      out[arm]={...score(game.outcome,game.trace.length),pivot:first(r.trace,game.trace,seat)}
    }
    let origin=r.trace
    out.edits=r.trials.map(t=>{
      const trace=origin.slice(0,t.offset).concat(t.suffix)
      assert.equal(traceHash(trace),t.after.hash)
      const pivot=first(origin,trace,seat)
      if(t.accepted)origin=trace
      const {parent,at,kind,round,offset,prefix}=t
      return {...score(t.after,t.cost.actions),pivot,parent,at,kind,round,offset,prefix,from:t.b.name,to:t.a.name}
    })
    assert.equal(out.edits[0].parent,-1)
    return out
  })
  return {rows,proof:{k,search,play,commit:digest(now),hash:digest(rows)}}
}
export function run(verify=false){
  const fit=frozen(key),env=environmentKey(),data=indices.map(k=>extract(k,env))
  const rows=data.flatMap(t=>t.rows)
  const maps=[...fit.plan.maps,...test.flatMap(k=>loadBlock(k).rows.map(t=>t.terrain)),...rows.map(t=>t.terrain)]
  assert.equal(maps.length,new Set(maps).size)
  const votes=rows.map(t=>vote(fit.model,t))
  const plan={revision,key,proof:data.map(t=>t.proof),votes:digest(votes),indices}
  const id=digest(plan),dir=join(fit.dir,'later',id),locked=verify||existsSync(join(dir,'seal.json'))
  commit(dir,'plan',plan,locked)
  commit(dir,'votes',votes,locked)
  const diagnosis=diagnose(rows),results=evaluate(rows,votes)
  for(const [k,v] of Object.entries({rows,diagnosis,results,seal:{id,diagnosis:digest(diagnosis),results:digest(results)}}))
    commit(dir,k,v,locked)
  return {dir,id,results,diagnosis}
}
if(import.meta.main){
  const {id,results,diagnosis}=run(process.argv.includes('--verify'))
  console.log(JSON.stringify({id,all:results.all,battery:diagnosis.local['strategy/battery'],
    unique:diagnosis.unique['strategy/battery'],recruit:diagnosis.command['economy -> recruit']}))
}
