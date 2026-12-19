// Learn an admission policy from paired finishes, including delayed and
// declined proposals. Do not treat a second stream as a second board.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {samples} from './mistvale-evolution-entry-data.mjs'
import {fit} from './mistvale-evolution-rendezvous-learn.mjs'
import {entryChoice} from './mistvale-evolution-entry-policy.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'

const revision=version([import.meta.url,...['entry-policy','entry-data','entry-repeats','entry-suffix','entry-games',
  'rendezvous-learn','rendezvous-zones','joint-student-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/entry-fit',revision)
const groups=[0,1,2]
export function example(row,arm,augment=true){
  assert.ok(row.input?.length===64&&row.input.every(Number.isFinite)&&[1,2].includes(arm))
  const y=[0,0,0],games=augment?row.games:row.games.slice(0,1)
  assert.ok(games.length)
  for(const g of games){
    const a=g[arm],b=g[0]
    const diff=Number(a.win)-Number(b.win)
    const timed=Number(a.timeout)-Number(b.timeout)
    const reward=.97*diff-.03*timed
    y[0]+=(.5+.5*reward)/games.length
    y[1]+=Number(diff>0)/games.length
    y[2]+=Number(diff<0)/games.length
  }
  return {key:row.key,x:row.input,y}
}
export function build(rows,{leaf,augment=true}){
  const usable=rows.filter(t=>t.input)
  return [1,2].map(arm=>fit(usable.map(t=>example(t,arm,augment)),
    {trees:48,draws:48,depth:7,leaf,seed:1980+23*arm+leaf}))
}
export function score(rows,choose){
  const selection=[0,0,0],byBatch={},changes=[]
  let wins=0,timeouts=0,gained=0,lost=0,base=0,deltaTimeout=0
  for(const r of rows){
    const arm=r.input?choose(r.input):0
    assert.ok([0,1,2].includes(arm))
    selection[arm]++
    const g=r.games[0]
    const t=g[arm],changed=Number(t.win)-Number(g[0].win)
    byBatch[r.panel]=(byBatch[r.panel]??0)+changed
    if(changed)changes.push([r.i,r.seat,changed])
    gained+=Number(changed===1)
    lost+=Number(changed===-1)
    wins+=Number(t.win)
    base+=Number(g[0].win)
    timeouts+=Number(t.timeout)
    deltaTimeout+=Number(t.timeout)-Number(g[0].timeout)
  }
  return {selection,wins,base,timeouts,deltaTimeout,gained,lost,net:gained-lost,byBatch,changes}
}
export function split(rows,hold){
  const train=rows.filter(t=>t.panel!==hold),test=rows.filter(t=>t.panel===hold)
  const terrain=new Set(train.map(t=>t.key))
  assert.ok(train.length&&test.length&&test.every(t=>!terrain.has(t.key)))
  return {train,test}
}
// Require actual net wins for a positive return. Discount churn, new
// timeouts and a large reversal on any single training block.
export function criterion(scores){
  const sum=k=>scores.reduce((a,t)=>a+t[k],0)
  const worst=Math.min(0,...scores.map(t=>t.net))
  return sum('net')+.5*worst-.24*Math.sqrt(sum('gained')+sum('lost'))-.25*Math.max(0,sum('deltaTimeout'))
}
export function tune(rows){
  const splits=groups.map(i=>split(rows,i))
  const table=[]
  for(const leaf of [10,24,42]){
    const forecasters=splits.map(({train})=>build(train,{leaf}))
    for(const caution of [0,.25,.5])for(const margin of [0,.025,.055,.09]){
      const scores=splits.map(({test},j)=>score(test,x=>entryChoice(x,{models:forecasters[j],caution,margin})))
      const metrics=scores.map(({changes,...r})=>r)
      const sum=k=>scores.reduce((n,t)=>n+t[k],0)
      table.push({leaf,caution,margin,objective:criterion(scores),wins:sum('wins'),timeouts:sum('timeouts'),
        gained:sum('gained'),lost:sum('lost'),metrics})
    }
  }
  table.sort((a,b)=>b.objective-a.objective||a.timeouts-b.timeouts||a.lost-b.lost||b.leaf-a.leaf)
  const {leaf,caution,margin}=table[0]
  const predicted=splits.map(({train,test})=>{
    const models=build(train,{leaf,augment:false})
    return score(test,x=>entryChoice(x,{models,caution,margin})).wins
  })
  const models=build(rows,{leaf})
  return {gate:{models,caution,margin},table,unaugmented:predicted}
}
export function train(verify=false){
  const locked=verify||existsSync(join(dir,'seal.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    const sets=groups.map(samples)
    const rows=sets.flatMap((s,j)=>s.rows.map(t=>({...t,panel:groups[j]})))
    const maps=[...new Set(rows.map(t=>t.key))].sort()
    assert.equal(maps.length,36*groups.length)
    const {gate,table,unaugmented}=tune(rows)
    const fixed=[0,1,2].map(k=>score(rows,()=>k))
    const plan={revision,student:trained().key,maps,sources:sets.map(s=>s.summary),
      arms:['keep','now','defer'],features:64,fixed,selected:table[0],unaugmented}
    const seal={plan:digest(plan),model:digest(gate),search:digest(table)}
    write(dir,'plan',plan,locked)
    write(dir,'search',table,locked)
    write(dir,'model',gate,locked)
    write(dir,'seal',seal,locked)
    console.log(JSON.stringify({dir,key:digest(seal),fixed:fixed.map(t=>[t.wins,t.timeouts]),
      selected:table[0],unaugmented,bytes:Buffer.byteLength(JSON.stringify(gate))}))
    return frozen()
  }finally{release()}
}
export function frozen(){
  const load=k=>read(join(dir,k+'.json'))
  const plan=load('plan'),gate=load('model'),seal=load('seal')
  assert.equal(plan.revision,revision)
  assert.equal(plan.student,trained().key)
  assert.deepEqual(seal,{plan:digest(plan),model:digest(gate),search:digest(load('search'))})
  return {gate,key:digest(seal),dir,plan}
}
if(import.meta.main)train(process.argv.includes('--verify'))
