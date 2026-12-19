// Cross-check the old one-incumbent schedule before reopening earlier wins.
// The two hand-inspected examples are excluded from this automatic cohort.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {source,end} from './mistvale-evolution-inlet-fastprefix-polish-input.mjs'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {schedule,update} from './mistvale-evolution-inlet-polish-rank.mjs'
import {root as original,stages} from './mistvale-evolution-inlet-polish.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {amend,improves} from './mistvale-evolution-inlet-revisit-rank.mjs'
import {supported} from './mistvale-evolution-inlet-fastprefix.mjs'

export const anchor=end
export function parents(){
  const dir=join(home,'polish',source)
  assert.equal(dir,original)
  const plan=get(dir,'plan'),key=digest(plan)
  const inputs=stages(184,197),jobs=schedule(inputs).jobs
  assert.deepEqual([plan.revision,plan.split,plan.jobs,plan.inputs],[source,'search',jobs,inputs.map(t=>t.stamp)])
  let chain=key
  const notes=jobs.map(()=>[]),model={},samples=[]
  for(let j=1;j<=449;j++){
    const page=get(dir,'visit-'+j),id=page.id
    assert.deepEqual([page.chain,page.epoch,id],[chain,1,j-1])
    const rows=page.labels.map(label=>get(join(dir,'g'+id),label))
    assert.equal(digest(rows),page.hash)
    for(const row of rows){
      assert.equal(row.prior,digest(model))
      update(model,jobs[id].group,row)
      notes[id].push(row)
      samples.push({i:jobs[id].i,group:jobs[id].group,row})
    }
    assert.deepEqual(model,page.model)
    chain=digest(page)
  }
  assert.equal(chain,end)
  const accepted=notes.map(ts=>ts.filter(t=>t.accepted))
  const active=new Set(jobs.flatMap((job,id)=>{
    const a=accepted[id].at(-1)
    return [a?.link??job.link,a?.after.hash??job.y.hash]
  }))
  const tasks=[],seen=new Set()
  for(const [id,hits] of accepted.entries()){
    const job=jobs[id]
    if([162,338].includes(id)||hits.length<2||!supported(job.group,job.arm))continue
    const parent=hits.at(-2),best=hits.at(-1)
    if(active.has(parent.link)||active.has(parent.after.hash)||seen.has(parent.after.hash))continue
    assert.ok(improves(parent.after,best.after))
    seen.add(parent.after.hash)
    tasks.push({id,job,parent:parent.label,link:parent.link,best:best.after,bestLink:best.link,
      history:digest(notes[id]),cost:parent.after.actions})
  }
  tasks.sort((a,b)=>a.cost-b.cost||a.id-b.id)
  const groups=Array.from(Map.groupBy(tasks,t=>t.job.group).values())
  const queue=[]
  for(let j=0;groups.some(g=>g[j]);j++)for(const g of groups)if(g[j])queue.push(g[j])
  return {queue,inputs,key,samples,notes}
}
export function recover(source,task){
  const {id,job:{index,i,j,seat,arm},parent,link,best,bestLink,history}=task
  const input=source.inputs.find(t=>t.index===index),map=input.plan.maps.find(t=>t.i===i)
  const rows=source.notes[id],dir=join(original,'g'+id)
  assert.equal(digest(rows),history)
  let current=artifact(input,j,arm),edits=[],start
  assert.equal(current.link,task.job.link)
  for(const r of rows){
    const item=verified(dir,source.key,map,seat,r.label)
    const {point:p,method,action}=r
    const y=terminal(item.one.data,seat)
    assert.deepEqual([r.from,r.link,r.edits,r.before,r.after,r.accepted,item.one.data.repairs],
      [current.link,item.link,amend(edits,{round:p.round,method}),terminal(current.one.data,seat),y,
        improves(r.before,y),[]])
    assert.deepEqual(item.one.data.trace.slice(0,p.offset),current.one.data.trace.slice(0,p.offset))
    assert.deepEqual(item.one.data.trace[p.offset],[seat,p.round,action])
    if(r.accepted){
      current=item;edits=r.edits
      if(r.label===parent)start={item,edits}
    }
  }
  assert.deepEqual([start.item.link,current.link,terminal(current.one.data,seat)],[link,bestLink,best])
  return {map,config:input.plan.config,rows,...start}
}
if(import.meta.main){
  const s=parents()
  console.log(s.queue.length,s.queue.map(t=>[t.id,t.job.i,t.parent,t.cost]))
  for(const task of s.queue)recover(s,task)
}
