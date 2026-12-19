import assert from 'node:assert/strict'
import test from 'node:test'
import {confirm,winningEdits} from '../scripts/mistvale-evolution-confirm.mjs'
import {empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'

// River stage four, training map 13. Keep the small input fixture here so a
// fresh installation need not have the experiment directory or checkpoints.
const row={i:13,seat:1,rival:'champion',
  terrain:'bfbd89d0849423b4c334e638b59b7c8904287c03d6256931fb0455c2c5acad23',
  config:{seed:2038547971,sides:2,races:[3,1],race:3,size:3,richness:1,mode:'city',victory:'leaders',
    fog:'all',buildings:2,project:'either',townLimits:{actions:1,trade:1,train:1,project:2}}}
const pool={champion:empty()}
const outcome={win:true,timeout:false,score:.8111203,turns:30,attacks:111,rounds:30,winner:1,
  reason:'expedition',hp:[0,340],losses:[44,51],
  hash:'d10abbc03e370a34f4cb2ce1d84c639b0d000b4aa03bb90fa5f4bcf79904a966'}
const edits=[
  {at:0,kind:'strategy',choice:1,round:5,offset:41,replayFrom:41,naturalIndex:0,
    prefix:'06ec3f5e3239e53dd6731dd0d737540ee5a922d75c8033f4bf1000241b7725a1'},
  {at:23,kind:'strategy',choice:2,round:23,offset:885,replayFrom:885,naturalIndex:0,
    prefix:'5b925edbe13977258ff84220d12ceb614d2f0345e3e81484681c294a348b9007'}
]
test('a fresh game reproduces a beam win including both edits and all opponent commands',()=>{
  const initial=digest([row,pool,edits,outcome])
  const result=confirm(row,pool,edits,outcome)
  assert.deepEqual(result.outcome,outcome)
  assert.deepEqual(result.points.map(({a,natural,...p})=>p),edits)
  assert.ok(result.decisions>edits.at(-1).at)
  assert.deepEqual(new Set(result.trace.map(([k])=>k)),new Set([0,1]))
  assert.equal(digest(result.trace.map(t=>JSON.stringify(t)+'\n').join('')),outcome.hash)
  assert.equal(digest([row,pool,edits,outcome]),initial)
})

test('invalid inputs cannot silently use the wrong opponent, winner, or edit sequence',()=>{
  assert.throws(()=>confirm({...row,rival:'previous'},pool,edits,outcome),/Missing frozen policy/)
  assert.throws(()=>confirm({...row,split:'arena'},pool,edits,outcome),/training map/)
  assert.throws(()=>confirm(row,pool,edits,{...outcome,winner:0}),/Wrong winner/)
  assert.throws(()=>confirm(row,pool,edits.toReversed(),outcome),/ordered unique/)
  assert.throws(()=>confirm(row,pool,[edits[0],edits[0]],outcome),/ordered unique/)
})

function trial(parent,at,choice=1){
  return {parent,at,kind:'strategy',choice,naturalIndex:0,a:{name:'forced'},natural:{name:'direct'},
    eligible:true,accepted:false,round:at+1,prefix:'prefix-'+at,offset:at*3,replayFrom:at*3}
}
const key=({at,choice,kind})=>({at,choice,kind})
test('winning edits follow rejected parents and drop rewound interventions',()=>{
  const probe=[trial(-1,1),trial(0,8)]
  const trials=[trial('probe/1',4),trial('trial/0',9)]
  const beam={best:'trial/1',outcome,edits:[probe[0],...trials].map(key),trials}
  const expected=winningEdits({probe:{trials:probe}},{beam},'beam')
  assert.deepEqual(expected.map(t=>t.at),[1,4,9])
  assert.deepEqual(expected.map(t=>t.prefix),['prefix-1','prefix-4','prefix-9'])
  trials[0].eligible=false
  assert.throws(()=>winningEdits({probe:{trials:probe}},{beam},'beam'),/Over-budget/)
  trials[0].eligible=true
  trials[0].parent='trial/1'
  assert.throws(()=>winningEdits({probe:{trials:probe}},{beam},'beam'),/Cyclic/)
})

test('returning to a natural choice erases both that edit and all later edits',()=>{
  const trials=[trial('root',2),trial('trial/0',7),trial('trial/1',2,0),trial('trial/2',4)]
  const greedy={best:'trial/3',outcome,edits:[key(trials[3])],trials}
  assert.deepEqual(winningEdits({},{greedy},'greedy').map(key),greedy.edits)
  greedy.edits.unshift(key(trials[0]))
  assert.throws(()=>winningEdits({},{greedy},'greedy'),/Changed intervention chain/)
})
