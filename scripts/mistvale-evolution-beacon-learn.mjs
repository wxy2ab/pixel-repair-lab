// Select deploy/no-deploy using terminal differences on paired maps.
// One policy is picked using held-out training batches, then refitted.
// No seed, caller ID, opponent name or parent outcome enters inference.
import assert from 'node:assert/strict'
import {treeRule} from './mistvale-evolution-council-fit.mjs'
import {act} from './mistvale-evolution-beacon-policy.mjs'

const fields=['players','duel','trio','leaders','fog','city','press','margin','nearOther',
  'guard','danger','back','balance','ahead','pair','isolation','offset','advance','distance',
  'cover','adjacentDelta','guardLoss','support','front','deltaFront','exposed']
export function reduce(x){
  return Object.fromEntries(fields.map(k=>[k,x[k]]))
}
export function diff(t){
  return Number(t.alternative.win)-Number(t.base.win)
}
export function outcomes(t){
  const a=t.base,b=t.alternative
  const loss=Math.tanh((a.losses-b.losses)/15)
  const speed=a.win&&b.win?Math.tanh((a.rounds-b.rounds)/5):0
  return .92*diff(t)+.05*loss+.03*speed
}
export function policies(rows){
  const keep={2:0,3:0,4:0},active=rows.filter(t=>t.decision)
  const gate=groups=>({groups,head:0,cut:0})
  const effects={...keep}
  for(const n of [2,3,4]){
    const group=active.filter(t=>t.players===n)
    effects[n]=group.reduce((s,t)=>s+diff(t),0)/(group.length+24)
  }
  const data=(target,project)=>active.map(t=>({key:t.terrain,x:project(t.decision.x),y:target(t)}))
  const head=(sample,seed)=>treeRule(sample,{seed,min:9})||0
  const win=head(data(diff,x=>x),8351)
  const balance=head(data(outcomes,reduce),7036)
  const residual=head(data(t=>(diff(t)-effects[t.players])/2,reduce),2931)
  const mixed=Object.fromEntries(Object.entries(effects).map(([k,v])=>[k,v/2]))
  return {keep:gate(keep),all:gate({2:1,3:1,4:1}),multi:gate({2:0,3:1,4:1}),
    groups:gate(effects),win:{groups:keep,head:win,cut:0},safe:{groups:keep,head:win,cut:.06},
    balance:{groups:keep,head:balance,cut:0},mixed:{groups:mixed,head:residual,cut:0},
    mixedSafe:{groups:mixed,head:residual,cut:.025}}
}
export function decision(row,rule){
  return !!row.decision&&act(rule,row.decision.x)
}
export function measure(rows,rule){
  const r={n:rows.length,active:0,gained:0,lost:0,base:0,wins:0,timeout:0,losses:0}
  for(const t of rows){
    const changed=decision(t,rule)
    const b=changed?t.alternative:t.base
    r.active+=+changed
    r.gained+=+(!t.base.win&&b.win)
    r.lost+=+(t.base.win&&!b.win)
    r.wins+=+b.win
    r.base+=+t.base.win
    r.timeout+=+b.timeout
    r.losses+=b.losses-t.base.losses
  }
  return r
}
export function check(train,hold){
  const known=new Set(train.map(t=>t.terrain))
  assert.ok(train.length&&hold.length&&hold.every(t=>!known.has(t.terrain)),'Repeated terrain')
}
export function heldOut(rows){
  const groups=Map.groupBy(rows,t=>t.index)
  assert.ok(groups.size>=2)
  const result={}
  for(const [index,hold] of groups){
    const train=rows.filter(t=>t.index!==index)
    check(train,hold)
    for(const [k,rule] of Object.entries(policies(train))){
      const v=measure(hold,rule)
      const totals=result[k]??={periods:[],net:0,won:0,lost:0,active:0,down:0,worst:0}
      totals.net+=v.gained-v.lost
      totals.lost+=v.lost
      totals.won+=v.gained
      totals.active+=v.active
      totals.down+=+(v.gained<v.lost)
      totals.worst=Math.min(totals.worst,v.gained-v.lost)
      totals.periods.push({index,...v})
    }
  }
  return result
}
export function select(cross){
  // Keep a trained challenger even if identity is strongest. The identity
  // comparison always remains visible. No result promotes the candidate.
  const learned=['win','safe','balance','mixed','mixedSafe']
  const utility=t=>t.net+.5*t.worst-.5*t.down-.1*t.lost
  return learned.sort((a,b)=>utility(cross[b])-utility(cross[a])||cross[b].net-cross[a].net||
    cross[a].lost-cross[b].lost)[0]
}
export function fit(rows){
  const cross=heldOut(rows),name=select(cross),rules=policies(rows)
  return {name,cross,rule:rules[name],groups:rules.groups,
    aboveIdentity:cross[name].net>0,aboveGroups:cross[name].net>cross.groups.net}
}
