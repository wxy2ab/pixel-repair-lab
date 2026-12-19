import assert from 'node:assert/strict'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {improves,amend} from './mistvale-evolution-inlet-revisit-rank.mjs'

// Alternatives with exactly the same history form one source, but keep
// every receipt for audit. Identical scores alone never merge routes.
export function winners(t,baseline,arms){
  const out=new Map()
  function add({arm,link,y}){
    if(!y.win)return
    const prev=out.get(y.hash)
    if(prev){
      assert.deepEqual(prev.y,y)
      prev.aliases.push({arm,link})
    }else out.set(y.hash,{i:t.i,seat:t.seat,arm,link,y,aliases:[]})
  }
  add({arm:'base',link:baseline,y:t.base})
  if(t.control.arm==='previous')add(t.control)
  else assert.deepEqual(t.control,{arm:'base',link:baseline,y:t.base})
  if(t.trigger?.kind==='wave')for(const k of arms){
    assert.equal(t[k].arm,k)
    add(t[k])
  }
  return [...out.values()]
}
export function budget(left,hit){
  return hit?Math.max(2,left-1):left-1
}
export function audit(row){
  const {job,attempts}=row
  let best=job.y,link=job.link,edits=[],hits=0,left=3
  const seen=new Set()
  assert.ok(best.win)
  for(const [j,t] of attempts.entries()){
    assert.ok(left>0)
    const {point:{round,offset},method,action}=t
    const key=digest([best.hash,offset,action])
    assert.ok(!seen.has(key),'Duplicate action from the same parent')
    seen.add(key)
    const next=amend(edits,{round,method})
    assert.notEqual(best.hash,t.after.hash)
    assert.deepEqual([t.label,t.before,t.from,t.edits,t.accepted],
      ['try-'+(j+1),best,link,next,improves(best,t.after)])
    left=budget(left,t.accepted)
    if(t.accepted){
      best=t.after;link=t.link
      edits=next;hits++
    }
  }
  assert.deepEqual([row.best,row.link],[best,link])
  return hits
}
export function verifyPrefix(parent,child,seat,pick){
  const {point:{offset,round,was},action}=pick
  const {data:a}=parent,{data:b}=child
  assert.deepEqual([b.combat,b.repairs],[a.combat,[]])
  assert.deepEqual(a.trace[offset],[seat,round,was])
  assert.notDeepEqual(action,was)
  assert.deepEqual(b.trace.slice(0,offset),a.trace.slice(0,offset))
  assert.deepEqual(b.trace[offset],[seat,round,action])
  const before=xs=>xs.filter(t=>t.offset<offset)
  assert.deepEqual(before(child.orders[seat]),before(parent.orders[seat]))
  assert.deepEqual(before(child.observations),before(parent.observations))
  for(const e of child.orders[seat])assert.deepEqual(b.trace[e.offset],[seat,e.round,e.action])
}
