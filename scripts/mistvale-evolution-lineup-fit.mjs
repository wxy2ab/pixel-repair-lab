import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {run} from './mistvale-evolution-lineup-games.mjs'
import {buildExamples,fit,heldOut,report} from './mistvale-evolution-lineup-model.mjs'

const revision=version([import.meta.url,'mistvale-evolution-lineup-model.mjs','mistvale-evolution-lineup-games.mjs'])
export async function analyze({verify=false}={}){
  const base=await run({verify:true})
  const terrain=new Map(base.plan.tasks.map(t=>[t.id,t.terrain]))
  const samples=buildExamples(base.rows,terrain)
  const rows=heldOut(samples)
  const model=fit(samples)
  const plan={revision,source:base.key,rows:base.summary.hash,hash:digest(samples)}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/lineup-fit',key)
  assert.ok(rows.every(t=>t.n<samples.length))
  const summary={key,model:digest(model),hash:digest(rows),...report(rows)}
  write(dir,'plan',plan,verify)
  write(dir,'model',model,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({dir,summary}))
  return {base,plan,model,rows,samples,summary,key,dir}
}
if(import.meta.main)await analyze(parseArgs({options:{verify:{type:'boolean'}}}).values)
