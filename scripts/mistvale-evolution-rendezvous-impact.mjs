// Retrospective only. The original and modified trajectories can produce
// different encounters. Do not consult those labels while choosing a move.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {dir as source} from './mistvale-evolution-rendezvous-direct.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {readEvidence} from './mistvale-evolution-rendezvous-gate.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {mainCluster} from './mistvale-evolution-rendezvous-clusters.mjs'
import {clashes,nextClash} from './mistvale-evolution-rendezvous-labels.mjs'
import {errors} from './mistvale-evolution-rendezvous-learn.mjs'
import {gap} from './mistvale-evolution-rendezvous-zones.mjs'

const revision=version([import.meta.url,...['direct','clusters','labels','zones','learn'].map(
  t=>'mistvale-evolution-rendezvous-'+t+'.mjs')])
const dir=join(source,'impact',revision)
export function inspect(events,t,e){
  const {seat,players}=t,{prediction,plan,offset,round}=e
  const first=events.find(x=>x.actor===seat||x.defender===seat)
  const prior=!!first&&first.offset<offset
  const main=mainCluster(events,seat)
  const describe=target=>{
    if(!target||target.offset<offset)return null
    const a=nextClash([target],seat,offset,round,Infinity)
    assert.ok(a)
    const marks=prediction.zones.map(p=>errors(p,a,seat,players))
    const selected=prediction.zones.filter(p=>p.score===e.x.match&&
      Math.max(gap(p.own,plan.lead.goal),gap(p.foe,plan.forecast))===e.x.error)
    return {step:a.step,opponent:a.other,own:a.own,foe:a.foe,initiated:a.initiated,
      top:marks[0].hit,any:marks.some(v=>v.hit),enemy:marks[0].correct,
      selected:selected.length===1?errors(selected[0],a,seat,players).hit:null,
      plannedTarget:plan.target===a.foe.id,participants:[plan.a,plan.b].includes(a.own.id)}
  }
  return {prior,first:describe(first),main:describe(main)}
}
const tag='rendezvous-impact/'+revision
if(workerData===tag){
  const M=runtime()
  await batch(new URL(import.meta.url),tag,null,({t,proof,base,data})=>{
    const trigger=data.events[0]
    const describe=game=>inspect(clashes(M,{proof,base:{...game,win:game.result.winner===t.seat}}),t,trigger)
    const gate=describe(base),squad=describe(data)
    assert.equal(gate.prior,squad.prior)
    return {i:t.i,seat:t.seat,players:t.players,link:t.link,round:trigger.round,
      step:trigger.prediction.zones[0].step,eta:trigger.x.eta,gate,squad,
      won:t.results.squad.win,original:t.results.gate.win}
  })
}
const tally=rows=>({n:rows.length,gain:rows.filter(r=>r.won&&!r.original).length,
  loss:rows.filter(r=>!r.won&&r.original).length})
export function summarize(rows){
  const pre=rows.filter(r=>!r.gate.prior)
  const details=(key,target)=>{
    const eligible=pre.filter(r=>r[key][target]?.step<=5)
    const count=f=>eligible.filter(r=>r[key][target][f]).length
    return {count:eligible.length,early:eligible.filter(r=>r[key][target].step>=3).length,
      top:count('top'),any:count('any'),selected:count('selected'),rightFoe:count('enemy'),
      sameTarget:count('plannedTarget'),oneOfPair:count('participants')}
  }
  const split=criterion=>Object.fromEntries(Object.entries(Object.groupBy(pre,criterion)).map(([k,v])=>[k,tally(v)]))
  return {all:tally(rows),before:tally(pre),after:tally(rows.filter(r=>r.gate.prior)),
    gate:{first:details('gate','first'),main:details('gate','main')},
    squad:{first:details('squad','first'),main:details('squad','main')},
    firstControl:split(r=>!(r.gate.first?.step<=5)?'absent':r.gate.first.top?'top':r.gate.first.any?'other':'miss'),
    timeControl:split(r=>!(r.gate.first?.step<=5)?'absent':r.gate.first.step>=3?'early':'late')}
}
async function audit(index,verify,threads){
  const folder=join(source,'dev-'+index),{env}=readPanel('dev',index)
  const summary=read(join(folder,'summary.json')),rows=read(join(folder,'rows.json'))
  assert.equal(digest(rows),summary.hash)
  const gate=readEvidence(index)
  const jobs=[]
  for(const [j,t] of rows.entries()){
    if(!t.commands)continue
    const task=env.input.tasks[j]
    assert.deepEqual(task,{i:t.i,players:t.players,seat:t.seat})
    const proof=env.input.load(task),control=load(env,task),base=control.data[gate.rows[j].selected]
    assert.equal(base.hash,t.results.gate.hash)
    const trial=packed(join(folder,'games',t.i+'-'+t.seat+'.json.gz'))
    assert.equal(t.link,digest([summary.plan,task,trial.data]))
    assert.equal(trial.link,t.link)
    const data=trial.data
    assert.deepEqual(check({base,proof},data),t.results.squad)
    jobs.push({t,proof,base,data})
  }
  assert.equal(jobs.length,summary.interventions)
  const events=await batch(new URL(import.meta.url),tag,jobs,null,threads)
  const result={source:digest(summary),events,stats:summarize(events)}
  write(dir,'dev-'+index,result,verify)
  return result
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  const indices=v.index?[Number(v.index)]:[11,12,13]
  const all=[]
  for(const index of indices)all.push(await audit(index,v.verify,Number(v.threads??2)))
  const stats=summarize(all.flatMap(t=>t.events))
  if(!v.index)write(dir,'summary',{revision,sources:all.map(x=>digest(x)),stats},v.verify)
  console.log(dir)
  console.log(JSON.stringify(stats))
}
