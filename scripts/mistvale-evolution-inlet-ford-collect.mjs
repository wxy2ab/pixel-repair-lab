// True native SEARCH rollouts. Truncated branches are validated against
// a separately paid full continuation and never return that outcome to
// the budgeted optimizer. The physical control is the chosen map policy.
import assert from 'node:assert/strict'
import {check} from './mistvale-evolution-toll-eval-control.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {arms} from './mistvale-evolution-inlet-contact-policy.mjs'
import {start} from './mistvale-evolution-inlet-ford-opening-fork.mjs'
import {attempt} from './mistvale-evolution-inlet-ford-cost.mjs'
import {candidates} from './mistvale-evolution-inlet-ford-policy.mjs'
import {prepareOrder,review} from './mistvale-evolution-inlet-ford-adaptive.mjs'
const eq=assert.deepEqual

function data(map,prefix,suffix){
  const trace=prefix.concat(suffix.trace)
  return {trace,result:suffix.result,hash:traceHash(trace),terrain:map.terrain,combat:map.config.seed>>>0,repairs:[]}
}
export function collect(M,mask,map,seat,opening,reference,model,num){
  assert.ok(map.config.seed<0x80000000&&map.seats.includes(seat))
  const r=start(M,mask,map,seat,opening)
  try{
    const {prefix,contact:c}=r,b=terminal(reference,seat)
    eq(prefix,reference.trace.slice(0,prefix.length))
    const offset=c?prefix.length:null
    const decision=prepareOrder(model,c,b,num),branches={},cuts=[]
    let extra=0
    if(!c)eq([r.result,prefix],[reference.result,reference.trace])
    const run=(arm,n)=>{
      const out=r.run(arm,n)
      const {paid,trace,result}=out
      eq(trace.length,paid)
      if(!result){
        cuts.push({arm,paid,hash:digest(trace)})
        return {paid}
      }
      branches[arm]=out
      return {paid,y:terminal(data(map,prefix,out),seat)}
    }
    const call=attempt(b,offset,decision.order,run,{refine:true})
    // This second ledger can only be opened after the search is final.
    for(const arm of decision.order)if(!branches[arm]){
      const out=r.run(arm)
      assert.ok(out.result)
      extra+=out.paid
      branches[arm]=out
    }
    return {i:map.i,seat,opening,offset,contact:c,decision,call,branches,cuts,extra}
  }finally{r.close()}
}
export function verify(M,map,seat,opening,reference,original,model,num,file,checkReplay){
  const {i,offset,contact,decision,call,branches,cuts,extra}=file
  eq([map.i,seat,opening],[i,file.seat,file.opening])
  const b=terminal(reference,seat),x=contact?.x??null,z=contact?.z??null
  const results={base:b},prefix=reference.trace.slice(0,offset??b.actions)
  eq(decision,prepareOrder(model,contact,b,num))
  eq(Object.keys(branches).sort(),candidates(x).sort())
  if(contact)eq(reference.trace[offset].slice(0,2),[seat,x.round])
  else eq(offset,null)
  for(const a of arms){
    if(!branches[a]){
      results[a]=x?results.focus:b
      continue
    }
    const y=data(map,prefix,branches[a])
    eq(branches[a].paid,branches[a].trace.length)
    results[a]=terminal(y,seat)
    if(checkReplay){
      const one={data:y,orders:map.seats.map(()=>[]),observations:[],calls:map.seats.map(()=>null)}
      const stamp=check(M,map,one,seat)
      eq([stamp.hash,stamp.repairs,stamp.n],[y.hash,0,y.trace.length])
    }
  }
  for(const t of cuts)eq(t.hash,digest(branches[t.arm].trace.slice(0,t.paid)))
  const {routes,q}=decision
  const sample={i,seat,terrain:map.terrain,players:map.players,opening,x,z,offset,original,results,routes,q,call,extra}
  const shadow=review(sample)
  const truncated=[]
  const actual=attempt(b,offset,decision.order,(a,n)=>{
    const u=branches[a]
    if(u.paid>n){truncated.push({arm:a,paid:n,hash:digest(u.trace.slice(0,n))});return {paid:n}}
    return {paid:u.paid,y:results[a]}
  },{refine:true})
  eq([call,cuts],[actual,truncated])
  eq(shadow[model.gate.search].hit,call.hit)
  const finished=call.log.filter(t=>t.status!=='cap').map(t=>t.a)
  eq(extra,decision.order.filter(k=>!finished.includes(k)).reduce((n,k)=>n+branches[k].paid,0))
  return {...sample,shadow}
}
