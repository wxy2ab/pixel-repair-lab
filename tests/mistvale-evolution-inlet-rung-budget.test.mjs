import test from 'node:test'
import assert from 'node:assert/strict'
import {allocate,decision,compare,train} from '../scripts/mistvale-evolution-inlet-rung-budget.mjs'
const b={win:true,actions:120,rounds:20,losses:8}
const m={players:2,config:{mode:'city',victory:'leaders'}}
function trial(fixed,actions,win,rounds){
  return {ranked:!fixed,fixed,link:fixed?'early':'late',edit:{round:fixed?11:17,k:'trade'},
    score:fixed?.125:.25,y:{...b,actions,win,rounds}}
}
test('both permutations stop at the first strict improvement and pay for truncated attempts',()=>{
  const trials=[trial(false,110,false,12),trial(true,131,true,17)]
  const a=allocate(trials,b,0),e=allocate(trials,b,1)
  assert.deepEqual([a.link,a.report.partial,a.report.orders,a.report.complete],[null,1,240,1])
  assert.deepEqual([e.link,e.report.partial,e.report.orders,e.report.complete],['early',0,131,1])
  trials[1].y.actions--
  const atLimit=allocate(trials,b,0)
  assert.deepEqual([atLimit.link,atLimit.report.orders,atLimit.report.hit,atLimit.report.first],['early',240,1,0])
})
test('a single choice shared by both rankings carries no preference label',()=>{
  const t={...trial(true,120,true,15),ranked:true}
  const row={start:{y:b},steps:[{y:b,trials:[t]}]}
  const r=compare(row,m,null)
  assert.equal(r.label,null)
  assert.deepEqual(r.arms.ranked,r.arms.adaptive)
})
test('no current result or later accepted parent can affect the decision',()=>{
  const trials=[trial(false,99,true,19),trial(true,101,false,18)]
  const row={start:{y:b},steps:[{y:b,trials},{get trials(){assert.fail('future step')}}]}
  const learned=train([compare(row,m,null).label])
  const options=trials.map(({fixed,ranked,edit,score})=>({fixed,ranked,edit,score,
    get y(){assert.fail('future outcome')}}))
  const a=decision(learned,m,b,options)
  assert.equal(a.adaptive,0)
  trials[0].y.win=false
  trials[1].y.win=true
  assert.deepEqual(compare(row,m,learned).q,a)
})
