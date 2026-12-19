// Project checkpoint. Progress is counted from complete receipts only.
// Even a partially written score archive is ignored until the final seal.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {get,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as trial,has} from './mistvale-evolution-inlet-jetty-series.mjs'
import {root as sprint} from './mistvale-evolution-inlet-jetty-sprint.mjs'
import {root as duels} from './mistvale-evolution-inlet-jetty-duel-match.mjs'
import {root as dev} from './mistvale-evolution-inlet-jetty-dev.mjs'
import {root as flow,score} from './mistvale-evolution-inlet-jetty-flow.mjs'
import {root as budget} from './mistvale-evolution-inlet-jetty-budget.mjs'
import {root as trim} from './mistvale-evolution-inlet-jetty-trim.mjs'
import {root as pivot} from './mistvale-evolution-inlet-jetty-pivot.mjs'
import {root as coach} from './mistvale-evolution-inlet-jetty-coach.mjs'
const eq=assert.deepEqual
function state(d){
  if(has(d,'summary'))return 'sealed'
  if(!has(d,'plan'))return 'not started'
  if(existsSync(join(d,'STOP')))return 'stop requested'
  return alive(d)?'running':'interrupted'
}
function progress(d,type){
  const result={state:state(d)}
  if(!has(d,'plan'))return result
  const plan=get(d,'plan'),ids=type==='dev'?plan.ids:plan.tasks.map((_,j)=>j)
  const prefix=['dev','trial'].includes(type)?'done-':'seat-'
  result.closed=ids.filter(j=>has(d,prefix+j)).length
  result.target=ids.length
  if(result.state==='sealed'){
    eq(result.closed,result.target)
    const summary=get(d,'summary')
    eq(summary.key,digest(plan))
    if(type==='dev'){
      eq([plan.split,summary.rows],['dev',digest(get(d,'rows'))])
      result.primary=summary.primary.all
      result.overall=summary.overall.byPlayers
    }
    if(type==='duels'){
      eq(summary.rows,digest(get(d,'rows')))
      result.otherMaps=summary.otherMaps.all
    }
    if(type==='sprint')result.otherMaps=summary.otherMaps
    if(type==='trial')result.otherMaps=summary.remaining
  }
  return result
}
function learning(){
  const out={state:state(flow),closed:0,committed:0}
  if(!has(flow,'plan'))return out
  const p=get(flow,'plan'),stages={pilot:[],historical:[],forward:[]}
  eq(p.source,digest(get(trial,'plan')))
  let parent=digest(p),chain=parent
  const chains=[chain]
  for(let j=0;j<36&&has(flow,'ticket-'+j);j++){
    const t=get(flow,'ticket-'+j),d=join(flow,'block-'+j)
    const m=get(d,'model'),previous=Math.max(0,j-1)
    eq([t.parent,t.model,t.pages,t.b,t.chain,m.n],[parent,digest(m),previous,j,chains[previous],previous*18])
    parent=digest(t);out.committed++
    if(!has(flow,'closed-'+j))continue
    const seal=get(flow,'closed-'+j),rows=get(d,'rows')
    eq([seal.chain,seal.ticket,seal.rows,seal.phase,j,rows.length],[chain,parent,digest(rows),t.phase,out.closed,18])
    stages[t.phase].push(...rows)
    eq(score(stages[t.phase]),seal.all)
    out[t.phase]=seal.all
    out.closed++
    chain=digest(seal);chains.push(chain)
  }
  return out
}
function compact(source){
  const records=[]
  if(!has(trial,'plan'))return records
  for(const [j,t] of get(trial,'plan').tasks.entries()){
    if(!t.empty)continue
    const dir=join(source,String(j))
    if(!has(dir,'plan-0'))continue
    const list=[]
    for(let a=0;has(dir,'attempt-'+a);a++)list.push(get(dir,'attempt-'+a))
    const eligible=list.filter(v=>v.y.win)
    records.push({i:t.i,seat:t.seat,n:list.length,won:eligible.length,
      distinct:new Set(list.map(r=>r.y.hash)).size,
      actions:eligible.length?Math.min(...eligible.map(r=>r.y.actions)):null,closed:has(source,'receipt-'+j)})
  }
  return records
}
export function status(){
  const out={learning:learning(),budget:{state:state(budget)},coach:{state:state(coach)}}
  for(const [name,d] of Object.entries({trim,pivot}))out[name]={state:state(d),attempts:compact(d)}
  if(out.coach.state==='sealed'){
    const summary=get(coach,'summary'),page=get(coach,'page-'+summary.maps)
    eq(summary.receipt,digest(page))
    eq(page.model,digest(get(coach,'model')))
    eq(summary,{...page.summary,receipt:summary.receipt})
    out.coach.historical=page.summary
  }
  for(const [name,dir] of Object.entries({trial,sprint,duels,dev})){
    out[name]=progress(dir,name)
    if(!['trial','sprint'].includes(name))continue
    const d=join(budget,name)
    let j=0
    while(has(d,'record-'+j))j++
    out.budget[name]=j
  }
  return out
}
if(import.meta.main)console.log(JSON.stringify(status(),null,2))
