// A predeclared later trigger on the same fixed stage-one trajectory.
// Reuse an existing result only if ordinal and action coincide exactly.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {root as input} from './mistvale-evolution-inlet-ladder-loop.mjs'
import {read,initial} from './mistvale-evolution-inlet-ladder-source.mjs'
import {verifyTeam} from './mistvale-evolution-inlet-ladder-play.mjs'
import {eligible,late} from './mistvale-evolution-inlet-ladder-late.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ladder-depth.mjs')])
export const root=join(home,'ladder-depth',revision)
const eq=assert.deepEqual
export function stats(rows){
  const changed=rows.filter(r=>r.ordinal>0)
  const good=changed.filter(r=>improves(r.previous,r.y))
  return {seats:rows.length,changed:changed.length,gain:changed.filter(r=>!r.previous.win&&r.y.win).length,
    lost:changed.filter(r=>r.previous.win&&!r.y.win).length,improved:good.length,
    again:good.filter(r=>improves(r.b,r.previous)).length,commands:changed.reduce((s,t)=>s+t.y.actions,0)}
}
export async function run(mode,n){
  assert.ok(['run','follow','verify'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=36000)
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const M=native(),plan={revision,source:digest(get(input,'plan')),split:'search',
      note:'Later stationary ally with high kill odds. First map selected for diagnosis. No DEV.'}
    console.log(root)
    undo=installKnownForts(M);mask=protectedView(M)
    save(root,'plan',plan,verify)
    let prev=initial(),parent=plan.source,chain=digest(plan)
    const history=[],stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=0;j<n;j++){
      while(!existsSync(join(input,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Missing map')
        if(stop())return
        await wait(30000)
      }
      if(stop())return
      const src=join(input,'map-'+j),ticket=get(src,'ticket'),rows=get(src,'rows')
      const r=get(input,'closed-'+j),q=read(j,prev),{m}=q,dir=join(root,'map-'+j)
      eq([r.chain,ticket.chain,r.source,r.j,ticket.m,r.rows,r.ticket],[parent,parent,q.source,j,m,digest(rows),digest(ticket)])
      prev=q.source;parent=digest(r)
      const header={j,chain,parent},key=digest(header),out=[]
      save(dir,'ticket',header,verify)
      for(const t of rows){
        if(stop())return
        const {i,seat,b,previous,priorLink,events}=t
        const ordinal=events.findIndex((e,k)=>k>0&&eligible(e))
        const row={i,seat,b,previous,priorLink,ordinal,y:previous,link:priorLink}
        if(ordinal>0){
          const e=events[ordinal],primary=[q.ref,...q.traces[seat].map(t=>t.q)].find(d=>d.link===priorLink)??
            verified(src,r.ticket,m,seat,'primary')
          eq([primary.link,terminal(primary.one.data,seat)],[priorLink,previous])
          const driver=late((_M,_ctx,base)=>base,ticket.model)
          const archived=t.trials.find(u=>u.ordinal===ordinal&&u.k==='handoff')
          const call=(check,replay)=>runOne(M,mask,m,seat,'later',dir,key,driver,check,replay)
          const item=archived?verified(src,r.ticket,m,seat,archived.arm):call(verify,verify)
          if(archived)eq(item.link,archived.link)
          verifyTeam(primary.one.data,item.one,seat,e,'handoff',ordinal)
          row.y=terminal(item.one.data,seat);row.link=item.link;row.round=e.round;row.offset=e.offset
          if(!verify&&!archived&&improves(previous,row.y))eq(call(true,true).link,item.link)
          console.log(j,i,seat,ordinal,e.round,previous.rounds,previous.losses,row.y.win,row.y.rounds,row.y.losses)
        }
        out.push(row)
        save(dir,'seat-'+seat,row,verify)
      }
      eq(out.map(t=>t.seat),m.seats)
      history.push(...out)
      const seal={j,chain,key,rows:digest(out),stats:stats(history)}
      save(dir,'rows',out,verify);save(root,'closed-'+j,seal,verify)
      chain=digest(seal)
      console.log('closed',j,JSON.stringify(seal.stats))
    }
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?36000:1)))
}
