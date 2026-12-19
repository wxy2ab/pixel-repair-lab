// Deployable readout. Model selection and refitting read only native
// search-panel labels. Never retrain an already scored fold on itself.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,setup} from './mistvale-evolution-bay-complete.mjs'
import {load,extract} from './mistvale-evolution-bay-data.mjs'
import {fit,rank,scores,recipes,choice} from './mistvale-evolution-bay-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const revision=version([import.meta.url,...['bay-complete','bay-data','bay-policy','bay-fit','campaign-stats']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])

export function inputs(last=63){
  assert.ok(Number.isSafeInteger(last)&&last>=54&&last%3===0)
  const data=Array.from({length:last-42},(_,i)=>load(i+43)),rows=data.flatMap(t=>t.rows)
  const {domain,weights,revision:features}=data[0]
  assert.ok(data.every(t=>t.domain===domain&&t.weights===weights))
  assert.equal(new Set(rows.map(t=>t.terrain)).size,data.length*6)
  for(const cells of Map.groupBy(rows,t=>t.i).values()){
    assert.deepEqual(cells.map(t=>t.seat),Array.from({length:cells[0].players},(_,i)=>i))
    assert.equal(new Set(cells.map(t=>t.terrain)).size,1)
  }
  const plan={revision,domain,weights,features,last,first:43,fold:3,recipes,
    keys:data.map(t=>[t.index,t.key,t.hash]),split:'search',
    protocol:'Train on earlier maps; refit winning conditional recipe and player table. Freeze both for independent development.'}
  const key=digest(plan),dir=join(home,'models',key)
  return {rows,key,dir,plan}
}
export function winners(order){
  return {conditional:order.find(t=>['forest','ridge'].includes(t.recipe.kind)).recipe,
    format:recipes.find(t=>t.name==='format')}
}
export function roll(rows,last){
  const blocks=[],held=[]
  for(let index=49;index<=last;index+=3){
    const before=rows.filter(t=>t.index<index)
    const after=rows.filter(t=>t.index>=index&&t.index<index+3)
    assert.equal(after.length,54)
    const fixed=blocks.length>=2?winners(rank(blocks)):null
    const options={},trained={}
    for(const recipe of recipes){
      const policy=fit(before,recipe,index)
      trained[recipe.name]=policy
      options[recipe.name]=scores(after,policy)
    }
    if(fixed)for(const t of after){
      const arms=Object.fromEntries(Object.entries(fixed).map(([name,r])=>[name,choice(trained[r.name],t)]))
      held.push({i:t.i,index:t.index,seat:t.seat,players:t.players,arms,
        results:{base:t.results.base,format:t.results[arms.format],conditional:t.results[arms.conditional]}})
    }
    blocks.push({index,n:before.length,fixed,options})
  }
  const order=rank(blocks),champions=winners(order)
  const policies=Object.fromEntries(Object.entries(champions).map(([k,r])=>[k,fit(rows,r,last+1)]))
  const forward=held.length?report(held,['base','format','conditional']):null
  return {order,champions,blocks,policies,held,forward}
}
export function train(last=63,verify=false){
  const {rows,key,dir,plan}=inputs(last)
  const {order,champions,blocks,policies,held,forward}=roll(rows,last)
  const summary={key,n:rows.length,blocks:digest(blocks),held:digest(held),policies:digest(policies),
    champions,order,forward,bytes:Object.fromEntries(Object.entries(policies).map(([k,v])=>[k,JSON.stringify(v).length]))}
  for(const [k,v] of Object.entries({plan,blocks,policies,held,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify({key,last,n:rows.length,bytes:summary.bytes,order:order.map(t=>[t.recipe.name,t.net,t.timeouts]),
    champions,forward:forward?.all.arms}))
  return {key,dir,summary}
}
export function book(last=63){
  const db=inputs(last),{dir,key}=db
  const policies=get(dir,'policies'),summary=get(dir,'summary')
  assert.deepEqual(get(dir,'plan'),db.plan)
  assert.deepEqual([summary.key,summary.policies,summary.blocks,summary.held],
    [key,digest(policies),digest(get(dir,'blocks')),digest(get(dir,'held'))])
  return {...db,policies,summary}
}
export async function follow(last,pid){
  assert.ok(Number.isSafeInteger(pid)&&pid>0&&Number.isSafeInteger(last)&&last%3===0&&last>=54)
  const M=native()
  installKnownForts(M)
  for(let i=43;i<=last;i++){
    if(i>=52){
      const path=join(setup(i).dir,'summary.json')
      while(!existsSync(path)){
        process.kill(pid,0)
        await wait(8000)
      }
    }
    const data=extract(M,i)
    console.log(JSON.stringify({index:i,hash:data.hash}))
    if(i>=54&&i%3===0)train(i)
  }
}
if(import.meta.main){
  const last=Number(process.argv[2]??63)
  if(process.argv[3]==='--follow')await follow(last,Number(process.argv[4]))
  else train(last,process.argv.includes('--verify'))
}
