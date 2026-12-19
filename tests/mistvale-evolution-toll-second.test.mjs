import {test} from 'node:test'
import assert from 'node:assert/strict'
import {inspect,summarize} from '../scripts/mistvale-evolution-toll-second.mjs'

const a={kind:'move',id:1,x:3,y:2,z:0},b={...a,x:4},end={kind:'end'}
const first={round:7,offset:0,step:{action:a}}
const entry=(stage,offset,round,action)=>({stage:'command/'+stage,offset,round,action})
const anchor={data:{terrain:'example',combat:4,trace:[[0,7,end]],result:{winner:1}},orders:[[]],observations:[]}
function sample(){
  const trace=[[0,7,a],[0,7,end],[1,7,end],[0,8,b],[0,8,{kind:'hireHero'}],[0,8,end]]
  return {data:{...anchor.data,trace},orders:[[{...entry('toll',0,7,a),reason:'move'},entry('toll-return',3,8,b)]],
    observations:[{value:{action:b}}]}
}
test('absence of a trigger is checked through the final action',()=>{
  assert.equal(inspect(anchor,structuredClone(anchor),0,null).changes,0)
  assert.throws(()=>inspect(anchor,sample(),0,null))
  const changed=structuredClone(anchor)
  changed.data.result.winner=0
  assert.throws(()=>inspect(anchor,changed,0,null))
})
test('return requires an actual recent departure and a verified shared prefix',()=>{
  assert.deepEqual(inspect(anchor,sample(),0,first),{changes:2,returns:1,buys:1})
  const invalid=sample()
  invalid.orders[0][0].reason='ward'
  assert.throws(()=>inspect(anchor,invalid,0,first))
  assert.throws(()=>inspect(anchor,sample(),0,{...first,step:{action:b}}))
  const expired=sample()
  expired.orders[0][1].round=expired.data.trace[3][1]=12
  assert.throws(()=>inspect(anchor,expired,0,first))
})
test('summaries count a seat only once and require complete rotations',()=>{
  const rows=[0,1].map(seat=>({i:1,players:2,seat,returns:2,buys:2,first,link:'x',
    results:{base:{hash:'a',win:seat===0,timeout:false},back:{hash:'b',win:seat===1,timeout:false}}}))
  const r=summarize(rows)
  assert.equal(r.returned,2)
  assert.deepEqual(r.gained,['1/1'])
  assert.deepEqual(r.lost,['1/0'])
  assert.throws(()=>summarize(rows.slice(0,1)))
})
