// Chronological consumer of completed self-play maps. Preserve every
// reference, first improvement, second edit and unsuccessful attempt.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {read as feed} from './mistvale-evolution-inlet-selfplay-attack-feed.mjs'
import {label} from './mistvale-evolution-inlet-selfplay-learn.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {read,initial,has} from './mistvale-evolution-inlet-ladder-source.mjs'
import {fit} from './mistvale-evolution-inlet-ladder-learn.mjs'
import {runSeat} from './mistvale-evolution-inlet-ladder-play.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ladder-loop.mjs')])
export const root=join(home,'ladder-loop',revision)
const eq=assert.deepEqual
export function report(rows){
  const s={n:0,base:0,first:0,live:0,liveGain:0,liveLoss:0,played:0,opportunities:0,
    tested:0,two:0,different:0,followed:0,strict:0,again:0,rescue:0,better:0,
    ranked:0,fixed:0,spent:0,limit:0}
  for(const t of rows){
    const {b,previous:p,trials}=t
    s.n++;s.base+=+b.win;s.first+=+p.win;s.opportunities+=t.events.length
    const live=trials.find(u=>!u.ordinal&&u.k===t.live)?.y??p
    s.live+=+live.win;s.liveGain+=+(!p.win&&live.win);s.liveLoss+=+(p.win&&!live.win)
    s.played+=+!!t.live
    const branch=trials.some(u=>improves(p,u.y))
    s.strict+=+branch
    s.again+=+(improves(b,p)&&branch)
    const best=improves(b,p)||trials.some(u=>improves(b,u.y))
    s.better+=+best;s.rescue+=+(!b.win&&best)
    if(!trials.length)continue
    s.tested++;s.two+=+trials[0].afterFirst
    s.different+=+(trials[0].y.hash!==trials[1].y.hash)
    s.followed+=+trials[1].followed
    s.spent+=trials.reduce((n,t)=>n+t.y.actions,0)
    // Same per-seat instruction ceiling for each ranker. A truncated
    // rollout earns no credit. Offline branch collection is separate.
    const cap=2*p.actions
    s.limit+=cap
    for(const [k,arm] of [['ranked',t.rank],['fixed','handoff']]){
      const y=trials.find(v=>v.k===arm&&!v.ordinal).y
      s[k]+=+(y.actions<=cap&&improves(p,y))
    }
  }
  return s
}
export function next(d,rows){
  const now=report(rows),total={...now}
  for(const k in total)total[k]+=d.total?.[k]??0
  return {dry:now.strict?0:d.dry+1,bad:now.liveLoss>now.liveGain?d.bad+1:0,now,total}
}
export function importActions(input,rows){
  const actions=[]
  for(const t of rows){
    if(!t.first)continue
    const {m}=input,r=input.rows[t.seat],{ordinal,k}=t.first,event=r.events[ordinal]
    actions.push(label(m.config,event,{ordinal,k,route:'live',y:t.previous},t.b,1))
  }
  return actions
}
export async function run(mode,n){
  assert.ok(['run','follow','verify','replay'].includes(mode)&&Number.isSafeInteger(n)&&n>=1&&n<=36000)
  const verify=mode==='verify'||mode==='replay',unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const plan={revision,split:'search',source:initial(),limit:36000,protocol:'Public retarget by round 21. From the next turn or round 22 compare acts by another ally with a conditional follow-up. No same-map learning.'}
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native(),actions=[],orders=[],seen=new Set()
    let chain=digest(plan),prev=plan.source,imported=0,prior={dry:0,bad:0}
    undo=installKnownForts(M);mask=protectedView(M)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=0;j<n;j++){
      if(stop())return
      while(!has(j)){
        if(mode!=='follow')throw Error('Missing self-play commit '+j)
        if(stop())return
        await wait(20000)
      }
      const input=read(j,prev),{m,source}=input
      assert.ok(!seen.has(m.terrain));seen.add(m.terrain)
      const dir=join(root,'map-'+j),closed=existsSync(join(root,'closed-'+j+'.json'))
      if(verify)assert.ok(closed)
      assert.ok(input.ticket.imported>=imported&&input.ticket.imported<=36)
      while(imported<input.ticket.imported){
        const data=feed(imported++)
        for(const r of data.rows)assert.ok(!seen.has(r.terrain))
        actions.push(...data.labels.map(t=>({...t,route:'paired'})))
      }
      const model=fit(actions,orders,prior)
      const ticket={chain,j,m,model,source,imported,history:digest([actions,orders])},key=digest(ticket)
      save(dir,'ticket',ticket,verify||closed)
      const rows=[],labels=[]
      if(!verify&&closed){
        rows.push(...get(dir,'rows'));labels.push(...get(dir,'labels'))
      }else{
        const {bavail,bsize}=statfsSync(root)
        if(!verify&&bavail*bsize<5*1024**3)throw Error('Insufficient disk')
        for(const s of m.seats){
          if(stop())return
          const result=runSeat(M,mask,dir,key,input,model,s,mode,stop)
          if(!result)return
          const {row,samples}=result
          save(dir,'seat-'+s,row,verify)
          rows.push(row);labels.push(...samples)
          console.log(j,m.i,s,row.first?.k,row.events.length,row.live,JSON.stringify(report([row])))
        }
        save(dir,'rows',rows,verify);save(dir,'labels',labels,verify)
      }
      eq(rows.map(t=>[t.i,t.seat,t.terrain]),m.seats.map(s=>[m.i,s,m.terrain]))
      prior=next(prior,rows)
      actions.push(...importActions(input,rows))
      orders.push(...labels)
      if(actions.length>4096)actions.splice(0,actions.length-4096)
      if(orders.length>4096)orders.splice(0,orders.length-4096)
      const student=fit(actions,orders,prior)
      save(dir,'model',student,verify||closed)
      const seal={j,chain,ticket:key,source,rows:digest(rows),labels:digest(labels),model:digest(student),diag:prior}
      save(root,'closed-'+j,seal,verify||closed)
      chain=digest(seal);prev=source
      console.log('closed',j,JSON.stringify(prior.total))
    }
    if(n===plan.limit)save(root,'summary',{chain,prior},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?36000:1)))
}
