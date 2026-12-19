// Search only. Origin, queue rank and event offsets never become live features.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {idOf} from './mistvale-evolution-campaign-variants.mjs'
import {slate} from './mistvale-evolution-rank-candidates.mjs'
import {select} from './mistvale-evolution-relay-focus.mjs'
import {best,compare} from './mistvale-evolution-relay-learn.mjs'
import {arms,elect} from './mistvale-evolution-relay-policy.mjs'

const draw=(origin,step,key)=>createHash('sha256').update(JSON.stringify([origin,step,key])).digest().readUInt32BE(0)

// Every proposal, including one derived from another parent, is evaluated
// against the same path. After its first changed choice votes are only a
// distance proxy. They do not prove that a later branch has been visited.
function fork(program,path){
  for(let first=0;first<path.length;first++){
    const e=path[first],choice=elect(program,e)
    if(choice!==e.choice)return {first,choice,previous:e.choice,mode:e.mode,role:e.role}
  }
  return null
}
const label=f=>f.first+'/'+f.choice
function explore(row,model,config,step,index,origin,parent){
  const moves=slate(row,model,config,4*step,index)
  const path=row[parent].events,groups=new Map(),seen=new Set()
  for(const [rank,m] of moves.entries()){
    const key=idOf(m.program)
    if(seen.has(key))continue
    seen.add(key)
    const f=fork(m.program,path)
    if(!f)continue
    const id=label(f)
    if(!groups.has(id))groups.set(id,{...f,id,visits:0,members:[]})
    groups.get(id).members.push({m,rank,key})
  }
  if(!groups.size)return null
  const tried=new Set()
  for(const g of row){
    const key=idOf(g.program)
    if(tried.has(key))continue
    tried.add(key)
    const f=fork(g.program,path)
    const group=f&&groups.get(label(f))
    if(group)group.visits++
  }
  // One lottery ticket per least-visited fork, independent of how many
  // programs propose it. Distinct positions of the same role stay separate.
  const visits=Math.min(...Array.from(groups.values(),g=>g.visits))
  const pool=[...groups.values()].filter(g=>g.visits===visits)
    .sort((a,b)=>a.first-b.first||a.choice-b.choice)
  const slot=Math.floor(draw(origin,step,'fork')/2**32*pool.length)
  const {members,id,...f}=pool[slot]
  const ranked=step%2===1
  let pick=members[0]
  if(!ranked){
    let high=-1
    for(const item of members){
      const value=draw(origin,step,item.key)
      if(value>high){pick=item;high=value}
    }
  }
  const {m,rank}=pick,d=compare(m.program,row,parent)
  assert.ok(d&&d.first===f.first)
  return {program:m.program,source:'branch',parent,...d,...f,group:id,groups:groups.size,
    eligible:pool.length,options:members.length,ranked,rank,queue:moves.length,
    proposal:m.source,proposalParent:m.parent}
}

function refine(row,model,config,step,index,origin,parent){
  const winner=row[parent],path=winner.events
  const focus=select(row,model,config,step,index)
  const seen=new Set(row.map(g=>idOf(g.program))),queue=[]
  function offer(program,proposal){
    const key=idOf(program)
    if(seen.has(key))return
    seen.add(key)
    const f=fork(program,path)
    if(!f)return
    let flips=1
    for(let i=f.first+1;i<path.length;i++)if(elect(program,path[i])!==path[i].choice)flips++
    queue.push({program,proposal,...f,flips,tie:proposal==='focus'?-1:draw(origin,step,key)})
  }
  if(focus.program)offer(focus.program,'focus')
  for(const cell of new Set(path.flatMap(e=>[e.role,e.mode+'.'+e.role]))){
    for(const arm of arms)offer({...winner.program,[cell]:arm},'local')
  }
  // Keep the ordinary focus recommendation when equally local. Check
  // complete transpositions on every previous path before spending a trial.
  queue.sort((a,b)=>a.flips-b.flips||b.first-a.first||a.tie-b.tie)
  for(const {tie,...m} of queue){
    const d=compare(m.program,row,parent)
    if(d)return {...m,...d,parent,source:'refine',queue:queue.length}
  }
  return null
}

export function branch(row,model,config,step,index,origin){
  assert.ok(Array.isArray(row)&&row.length,'Expected nonempty relay history')
  assert.ok(Number.isSafeInteger(step)&&step>0&&Number.isSafeInteger(12*step),'Invalid branch step')
  assert.ok(Number.isSafeInteger(index)&&index>=0,'Invalid task index')
  assert.ok(origin!=null,'Missing search origin')
  const parent=best(row)
  if(!row[parent].events.length)return null
  return (row[parent].win?refine:explore)(row,model,config,step,index,origin,parent)
}
