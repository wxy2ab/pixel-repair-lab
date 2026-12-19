import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,choose} from './mistvale-evolution-inlet-pending-audit.mjs'
import {project} from './mistvale-evolution-inlet-archive-mix.mjs'
import {propose} from './mistvale-evolution-inlet-pending-audit-rank.mjs'
import {rootOf,verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {grid,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {validate} from './mistvale-evolution-tideline-base.mjs'
export const anchor='de92197a5bac747be877d0c919fecae5c9607deb22519b65a5718d97ddb5ebde'
export function loadBase({map,source,seat,base,i}){
  const {index}=map
  let item
  if(source==='grid'){
    const stamp=get(grid,'batch-'+index),dir=join(grid,''+index,stamp.grid),plan=get(dir,'plan')
    assert.deepEqual([digest(plan),plan.config.split,plan.maps.find(t=>t.i===i)],[stamp.grid,'search',map])
    const j=plan.tasks.findIndex(t=>t.i===i&&t.seat===seat)
    item=artifact({plan,dir,grid:stamp.grid},j,'base')
  }else{
    const dir=source==='pivot-pairs'?join(rootOf(source),'pair-'+base.page.split('-')[1],''+i):join(rootOf(source),''+i)
    const plan=get(dir,'plan')
    assert.deepEqual([plan.split,plan.map],['search',map])
    item=verified(dir,digest(plan),map,null,'base')
  }
  verifyTrace(item.one.data)
  assert.deepEqual([item.link,terminal(item.one.data,seat),base.y.win],[base.link,base.y,false])
  return item
}
export function inventory(){
  const {plan,selected,candidates}=read(anchor)
  const history=project(plan)
  assert.equal(history.summary.key,plan.source)
  const records=new Map(history.records.map(t=>[t.i+'/'+t.seat,t]))
  const ordered=[...selected,...choose(candidates,candidates.length,{reserved:selected})]
  const seen=new Set(ordered.map(t=>t.i+'/'+t.seat))
  const pending=[...ordered,...candidates.filter(t=>!seen.has(t.i+'/'+t.seat))]
  validate(ordered.map(t=>t.map),'search')
  assert.equal(pending.length,new Set(pending.map(t=>t.i+'/'+t.seat)).size)
  const jobs=pending.map((t,j)=>{
    const row=records.get(t.i+'/'+t.seat)
    assert.deepEqual([t.map.i,t.blocked,t.sharedMap,row.frontier,row.traces.length],
      [t.i,[],false,[],t.unique])
    const restricted=t.group.includes('/limited/')
    assert.deepEqual(t.arms,propose(row,restricted,t.problem))
    const attempted=[...row.attempts,...t.arms.map(label=>({label}))]
    const alternate=propose({attempts:attempted},restricted,t.problem)
    return {...t,rank:j+1,alternate,hashes:row.traces.map(y=>y.hash)}
  })
  return {jobs,initial:selected.length,distinct:ordered.length,config:get(rootOf('variety'),'plan').config}
}
