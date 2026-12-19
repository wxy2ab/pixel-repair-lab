import test from 'node:test'
import assert from 'node:assert/strict'
import {eligible,audit} from '../scripts/mistvale-evolution-vanguard-followup.mjs'

const pick={kind:'recruit',type:'rider',x:5,y:1}
const first={stage:'vanguard',offset:0,round:2,action:pick}
const parent={hash:'loss',events:[first],trace:[[1,2,pick],[0,3,{kind:'end'}],[1,3,pick]]}
const row={seat:1,i:3,best:null}
const win={win:true,rounds:16,losses:2,hash:'win'}
const action={...pick,type:'line'}
const event={stage:'second',round:3,offset:2,action,original:pick,before:{type:'rider'},after:{type:'line',left:5}}
const changed={hash:'win',events:[first,event],trace:[...parent.trace.slice(0,2),[1,3,action]]}
test('continue solved drafts and unresolved seats with an actual later opportunity',()=>{
  assert.ok(eligible(row,parent))
  assert.ok(eligible({...row,best:{result:win},accepted:true},parent))
  assert.ok(!eligible({...row,best:{result:win},accepted:false},parent))
  assert.ok(!eligible({...row,seat:0},parent))
  for(const round of [2,8])assert.ok(!eligible(row,{...parent,trace:[[1,round,pick]]}))
  assert.ok(!eligible(row,{...parent,events:[]}))
})
test('a later purchase cannot alter the first decision, prior opponent actions, or a better win',()=>{
  assert.ok(audit(row,parent,changed,'abc',win).accepted)
  assert.ok(!audit({...row,best:{result:{...win,rounds:8}}},parent,changed,'abc',win).accepted)
  assert.throws(()=>audit(row,parent,{...changed,events:[{...first,round:1},event]},'abc',win))
  assert.throws(()=>audit(row,parent,{...changed,trace:[parent.trace[0],[0,3,pick],changed.trace[2]]},'abc',win))
  assert.throws(()=>audit(row,parent,{...changed,events:[first,event,event]},'abc',win))
  assert.throws(()=>audit(row,parent,{...changed,events:[first,{...event,round:2}]},'abc',win))
  assert.throws(()=>audit(row,parent,{...changed,events:[first,{...event,after:{type:'line',left:-1}}]},'abc',win))
  assert.ok(!audit(row,parent,parent,'abc',{win:false}).accepted)
})
