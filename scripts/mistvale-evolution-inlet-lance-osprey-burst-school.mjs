import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {fit,evaluate} from './mistvale-evolution-inlet-lance-osprey-risk.mjs'
import {features,eligible,alert,threshold} from './mistvale-evolution-inlet-lance-osprey-burst.mjs'
import * as data from './mistvale-evolution-inlet-lance-osprey-data.mjs'
export const revision=version([...sources('mistvale-evolution-inlet-lance-osprey-burst-school.mjs')].sort())
export const root=join(home,'lance-osprey-burst-school',revision)
export const plan={revision,from:48,split:'search',up:digest(data.plan),threshold,
  rule:'Freeze on maps [0,48). Evaluate subsequent maps in order. Only R2+ views beyond one visible move. First alert per seat, no filtering by terminal result.'}
export function batch(a,b,up){
  const rows=[]
  for(let j=a;j<b;j++){
    const t=data.load(j,up)
    up=t.next
    for(const row of t.rows)if(eligible(row))rows.push({...row,j})
  }
  return {rows,up}
}
function table(rows,full){
  return rows.map(t=>({x:full?features(t):[1],y:t.y}))
}
export function build(){
  const {rows,up}=batch(0,plan.from,plan.up)
  return {plan,up,size:rows.length,base:fit(table(rows,false)),net:fit(table(rows,true))}
}
export function score({base,net},rows){
  const alarms=new Map()
  let lost=0,flags=0,flagLost=0
  for(const t of rows){
    lost+=t.y[1]
    if(alert(net,t)===null)continue
    flags++
    flagLost+=t.y[1]
    const key=t.j+'/'+t.k
    if(!alarms.has(key))alarms.set(key,t)
  }
  const first=[...alarms.values()]
  return {base:evaluate(base,table(rows,false)),full:evaluate(net,table(rows,true)),
    lost,flags,flagLost,first:first.length,firstLabels:[0,1,2].map(i=>first.reduce((s,t)=>s+t.y[i],0))}
}
export function run(mode,n){
  assert.ok(['verify','run'].includes(mode)&&Number.isInteger(n)&&n>=plan.from&&n<=data.plan.limit)
  const verify=mode==='verify',model=build()
  assert.equal(data.plan.split,plan.split)
  save(root,'model',model,verify)
  console.log(root,model.size,digest(model))
  let up=model.up
  for(let j=plan.from;j<n;j+=24){
    const b=Math.min(n,j+24),d=batch(j,b,up),summary=score(model,d.rows)
    const record={a:j,b,up,next:d.up,model:digest(model),summary}
    save(root,'window-'+j+'-'+b,record,verify)
    console.log(j,b,JSON.stringify(summary))
    up=d.up
  }
}
if(import.meta.main)run(process.argv[2]?.slice(2),Number(process.argv[3]))
