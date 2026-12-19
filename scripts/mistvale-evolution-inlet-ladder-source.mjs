// Consume only immutable whole-map teacher records. The live inputs
// of the new learner exclude all probes indexed into a future suffix.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {basename} from 'node:path'
import {existsSync} from 'node:fs'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {root as input} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {label,select} from './mistvale-evolution-inlet-selfplay-learn.mjs'
import {verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {action} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {inspect} from './mistvale-evolution-inlet-ladder-volley.mjs'
const eq=assert.deepEqual
export const has=j=>existsSync(join(input,'closed-'+j+'.json'))
export function initial(){
  const p=get(input,'plan')
  eq([p.split,p.revision],['search',basename(input)])
  return digest(p)
}
export function read(j,prev){
  const dir=join(input,'map-'+j),ticket=get(dir,'ticket'),rows=get(dir,'rows'),labels=get(dir,'labels')
  const seal=get(input,'closed-'+j),key=digest(ticket),{m}=ticket
  eq([seal.j,seal.chain,ticket.j,ticket.chain,seal.ticket,seal.rows,seal.labels,seal.model],
    [j,prev,j,prev,key,digest(rows),digest(labels),digest(get(dir,'model'))])
  eq(rows.map(r=>[r.i,r.seat,r.terrain]),m.seats.map(s=>[m.i,s,m.terrain]))
  assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
  const ref=verified(dir,key,m,null,'base'),traces=[],examples=[]
  eq([ref.one.data.repairs,ref.receipt.repairs],[[],0])
  for(const r of rows){
    const {seat,b,events,trials}=r
    eq([r.baseline,b],[ref.link,terminal(ref.one.data,seat)])
    eq(select(ticket.model,m.config,events,b.win,j,seat),trials.map(({ordinal,k,route})=>({ordinal,k,route})))
    const branch=[]
    for(const t of trials){
      const event=events[t.ordinal],q=verified(dir,key,m,seat,t.arm)
      eq([t.link,t.offset,t.a,t.y,q.receipt.repairs],[q.link,event.offset,action(event,t.k),terminal(q.one.data,seat),0])
      verifyPrefix(ref.one.data,q.one.data,seat,event,t.a)
      examples.push({i:m.i,seat,...label(m.config,event,t,b,trials.length)})
      branch.push({t,q})
    }
    traces.push(branch)
  }
  eq(examples,labels)
  return {dir,m,rows,ticket,ref,traces,labels,source:digest(seal)}
}
export function opportunities(M,mask,m,seat,data,firstRound){
  const events=[]
  replay(M,mask,m,data,(k,r,a)=>k===seat&&a.kind==='attack'&&(r>=22||r>firstRound),
    (v,a,offset,k,round)=>{
      const event=inspect(M,v,a)
      if(event)events.push({offset,...event})
    })
  return events
}
if(import.meta.main){
  const {native}=await import('./mistvale-evolution-toll-eval-control.mjs')
  const {protectedView}=await import('./mistvale-evolution-inlet-sight.mjs')
  const {installKnownForts}=await import('./mistvale-evolution-known-forts.mjs')
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  let prev=initial()
  try{
    for(let j=0;j<Number(process.argv[2]??1);j++){
      const t=read(j,prev)
      prev=t.source
      for(const row of t.rows){
        const match=t.traces[row.seat].find(z=>z.t.route==='live')
        const first=match?row.events[match.t.ordinal].round:Infinity
        const data=(match?.q??t.ref).one.data
        const opts=opportunities(M,mask,t.m,row.seat,data,first)
        console.log(j,row.seat,first,opts.length,opts.filter(q=>q.round>first).length,opts[0]?.round)
      }
    }
  }finally{mask.close();undo()}
}
