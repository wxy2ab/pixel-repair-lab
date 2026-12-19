// A shared physical prefix is paid exactly once. The suffix reader
// receives only the remaining budget, and discloses no truncated result.
import assert from 'node:assert/strict'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
export function attempt(b,offset,order,branch,{reuse=true,refine=false}={}){
  assert.ok(new Set(order).size===order.length)
  if(order.length)assert.ok(Number.isSafeInteger(offset)&&offset>=0&&offset<b.actions)
  const cap=b.actions*2,log=[],best=[]
  let champion=b,spent=0
  for(const a of order){
    if(spent>=cap||best.length&&!refine)break
    const prefix=reuse&&log.length?0:Math.min(offset,cap-spent)
    spent+=prefix
    const remaining=cap-spent
    if(!remaining){log.push({a,prefix,paid:0,status:'cap'});break}
    const {paid,y}=branch(a,remaining)
    assert.ok(Number.isSafeInteger(paid)&&paid>0&&paid<=remaining)
    spent+=paid
    if(!y){
      assert.equal(paid,remaining)
      log.push({a,prefix,paid,status:'cap'})
      break
    }
    assert.equal(y.actions,offset+paid)
    const hit=strict(champion,y)
    if(hit){champion=y;best.push(a)}
    log.push({a,prefix,paid,status:hit?'hit':'miss'})
  }
  return {spent,hit:best[0]??null,best,log}
}
export function tape(t){
  return (a,remaining)=>{
    const y=t.results[a],paid=y.actions-t.offset
    return paid>remaining?{paid:remaining}:{paid,y}
  }
}
