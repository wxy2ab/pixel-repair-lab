// Read completed batches only. Reconstruct each frozen allocation from
// earlier results, then check the candidate order against paid outcomes.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {allocate} from './mistvale-evolution-inlet-roster.mjs'
import {setup,explore,summarize} from './mistvale-evolution-inlet-loop.mjs'
import {indices} from './mistvale-evolution-inlet-training.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'
const count=(xs,f)=>xs.filter(f).length
export function performance(rows){
  return {n:rows.length,player:count(rows,t=>t.results[t.active].win),
    scheduled:count(rows,t=>t.results[t.calendar].win),timeouts:count(rows,t=>t.results[t.calendar].timeout),
    first:count(rows,t=>improves(t.results[t.active],t.results[t.calendar])),
    additional:count(rows,t=>!improves(t.results[t.active],t.results[t.calendar])&&improves(t.results[t.active],t.results[t.trials[1]])),
    duplicates:count(rows,t=>t.duplicate),unsolved:count(rows,t=>!Object.values(t.results).some(r=>r.win))}
}
export function audit(rows,plan){
  assert.equal(rows.length,108)
  const seen=new Set()
  for(const row of rows){
    const {i,seat,index,group,active,ref,calendar,players,fog,results,trials,scores,duplicate,links}=row
    const task=plan.tasks.find(t=>t.i===i),map=plan.maps.find(m=>m.i===i)
    assert.deepEqual(task,{i,group,calendar,active,ref})
    assert.deepEqual([index,players,fog],[plan.index,map.players,map.config.fog])
    assert.ok(map.seats.includes(seat)&&!seen.has(i+'/'+seat))
    seen.add(i+'/'+seat)
    const paid=new Set(['base',ref])
    const pick=explore(plan.states[group],task,seat,fog,arm=>{
      assert.ok(results[arm])
      paid.add(arm)
      return results[arm]
    })
    assert.deepEqual({trials,scores,duplicate},pick)
    assert.deepEqual(new Set(Object.keys(results)),paid)
    assert.deepEqual(new Set(Object.keys(links)),paid)
  }
}
export function progress(through=210){
  assert.ok(indices.includes(through))
  const {key:series,dir,config,maps}=setup()
  assert.equal(digest(get(dir,'config')),series)
  const history=[],stages=[]
  let previous=series
  for(const index of indices){
    if(index>through||!existsSync(join(dir,'batch-'+index+'.json')))break
    const stamp=get(dir,'batch-'+index),{key}=stamp,here=join(dir,String(index),key)
    const block=maps.filter(m=>m.index===index)
    const plan={series,config,index,previous,maps:block,...allocate(block,index,history)}
    assert.deepEqual([digest(plan),digest(get(here,'plan'))],[key,key])
    const rows=get(here,'rows'),s=get(here,'summary')
    audit(rows,plan)
    const deployed=Object.fromEntries(Object.entries(plan.states).filter(([,s])=>s.active!==s.ref).map(([g,s])=>[g,s.active]))
    assert.deepEqual(s,{index,key,previous,deployed,...summarize(rows)})
    previous=digest(s)
    assert.equal(previous,stamp.previous)
    history.push(...rows)
    const alerts=Object.entries(plan.states).filter(([,s])=>s.diagnosis!=='regular').map(([g,s])=>[g,s.diagnosis])
    stages.push({index,games:s.games,...performance(rows),rescued:s.rescued,improvedWin:s.improvedWin,extra:s.extra,deployed,alerts})
  }
  const byMode=Object.fromEntries([...Map.groupBy(history,t=>t.group)].map(([k,g])=>[k,performance(g)]))
  return {series,stages,byMode}
}
if(import.meta.main){
  const {series,stages,byMode}=progress(Number(process.argv[2]??210))
  console.log(JSON.stringify({series,completed:stages.length}))
  for(const stage of stages)console.log(JSON.stringify(stage))
  console.table(byMode)
}
