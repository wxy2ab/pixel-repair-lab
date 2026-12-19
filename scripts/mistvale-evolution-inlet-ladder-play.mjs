import assert from 'node:assert/strict'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {action} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {live} from './mistvale-evolution-inlet-selfplay-policy.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {opportunities} from './mistvale-evolution-inlet-ladder-source.mjs'
import {primary,player,team,pick,replace,modes} from './mistvale-evolution-inlet-ladder-policy.mjs'
import {order,sample,extra} from './mistvale-evolution-inlet-ladder-learn.mjs'
const eq=assert.deepEqual
const parent=(_M,_ctx,base)=>base
export function firstAt(model,c,events){
  for(const [ordinal,e] of events.entries()){
    if(e.round>21)break
    const k=live(model,c,e)
    if(k)return {ordinal,k}
  }
  return null
}
export function verifyTeam(original,one,seat,event,k,ordinal){
  const {offset,round,prior,...rest}=event,d=one.data,orders=one.orders[seat]
  eq([d.combat,d.terrain,d.repairs],[original.combat,original.terrain,[]])
  eq(original.trace[offset],[seat,round,prior])
  eq(d.trace.slice(0,offset),original.trace.slice(0,offset))
  const a=replace(event)
  assert.notEqual(a.id,prior.id)
  eq([a.target,d.trace[offset]],[prior.target,[seat,round,a]])
  for(const log of orders)eq(d.trace[log.offset],[seat,log.round,log.action])
  const start=orders.filter(t=>t.stage==='command/ladder')
  // Persisted JSON uses 0 for -0. Normalize only numeric signed zero in
  // the forecast. Keep command IDs, offsets and all other values exact.
  const options=rest.options.map(x=>Object.fromEntries(Object.entries(x).map(([key,n])=>
    [key,Object.is(n,-0)?0:n])))
  eq(start.map(t=>[t.offset,t.mode,t.ordinal,t.event]),[[offset,k,ordinal,{round,prior,...rest,options}]])
  const next=orders.filter(t=>t.stage==='command/ladder-focus')
  assert.ok(next.length<=1)
  if(next.length)eq([k,next[0].offset,next[0].round,next[0].action],['focus',offset+1,round,prior])
  return next.length>0
}
export function runSeat(M,mask,dir,key,input,model,seat,mode,stop){
  const {m,rows,ref,traces}=input,r=rows[seat],{i,b}=r,c=m.config
  const verify=mode==='verify'||mode==='replay'
  const call=(arm,driver)=>runOne(M,mask,m,seat,arm,dir,key,driver,verify,mode==='replay')
  const check=(arm,driver,q)=>eq(runOne(M,mask,m,seat,arm,dir,key,driver,true,true).link,q.link)
  const first=firstAt(model,c,r.events),source=first&&traces[seat].find(t=>t.t.ordinal===first.ordinal&&t.t.k===first.k)
  const firstDriver=primary(parent,model)
  const one=first?(source?.q??call('primary',firstDriver)):ref
  const data=one.one.data,previous=terminal(data,seat)
  if(first){
    const e=r.events[first.ordinal]
    verifyPrefix(ref.one.data,data,seat,e,action(e,first.k))
    if(!verify&&!source&&improves(b,previous))check('primary',firstDriver,one)
  }
  const start=first?r.events[first.ordinal].round:Infinity
  const events=opportunities(M,mask,m,seat,data,start)
  const trials=[],samples=[],row={i,seat,players:m.players,terrain:m.terrain,b,first,previous,
    reused:!first||!!source,priorLink:one.link,events,trials,live:null,rank:null}
  if(!events.length)return {row,samples}
  const e=events[0],list=order(c,e,model,previous.win)
  row.live=pick(c,e,model)
  row.rank=list[0]
  const todo=modes.map(k=>({ordinal:0,k}))
  const back=extra(c,events,model,previous.win)
  if(back)todo.push(back)
  for(const {ordinal,k} of todo){
    if(stop())return
    const play=!ordinal&&k===row.live
    const driver=play?player(parent,model):team(firstDriver,model,{ordinal,k})
    const arm=k+'-'+ordinal,q=call(arm,driver),event=events[ordinal]
    const followed=verifyTeam(data,q.one,seat,event,k,ordinal)
    const y=terminal(q.one.data,seat)
    const t={k,ordinal,arm,y,link:q.link,followed,afterFirst:!!first&&event.round>start}
    if(!verify&&improves(previous,y))check(arm,driver,q)
    samples.push({...sample(c,event,k,ordinal,previous,y),i,seat})
    trials.push(t)
  }
  return {row,samples}
}
