// Same order and deduplication as train-mistvale-evolution.samples.
// Only the target of the searcher changes. No hindsight field is added
// to its inference vector and no player example is generated here.
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {observations} from './mistvale-v13-auto-planner.mjs'
import {plannerGate} from './mistvale-evolution-strategy.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

export const overrunWeight=.20
const round=(x,n=6)=>Number(x.toFixed(n))

// The gate consumes a prefix. Rejecting an edit still costs the whole
// replay from the turn checkpoint, including commands before that edit.
export function account(path,budget){
  assert.ok(Number.isSafeInteger(budget)&&budget>0)
  const size=path.rootCost.actions
  assert.ok(Number.isSafeInteger(size)&&size>0&&path.trials.length<=budget)
  const cap=Math.ceil(size*budget*.75)
  let spent=0,used=0,best=path.root,index=-1,first=null
  const charges=path.trials.map((t,j)=>{
    const cost=t.cost.actions,earlier=spent
    assert.ok(Number.isSafeInteger(cost)&&cost>0)
    spent+=cost
    const state=first!==null?'excluded':spent>cap?'boundary':'eligible'
    if(state==='boundary')first=j
    if(state==='eligible'){
      used=spent
      if(t.accepted){best=t.after;index=j}
    }
    return {earlier,cost,state}
  })
  assert.equal(spent,path.cost.actions)
  return {cap,spent,used,best,index,first,charges}
}
export function target(y,cap,{earlier,cost,state}){
  if(state==='eligible')return y
  if(state==='excluded')return null
  assert.equal(state,'boundary')
  assert.ok(earlier<=cap&&earlier+cost>cap)
  // Credit for the resulting win is zero. Penalize only the overshoot,
  // on the same scale as the original small-gain term in observations().
  return round(-overrunWeight*Math.min(1,(earlier+cost-cap)/cap))
}

export function labels(rows,stage,budget){
  const seen=new Set(),log=[],original=[],quota=[]
  let repeats=0
  for(const row of rows)for(const [arm,path]of [['base',row],['probe',row.probe]]){
    if(!path)continue
    const ledger=account(path,budget),samples=observations([path])
    for(const [j,t]of path.trials.entries()){
      const key=[path.config.seed,path.seat,path.trials[t.parent]?.after.hash??path.root.hash,t.at,t.choice].join('/')
      if(seen.has(key)){repeats++;continue}
      seen.add(key)
      const receipt=ledger.charges[j],sample=samples[j]
      const y=target(sample.y,ledger.cap,receipt)
      original.push(sample)
      if(y!==null)quota.push({...sample,y})
      log.push({stage,i:path.i,arm,j,key,cap:ledger.cap,...receipt,accepted:t.accepted,
        original:sample.y,y,input:digest(sample.x)})
    }
  }
  const count=f=>log.filter(f).length
  return {log,original,quota,stats:{stage,maps:rows.length,repeats,observed:log.length,
    eligible:count(t=>t.state==='eligible'),boundary:count(t=>t.state==='boundary'),
    excluded:count(t=>t.state==='excluded'),beyondAccepted:count(t=>t.state!=='eligible'&&t.accepted),
    retained:quota.length}}
}

export function verifyPath(path,budget){
  const {root,trace,trials,seat}=path
  assert.equal(root.hash,traceHash(trace))
  assert.equal(root.win,root.winner===seat)
  assert.equal(path.rootCost.actions,trace.length)
  let parent=-1,previous=trace,before=root
  const cost={actions:0,rounds:0,turns:0}
  for(const [j,t]of trials.entries()){
    assert.equal(t.parent,parent)
    assert.equal(t.before,before.score)
    assert.equal(t.gain,Math.round((t.after.score-t.before)*1e7)/1e7)
    assert.equal(t.accepted,t.gain>0)
    assert.equal(t.changed,before.hash!==t.after.hash)
    assert.equal(t.after.win,t.after.winner===seat)
    const {offset,replayFrom}=t
    assert.ok(Number.isSafeInteger(offset)&&Number.isSafeInteger(replayFrom)&&
      replayFrom>=0&&replayFrom<=offset&&offset<previous.length)
    const prefix=previous.slice(0,offset)
    assert.equal(traceHash(prefix),t.prefix)
    const revised=prefix.concat(t.suffix)
    assert.equal(revised.length-replayFrom,t.cost.actions)
    assert.equal(traceHash(revised),t.after.hash)
    for(const k of Object.keys(cost))cost[k]+=t.cost[k]
    if(t.accepted){previous=revised;parent=j;before=t.after}
  }
  assert.equal(path.best,parent)
  assert.deepEqual(path.cost,{branches:trials.length,...cost})
  return account(path,budget)
}
export function checkRow(row,job,budget){
  assert.equal(!!row.probe,job.probe)
  assert.ok(job.config.seed>0&&job.config.seed<0x80000000)
  for(const path of [row,row.probe].filter(Boolean)){
    for(const k of ['i','seat','rival','config'])assert.deepEqual(path[k],job[k])
    for(const k of ['root','rootCost','terrain'])assert.deepEqual(path[k],row[k])
    assert.equal(path.trials.length,row.trials.length)
    verifyPath(path,budget)
  }
}
export function comparison(rows,budget){
  const paired=rows.filter(r=>r.probe)
  assert.ok(paired.length)
  const gate=plannerGate(paired,budget)
  const outcomes=paired.map(row=>{
    const arm=t=>{
      const {cap,spent,used,best,index,first,charges}=account(t,budget)
      return {cap,spent,used,index,first,win:best.win,timeout:best.timeout,hash:best.hash,
        beyond:charges.filter(t=>t.state!=='eligible').length}
    }
    return {i:row.i,seat:row.seat,terrain:row.terrain,root:row.root.hash,
      base:arm(row),candidate:arm(row.probe)}
  })
  const arms={}
  for(const k of ['base','candidate']){
    const sum=f=>outcomes.reduce((n,t)=>n+Number(f(t[k])),0)
    const wins=sum(t=>t.win),used=sum(t=>t.used)
    assert.equal(wins,gate[k].wins)
    assert.equal(used,gate.work[k+'Used'])
    assert.equal(sum(t=>t.spent),gate.work[k])
    arms[k]={wins,used,beyond:sum(t=>t.beyond)}
  }
  assert.equal(outcomes.length,gate.maps)
  return {outcomes,gate,arms}
}
