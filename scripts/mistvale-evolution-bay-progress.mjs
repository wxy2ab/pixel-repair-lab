// Independently rederive proposals, updates and paired metrics from the
// signed batch log. Native replay of compressed commands is handled by
// bay-cycle --verify. Reconstruct without consulting future files.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {setup,draw,liveReport} from './mistvale-evolution-bay-cycle.mjs'
import {assign,update,extend} from './mistvale-evolution-bay-feedback.mjs'
import {families} from './mistvale-evolution-harbor-family.mjs'
import {profile} from './mistvale-evolution-bay-replay.mjs'
const revision=version([import.meta.url,'mistvale-evolution-bay-cycle.mjs','mistvale-evolution-bay-replay.mjs'])
export function summarize(rows){
  const samples=Object.fromEntries(Object.entries(families).map(([k,arms])=>{
    const group=rows.filter(t=>t.decision.plan.selected===k)
    return [k,group.length?profile(group,arms):null]
  }))
  const live=liveReport(rows)
  const choices=Object.fromEntries(['current','frozen'].map(k=>[k,
    Object.fromEntries([...Map.groupBy(rows,t=>t.decision[k])].map(([a,g])=>[a,g.length]))]))
  return {samples,live,choices}
}
export function check(last=75,verify=false){
  assert.ok(Number.isInteger(last)&&last>=69&&last<=100&&(last-63)%6===0)
  const {state:prior,dir,key,plan}=setup()
  assert.deepEqual(get(dir,'plan'),plan)
  let state=prior
  const first=update(state,64).policy
  const rows=[],batches=[],blocks={}
  for(let index=64;index<=last;index++){
    const sub=join(dir,'batch-'+index),s=get(sub,'summary'),stage=get(sub,'stage')
    const trained=update(state,index)
    assert.deepEqual([stage.key,stage.index,stage.trained,stage.history,stage.weights],
      [key,index,digest(trained),digest(state),plan.weights])
    assert.deepEqual(trained,get(sub,'trained'))
    const games=get(sub,'rows'),assignment=get(sub,'assignment')
    assert.deepEqual([s.index,s.key,s.request,s.hash,games.length,assignment.length],
      [index,key,digest([stage,assignment]),digest(games),18,18])
    for(const [j,t] of games.entries()){
      const {repairs,results,decision,links,...row}=t
      const obs={...row,results:{base:results.base}}
      const pick=assign(state,trained,first,obs,draw(t.i,t.seat))
      assert.deepEqual(pick,decision)
      assert.deepEqual(assignment[j],{...obs,decision,links:{base:links.base}})
      assert.deepEqual(Object.keys(results),['base',...decision.arms])
      assert.deepEqual(Object.keys(links),Object.keys(results))
      assert.deepEqual(Object.keys(repairs),decision.arms)
    }
    state=extend(state,games,index)
    const next=update(state,index+1)
    assert.deepEqual(get(sub,'following'),next)
    assert.deepEqual([s.results,s.next,s.model],[state.rounds.at(-1),digest(state),digest(next)])
    rows.push(...games)
    batches.push({index,hash:digest(s),fresh:s.fresh,reused:s.reused,repairs:s.repairs,status:trained.status,...s.results})
    if((index-63)%6===0)blocks[index-5]=summarize(rows.slice(-108))
  }
  const summary={revision,key,last,hash:digest(rows),batches,blocks,pool:summarize(rows),
    reusedThrough:75,prior:rows.length>=216?summarize(rows.slice(0,216)):null,
    newOnly:last>=81?summarize(rows.slice(216)):null}
  assert.deepEqual(summary.pool.live,get(join(dir,'batch-'+last),'summary').cumulative)
  const target=join(dir,'progress',revision)
  write(target,'through-'+last,summary,verify)
  console.log(JSON.stringify({revision,key,last,all:summary.pool.live.all.arms,newOnly:summary.newOnly?.live.all.arms,
    changes:batches.filter(t=>t.status.stagnant).map(t=>t.index),caution:batches.filter(t=>t.status.regression).map(t=>t.index)}))
}
if(import.meta.main)check(Number(process.argv[2]??75),process.argv.includes('--verify'))
