// Offline chronological benchmark. Consumers wait for an entire sealed
// panel. A later batch can never change an already written fold.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {records} from './mistvale-evolution-bay-contact.mjs'
import {where,panel,arms,revision as generator} from './mistvale-evolution-delta-games.mjs'
import {modes} from './mistvale-evolution-bay-schedule.mjs'
import {all,bay,delta,groups,methods,historical,walk,measure,ceiling} from './mistvale-evolution-delta-rank-policy.mjs'

const revision=version([import.meta.url,...['delta-rank-policy','delta-games','bay-data','bay-contact',
  'bay-schedule','harbor-rerank','harbor-family'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const home=join(root,'training/mistvale/evolution/delta-rank-search')
export const plan={revision,generator,split:'search',first:43,warm:43,main:52,last:63,
  groups,methods,budgets:[3,6],primary:'rank18',benchmark:'adaptive',
  rule:'Only earlier complete batches train the ranker. Pay for each trial including duplicate actions. Stop at six.',
  score:'Preserve every win. Admit a win after failure or a strict Pareto improvement in rounds and casualties.',
  hypothesis:'A paid response updates the conditional chance of beating the current incumbent, with a discount for likely duplicate commands.'}
export const key=digest(plan),dir=join(home,key)

export function merge(b,d){
  assert.equal(b.length,18)
  assert.equal(d.length,b.length)
  const rows=b.map((r,j)=>{
    const t=d[j]
    for(const k of ['i','index','seat','players','terrain'])assert.equal(r[k],t[k])
    assert.equal(t.links.base,r.links.base)
    assert.deepEqual(t.results.base,r.results.base)
    assert.deepEqual(Object.keys(r.results).sort(),['base',...bay].sort())
    assert.deepEqual(Object.keys(t.results).sort(),['base',...delta].sort())
    const results={...r.results,...t.results},contact={...r.contact,...t.contact},links={...r.links,...t.links}
    for(const arm of ['base',...all]){
      const e=results[arm]
      assert.match(links[arm],/^[0-9a-f]{64}$/)
      assert.match(e.hash,/^[0-9a-f]{64}$/)
      assert.equal(e.win,e.winner===r.seat)
      assert.ok(!(e.timeout&&e.win)&&Number.isInteger(e.losses)&&e.losses>=0&&e.rounds>0&&e.actions>0)
      assert.ok(contact[arm])
    }
    return {...r,links,results,contact}
  })
  const maps=Map.groupBy(rows,t=>t.i)
  assert.equal(maps.size,6)
  for(const seats of maps.values()){
    assert.equal(new Set(seats.map(t=>t.terrain)).size,1)
    assert.equal(new Set(seats.map(t=>t.links.base)).size,1)
    assert.deepEqual(seats.map(t=>t.seat),Array.from({length:seats[0].players},(_,k)=>k))
  }
  return rows
}
export function trial(history,t){
  const {index,i,players,terrain,seat,links}=t
  const record=historical(t),{byArm}=record
  const ceilings={bay:ceiling(byArm,bay),delta:ceiling(byArm,delta),all:ceiling(byArm)}
  const paths={}
  if(index>plan.warm){
    assert.ok(history.length&&history.every(r=>r.index<index))
    for(const method of methods){
      const path=walk(history,t,method,6)
      assert.equal(new Set(path.map(v=>v.arm)).size,6)
      const stats=Object.fromEntries(plan.budgets.map(n=>[n,measure(byArm,path.slice(0,n))]))
      assert.ok(stats[6].improved>=stats[3].improved&&stats[6].won>=stats[3].won)
      assert.ok(stats[6].repeated<=ceilings.all.repeated)
      paths[method]={path,stats}
    }
    for(const names of [modes,['rank18','hold18','switch18','static18']])
      assert.equal(new Set(names.map(m=>paths[m].path[0].arm)).size,1)
  }
  return {index,i,players,terrain,seat,links,record,ceilings,paths}
}
export function saved(index){
  const item=get(dir,'batch-'+index)
  assert.equal(item.key,key)
  assert.equal(item.index,index)
  assert.equal(item.hash,digest(item.rows))
  assert.equal(item.rows.length,18)
  assert.equal(item.training.n,18*(index-plan.first))
  return item
}
export async function run({through=63,verify=false,follow=false}={}){
  assert.ok(Number.isInteger(through)&&through>=43&&through<=63)
  assert.deepEqual(arms,delta)
  write(dir,'plan',plan,verify)
  const history=[],seen=new Set(),folds=[]
  let previous=key
  for(let index=plan.first;index<=through;index++){
    const location=where(index),file=join(location.dir,'summary.json')
    if(!existsSync(file)){
      assert.ok(follow&&!verify,'Missing sealed panel '+index)
      console.log(JSON.stringify({pending:index}))
      while(!existsSync(file))await sleep(12000)
    }
    const d=panel(index),b=records(index)
    assert.equal(location.plan.split,'search')
    assert.equal(d.summary.index,index)
    assert.equal(d.summary.n,108)
    const merged=merge(b,d.rows)
    const terrains=new Set(merged.map(t=>t.terrain))
    assert.equal(terrains.size,6)
    for(const a of terrains){assert.ok(!seen.has(a));seen.add(a)}
    const training={first:43,last:index-1,n:history.length,hash:digest(history),previous}
    const source={bay:location.b.hash,contacts:digest(b.map(t=>t.contact)),panel:d.summary.key,delta:d.summary.hash}
    const rows=merged.map(t=>trial(history,t))
    const fold={key,index,source,training,hash:digest(rows),rows}
    write(dir,'batch-'+index,fold,verify)
    const checked=saved(index)
    assert.equal(digest(checked),digest(fold))
    previous=digest(fold)
    folds.push({index,hash:previous,training:training.hash,rows:fold.hash})
    // Add all 18 seats only after all of this batch's choices are frozen.
    history.push(...rows.map(r=>r.record))
    console.log(JSON.stringify({index,prior:training.n,hash:previous}))
  }
  if(through===plan.last){
    const seal={key,folds,hash:digest(history),seats:history.length,maps:seen.size,trials:history.length*all.length}
    write(dir,'verified',seal,verify)
    console.log(JSON.stringify({key,seats:seal.seats,maps:seal.maps,trials:seal.trials,hash:seal.hash}))
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},follow:{type:'boolean'},verify:{type:'boolean'}}})
  await run({...v,through:Number(v.through??63)})
}
