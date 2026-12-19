// Freeze two historical incumbents that the original scheduler has left
// behind. A later win remains the stronger benchmark for either route.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,environment} from './mistvale-evolution-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {native,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {root as grid} from './mistvale-evolution-inlet-grid.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {amend,improves} from './mistvale-evolution-inlet-revisit-rank.mjs'
import {options} from './mistvale-evolution-inlet-polish-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {supported} from './mistvale-evolution-inlet-fastprefix.mjs'

export const source='d6b69ef6a1f8d20af811fb266b263464d81623a2656a0c604edb4de5c0937f66'
export const end='8a557c5eedde5084f43c9a060a3f49576ee15dbd7211ac5e9e8e5a0322271e6e'
const folder=join(root,'training/mistvale/evolution/inlet/polish',source)
const targets=[162,338]
export function inputs(){
  const plan=get(folder,'plan'),key=digest(plan)
  assert.deepEqual([plan.revision,plan.split],[source,'search'])
  const visits=new Map()
  let chain=key
  for(let n=1;n<=449;n++){
    const page=get(folder,'visit-'+n)
    assert.equal(page.chain,chain)
    chain=digest(page)
    if(!targets.includes(page.id))continue
    const dir=join(folder,'g'+page.id)
    const rows=page.labels.map(label=>get(dir,label))
    assert.equal(digest(rows),page.hash)
    visits.set(page.id,[...visits.get(page.id)??[],...rows])
  }
  assert.equal(chain,end)
  const jobs=targets.map(id=>{
    const job=plan.jobs[id],{arm,group,i,index,j,seat}=job
    assert.ok(supported(group,arm))
    const stamp=plan.inputs.find(t=>t.index===index),dir=join(grid,String(index),stamp.grid)
    const stage=get(dir,'plan'),rows=get(dir,'rows'),map=stage.maps.find(t=>t.i===i)
    const c=stage.config,t=rows[j]
    assert.deepEqual([digest(stage),digest(rows),stage.index,c.engine,c.opponent,c.split],
      [stamp.grid,stamp.hash,index,environment(),opponent,'search'])
    assert.deepEqual([t.i,t.seat,t.group,t.links[arm],t.results[arm]],[i,seat,group,job.link,job.y])
    validate([map],'search')
    let old=artifact({dir,plan:stage,grid:stamp.grid},j,arm),edits=[],parent
    const attempts=visits.get(id)
    assert.deepEqual([old.link,terminal(old.one.data,seat)],[job.link,job.y])
    for(const row of attempts){
      const {label,point,action,method,after,before}=row
      const item=verified(join(folder,'g'+id),key,map,seat,label)
      assert.deepEqual([row.link,row.from,after,before,row.edits,row.accepted],
        [item.link,old.link,terminal(item.one.data,seat),terminal(old.one.data,seat),
          amend(edits,{round:point.round,method}),improves(before,after)])
      assert.deepEqual(item.one.data.trace.slice(0,point.offset),old.one.data.trace.slice(0,point.offset))
      assert.deepEqual(item.one.data.trace[point.offset],[seat,point.round,action])
      if(row.accepted){
        old=item
        edits=row.edits
        if(label==='v3')parent={...item,edits,label}
      }
    }
    const baseline=terminal(parent.one.data,seat),latest=terminal(old.one.data,seat)
    assert.ok(parent.edits.length>=2&&baseline.win&&old.link!==parent.link&&improves(baseline,latest))
    return {id,key,group,arm,map,seat,attempts,parent,baseline,latest,latestLink:old.link,config:c}
  })
  validate(jobs.map(t=>t.map),'search')
  return jobs
}
export function inspect(M,mask,job){
  const {map,seat,parent}=job
  assert.deepEqual(check(M,map,parent.one,seat),parent.receipt)
  assert.equal(parent.receipt.repairs,0)
  return options(M,mask,map,seat,parent.one.data,parent.edits)
}
if(import.meta.main){
  setPriority(constants.priority.PRIORITY_BELOW_NORMAL)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    for(const j of inputs()){
      const ps=inspect(M,mask,j)
      console.log(JSON.stringify({id:j.id,edits:j.parent.edits,baseline:j.baseline,latest:j.latest}))
      for(const p of ps)console.log(p.round,p.offset,p.loss,p.x.urgent,p.x.lord,p.choices.map(t=>t.method).join('/'))
    }
  }finally{mask.close();undo()}
}
