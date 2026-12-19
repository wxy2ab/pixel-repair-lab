import assert from 'node:assert/strict'
import {join} from 'node:path'
import {root as source} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {root as lab} from './mistvale-evolution-inlet-splice-lab.mjs'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {read,initial} from './mistvale-evolution-inlet-ladder-source.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {action} from './mistvale-evolution-inlet-watchtower-policy.mjs'

const eq=assert.deepEqual
export function jobAt(spec){
  const {j,seat,offset,k}=spec
  const before=j?digest(get(source,'closed-'+(j-1))):initial()
  eq(get(source,'plan').split,'search')
  const {m,rows,ref,source:seal}=read(j,before),r=rows[seat]
  const {offset:idx,...event}=r.events.find(e=>e.offset===offset)
  eq(idx,offset)
  const a=action(event,k)
  assert.ok(a)
  const t=r.trials.find(t=>t.offset===offset&&t.k===k)
  if(t){
    eq(t.a,a)
    return {m,parent:ref.one.data,job:{...spec,i:m.i,seal,event,a,b:r.b,y:t.y,link:t.link}}
  }
  const first=j-j%6,d=join(lab,'block-'+first),dir=join(d,m.i+'-'+seat)
  const block=get(lab,'closed-'+(first+5)),all=get(d,'rows'),row=get(dir,'row'),ticket=get(dir,'ticket')
  eq([block.rows,block.ticket,row,[]],[digest(all),ticket.chain,all.find(x=>x.i===m.i&&x.seat===seat),ticket.job.plan])
  eq([ticket.job.link,ticket.m,digest(ticket)],[r.baseline,m,row.key])
  const z=row.attempts.find(z=>z.y&&z.pick.edit.offset===offset&&z.pick.edit.k===k)
  assert.ok(z)
  const u=verified(dir,row.key,m,seat,z.arm)
  eq([u.receipt.repairs,u.link,terminal(u.one.data,seat)],[0,z.link,z.y])
  verifyPrefix(ref.one.data,u.one.data,seat,{offset,...event},a)
  return {m,parent:ref.one.data,job:{...spec,i:m.i,seal,event,a,b:r.b,y:z.y,link:z.link}}
}
// A deliberately outcome-enriched diagnostic set. Do not use this
// ordering as an estimate of a policy's success on unseen maps.
export function targets(){
  const jobs=[{j:4,seat:0,offset:272,k:'trade'}],all=[]
  let prev=initial()
  for(let j=0;j<60;j++){
    const dir=join(source,'map-'+j),seal=get(source,'closed-'+j),rows=get(dir,'rows')
    eq([seal.chain,seal.j,seal.rows],[prev,j,digest(rows)])
    prev=digest(seal)
    for(const {b,seat,trials} of rows)for(const {offset,k,y,route} of trials){
      const delta=+y.win-(+b.win)
      all.push({job:{j,seat,offset,k},delta,route,cost:b.actions+y.actions-2*offset})
    }
  }
  all.sort((a,b)=>a.cost-b.cost)
  const pool=[1,-1,0].map(d=>all.filter(t=>t.delta===d&&(d||t.route==='live')))
  // Never split a decision over multiple jobs, even if there are two styles.
  const seen=new Set(jobs.map(t=>[t.j,t.seat,t.offset].join('/')))
  for(let turn=0;turn<24;turn++)for(const queue of pool){
    while(queue.length){
      const {job}=queue.shift(),id=[job.j,job.seat,job.offset].join('/')
      if(seen.has(id))continue
      jobs.push(job);seen.add(id);break
    }
  }
  return {jobs,source:prev}
}
