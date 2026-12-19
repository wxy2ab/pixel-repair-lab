import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {root} from '../scripts/mistvale-evolution-inlet-closure.mjs'
import {audit,aggregate,outcome,prefixes,receiptOf} from '../scripts/mistvale-evolution-inlet-closure-audit.mjs'

const old={kind:'attack',id:2,target:4,attack:0}
const action={...old,target:3}
const p={offset:2,round:5,step:1,action,was:old,method:'finish'}
const parent={combat:23,terrain:'abc',trace:[[0,5,{kind:'end'}],[1,5,{kind:'move',id:2,x:0,y:3}],[1,5,old]]}
const child={...parent,trace:[...parent.trace.slice(0,2),[1,5,action]]}
const orders=[{round:5,offset:2,action,why:'finish'}]
test('Only a strict Pareto improvement gets credit on a previously won parent',()=>{
  const win={win:true,losses:20,rounds:22},lost={...win,win:false}
  const pairs=[[lost,win,'rescued'],[lost,lost,'failed'],[win,lost,'lost'],[win,win,'equal'],
    [win,{...win,losses:19,rounds:23},'trade'],[win,{...win,rounds:23},'worse'],
    [win,{...win,rounds:21},'improved'],[win,{...win,losses:18},'improved']]
  const rows=pairs.map(([b,a,expected])=>{
    assert.equal(outcome(b,a),expected)
    return {offset:2,commands:5,x:{parentLosses:b.losses,parentRounds:b.rounds},y:{...a,kind:expected,novel:true}}
  })
  assert.deepEqual(aggregate(rows),{attempts:8,novel:8,wins:6,rescued:1,failed:1,improved:2,equal:1,
    trade:1,worse:1,lost:1,timeout:0,prefixCommands:16,commands:40,savedRounds:1,savedLosses:2})
})
test('Identical pre-command sequence, combat stream, turn start and matching issued order are required',()=>{
  prefixes(parent,child,1,p,orders)
  const changed=structuredClone(child)
  changed.trace[1][2].y=5
  for(const c of [changed,{...child,combat:24},{...child,terrain:'z'},parent])
    assert.throws(()=>prefixes(parent,c,1,p,orders))
  for(const diff of [{step:0},{offset:1},{was:action},{method:'rush'},{round:4},{step:1.4}])
    assert.throws(()=>prefixes(parent,child,1,{...p,...diff},orders))
  assert.throws(()=>prefixes(parent,child,1,p,[]))
})
test('Receipt counts physical military orders, rejects repaired or mismatched decisions',()=>{
  const data={...child,trace:[...child.trace,[1,5,{kind:'order'}]],hash:'h',repairs:[],result:{commands:[1,3]}}
  const one={data,orders:[[],orders],calls:[null,null],observations:[{offset:2}]}
  assert.deepEqual(receiptOf(one,1),{hash:'h',n:4,orderCount:1,repairs:0,windows:null})
  assert.throws(()=>receiptOf({...one,data:{...data,repairs:[{}]}},1))
  assert.throws(()=>receiptOf({...one,orders:[[],[...orders,...orders]]},1))
  assert.throws(()=>receiptOf({...one,observations:[{offset:0}]},1))
  assert.throws(()=>receiptOf({...one,calls:[null,{}]},1))
})
test('First 24 sealed training visits reproduce their chain, winners, and search labels',
  {skip:!existsSync(join(root,'visit-24.json'))},()=>{
    const {summary,labels,wins}=audit(24)
    assert.equal(summary.chain,'eb0d62539097325cf74d12286ec46d6fcaac1d8c4829f14cb127927499edf9a1')
    assert.equal(summary.labels,'70eb0544927deb139f0b63217261e3885f51cf645604708ffb04d685b163042d')
    assert.deepEqual(summary.stats,{seats:24,attempts:93,novel:93,rescued:4,improved:1,empty:1})
    assert.deepEqual([labels.length,wins.length,summary.nativeWins],[93,9,9])
    assert.deepEqual(summary.chosen.map(t=>[t.i,t.seat,t.label]),
      [[7210,2,'try2'],[7219,2,'try3'],[7264,2,'try1'],[7279,1,'try2']])
    assert.deepEqual([summary.outcomes.savedRounds,summary.outcomes.savedLosses],[0,1])
    assert.ok(labels.every(t=>!('win' in t.x)&&!('hash' in t.x)&&!('accepted' in t.x)))
  })
