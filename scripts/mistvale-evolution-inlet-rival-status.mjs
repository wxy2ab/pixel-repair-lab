// Read-only audit. Re-issue each policy from earlier complete rotations,
// excluding the map whose choices are being checked. No simulation needed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync} from 'node:fs'
import {home,get,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {arms,schedule,stats,aggregate} from './mistvale-evolution-inlet-rival-arms.mjs'
import {prepare,predictPage,evaluate,summary} from './mistvale-evolution-inlet-rival-policy.mjs'

import {refit,trace} from './mistvale-evolution-inlet-rival-choice.mjs'
import {counts} from './mistvale-evolution-inlet-rival-steps.mjs'
const eq=assert.deepEqual
export const pins={
  'rival-lessons':'f64ee98de130635105b13a2d3731f852461df457c3767095cf3a5db992a5225f',
  'rival-distill':'c1742b76702c037bcd6b969e1b1db690a189193fb9f00b3e0ea053830101c87b',
  'selfplay-loop':'f6c04fa122154b2b3aef1c4e855d08239b37d232b559e537a20d20d5d2ebbacd',
  'rival-data':'72940b6a657525f8f09318c3f636059cbd6ad92f05d929bee02215ff653226ff',
  'rival-fit':'5735deaecfaccc64be730f3465f14851c41c1395de461dd0471926ae6d23f5d3',
  'rival-panel':'2c9dee48f51be27c52b41c46579f85220c33c01f09efeeee9e5cb069a9b4dcd0',
  'rival-loop':'9506c59b5a88bedce11e136b18836ac560b7194db6d6a4ead753128a832e6e73',
  'rival-factor':'8b6bf2322fac6c4c2825c368bca62135334118c97915b41b9cb31dc691e0552e'
}
const folder=k=>join(home,k,pins[k])
function read(k,end){
  const d=folder(k),plan=get(d,'plan')
  eq([plan.revision,plan.split],[pins[k],'search'])
  let chain=digest(plan)
  const rows=[]
  for(let j=0;j<end;j++){
    const tag='closed-'+j
    if(!existsSync(join(d,tag+'.json')))break
    const t=get(d,tag)
    eq([t.chain,t.j],[chain,j])
    rows.push(t)
    chain=digest(t)
  }
  const pid=alive(d)?Number(readFileSync(join(d,'trainer.pid'),'utf8')):null
  const paused=existsSync(join(d,'STOP'))
  return {d,plan,rows,meta:{closed:rows.length,chain,pid,paused}}
}
export function effects(records){
  const pairs=[['column','wait'],['wait','v5'],['v5','wing3'],['v5','rally'],
    ['wing3','hunt0'],['rally','hunt0'],['hunt0','focus']]
  return pairs.map(([a,b])=>{
    const differences=records.map(t=>t.wins[b]-t.wins[a])
    const count=(x,y)=>records.reduce((q,t)=>q+t.rows.filter(r=>r[x].win&&!r[y].win).length,0)
    return {a,b,gain:count(b,a),lost:count(a,b),up:differences.filter(v=>v>0).length,
      down:differences.filter(v=>v<0).length}
  })
}
function rollup(h,full=h){
  return [3,4].map(n=>{
    const records=h.filter(t=>t.n===n)
    const totals=aggregate(records)
    const queueSolved=records.reduce((s,t)=>s+t.rows.filter(r=>arms.some(k=>k!=='v5'&&r[k].win)).length,0)
    const {solved,tries,fixed,...results}=totals
    return {n,...results,sevenArmUnion:solved,queueSolved,
      simulatedTrials:{automatic:tries,fixed},effects:effects(records),next:schedule(full,n)}
  })
}
export function audit(end=360){
  assert.ok(Number.isSafeInteger(end)&&end>0&&end<=360)
  const dir=folder('rival-fit'),s=get(dir,'summary'),baseModel=get(dir,'model')
  eq([s.plan,s.source,s.model,s.report,s.initial],[digest(get(dir,'plan')),get(folder('rival-data'),'summary').chain,
    digest(baseModel),digest(get(dir,'report')),digest(get(dir,'initial'))])
  const distill=read('rival-distill',end),lessons=read('rival-lessons',end)
  const factor=read('rival-factor',end),loop=read('rival-loop',end),panel=read('rival-panel',end),src=read('selfplay-loop',end)
  eq([loop.plan.fit,loop.plan.source,factor.plan.source],[digest(s),digest(panel.plan),digest(panel.plan)])
  assert.ok(factor.rows.length<=loop.rows.length&&loop.rows.length<=panel.rows.length&&panel.rows.length<=src.rows.length)
  const h=[],g=[],later=[],live=[]
  let count=0
  for(const [j,t] of panel.rows.entries()){
    const q=loop.rows[j],r=factor.rows[j],self=src.rows[j]
    eq(t.source,digest(self))
    if(!q)break
    eq(q.parent,digest(t))
    if(r)eq(r.parent,q.parent)
    if(!t.page){
      eq([t.key,q.key,q.result],[null,null,null])
      if(r)eq([r.key,r.result,r.decision],[null,null,null])
      continue
    }
    const job=get(join(loop.d,'map-'+j),'ticket'),publicFile=get(join(panel.d,'map-'+j),'ticket')
    eq([digest(publicFile),digest(job),job.source,publicFile.source,publicFile.chain,job.chain],
      [t.key,q.key,t.source,t.source,t.chain,q.chain])
    const {page}=t,{n,terrain}=page
    const frames=publicFile.view.rows.map(({seat,choices})=>({seat,choices}))
    const model=prepare(h,n,baseModel),picks=predictPage(model,n,frames)
    eq([job.maps,job.terrain,job.model,job.picks,job.input],[h.length,terrain,model,picks,digest(frames)])
    eq(q.result,evaluate(page,picks))
    h.push({page,result:q.result})
    if(j>=loop.plan.forward)later.push(h.at(-1))
    eq([q.all,q.forward],[summary(h),summary(later)])
    if(!r)continue
    const choice=schedule(g,n),ticket=get(join(factor.d,'map-'+j),'ticket')
    eq([digest(ticket),ticket.source,ticket.chain,ticket.decision,r.decision,ticket.m.terrain],[r.key,t.source,r.chain,choice,choice,terrain])
    eq(r.result.rows.map(t=>[t.seat,t.column,t.base]),page.rows.map(t=>[t.seat,t.ys[0],t.base]))
    for(const u of r.result.rows)for(const k of arms){
      assert.match(u.links[k],/^[a-f0-9]{64}$/)
      assert.ok(u[k].actions>0&&u[k].win===(u.seat===u[k].winner))
    }
    const result=stats(n,r.result.rows,choice)
    eq(r.result,result);count+=n
    g.push(result)
    if(j>=factor.plan.forward)live.push(result)
    const by=rows=>[3,4].map(k=>aggregate(rows.filter(t=>t.n===k)))
    eq([r.count,r.all,r.forward],[count,by(g),by(live)])
  }
  assert.ok(distill.rows.length<=lessons.rows.length&&lessons.rows.length<=factor.rows.length)
  const history=[],totals=counts([])
  let weights=refit([])
  for(const [j,l] of lessons.rows.entries()){
    const f=factor.rows[j],d=distill.rows[j]
    eq(l.source,digest(f))
    const samples=f.result?get(lessons.d,'rows-'+j):[],stats=counts(samples)
    for(const k in totals)totals[k]+=stats[k]
    eq([l.rows,l.stats,l.totals],[digest(samples),stats,totals])
    if(!d)continue
    eq(d.source,digest(l))
    if(f.result){
      const t=get(distill.d,'choice-'+j),groups=Map.groupBy(samples,r=>r.seat)
      eq([digest(t),t.weights,t.maps,t.chain],[d.ticket,weights,history.length,d.chain])
      for(const [i,r] of f.result.rows.entries()){
        const pick=trace(weights,groups.get(r.seat)??[])
        eq({seat:r.seat,...pick},t.picks[i])
        eq(d.rows[i].y,r[pick.plan])
      }
      history.push(samples)
      weights=refit(history)
      eq(get(distill.d,'weights-'+j),weights)
    }
    eq(d.next,digest(weights))
  }
  const progress={self:src.meta,panel:panel.meta,loop:loop.meta,factor:factor.meta,lessons:lessons.meta,distill:distill.meta}
  const readiness={}
  for(const [k,up] of [['panel','self'],['loop','panel'],['factor','loop'],['lessons','factor'],['distill','lessons']]){
    const p=progress[k]
    readiness[k]=p.closed===360?'finished':p.paused?'stop-requested':!p.pid?'check-worker':
      p.closed<progress[up].closed?'input-available':'waiting'
  }
  const direction=[3,4].map(n=>({n,...summary(h.filter(t=>t.page.n===n))}))
  const forwardDirection=[3,4].map(n=>({n,...summary(later.filter(t=>t.page.n===n))}))
  return {split:'search',progress,readiness,lessons:totals,distilled:distill.rows.at(-1)?.all,
    distilledForward:distill.rows.at(-1)?.forward,direction,forwardDirection,factors:rollup(g),future:rollup(live,g)}
}
if(import.meta.main)console.log(JSON.stringify(audit(process.argv[2]?Number(process.argv[2]):undefined),null,2))
