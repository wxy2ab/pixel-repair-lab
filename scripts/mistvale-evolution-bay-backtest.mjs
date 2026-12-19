import assert from 'node:assert/strict'
import {join} from 'node:path'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {home} from './mistvale-evolution-bay-complete.mjs'
import {records} from './mistvale-evolution-bay-contact.mjs'
import {record,modes,walk,totals} from './mistvale-evolution-bay-schedule.mjs'
const revision=version([import.meta.url,...['bay-schedule','bay-contact','harbor-rerank','harbor-family'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function train(last=63){
  const history=[],terrains=new Set()
  for(let i=43;i<=last;i++){
    const source=records(i)
    for(const r of source)terrains.add(r.terrain)
    history.push(...source.map(record))
  }
  assert.equal(terrains.size,6*(last-42))
  return {history,terrains}
}
export function run(verify=false){
  const {history}=train()
  const plan={revision,source:digest(history),budget:6,first:52,last:63,split:'search',modes,
    protocol:'Same first implementation, equal branch budgets, only earlier training folds. Re-evaluate the incumbent after every game.'}
  const key=digest(plan),dir=join(home,'schedule',key),all=[]
  write(dir,'plan',plan,verify)
  for(let index=52;index<=63;index++){
    const earlier=history.filter(t=>t.index<index)
    const options=records(index).map(t=>{
      const {i,players,seat}=t
      const paths=Object.fromEntries(modes.map(mode=>[mode,walk(earlier,t,mode,6)]))
      assert.equal(new Set(modes.map(k=>paths[k][0].option.arm)).size,1)
      return {index,i,players,seat,base:t.results.base,paths}
    })
    all.push(...options)
  }
  const reportBy=fn=>Object.fromEntries([...Map.groupBy(all,fn)].map(([k,rows])=>[k,totals(rows)]))
  const summary={key,n:all.length,hash:digest(all),full:totals(all),players:reportBy(t=>t.players),
    blocks:reportBy(t=>52+3*Math.floor((t.index-52)/3))}
  for(const [k,v] of Object.entries({rows:all,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify({key,full:summary.full}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
