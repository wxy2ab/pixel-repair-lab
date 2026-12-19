import test from 'node:test'
import assert from 'node:assert/strict'
import {select,variant,names,first,detail,summarize} from '../scripts/mistvale-evolution-harbor-limited-games.mjs'
import {independent,ranking,profile,sample} from '../scripts/mistvale-evolution-harbor-limited-distribution.mjs'
import {state} from '../scripts/mistvale-evolution-harbor-limited-contact.mjs'

test('chosen terrain is rule-based and cannot inspect outcomes',()=>{
  const item=(index,town,terrain)=>({index,players:2,town,terrain,get source(){throw Error('result accessed')}})
  const rows=[item(33,0,'a'),item(33,1,'c'),item(33,3,'a'),item(33,1,'b'),item(34,2,'d'),item(34,1,'a')]
  assert.equal(select(rows,33,2).terrain,'b')
  assert.equal(select(rows.toReversed(),34,2).terrain,'d')
  assert.throws(()=>select(rows,34,3))
})
test('same rollout has the same clock, stock, target, training, and cash decisions',()=>{
  for(const town of [1,2,3,4])for(const players of [2,3,4]){
    const policy=names.map(n=>variant(town,players,n))
    const flags=policy.map(({flank,axis,standoff,wall,...common})=>common)
    assert.deepEqual(flags[0],flags[1])
    assert.deepEqual(flags[0],flags[2])
    assert.equal(flags[0].launch,flags[0].start+flags[0].hold)
    assert.ok(flags[0].wind&&flags[0].craft&&flags[0].develop&&flags[0].market)
    const [a,b,c]=policy
    assert.equal(a.standoff-3,b.standoff)
    assert.equal(a.standoff+3,c.standoff)
    assert.equal(b.flank,c.axis)
    assert.equal(b.axis,c.flank)
  }
  assert.throws(()=>variant(0,2,'direct'))
  assert.throws(()=>variant(3,2,'other'))
})
test('compare only real instructions and reject opponent or prefix changes',()=>{
  const a=[[0,1,{kind:'end'}],[1,1,{kind:'end'}],[0,2,{kind:'end'}]]
  assert.equal(first(a,structuredClone(a),0,2),null)
  const b=structuredClone(a)
  b[2][2]={kind:'move',id:4,x:2,y:2,z:0}
  assert.equal(first(a,b,0,2).offset,2)
  assert.throws(()=>first(a,b,1,2))
  assert.throws(()=>first(a,b,0,3))
  assert.throws(()=>first(a,b.slice(0,2),0,1))
})
test('compare launch separately from later moves and count distinct shooters',()=>{
  const wind={kind:'use',item:'tailwind',id:1}
  const trace=[[0,2,{kind:'economy',op:'craft',type:'tailwind'}],[1,2,wind],[0,3,wind],
    [0,3,{kind:'attack',id:2}],[0,3,{kind:'attack',id:2}],[0,4,wind]]
  const q=detail({trace},0,{launch:3},[{reason:'wind',round:3}])
  assert.deepEqual([q.wind,q.totalWind,q.strikes,q.shooters,q.craft,q.plannedWind],[1,2,2,1,1,1])
  assert.equal(detail({trace},0,{launch:6}).reached,false)
})
test('the same round may expose the commander before or after an intended launch',()=>{
  const data={trace:[[0,6,{kind:'attack'}],[1,6,{kind:'use',item:'tailwind'}],[2,6,{kind:'attack'}]]}
  const shot={round:6,killed:true},q={launch:6}
  const a=state(data,1,q,{in:{offset:0,killed:false},out:shot})
  assert.deepEqual([a.reached,a.wound,a.fatalBefore,a.launched,a.converted],[true,true,false,true,true])
  const b=state(data,1,q,{in:{offset:2,killed:true}})
  assert.deepEqual([b.wound,b.fatalBefore,b.launched,b.shot],[false,false,true,false])
  const c=state(data,1,{launch:7},{in:{offset:2,killed:true}})
  assert.deepEqual([c.reached,c.wound,c.fatalBefore],[false,true,true])
})
function fixture(seat,index,success){
  const effect={reached:true,wind:1}
  const trials=Object.fromEntries(names.map(k=>[k,{effect,first:null,repairs:0}]))
  const results=Object.fromEntries(['base',...names].map(k=>[k,{win:success.includes(k),timeout:false,hash:k+seat,rounds:10,losses:0}]))
  return {index,i:index*10,seat,players:2,town:1,fog:true,trials,anchor:effect,results}
}
test('retries keep the original and cannot train on a later game',()=>{
  const old=fixture(0,33,['inward']),now=fixture(0,34,['direct','outward'])
  assert.equal(sample(now,[old]).result.earlier.first,2)
  assert.throws(()=>ranking([now],independent(now),false))
  const next=fixture(1,34,['base'])
  const s=summarize([now,next])
  assert.deepEqual(s.frequency,[1,0,1,0])
  assert.deepEqual([s.any,s.acquired,s.lostAll,s.retained],[1,1,1,2])
  assert.equal(profile([sample(now,[old])]).seen.fixed[0].improved,1)
  assert.throws(()=>summarize([next]))
})
