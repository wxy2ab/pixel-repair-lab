// Compare adaptive search against every fixed pair and an honest
// train-only choice of two actions under the same two-attempt cap.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {orders,route,summarize} from './mistvale-evolution-inlet-corridor-pairs.mjs'
const prior=join(home,'corridor-pairs','0cc1995b4d8add6d478054353e4ce6db47e1e33ed34922bb5e5286d633a280b4')
const fixed=pair=>({arm:'base',tryLose:pair,tryWin:pair})
export function table(rows){
  return orders.map(pair=>{
    const {rescued,improved,calls}=summarize(rows,rows.map(()=>fixed(pair)))
    return {pair,rescued,improved,calls,hits:rescued+improved}
  }).sort((a,b)=>b.hits-a.hits||a.calls-b.calls)
}
export function select(rows){
  return {arm:'base',tryLose:table(rows.filter(t=>!t.base.win))[0].pair,
    tryWin:table(rows.filter(t=>t.base.win))[0].pair}
}
export function run(verify=false){
  const plan=get(prior,'plan'),rows=get(prior,'rows'),s=get(prior,'summary')
  assert.deepEqual([digest(plan),digest(rows),plan.split,rows.length],[s.plan,plan.inputs,'search',96])
  const folds=plan.folds
  assert.deepEqual(folds.flat(),[...new Set(rows.map(t=>t.i))].sort((a,b)=>a-b))
  const test=r=>folds.findIndex(f=>f.includes(r.i))
  const control=folds.map((_,j)=>select(rows.filter(t=>test(t)!==j)))
  const choices={control:rows.map(t=>control[test(t)])},models=[]
  for(const k of plan.families){
    const q=get(prior,k)
    models.push(digest(q))
    const picks=rows.map(t=>route(q.models[test(t)],t.x))
    assert.deepEqual([picks,summarize(rows,picks)],[q.picks,s.stats[k]])
    choices[k]=picks
  }
  const scores=Object.fromEntries(Object.entries(choices).map(([k,v])=>[k,summarize(rows,v)]))
  const strata=folds.map((ids,j)=>{
    const data=rows.filter(t=>test(t)===j)
    return {ids,control:control[j],scores:Object.fromEntries(Object.entries(choices).map(([k,v])=>{
      const t=summarize(data,v.filter((_,i)=>test(rows[i])===j))
      return [k,[t.wins,t.rescued,t.improved]]
    }))}
  })
  const out={source:s.plan,models,split:'search',scores,strata,hindsight:table(rows)}
  const root=join(home,'corridor-control',digest(out))
  save(root,'summary',out,verify)
  console.log(root,JSON.stringify({control:scores.control,perFold:strata.map(t=>t.scores),best:out.hindsight[0]}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
