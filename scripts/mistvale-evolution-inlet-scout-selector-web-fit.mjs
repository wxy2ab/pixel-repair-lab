// Recover precisely the complete prefix of the active scout-fit stream.
// A map's arm labels do not enter history until its frozen ticket checks.
import assert from 'node:assert/strict'
import {basename,join} from 'node:path'
import {root,recover} from './mistvale-evolution-inlet-scout-fit.mjs'
import {root as feed} from './mistvale-evolution-inlet-scout-feed.mjs'
import {root as input} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {root as trials,series} from './mistvale-evolution-inlet-refuge-retry.mjs'
import {prepare,planFor,result} from './mistvale-evolution-inlet-scout-learn.mjs'
import {vote} from './mistvale-evolution-inlet-scout-live.mjs'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
const source='d72e9420f381373c09b4ed2b83ba6108ca0dd19930152a725713703e377c7bec'
export function frozen(){
  const plan=get(root,'plan'),frames=get(feed,'plan'),label=get(trials,'plan')
  const indices=label.order.slice(0,86)
  eq([basename(root),plan.revision,plan.split,plan.observed,plan.trials,frames.split,label.split],
    [source,source,'search',digest(frames),digest(label),'search','search'])
  eq(indices,series(86))
  eq(indices.slice().sort((a,b)=>a-b),Array.from({length:86},(_,j)=>j))
  const all=[],maps=[],seen=new Set()
  let chain=digest(plan),prev=plan.trials
  for(const [k,j] of indices.entries()){
    const seal=get(root,'closed-'+k),frame=get(feed,'closed-'+j),old=get(input,'closed-'+j)
    const header=get(join(input,'map-'+j),'ticket'),{m}=header,{views}=frame
    eq([seal.j,seal.k,seal.chain,frame.j,frame.source,frame.terrain,old.ticket,old.j,header.j,m.i],
      [j,k,chain,j,digest(old),m.terrain,digest(header),j,j,468000+j])
    eq(frame.chain,j?digest(get(feed,'closed-'+(j-1))):plan.observed)
    assert.ok(m.config.seed>0&&m.config.seed<0x80000000&&!seen.has(m.terrain))
    seen.add(m.terrain)
    const {rows,stamp}=recover(j,k,prev,views,m)
    eq(stamp,seal.stamp)
    if(rows.length){
      const model=prepare(all.slice(-768),m.players)
      const choices=views.map((v,i)=>planFor(model,m.players,v,rows[i].b.win))
      const ticket={j,k,m,chain,seen:all.length,input:digest(frame),model,choices}
      const dir=join(root,'map-'+j),records=get(dir,'rows')
      eq([digest(ticket),digest(get(dir,'ticket')),digest(records)],[seal.key,seal.key,seal.rows])
      eq(records,rows.map((r,i)=>({...r,...views[i],...choices[i]})))
      eq(records.map(t=>t.seat),m.seats)
      if(j>=plan.pilot)eq(seal.traces.map(t=>t.y),records.map(r=>result(r,r.selected)))
      all.push(...records)
      maps.push(m.i)
    }else eq([seal.key,seal.rows],[null,digest([])])
    chain=digest(seal)
    prev=stamp
  }
  const policies=Object.fromEntries([2,3,4].map(n=>[n,prepare(all.slice(-768),n).policy]))
  const receipt={split:'search',source,last:85,chain,maps,seats:all.length,history:digest(all),
    policies:digest(policies),expert:Object.fromEntries([2,3,4].map(n=>[n,policies[n].expert]))}
  return {receipt,policies,all}
}
export function verifyVotes(policies,compact,all){
  const ballots=[]
  for(const r of all){
    const first=vote(policies[r.n],r.n,r.v,r.opening,4)
    const second=vote(policies[r.n],r.n,r.v,r.late,5)
    eq([vote(compact[r.n],r.n,r.v,r.opening,4),vote(compact[r.n],r.n,r.v,r.late,5)],[first,second])
    ballots.push([first,first==='wait'?second:null])
  }
  return {seats:ballots.length,deferred:ballots.filter(([k])=>k==='wait').length,hash:digest(ballots)}
}
