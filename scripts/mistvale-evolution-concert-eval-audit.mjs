// These checks only see finished trajectories and never choose a move.
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'

export function inspect(proof,data,visit){
  const score=terminal(data,proof.row.seat)
  scan({proof,base:{...data,win:score.win}},visit,visit?['order','move','attack']:[])
  return score
}
export function interventions(t,old,game){
  const orders=game.data.events.filter(e=>e.stage==='concert')
  let j=0,round=0
  for(const entry of game.log){
    const {proposal,first,replaced,sent}=entry
    assert.ok(Number.isSafeInteger(entry.round)&&entry.round>round,'Repeated concert window')
    round=entry.round
    assert.ok(proposal&&first&&replaced&&Array.isArray(sent)&&sent.length)
    assert.deepEqual(first,sent[0])
    if(!j){
      assert.ok(orders.length)
      assert.deepEqual(old.trace[orders[0].offset],[t.seat,round,replaced])
    }
    for(const action of sent){
      assert.ok(j<orders.length,'Unlinked concert order')
      assert.equal(orders[j].round,round)
      assert.deepEqual(orders[j++].action,action)
    }
  }
  assert.equal(orders.length,j,'Unlogged concert event')
  return orders
}
export function compare(t,old,data,interventions){
  assert.equal(old.terrain,t.terrain)
  assert.equal(data.terrain,t.terrain)
  assert.equal(old.combat,data.combat)
  const offsets=new Map()
  let prev=-1
  for(const e of data.events){
    assert.ok(Number.isSafeInteger(e.offset)&&e.offset>prev)
    assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
    offsets.set(e.offset,e)
    prev=e.offset
  }
  prev=-1
  for(const e of interventions){
    assert.ok(e.offset>prev)
    assert.deepEqual(offsets.get(e.offset),e)
    prev=e.offset
  }
  if(!interventions.length||old.hash===data.hash){
    assert.equal(data.hash,old.hash,'Different trajectory without intervention')
    assert.deepEqual(data.trace,old.trace)
    assert.deepEqual(data.result,old.result)
    return null
  }
  const offset=data.trace.findIndex((a,j)=>JSON.stringify(a)!==JSON.stringify(old.trace[j]))
  const first=interventions[0]
  assert.ok(offset>=first.offset&&old.trace[offset],'Different trajectory before intervention')
  const [k,round,action]=data.trace[offset]
  assert.equal(k,t.seat)
  assert.deepEqual(old.trace[offset].slice(0,2),[t.seat,round])
  const prefix=data.trace.slice(0,offset)
  assert.deepEqual(prefix,old.trace.slice(0,offset))
  return {offset,round,prefix:digest(prefix),action,original:old.trace[offset][2],
    first:first.offset,firstEquivalent:offset>first.offset}
}
export function stats(rows){
  const result=report(rows,['staged','form'])
  const ids=(a,b)=>rows.filter(t=>t.results.staged.win===a&&t.results.form.win===b).map(t=>t.i+'/'+t.seat)
  const sum=f=>rows.reduce((n,t)=>n+Number(f(t)),0)
  const actions=rows.flatMap(t=>t.orders)
  const count=fn=>Object.fromEntries(Array.from(Map.groupBy(actions,fn),([k,list])=>[k,list.length]))
  return {play:result,gained:ids(false,true),lost:ids(true,false),issued:actions.length,
    active:sum(t=>t.orders.length>0),changed:sum(t=>!!t.change),
    windows:sum(t=>new Set(t.orders.map(e=>e.round)).size),
    sustained:sum(t=>new Set(t.orders.map(e=>e.round)).size>1),
    charges:sum(t=>t.windows?.filter(e=>e.recipients.length).length??0),
    cancelled:sum(t=>t.windows?.filter(e=>e.cancelled).length??0),
    regrouped:sum(t=>t.windows?.filter(e=>e.regroup).length??0),
    twoShooters:sum(t=>t.windows?.filter(e=>new Set(e.shooters).size>=2).length??0),
    sameOpening:sum(t=>t.orders.length>0&&(!t.change||t.change.firstEquivalent)),
    byStage:count(e=>e.stage),byKind:count(e=>e.action.kind),
    repairs:sum(t=>t.repairs),controlRepairs:sum(t=>t.controlRepairs)}
}
