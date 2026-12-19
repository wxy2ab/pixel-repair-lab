// All policies in a group are pure one-edit policies on the same parent.
// Only exact equal choice + command prefix + timing can share a label.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {simulation,extendedBatch} from './mistvale-evolution-workers.mjs'
import {compare} from './mistvale-evolution-concert-repair-trial.mjs'
import {verifyGame} from './mistvale-evolution-compass-river-check.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,panel} from './mistvale-evolution-truce-fit-source.mjs'
import {home,restore} from './mistvale-evolution-ledger-river-source.mjs'
import {versions,token} from './mistvale-evolution-ledger-river-policy.mjs'
export const code=version([import.meta.url,...['ledger-river-policy','ledger-river-source','workers',
  'concert-repair-trial','compass-river-check','reactive-fit'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const champion={schema:1,stage:0,heads:{}}
export const label=(r,k)=>r.events[k]?r.labels[token(r.events[k])]:r.base
export function queue(rows,requests){
  const byId=new Map(rows.map(t=>[t.id,t])),jobs=new Map()
  for(const {id,k,weights=versions[k]} of requests){
    const row=byId.get(id)
    assert.ok(Object.hasOwn(row.events,k))
    const trigger=row.events[k]
    if(!trigger||label(row,k))continue
    const key=digest([id,row.input,token(trigger)])
    assert.equal(weights.strategyLimit,1)
    assert.deepEqual(Object.keys(weights).sort(),['heads','schema','stage','strategyLimit'])
    assert.deepEqual(Object.keys(weights.heads),['strategy'])
    if(jobs.has(key))assert.deepEqual(jobs.get(key).trigger,trigger)
    else jobs.set(key,{key,id,k,trigger,weights})
  }
  return [...jobs.values()]
}
export async function play({rows,controls,jobs,folder,source,threads=2,verify=false,progress}){
  assert.ok([1,2].includes(threads))
  const byId=new Map(controls.map(t=>[t.id,t]))
  for(const r of rows){
    const c=byId.get(r.id)
    assert.equal(r.input,digest(c.row))
    assert.equal(r.terrain,c.row.terrain)
    assert.deepEqual(r.base,c.row.root)
    assert.equal(c.job.rival,'champion')
  }
  const tasks=jobs.map(({id,key,weights})=>({type:'play',weights,job:byId.get(id).job,
    file:join(folder,'games',id+'-'+key.slice(0,16)+'.json.gz')}))
  const list=await extendedBatch({tasks,source,pool:{champion},threads,progress,verify})
  const result=list.map((g,i)=>{
    const {id,k,trigger,key}=jobs[i],{job,row}=byId.get(id),item=rows.find(r=>r.id===id)
    const outcome=verifyGame(g,job,row.terrain),first=compare(row.trace,g.trace,trigger,job.seat)
    assert.equal(!!first,row.root.hash!==outcome.hash)
    assert.deepEqual(trigger,item.events[k])
    assert.ok(!label(item,k))
    item.labels[token(trigger)]=outcome
    return {key,id,k,trigger,first,outcome,proof:digest(g)}
  })
  return result
}
const families=['draft','muster','range','train','draft-opening','muster-opening','range-opening','train-opening',
  'draft-later','muster-later','range-later']
export function origin(){
  const {rows,summary}=restore()
  const requests=rows.flatMap(t=>families.map(k=>({id:t.id,k})))
  const jobs=queue(rows,requests)
  const plan={code,engine:simulation(),summary,families,jobs}
  const key=digest(plan),folder=join(home,'initial',key)
  return {key,folder,rows,plan}
}
export function initial(){
  const {folder,plan,key}=origin()
  const rows=get(folder,'rows'),extra=get(folder,'extra'),summary=get(folder,'summary')
  assert.equal(summary.key,key)
  assert.deepEqual(plan,get(folder,'plan'))
  assert.equal(digest(rows),summary.hash)
  assert.equal(digest(extra),summary.extra)
  return {rows,summary}
}
export async function bootstrap({verify=false,threads=2,progress}={}){
  const {key,folder,rows,plan}=origin()
  const done=verify||existsSync(join(folder,'summary.json'))
  const release=done?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,done)
    const controls=panel('fit',[])
    const extra=await play({rows,controls,jobs:plan.jobs,folder,source:key,verify:done,threads,progress})
    for(const t of rows)for(const k of families)assert.ok(label(t,k))
    const summary={key,hash:digest(rows),extra:digest(extra),played:extra.length,through:36,families}
    write(folder,'rows',rows,done)
    write(folder,'extra',extra,done)
    write(folder,'summary',summary,done)
    return {rows,summary}
  }finally{release()}
}
if(import.meta.main){
  const {summary}=await bootstrap({verify:process.argv.includes('--verify'),progress:(n,m)=>console.error(n+'/'+m)})
  console.log(summary)
}
