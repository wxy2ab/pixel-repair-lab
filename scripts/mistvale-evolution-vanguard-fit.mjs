// Freeze a new, single early choice on exactly the same training maps
// used for Entry. Folds hold out whole maps for the new decision only.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frozen as timing} from './mistvale-evolution-entry-fit.mjs'
import {fit} from './mistvale-evolution-rendezvous-learn.mjs'
import {delta} from './mistvale-evolution-mandate-learn.mjs'
import {approval} from './mistvale-evolution-vanguard.mjs'
import {lineage} from './mistvale-evolution-vanguard-live.mjs'
import {samples,dir as home} from './mistvale-evolution-vanguard-data.mjs'

const revision=version([import.meta.url,...['vanguard','vanguard-data','vanguard-live','mandate-learn',
  'rendezvous-learn','rendezvous-zones','joint-fit','entry-fit'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const dir=join(home,'fit',revision)
export function labels(rows){
  return rows.filter(r=>r.offer).map(r=>({key:r.key,x:r.offer.x,y:delta(r.candidate,r.control)}))
}
function build(rows,leaf){
  const data=labels(rows)
  assert.ok(data.length>0)
  return fit(data,{trees:64,depth:6,draws:40,leaf,seed:32023+leaf*31})
}
export function assess(rows,model){
  let base=0,wins=0,gained=0,lost=0,timeouts=0,oldTimeouts=0,tried=0
  const picks=[]
  for(const row of rows){
    const apply=!!row.offer&&(!model||approval(model,row.offer.x))
    const before=row.control,after=apply?row.candidate:before
    picks.push(+apply)
    tried+=+apply
    base+=+before.win
    oldTimeouts+=+before.timeout
    wins+=+after.win
    timeouts+=+after.timeout
    gained+=+(!before.win&&after.win)
    lost+=+(before.win&&!after.win)
  }
  return {metrics:{base,wins,tried,gained,lost,oldTimeouts,timeouts},picks}
}
export function utility(folds){
  const gains=folds.map(t=>t.wins-t.base)
  const mean=gains.reduce((sum,t)=>sum+t,0)/gains.length
  const spread=Math.sqrt(gains.reduce((sum,t)=>sum+(t-mean)**2,0)/gains.length)
  const penalty=folds.reduce((sum,t)=>sum+.20*Math.max(0,t.timeouts-t.oldTimeouts)+.08*t.lost,0)
  return mean*folds.length-.7*spread-penalty
}
export function tune(rows){
  const folds=[...Map.groupBy(rows,r=>r.index)]
  assert.ok(folds.length>=3)
  const table=[]
  for(const leaf of [12,23,40]){
    const held=folds.map(([index,test])=>{
      const train=rows.filter(r=>r.index!==index)
      const maps=new Set(train.map(r=>r.key))
      assert.ok(test.every(t=>!maps.has(t.key)))
      return {test,forest:build(train,leaf)}
    })
    for(const caution of [0,.15,.4])for(const margin of [0,.035,.075]){
      const scores=held.map(({test,forest})=>assess(test,{forest,caution,margin}).metrics)
      table.push({leaf,caution,margin,scores,utility:utility(scores)})
    }
  }
  table.sort((a,b)=>b.utility-a.utility||b.leaf-a.leaf||b.caution-a.caution||b.margin-a.margin)
  const {leaf,caution,margin}=table[0]
  return {model:{forest:build(rows,leaf),caution,margin},table}
}
function input(){
  const groups=[0,1,2].map(samples),rows=groups.flatMap(t=>t.rows)
  const maps=[...new Set(rows.map(t=>t.key))].sort()
  assert.equal(maps.length,108)
  assert.deepEqual(maps,timing().plan.maps)
  const plan={revision,lineage,maps,sources:groups.map(t=>t.summary.hash)}
  return {rows,plan}
}
export function train(verify=false){
  const {rows,plan}=input()
  const {model,table}=tune(rows)
  const seal={plan:digest(plan),model:digest(model),table:digest(table)}
  const locked=verify||existsSync(join(dir,'seal.json'))
  for(const [name,data] of Object.entries({plan,model,table,seal}))write(dir,name,data,locked)
  const result=frozen()
  console.log(JSON.stringify({dir,key:result.key,examples:labels(rows).length,selection:result.table[0]}))
  return result
}
export function frozen(){
  const file=k=>read(join(dir,k+'.json'))
  const plan=file('plan'),model=file('model'),seal=file('seal'),table=file('table')
  assert.deepEqual(seal,{plan:digest(plan),model:digest(model),table:digest(table)})
  assert.equal(plan.revision,revision)
  assert.deepEqual(plan.lineage,lineage)
  assert.deepEqual(plan.maps,timing().plan.maps)
  assert.equal(model.forest.n,73)
  return {plan,model,table,key:digest(seal)}
}
export function held(index,verify=false){
  assert.ok(index>=3)
  const {model,plan,key}=frozen(),block=samples(index)
  assert.ok(block.rows.every(t=>!plan.maps.includes(t.key)))
  const gated=assess(block.rows,model),raw=assess(block.rows,null)
  const summary={index,key,source:block.summary.hash,gated:gated.metrics,raw:raw.metrics,hash:digest(gated.picks)}
  const folder=join(dir,'search-'+index)
  write(folder,'picks',gated.picks,verify)
  write(folder,'summary',summary,verify)
  console.log(JSON.stringify(summary))
  return summary
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{held:{type:'string'},verify:{type:'boolean'}}})
  if(v.held)for(const index of v.held.split(',').map(Number))held(index,v.verify)
  else train(v.verify)
}
