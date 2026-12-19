// Same interventions and seats, at R1 and R5. The tactical reference
// table is separated from both economy and ordinary unit information.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as boards} from './mistvale-evolution-inlet-shoal-board.mjs'
import {read,root as window,arms} from './mistvale-evolution-inlet-shoal-window.mjs'
import {fit} from './mistvale-evolution-inlet-shoal-mlp.mjs'
import {predict,decide} from './mistvale-evolution-inlet-shoal-value.mjs'
import {load,common} from './mistvale-evolution-inlet-shoal-study.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
import {totals} from './mistvale-evolution-inlet-shoal-learn.mjs'
const revision=version([...sources('mistvale-evolution-inlet-shoal-timing.mjs')])
export const root=join(home,'shoal-timing',revision)
const eq=assert.deepEqual
export function data(first,last){
  const rs=load(first,last).filter(t=>arms(t.group).length)
  const windows=[]
  for(let j=first;j<=last;j++)windows.push(...read(j))
  eq(rs.map(t=>[t.i,t.seat,t.group]),windows.map(t=>[t.i,t.seat,t.group]))
  return rs.map(({i,seat,group,c,results,terrain,x},j)=>{
    const subset=Object.fromEntries(arms(group).map(k=>[k,results[k]]))
    return {i,seat,group,c,terrain,results:subset,early:x,later:windows[j].x}
  })
}
export function variation(fields){
  const keys=Object.keys(fields[0]),matrix=keys.filter(k=>k.startsWith('matrix_'))
  const same=k=>fields.every(x=>x[k]===fields[0][k])
  const nonzero=Object.fromEntries(matrix.map(k=>[k,fields.filter(x=>x[k]!==0).length]))
  return {n:fields.length,hidden:fields.filter(x=>x.enemy_n===0).length,
    constant:keys.filter(same),matrixConstant:matrix.filter(same),nonzero}
}
export function train(rows,schema){
  const nets={}
  for(const window of ['early','later']){
    const train=rows.map(t=>({...t,x:t[window]}))
    for(const [label,kind,keys] of [['Map','map',schema],['Unit','matrix',schema.filter(k=>!k.startsWith('matrix_'))],
      ['Table','matrix',schema]]){
      const key=window+label
      const model=fit(train,keys,kind)
      nets[key]={window,model}
      console.log(key,model.norm.mean.length)
    }
  }
  return nets
}
export function evaluate(nets,rows){
  return rows.map(t=>{
    const {early,later,...info}=t
    const routes={base:'base'}
    for(const [name,{model,window}] of Object.entries(nets)){
      const x=window==='early'?early:later
      routes[name]=decide(predict(model,t.c,x),common)
    }
    return {...info,routes,calls:{}}
  })
}
export function report(rows){
  const results={all:totals(rows),limited:totals(rows.filter(t=>t.c.slots)),siege:totals(rows.filter(t=>!t.c.slots))}
  for(const k of ['Map','Unit','Table'])results['wait'+k]=compare(rows,'later'+k,'early'+k).all
  for(const k of ['early','later']){
    results[k+'Table']=compare(rows,k+'Table',k+'Unit').all
    results[k+'Units']=compare(rows,k+'Unit',k+'Map').all
  }
  return results
}
export async function run(verify,follow){
  const trainRows=data(184,200),schema=get(boards,'features')
  const plan={revision,split:'search',train:[184,200],cal:[201,204],test:[205,210],common,
    training:digest(trainRows),primary:'R5 vs R1, table vs units, common arms and thresholds. No selection via calibration or test.'}
  save(root,'plan',plan,verify)
  const nets=train(trainRows,schema)
  save(root,'models',nets,verify)
  while(follow&&!existsSync(join(window,'summary.json'))){
    assert.ok(alive(window),'Upstream has stopped')
    await wait(5000)
  }
  const cal=data(201,204),test=data(205,210)
  const all=trainRows.concat(cal,test)
  const byTerrain=Map.groupBy(all,t=>t.terrain)
  eq([byTerrain.size,all.length],[810,2430])
  for(const group of byTerrain.values())eq(group.length,group[0].c.n)
  const fields={}
  for(const k of ['early','later'])fields[k]=variation(all.map(t=>t[k]).filter(Boolean))
  const rows=evaluate(nets,test)
  const summary={plan:digest(plan),source:digest(get(window,'summary')),models:digest(nets),test:digest(rows),
    fields,cal:report(evaluate(nets,cal)),stats:report(rows)}
  save(root,'test',rows,verify);save(root,'summary',summary,verify)
  console.log(root,JSON.stringify({wins:summary.stats.all.live,table:summary.stats.laterTable,wait:summary.stats.waitTable}))
}
if(import.meta.main)await run(process.argv.includes('--verify'),process.argv.includes('--follow'))
