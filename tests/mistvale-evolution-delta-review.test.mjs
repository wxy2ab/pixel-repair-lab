import assert from 'node:assert/strict'
import test from 'node:test'
import {compare,forward,seat} from '../scripts/mistvale-evolution-delta-review.mjs'
import {groups} from '../scripts/mistvale-evolution-delta-rank-policy.mjs'

const row=(map,solved,original=0,batch=43)=>({batch,players:2,map,seat:1,solved,original})
test('unique wins across three, six and eighteen arms have different denominators',()=>{
  const seats=[row(1,['ward']),row(2,['ward','funded']),row(3,['ward','cross']),row(4,['veil','ward']),
    row(5,['ward'],1),row(6,[],1)]
  const c=compare(seats)
  const ward=c.perArm.find(t=>t.key==='ward')
  assert.deepEqual(ward,{key:'ward',rescued:4,lost:1,family:['1/1','2/1','3/1'],six:['1/1','3/1'],eighteen:['1/1']})
  assert.equal(c.failed,4)
  assert.equal(c.all,4)
  assert.equal(c.first,0)
})
test('same-budget pair is selected on preceding blocks, never on the scored maps',()=>{
  const init=[row(1,['spear','bulwark']),row(2,['spear','bulwark']),row(3,['veil'])]
  const a=forward([...init,row(4,['veil'],0,46)])[1]
  const b=forward([...init,row(4,['bulwark'],0,46)])[1]
  assert.deepEqual(a.single.arms,['spear','bulwark'])
  assert.deepEqual(a.joint.arms,['spear','veil'])
  assert.deepEqual(a.joint.arms,b.joint.arms)
  assert.deepEqual([a.joint.rescued,b.joint.rescued],[1,0])
})
test('a duplicated or targeted win is not a new win for the fixed panel',()=>{
  const base={batch:43,map:1,seat:0,players:2,rounds:10,losses:5,timeout:0}
  const rows=['base',...Object.values(groups).flat()].map(name=>({...base,name,hash:name,win:+(name==='base'),
    stage:[...groups.raid,...groups.guard].includes(name)?'delta':'panel'}))
  const extra={...base,name:'ward',stage:'repeat',hash:'extra',win:1,losses:4}
  const out=seat([...rows,extra,extra])
  assert.equal(out.wins,2)
  assert.equal(out.different,20)
  assert.equal(out.improved,true)
  assert.equal(out.both,false)
  assert.deepEqual(out.solved,[])
  assert.throws(()=>seat(rows.slice(0,-1)))
  assert.throws(()=>seat([...rows,rows[0]]))
  assert.throws(()=>seat([...rows,extra,{...extra,win:0}]))
})
