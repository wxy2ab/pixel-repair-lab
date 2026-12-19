import test from 'node:test'
import assert from 'node:assert/strict'
import {flow} from '../scripts/mistvale-evolution-frontier-autopsy.mjs'
import {period,review} from '../scripts/mistvale-evolution-frontier-review.mjs'

function example(round){
  const curve=Array.from({length:8},(_,j)=>{
    const f=flow()
    if(j===round){f.incoming={1:1,2:2};f.losses=2}
    const losses=j>round?2:0
    return {round:j,delta:j-round,teams:[{n:6-losses,hp:180-30*losses,losses,lord:48}],flows:[f]}
  })
  return {id:'7-2',seat:0,players:3,terrain:'t',first:{round,k:1},foe:1,winner:2,death:6,curve}
}
test('推迟交锋会改变日历上的损失，同时按接敌时间对齐排除这种表观收益',()=>{
  const result=review([example(2)],[example(4)])
  assert.equal(result.delayed,1)
  const [calendar,contact]=['calendar','contact'].map(clock=>result.windows.find(t=>t.clock===clock&&t.start===0&&t.end===1))
  assert.deepEqual(calendar.reducedFronts,['7-2'])
  assert.equal(calendar.fewerLosses,1)
  assert.equal(contact.fewerLosses,0)
  assert.equal(contact.alt.incoming,3)
  assert.equal(contact.alt.losses,2)
  assert.deepEqual(contact.reducedFronts,[])
  assert.deepEqual(result.windows.at(-1).missing,['7-2'])
})
test('只比较有两端快照的完整窗口，拒绝战损账不平和不同地形',()=>{
  const a=example(2),b=example(4)
  assert.equal(period(b,4,0,5),null)
  b.curve[5].teams[0].n++
  assert.throws(()=>period(b,4,0,1))
  assert.throws(()=>review([a],[{...a,terrain:'other'}]))
  assert.throws(()=>review([a,a],[a,a]))
})
