// Small read-only status command. Never load a hidden DEV/TEST result.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {get,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as arena,start} from './mistvale-evolution-inlet-lance-delay-arena.mjs'
import {root as study,readFrozen} from './mistvale-evolution-inlet-lance-delay-study.mjs'
import {root as coach,status} from './mistvale-evolution-inlet-lance-delay-coach.mjs'
import {root as upstream,limit} from './mistvale-evolution-inlet-lance-control.mjs'
import {root as stream} from './mistvale-evolution-inlet-lance-round5.mjs'
import {better} from './mistvale-evolution-inlet-lance-market-learn.mjs'
const eq=assert.deepEqual
const empty=()=>({n:0,keep:0,eligible:0,frozen:0,rolling:0,changed:0,lost:0,flips:0,timeouts:0,
  rollingChanged:0,rollingLost:0,rollingFlips:0,rollingTimeoutDelta:0,extraLoss:0,probes:0,trained:0,
  best:0,improvable:0,missed:0,polish:0})
export function add(t,row,eligible){
  const {routes,results,order}=row,b=results[routes.keep],y=results[routes.frozen],r=results[routes.rolling]
  t.n++;t.keep+=+b.win;t.eligible+=+eligible;t.frozen+=+y.win;t.rolling+=+r.win
  t.changed+=+(routes.frozen!==routes.keep)
  t.lost+=+(b.win&&!y.win);t.flips+=+(!b.win&&y.win);t.timeouts+=+y.timeout- +b.timeout
  t.rollingChanged+=+(routes.rolling!==routes.keep)
  t.rollingLost+=+(b.win&&!r.win);t.rollingFlips+=+(!b.win&&r.win)
  t.rollingTimeoutDelta+=+r.timeout- +b.timeout
  t.extraLoss+=+(!b.win&&!y.win&&y.losses>b.losses)
  if(!order)return
  const hit=Object.values(results).some(a=>better(b,a))
  t.probes++;t.trained+=+better(b,results[order.trained])
  t.best+=+hit;t.improvable+=+(!b.win&&hit);t.polish+=+(b.win&&hit)
  t.missed+=+(!b.win&&hit&&!y.win)
}
export function report(){
  const plan=get(arena,'plan'),{report:fixed,stamp}=readFrozen()
  eq([plan.stamp,plan.frozen,plan.split,plan.start,plan.limit],[stamp,fixed.policy,'search',start,limit])
  const total=empty(),players=[empty(),empty(),empty()],examples=[]
  let j=start,chain=digest(plan),prior=plan.prior,feedback=0,dry=0,explorations=0,bill=0,trials=0,maps=0
  while(j<limit&&existsSync(join(arena,'closed-'+j+'.json'))){
    const seal=get(arena,'closed-'+j)
    eq([seal.chain,seal.j,seal.stamp],[chain,j,digest(get(upstream,'closed-'+j))])
    if(seal.data){
      const d=join(arena,'map-'+j),ticket=get(d,'ticket'),q=get(d,'rows'),model=get(d,'model')
      eq([ticket.j,ticket.chain,ticket.prior,ticket.stamp],[j,chain,prior,seal.stamp])
      eq([digest(ticket),digest(q),digest(model),q.summary],[seal.data.key,seal.data.rows,seal.data.model,seal.data.summary])
      eq(q.rows.map(r=>r.routes),ticket.locked.routes)
      eq(q.rows.map(t=>t.seat),ticket.m.seats)
      maps++
      for(const row of q.rows){
        const {seat,routes,results,order}=row,v=ticket.views[seat]
        const eligible=!!(v.now&&v.x)
        eq(!!order,seat===ticket.locked.probe)
        eq(v.incumbent,routes.keep)
        for(const t of [total,players[q.rows.length-2]])add(t,row,eligible)
        for(const a of row.trials){trials++;bill+=a.y.actions;eq(a.y,results[a.arm])}
        if(examples.length<6&&(results[routes.keep].win!==results[routes.frozen].win||
          (order&&!results[routes.keep].win&&Object.values(results).some(y=>y.win))))
          examples.push({map:ticket.m.i,seat,routes,results})
      }
      const probe=ticket.locked.probe
      if(probe!==null){
        feedback++
        const p=q.rows[probe]
        dry=better(p.results[p.routes.keep],p.results[p.order.trained])?0:dry+1
        if(dry===4)explorations++
      }
      eq([model.feedback,model.dry,model.explorations],[feedback,dry,explorations])
      for(const [k,v] of Object.entries({...total,actions:bill,trials,maps}))
        if(Object.hasOwn(seal.total,k))eq(v,seal.total[k])
    }else eq(seal.state,prior)
    chain=digest(seal);prior=seal.state;j++
  }
  const pages=status()
  const next=pages.checked>9?get(coach,'closed-'+pages.checked).total:null
  return {split:'search',pages,training:pages.trained>=10?get(study,'through-'+pages.trained).forward.live:null,
    forward:next,alive:{coach:alive(coach),stream:alive(stream),arena:alive(arena),control:alive(upstream)},
    strong:{first:start,last:j-1,processed:j-start,maps,trials,bill,feedback,dry,explorations,total,players,examples}}
}
if(import.meta.main)console.log(JSON.stringify(report(),null,2))
