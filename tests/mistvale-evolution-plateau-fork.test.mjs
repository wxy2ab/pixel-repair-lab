import test from 'node:test'
import assert from 'node:assert/strict'
import {anchor,blockEarlier,divergence,prefixOf,traceHash} from '../scripts/mistvale-evolution-plateau-fork.mjs'
import {audit,value} from '../scripts/mistvale-evolution-plateau-score.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'

const root={hash:'root',turns:10,score:-.85,win:false}
const trial=(turns,hash,params={})=>({parent:-1,after:{...root,turns,hash,...params},cost:{actions:5}})
const attempts=()=>[trial(8,'a'),trial(14,'b'),trial(12,'c')]

test('a longer failed continuation can branch but cannot replace a game at equal score',()=>{
  const a=attempts()
  assert.equal(anchor(root,a),1)
  assert.equal(value(root,a),root)
  a[2].after.turns=14
  assert.equal(anchor(root,a),1)
  a[0].after.score=-.02
  assert.equal(anchor(root,a),-1)
  assert.equal(anchor(root,[trial(10,'a'),trial(12,root.hash),trial(8,'c')]),-1)
  assert.throws(()=>anchor(root,[...attempts(),trial(8,'d')]))
})
test('the new decision follows a changed instruction, even if two menus share a turn',()=>{
  const nodes=[0,1,1,2].map((offset,i)=>({prefix:'n'+i,kind:'opening',options:[{},{}],offset}))
  const original=new Set(['n3/opening/0'])
  const blocked=blockEarlier(nodes,1,1,original)
  assert.equal(original.size,1)
  assert.equal(blocked.size,7)
  assert.ok(blocked.has('n2/opening/1'))
  assert.ok(!blocked.has('n3/opening/1'))
  assert.equal(divergence([1,2,3],[1,3,5]),1)
})
test('the same action cap charges the rejected prefixes before a fourth-try success',()=>{
  const a=[...attempts(),trial(11,'d',{score:.78,win:true})]
  assert.equal(value(root,a,19),root)
  assert.equal(value(root,a,20),a[3].after)
})
test('an edited suffix retains its actual parent and cannot borrow the greedy fourth result',()=>{
  const base=[1,2,3,4,5],r={...root,hash:traceHash(base)}
  const prefix=attempts()
  const p=[1,8,3,4,5]
  Object.assign(prefix[1],{at:3,offset:1,suffix:p.slice(1)})
  prefix[1].after.hash=traceHash(p)
  const row={stage:21,i:2,seat:0,trace:base,config:{sides:3},trials:[...prefix,trial(11,'d',{score:.86,win:true})],
    root:r,best:3,cost:{actions:20},rootCost:{actions:5}}
  const task={i:2,stage:21,prefix:digest(prefixOf(row)),anchor:1}
  const edit={at:4,offset:2,replayFrom:0,prefix:traceHash(p.slice(0,2)),suffix:[0],cost:{actions:3},
    after:{...r,winner:1,hash:traceHash([1,8,0])}}
  const check=()=>{
    const game={parent:1,split:1,edit}
    return audit(task,row,{game,link:digest([task,game])})
  }
  assert.equal(check().greedy.win,true)
  assert.equal(check().trial.win,false)
  edit.suffix=[2]
  assert.throws(check)
})
