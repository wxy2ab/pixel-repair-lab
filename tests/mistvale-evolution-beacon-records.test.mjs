import test from 'node:test'
import assert from 'node:assert/strict'
import {shortlist} from '../scripts/mistvale-evolution-beacon-prune.mjs'
import {score,stats} from '../scripts/mistvale-evolution-beacon-reply.mjs'
import {bestOf,coverage,schedule} from '../scripts/mistvale-evolution-beacon-review.mjs'
import {summary} from '../scripts/mistvale-evolution-beacon-atlas.mjs'
import {choose,queue,priority} from '../scripts/mistvale-evolution-beacon-retry.mjs'

const pairs=[1,1,1,2,2,3].map((target,i)=>({id:i+10,actor:2,target,x:i,y:4,attack:0}))
test('preserve the best direct threat and some replies against other units',()=>{
  const choices=shortlist(pairs,5,1)
  assert.deepEqual(choices.map(t=>t.id),[10,13,15,11,12])
  assert.equal(choices.length,new Set(choices).size)
  assert.deepEqual(shortlist(pairs,3,3),pairs.slice(0,3))
  assert.equal(shortlist(pairs,7,1).length,pairs.length)
  assert.throws(()=>shortlist(pairs,0))
  assert.throws(()=>shortlist(pairs,5,-1))
})
test('an omitted shooter need not imply a missed target and vice versa',()=>{
  const list=shortlist(pairs,3,1)
  const a=score(list,pairs[1]),b=score(list,pairs[0])
  assert.deepEqual([a.hit,a.pair,a.target,a.exact],[true,0,1,false])
  assert.ok(b.exact)
  assert.equal(score(list,{...pairs[0],attack:null}).exact,false)
  const s=stats([a,b,score(list,null),null].map(decision=>({decision})))
  assert.deepEqual([s.n,s.windows,s.hits,s.target,s.pair,s.exact],[4,3,2,2,1,1])
})
const loss={win:false,rounds:10,losses:1,actions:80,hash:'a'}
const win={...loss,win:true,hash:'b'}
test('preserve a shorter winning line and never replace it with a losing line',()=>{
  const options={alt:win,early:{...win,rounds:8},cheaper:{...win,rounds:8,losses:0},fast:{...loss,rounds:5}}
  assert.equal(bestOf(loss,options).arm,'cheaper')
  assert.equal(bestOf(options.cheaper,options).arm,'keep')
})
test('do not count a second win on a map as a second map or a second solved seat',()=>{
  const rows=[win,win,loss,loss].map((score,i)=>({i:i>>1,seat:i%2,terrain:String(i>>1),
    base:loss,results:{safer:score,march:loss,group:loss,muster:score,anchor:score},best:{result:score},
    score,previous:loss,arm:'safer'}))
  const t=coverage(rows),a=summary(rows)
  assert.equal(t.table.at(-1).gained,2)
  assert.equal(t.table.at(-1).distinct,1)
  assert.equal(a.none,1)
  assert.equal(a.complete,1)
  assert.equal(a.actions,160)
  assert.deepEqual(a.remaining,[[1,0],[1,1]])
})
test('reject comparisons that grant a larger search budget to either arm',()=>{
  const plans=[10000,25000,50000].map(budget=>({mode:'adaptive',budget,used:budget,wins:1,improved:1,refine:false}))
  assert.equal(schedule([{previous:plans,scores:plans}])[1].totals.old,1)
  assert.throws(()=>schedule([{previous:plans,scores:plans.map(t=>({...t,used:t.used+1}))}]))
})
test('route choice uses past results from the right rule and never repeats an arm',()=>{
  const counts={'3/leaders/spear':{n:6,w:6}}
  assert.ok(priority(counts,'3/leaders','spear')>priority(counts,'4/leaders','spear'))
  assert.equal(choose(counts,'3/leaders',[]),'spear')
  assert.notEqual(choose(counts,'3/leaders',[{arm:'spear'}]),'spear')
  const rows=[{terrain:'x',score:win},{terrain:'x',score:loss},{terrain:'y',score:loss}]
  assert.deepEqual(queue(rows),[rows[2],rows[1]])
})
