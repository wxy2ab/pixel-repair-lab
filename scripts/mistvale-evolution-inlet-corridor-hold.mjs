// Learn when to keep the unmodified driver. The inner folds calibrate
// whether predictions for an action translated into actual extra wins.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {fit,route} from './mistvale-evolution-inlet-corridor-pairs.mjs'
import {families} from './mistvale-evolution-inlet-corridor-view.mjs'
import {modes} from './mistvale-evolution-inlet-corridor-close.mjs'
const prior=join(home,'corridor-pairs','0cc1995b4d8add6d478054353e4ce6db47e1e33ed34922bb5e5286d633a280b4')
const revision=version([...sources('mistvale-evolution-inlet-corridor-hold.mjs')])
const root=join(home,'corridor-hold',revision)
export function permission(samples,arm){
  const changes=samples.filter(t=>t.arm===arm&&t.y.hash!==t.base.hash)
  const rescued=changes.filter(t=>t.y.win&&!t.base.win),lost=changes.filter(t=>!t.y.win&&t.base.win)
  const delayed=changes.reduce((s,t)=>s+(+t.y.timeout)-(+t.base.timeout),0)
  const gains=new Set(rescued.map(t=>t.i)).size
  const allow=gains>=2&&rescued.length>lost.length+.18*Math.max(0,delayed)
  return {changes:changes.length,gains,saved:rescued.length,lost:lost.length,delayed,allow}
}
export function decide(model,x){
  const arm=route(model.model,x).arm
  return model.gates[arm]?.allow?arm:'base'
}
function calibrate(rows,folds,k){
  const samples=[]
  for(const f of folds){
    const inner=fit(rows.filter(t=>!f.includes(t.i)),k)
    for(const r of rows.filter(t=>f.includes(t.i))){
      const arm=route(inner,r.x).arm
      samples.push({i:r.i,seat:r.seat,arm,base:r.base,y:r[arm]})
    }
  }
  assert.equal(samples.length,rows.length)
  return {model:fit(rows,k),gates:Object.fromEntries(modes.map(a=>[a,permission(samples,a)]))}
}
export function run(verify){
  const rows=get(prior,'rows'),p=get(prior,'plan'),s=get(prior,'summary')
  assert.deepEqual([digest(rows),digest(p),p.split],[p.inputs,s.plan,'search'])
  const plan={revision,source:s.plan,usage:'exploratory',split:'search',folds:p.folds,
    decision:'end of round 7, inner calibration on held-out maps, abstain by default'}
  save(root,'plan',plan,verify)
  const report={}
  for(const k of families){
    const models=p.folds.map((f,j)=>calibrate(rows.filter(t=>!f.includes(t.i)),p.folds.filter((_,n)=>n!==j),k))
    const picks=rows.map(r=>{
      const fold=p.folds.findIndex(f=>f.includes(r.i)),model=models[fold],arm=decide(model,r.x)
      return {i:r.i,seat:r.seat,fold,arm,before:route(model.model,r.x).arm,base:r.base,y:r[arm]}
    })
    assert.deepEqual(picks.map(t=>t.before),get(prior,k).picks.map(t=>t.arm))
    const all=calibrate(rows,p.folds,k)
    save(root,k,{models,picks,all},verify)
    const count=f=>picks.filter(f).length
    report[k]={n:rows.length,base:count(t=>t.base.win),wins:count(t=>t.y.win),saved:count(t=>t.y.win&&!t.base.win),
      lost:count(t=>!t.y.win&&t.base.win),timeout:count(t=>t.y.timeout),changed:count(t=>t.y.hash!==t.base.hash),
      kept:count(t=>t.before!==t.arm),allowed:modes.filter(a=>all.gates[a].allow)}
  }
  save(root,'summary',{plan:digest(plan),report},verify)
  console.log(root,JSON.stringify(report))
}
if(import.meta.main)run(process.argv.includes('--verify'))
