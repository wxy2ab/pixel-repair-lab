// Walk forward on complete training batches only. Lock both learners
// before requesting any new branches. Never load a dev outcome here.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {blocks,home,run as play} from './mistvale-evolution-council-games.mjs'
import {ledger,setup,run as respond} from './mistvale-evolution-council-response.mjs'
import {frozen,heads,select,predict,metrics,split} from './mistvale-evolution-council-fit.mjs'
import {frozen as planner,compare,learn,summaryOf} from './mistvale-evolution-council-schedule.mjs'

const revision=version([import.meta.url,...['policy','games','response','fit','schedule'].map(n=>'mistvale-evolution-council-'+n+'.mjs')])
export const first=1+Math.max(...blocks)
export const location=join(home,'cycle',revision)
export function decision(models,rows){
  return rows.map(({i,index,seat,players,decisions,results})=>{
    const picks=Object.fromEntries(Object.entries(models).map(([k,m])=>[k,select(m,decisions)]))
    const wins=Object.fromEntries(Object.entries({...picks,shared:'shared',staged:'staged',response:'response'})
      .map(([k,v])=>[k,Number(results[v].win)]))
    return {i,index,seat,players,picks,wins}
  })
}
export function train(rows,groups,intent){
  const predictions=predict(rows,groups),models=heads(rows)
  assert.equal(predictions.length,rows.length)
  // Include not interrupting and always staying with the original as
  // genuine choices. Ties prefer the simpler controller.
  const names=['shared','staged',...Object.keys(models)]
  const results=Object.fromEntries(names.map(n=>[n,metrics(predictions,n)]))
  const chosen=names.sort((a,b)=>results[b].wins-results[a].wins||results[a].lost-results[b].lost)[0]
  const rule=models[chosen]??{adopt:chosen==='staged',alert:false}
  return {chosen,results,oof:digest(predictions),policy:{intent,...rule},scheduler:learn(rows)}
}
export function loadPrevious(index){
  const base=frozen(),scheduler=planner()
  if(index===first)return {key:digest([base.key,scheduler.key]),policy:base.model,scheduler:scheduler.model}
  const folder=join(location,String(index-1))
  const {key,...summary}=read(join(folder,'summary.json')),next=read(join(folder,'next.json'))
  assert.equal(key,digest(summary))
  assert.equal(summary.revision,revision)
  assert.equal(summary.next,digest(next))
  assert.equal(summary.index,index-1)
  return {key,policy:next.policy,scheduler:next.scheduler}
}
export async function cycle({through=first,verify=false,threads=2,collect=false}={}){
  assert.ok(Number.isInteger(through)&&through>=first)
  assert.ok(!verify||!collect)
  const origin=frozen(),source=setup()
  const book=ledger(source),history=[digest(book.summary)],rows=book.rows.slice(),groups=blocks.slice()
  const reports=[]
  for(let index=first;index<=through;index++){
    const db=setup([index]),dir=join(location,String(index))
    const sealed=verify||existsSync(join(dir,'summary.json'))
    const prior=loadPrevious(index)
    const used=new Set(rows.map(t=>t.terrain)),maps=db.source.plan.sources.flatMap(t=>t.maps)
    assert.equal(maps.length,36)
    assert.ok(maps.every(map=>!used.has(map)))
    const plan={index,revision,past:history.slice(),previous:prior.key,training:rows.length,
      maps,candidate:digest(prior),test:db.key}
    write(dir,'plan',plan,sealed)
    write(dir,'frozen',prior,sealed)
    if(collect&&!sealed){
      await play({threads,indices:[index]})
      await respond({threads,indices:[index]})
    }
    const observed=ledger(db),hold=observed.rows
    assert.ok(hold.length===108&&hold.every(t=>t.index===index&&maps.includes(t.terrain)))
    assert.equal(split([...rows,...hold],index).hold.length,108)
    const predictions=decision({previous:prior.policy,initial:origin.model},hold)
    const accuracy=Object.fromEntries(['shared','staged','response','previous','initial']
      .map(n=>[n,metrics(predictions,n)]))
    const records=await compare(prior.scheduler,hold)
    const benchmark=index===first?records:await compare(planner().model,hold)
    rows.push(...hold)
    groups.push(index)
    history.push(digest(observed.summary))
    const next=train(rows,groups,origin.model.intent)
    const summary={index,revision,plan:digest(plan),outcomes:history.at(-1),accuracy,
      predictions:digest(predictions),records:digest(records),scheduler:summaryOf(records),
      original:digest(benchmark),baseline:summaryOf(benchmark),next:digest(next),choice:next.chosen,n:rows.length}
    const key=digest(summary)
    write(dir,'decisions',predictions,sealed)
    write(dir,'records',records,sealed)
    write(dir,'original',benchmark,sealed)
    write(dir,'next',next,sealed)
    write(dir,'summary',{key,...summary},sealed)
    reports.push({index,key,n:rows.length,choice:summary.choice,
      accuracy:Object.values(accuracy).map(t=>t.wins),wins:summary.scheduler.map(t=>t.wins),
      initial:summary.baseline.map(t=>t.wins)})
  }
  console.log(JSON.stringify({location,reports}))
  return reports
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},through:{type:'string'},
    collect:{type:'boolean'},verify:{type:'boolean'}}})
  await cycle({...v,threads:Number(v.threads??2),through:Number(v.through??first)})
}
