// Separate diagnostic only. Fit the same wide recipe on the full search
// panel and disable the two conservative gates on a fresh object. Never
// update the official model, trial bank or historical search games.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {recipes,fit} from './mistvale-evolution-delta-fit.mjs'
import {book} from './mistvale-evolution-delta-train.mjs'
import {makeSelect} from './mistvale-evolution-delta-select.mjs'
import {exportTrial} from './mistvale-evolution-delta-port-core.mjs'
import {check} from './mistvale-evolution-delta-port-browser.mjs'
import {follow,frozen,sample,rerun} from './mistvale-evolution-delta-port-learn.mjs'

const revision=version([import.meta.url,...['delta-train','delta-select','delta-policy','delta-fit',
  'delta-port-core','delta-port-browser','delta-port-learn'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export function diagnostic(db){
  assert.equal(db.plan.last,63)
  const baseline=frozen(db)
  const trained=fit(db.rows,recipes.find(q=>q.name==='wide'),64)
  const model={...trained,floor:-10,threshold:0}
  const source={...baseline.source,kind:'diagnostic',recipe:'wide',unmodified:digest(trained),
    official:digest(baseline.weights.model),floor:model.floor,threshold:model.threshold}
  return {...baseline,source,weights:{...baseline.weights,model}}
}
export async function run(verify=false){
  const db=book(63),spec=diagnostic(db),pack=exportTrial(spec,verify)
  const {summary,selected}=sample(db.rows,pack.weights.model)
  const plan={revision,pack:pack.key,source:spec.source,summary,
    selection:'Search only. Prefer different actual trajectories and different transitions.',
    examples:selected.map(({row,first,final})=>[row.index,row.i,row.seat,first,final])}
  const key=digest(plan),dir=join(pack.folder,'diagnostic-'+key)
  write(dir,'plan',plan,verify)
  console.log(JSON.stringify({dir,model:digest(pack.weights.model),summary,examples:plan.examples}))
  const M=native(),undo=installKnownForts(M),games=[]
  try{
    for(const entry of selected){
      const match=rerun(M,entry,pack.weights,dir,key,verify)
      games.push(match)
      console.log('validated',entry.row.i,entry.row.seat,entry.first,entry.final,match.result.hash)
    }
  }finally{undo()}
  const cases=games.map(t=>t.result)
  write(dir,'cases',cases,verify)
  const report=await check(pack,games.map(t=>t.test),makeSelect,verify)
  const result={key,pack:pack.key,source:spec.source,summary,cases:digest(cases),browser:digest(report),
    examples:cases.length,switched:cases.filter(t=>t.switched).length,changed:cases.filter(t=>t.changed).length,
    commands:report.rows.reduce((n,t)=>n+t.commands,0),decisions:report.rows.reduce((n,t)=>n+t.decisions,0),
    native:report.rows.filter(t=>!t.native.first).length,neutral:report.rows.filter(t=>!t.neutral.first).length,
    requests:report.requests,promotion:false}
  write(dir,'summary',result,verify)
  assert.equal(digest(db.models.dynamic),spec.source.official)
  console.log(JSON.stringify(result))
  return result
}
if(import.meta.main){
  const {values}=parseArgs({options:{follow:{type:'boolean'},verify:{type:'boolean'}}})
  if(values.follow)await follow(63)
  const out=await run(!!values.verify)
  if(out.native!==out.examples||out.neutral!==out.examples)process.exitCode=1
}
