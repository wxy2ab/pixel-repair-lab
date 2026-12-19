// Rolling search-only fits. Do not import the development bank here.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {panel,where,home} from './mistvale-evolution-delta-games.mjs'
import {recipes,rank,winner,fit,evaluate} from './mistvale-evolution-delta-fit.mjs'
const revision=version([import.meta.url,...['delta-games','delta-fit','delta-select','delta-policy','campaign-stats']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
export function inputs(last){
  assert.ok(Number.isInteger(last)&&last>=54&&last%3===0)
  const panels=Array.from({length:last-42},(_,n)=>panel(n+43))
  const {domain,weights}=where(43).plan
  for(const {summary:s} of panels){
    const p=where(s.index).plan
    assert.deepEqual([p.domain,p.weights],[domain,weights])
  }
  const rows=panels.flatMap(t=>t.rows)
  const maps=Map.groupBy(rows,t=>t.terrain)
  assert.equal(maps.size,panels.length*6)
  for(const g of maps.values()){
    assert.deepEqual(g.map(t=>t.seat),Array.from({length:g[0].players},(_,i)=>i))
    assert.ok(g.every(t=>t.i===g[0].i))
  }
  const plan={revision,first:43,last,domain,weights,recipes,split:'search',block:3,
    panels:panels.map(({summary:{index,key,hash}})=>[index,key,hash]),
    protocol:'Only earlier complete maps select the recipe. Round five may revise within an identical round-four prefix. No dev feedback.'}
  const key=digest(plan),dir=join(home,'models',key)
  return {plan,key,dir,rows}
}
export function train(last,verify=false){
  const {dir,key,plan,rows}=inputs(last)
  const blocks=[],held=[]
  for(let index=49;index<=last;index+=3){
    const before=rows.filter(t=>t.index<index)
    const after=rows.filter(t=>t.index>=index&&t.index<index+3)
    assert.equal(after.length,54)
    const chosen=blocks.length>=2?winner(blocks).name:null
    const results={}
    for(const r of recipes)results[r.name]=evaluate(after,fit(before,r,index))
    if(chosen)held.push(...results[chosen].rows)
    blocks.push({index,chosen,results})
  }
  const order=rank(blocks),recipe=winner(blocks)
  const dynamic=fit(rows,recipe,last+1)
  const models={dynamic,fixed:{...dynamic,continue:null},format:fit(rows,recipes[0],last+1)}
  const summary={key,order,recipe,blocks:digest(blocks),held:digest(held),models:digest(models),
    bytes:JSON.stringify(dynamic).length,forward:held.length?report(held,['base','fixed','dynamic']):null}
  for(const [k,v] of Object.entries({plan,blocks,held,models,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify({key,last,order:order.map(t=>[t.recipe.name,t.fixed,t.dynamic,t.changed]),recipe:recipe.name,
    forward:summary.forward?.all.arms}))
  return {key,models,summary,dir}
}
export function book(last=63){
  const db=inputs(last),{dir,key,plan}=db
  const models=get(dir,'models'),summary=get(dir,'summary')
  assert.deepEqual(get(dir,'plan'),plan)
  assert.deepEqual([summary.key,summary.models,summary.blocks,summary.held],
    [key,digest(models),digest(get(dir,'blocks')),digest(get(dir,'held'))])
  return {...db,models,summary}
}
export async function follow(last,pid){
  assert.ok(Number.isSafeInteger(pid)&&pid>0)
  for(let index=54;index<=last;index+=3){
    const path=join(where(index).dir,'summary.json')
    while(!existsSync(path)){process.kill(pid,0);await wait(7000)}
    train(index)
  }
}
if(import.meta.main){
  const last=Number(process.argv[2]??63)
  if(process.argv[3]==='--follow')await follow(last,Number(process.argv[4]))
  else train(last,process.argv.includes('--verify'))
}
