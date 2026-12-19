// Native counterfactual rollouts. V13.12 self-play supplies one shared
// reference per map. Every candidate game starts at the true opening.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {decide,action} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {player} from './mistvale-evolution-inlet-selfplay-policy.mjs'
import {select,label} from './mistvale-evolution-inlet-selfplay-learn.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
const eq=assert.deepEqual
const parent=(_M,_ctx,base)=>base
export function observe(M,mask,m,d){
  const turns=m.seats.map(()=>[])
  replay(M,mask,m,d,(_k,_r,a)=>a.kind==='attack',(v,a,offset,k)=>{
    const event=decide(M,v,a)
    if(event)turns[k].push({offset,...event})
  })
  return turns
}
export function execute(M,mask,dir,ticket,mode,stop){
  const {m,model,j}=ticket,key=digest(ticket),verify=mode==='verify'||mode==='replay'
  const call=(seat,arm,driver)=>runOne(M,mask,m,seat,arm,dir,key,driver,verify,mode==='replay')
  const base=call(null,'base',null),d=base.one.data
  const turns=observe(M,mask,m,d),rows=[],labels=[]
  for(const seat of m.seats){
    const b=terminal(d,seat),events=turns[seat],trials=[]
    const proposals=select(model,m.config,events,b.win,j,seat)
    for(const proposal of proposals){
      if(stop())return
      const {ordinal,k,route}=proposal,arm='strike-'+ordinal+'-'+k
      const driver=player(parent,model,route==='live'?null:proposal)
      const fresh=!existsSync(join(dir,'seat-'+seat+'.json'))
      const q=call(seat,arm,driver),{one}=q,other=one.data
      const change=events[ordinal],{offset,...event}=change
      const a=action(event,k)
      verifyPrefix(d,other,seat,change,a)
      eq(one.orders[seat].map(e=>[e.stage,e.why,e.offset,e.action,e.event]),
        [['command/watchtower',k,offset,a,event]])
      eq([q.receipt.repairs,other.terrain],[0,m.terrain])
      const y=terminal(other,seat),t={...proposal,arm,link:q.link,y,offset,a}
      const x=label(m.config,event,t,b,proposals.length)
      if(!verify&&fresh&&x.better)eq(runOne(M,mask,m,seat,arm,dir,key,driver,true,true).link,q.link)
      trials.push(t)
      labels.push({i:m.i,seat,...x})
    }
    const row={i:m.i,terrain:m.terrain,seat,baseline:base.link,b,events,trials}
    save(dir,'seat-'+seat,row,verify)
    rows.push(row)
    if(!verify)console.log('seat',j,m.i,seat,events.length,trials.map(t=>[t.route,t.ordinal,t.k,t.y.win]))
  }
  return {rows,labels,baseCost:d.trace.length}
}
