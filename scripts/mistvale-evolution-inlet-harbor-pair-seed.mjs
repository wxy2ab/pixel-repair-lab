// Two public baselines using the archived 188 board fields. No fresh
// matrix extraction required. Train and calibrate before opening 205-210.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,save,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {controls,load} from './mistvale-evolution-inlet-shoal-study.mjs'
import {root as old} from './mistvale-evolution-inlet-shoal-board.mjs'
import {train,evaluate} from './mistvale-evolution-inlet-harbor-pair-train.mjs'
const revision=version([...sources('mistvale-evolution-inlet-harbor-pair-seed.mjs')])
export const root=join(home,'harbor-pair-seed',revision)
const eq=assert.deepEqual
export function groups(){
  const keys=get(old,'features')
  eq([keys.length,digest(keys)],[188,get(old,'summary').features])
  return {rules:{board:[],matrix:[]},board:{board:keys,matrix:[]}}
}
export function guard(a,b){
  const seen=new Set(a.map(t=>t.terrain))
  for(const t of b)assert.ok(!seen.has(t.terrain))
  for(const part of [a,b]){
    for(const rows of Map.groupBy(part,t=>t.terrain).values()){
      eq(rows.map(t=>t.seat).sort(),Array.from({length:rows[0].c.n},(_,j)=>j))
      assert.ok(rows.every(t=>t.i===rows[0].i))
    }
  }
}
export function restore(){
  const fit=get(root,'model'),plan=get(root,'plan'),ticket=get(root,'ticket')
  eq([revision,digest(plan),digest(fit)],[plan.revision,ticket.plan,ticket.model])
  return fit
}
export function run(verify){
  const unlock=verify?()=>{}:lock(root)
  try{
    console.log(root)
    const ctrl=controls(),a=load(184,200),b=load(201,204)
    guard(a,b)
    const plan={revision,split:'search',controls:digest(ctrl),specs:groups(),train:digest(a),cal:digest(b),
      protocol:'Static archive. Batches 184-200 fit, 201-204 calibrate, 205-210 retrospective comparison only.'}
    save(root,'plan',plan,verify)
    const bundle=train(a,b,plan.specs,ctrl)
    save(root,'model',bundle,verify)
    const ticket={plan:digest(plan),model:digest(bundle)}
    save(root,'ticket',ticket,verify)
    const test=load(205,210)
    guard(a.concat(b),test)
    const {rows,summary}=evaluate(restore(),ctrl,test)
    save(root,'rows',rows,verify)
    save(root,'summary',{ticket:digest(ticket),test:digest(test),rows:digest(rows),...summary},verify)
    console.log(JSON.stringify({live:summary.live,search:summary.search}))
  }finally{unlock()}
}
if(import.meta.main)run(process.argv[2]==='--verify')
