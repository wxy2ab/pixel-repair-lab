import {test} from 'node:test'
import assert from 'node:assert/strict'
import {allocate} from '../scripts/mistvale-rl-options-coverage.mjs'

const game=(win=false,actions=1,rounds=12,losses=4)=>({actions,rounds,losses,win})
function seat(terrain,k,win=false){
  return {terrain,map:terrain,seat:k,group:'eliminate/limited/2',shoal:'base',parent:game(win),
    options:[['guild',1],['line',2]]}
}
test('exhaust the menu on both seats before the first tactical trial',()=>{
  const team=[seat('A',0,true),seat('A',1),seat('B',0),seat('B',1)]
  const calls=[]
  const s=allocate(team,8,(i,k,extra)=>{
    calls.push([i,k])
    return {commands:1,finish:()=>game(extra)}
  })
  assert.deepEqual(calls.slice(0,7),[[0,'guild'],[1,'guild'],[2,'guild'],[3,'guild'],
    [2,'line'],[3,'line'],[2,'screen']])
  assert.equal(s.counts.extra,1)
  assert.equal(s.counts.solved,2)
  assert.equal(s.counts.rescue,1)
  assert.equal(s.counts.paid,8)
  assert.equal(s.rows[2].arm,'screen')
})
test('never credit a truncated arm or peek at a later seat',()=>{
  const team=[seat('A',0),seat('A',1)]
  const s=allocate(team,3,(i,k)=>{
    assert.equal(i,0)
    return {commands:4,finish:()=>assert.fail('unpaid outcome')}
  })
  assert.equal(s.counts.covered,0)
  assert.equal(s.counts.solved,0)
  assert.deepEqual(s.calls,[{index:0,arm:'guild',extra:false,paid:3,complete:false}])
})
test('a win stops priority retries, but can still be improved on the ordinary queue',()=>{
  const s=allocate([seat('A',0),seat('A',1)],4,(i,k,extra)=>{
    assert.equal(extra,false)
    return {commands:1,finish:()=>game(true,1,k==='guild'?10:9,k==='guild'?4:4+i)}
  })
  assert.equal(s.counts.repeat,1)
  assert.deepEqual(s.rows.map(r=>r.arm),['line','guild'])
  assert.equal(s.counts.rescue,2)
})
