// Decision support for paired duration trials. Only the offline retry
// policy sees an already completed long game. The live policy is gated
// solely by whole-map gains on earlier, precommitted selections.
import assert from 'node:assert/strict'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

export function safeguard(past){
  let gain=0,noise=0,up=0,down=0,timeouts=0,changed=0
  for(const rows of Map.groupBy(past,t=>t.i).values()){
    let net=0
    for(const t of rows){
      const y=t.results[t.player],b=t.results.long
      net+=Number(y.win)-Number(b.win)
      timeouts+=Number(y.timeout)-Number(b.timeout)
      changed+=Number(y.hash!==b.hash)
    }
    if(net>0)up++
    if(net<0)down++
    gain+=net;noise+=net*net
  }
  // Conservative acceptance heuristic, not an interval or significance test.
  const use=up>=2&&gain>Math.sqrt(noise)&&timeouts<=0
  return {use,gain,up,down,timeouts,changed,threshold:Math.sqrt(noise)}
}
export function uniqueCuts(order,cuts){
  const seen=new Set([null]),out=[]
  for(const k of order){
    const round=cuts[k]
    assert.ok(round===null||Number.isInteger(round)&&round>=6&&round<=12)
    if(seen.has(round))continue
    seen.add(round)
    out.push(k)
  }
  return out
}
export function firstChoice(state,history){
  const {i,cuts,order}=state
  const unique=uniqueCuts(order,cuts)
  const pool=history.filter(r=>r.won===state.won)
  assert.ok(!history.some(r=>r.i===i))
  const byMap=Map.groupBy(pool,t=>t.i)
  const evidence=unique.map(k=>{
    let success=0,total=0
    for(const group of byMap.values())for(const t of group){
      if(t.cuts[k]===null)continue
      const w=(1+Number(t.players===state.players)+Number(t.arm===state.arm)+
        Number(t.cuts[k]===cuts[k]))/(4*group.length)
      total+=w
      success+=w*Number(improves(t.results.long,t.results[k]))
    }
    return {k,success,total,rate:(1+success)/(6+total)}
  })
  evidence.sort((a,b)=>b.rate-a.rate)
  return {unique,evidence}
}
export function nextChoice(state,evidence,first,past){
  if(!first||improves(state.long,first.y))return []
  const prior=past.filter(t=>t.won===state.won&&!improves(t.results.long,t.results[first.k]))
  const groups=Map.groupBy(prior,t=>t.i)
  return evidence.filter(q=>q.k!==first.k).map(q=>{
    let gain=0,total=0
    for(const rows of groups.values())for(const t of rows){
      const a=t.results[first.k],b=t.results[q.k]
      if(t.cuts[q.k]===null||t.cuts[first.k]===t.cuts[q.k])continue
      const w=(1+Number(a.timeout===first.y.timeout)+Number(a.win===first.y.win)+
        Number(t.players===state.players))/(4*rows.length)
      const duplicate=b.hash===a.hash||b.hash===t.results.long.hash
      gain+=w*(Number(improves(t.results.long,b))-.15*Number(duplicate))
      total+=w
    }
    return {...q,conditional:(gain+4*q.rate)/(total+4)}
  }).sort((a,b)=>b.conditional-a.conditional)
}
export function evaluate(b,results,order){
  const tried=[],seen=new Set([b.hash])
  let won=false,commands=0,repeats=0
  for(const k of order.slice(0,2)){
    const y=results[k]
    tried.push(k)
    commands+=y.actions
    repeats+=Number(seen.has(y.hash))
    seen.add(y.hash)
    if(improves(b,y)){won=true;break}
  }
  return {tried,commands,repeats,one:won&&tried.length===1,two:won}
}
export function summarize(rows){
  const value=k=>rows.filter(t=>t.results[k==='long'?'long':t[k]].win).length
  const n=rows.length
  const summary={n,maps:new Set(rows.map(t=>t.i)).size,long:value('long'),player:value('player'),
    guarded:value('guarded'),choices:[1,2,3].map(n=>rows.filter(t=>t.unique.length===n).length)}
  for(const name of ['polish','rescue']){
    const ts=rows.filter(t=>t.won===(name==='polish'))
    const s=summary[name]={n:ts.length}
    for(const k of ['prior','pruned','learned']){
      const total=f=>ts.reduce((a,t)=>a+Number(f(t[k])),0)
      s[k]={one:total(y=>y.one),two:total(y=>y.two),attempts:total(y=>y.tried.length),
        commands:total(y=>y.commands),repeats:total(y=>y.repeats)}
    }
  }
  return summary
}
