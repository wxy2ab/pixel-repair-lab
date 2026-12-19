// Training-only consistency fixtures. Each selected path is an existing
// complete game. The two public routing observations are checked at the
// stored pre-action offsets rather than being fed to either browser.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {rounds,windowFor} from './mistvale-evolution-inlet-grid-view.mjs'
import {path,select} from './mistvale-evolution-inlet-grid-player.mjs'
import {paired} from './mistvale-evolution-inlet-grid-web.mjs'
const revision=version([import.meta.url,'mistvale-evolution-inlet-grid-player.mjs','mistvale-evolution-inlet-grid-view.mjs'])
const matrix='16b94b6b769269c156ca6c7008a7355114702db885c569a9b41642aa581ef2da'
const cases=[[184,90,'base'],[184,36,'prior'],[185,94,'selector'],[185,91,'caravan'],
  [185,62,'foundry'],[185,101,'guild'],[186,77,'line'],[185,104,'raid']]
function stage(index){
  const stamp=get(paired,'batch-'+index),dir=join(paired,String(index),stamp.key)
  const p=get(dir,'plan'),positions=get(dir,'positions'),summary=get(dir,'summary')
  assert.deepEqual([digest(p),digest(summary),digest(positions),p.index,p.split],
    [stamp.key,stamp.chain,summary.positions,index,'search'])
  const folder=join(paired,'../../grid',matrix,String(index),p.grid)
  const table=get(folder,'plan'),rows=get(folder,'rows')
  assert.deepEqual([digest(table),digest(rows),table.config.split,table.index],[p.grid,p.stamp.hash,'search',index])
  return {p,folder,table,rows,positions}
}
export function fixtures(artifact,verify=false){
  const stages=new Map(),model=artifact.weights.grid
  const games=cases.map(([index,j,arm])=>{
    if(!stages.has(index))stages.set(index,stage(index))
    const {p,folder,table,rows,positions}=stages.get(index)
    const {group,i,seat,links,results,combat}=rows[j],{windows}=positions[j]
    assert.deepEqual([positions[j].i,positions[j].seat,path(model,group,windows)],[i,seat,arm])
    const map=table.maps.find(t=>t.i===i)
    const item=table.tasks[j].items.find(t=>t.arm===arm)
    const key=item.link?table.stamp.key:p.grid
    const dir=item.link?join(paired,'../../resume',p.parent,String(index),key):folder
    const {one,link,receipt}=verified(dir,key,map,item.from==='base'?null:seat,item.from)
    const d=one.data
    assert.deepEqual([link,d.combat,d.repairs,receipt.hash,receipt.n,terminal(d,seat)],
      [links[arm],combat,[],d.hash,d.trace.length,results[arm]])
    const routing=[]
    let selected
    for(const w of windowFor(group)){
      if(w==='enlist'&&selected!=='base'||w==='pursue'&&selected!=='raid')break
      const {offset,x,prefix}=windows[w]
      assert.deepEqual([d.trace[offset].slice(0,2),digest(d.trace.slice(0,offset))],[[seat,rounds[w]],prefix])
      selected=select(model,group,w,x)
      routing.push({offset,value:{stage:'routing',window:w,arm:selected,round:rounds[w],x}})
    }
    assert.equal(selected,arm)
    const observations=[...routing,...one.observations].sort((a,b)=>a.offset-b.offset)
    return {map,seat,index,arm,key,link,game:{...one,observations},routing}
  })
  const records=games.map(({map,seat,arm,key,link,routing})=>({i:map.i,seat,arm,key,link,routing:digest(routing)}))
  const plan={revision,bundle:artifact.key,split:'search',records},key=digest(plan)
  write(artifact.folder,'fixtures-'+key,plan,verify)
  return {key,games}
}
