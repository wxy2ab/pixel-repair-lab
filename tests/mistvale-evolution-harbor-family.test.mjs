import test from 'node:test'
import assert from 'node:assert/strict'
import {families,variants,merge} from '../scripts/mistvale-evolution-harbor-family.mjs'
import {distribution} from '../scripts/mistvale-evolution-harbor-breakdown.mjs'
import {recommend,replay,select,improved} from '../scripts/mistvale-evolution-harbor-rerank.mjs'

test('Four strategies each have three distinct, stable execution plans',()=>{
  const names=Object.values(families).flat()
  assert.equal(new Set(names).size,12)
  assert.equal(new Set(names.map(k=>JSON.stringify(variants[k]))).size,12)
  for(const family of Object.values(families))assert.equal(family.length,3)
  assert.throws(()=>merge([{i:7,seat:1}],[]))
})
const row=(i,wins)=>({
  index:1,players:3,
  results:Object.fromEntries(['base','a','b','c'].map(k=>[k,{hash:k+i,win:wins.includes(k),timeout:false,rounds:8,losses:1}])),
  contact:{base:{},a:{},b:{},c:{}}
})
test('Report counts identical traces once for execution diversity, keeps both win and loss witnesses',()=>{
  const ts=[row(1,['a']),row(2,['b','c']),row(3,['a','b','c']),row(4,[])]
  ts[3].results.b.hash=ts[3].results.c.hash=ts[3].results.a.hash
  const r=distribution(ts,['a','b','c'])
  assert.deepEqual(r.buckets,[1,1,1,1])
  assert.equal(r.different,3)
  assert.equal(r.mixed,2)
  assert.equal(r.onlyExtra,1)
  assert.equal(r.scores.a.unique,1)
})
test('Live choices are frozen on earlier batches only. An original win needs a Pareto improvement',()=>{
  const t=row(1,['b'])
  assert.deepEqual(select({test:['a','b']},[t],3,2),{test:'b'})
  assert.throws(()=>select({test:['a','b']},[t],3,1))
  const invalid=row(2,['a'])
  delete invalid.results.b.timeout
  assert.throws(()=>select({test:['a','b']},[invalid],3,2))
  assert.equal(improved(t.results.b,{win:true,rounds:7,losses:2}),false)
  assert.equal(improved(t.results.b,{win:true,rounds:7,losses:1}),true)
})
test('A second attempt can stay with the strategy. Its first decision ignores all current results',()=>{
  const g={x:['a','b','c'],y:['d','e','f']}
  const data=Object.fromEntries(Object.values(g).flat().map(k=>[k,{good:k==='b',signal:'noShot'}]))
  const p={index:2,players:2,fog:true,won:false,signal:'overrun',data}
  const r=replay(g,[],p)
  assert.equal(r.first.arm,'a')
  assert.deepEqual(r.paths.stay,{path:['a','b'],success:true})
  assert.deepEqual(r.paths.switch,{path:['a','d'],success:false})
  assert.throws(()=>recommend(g,[p],p))
  p.data.a.good=true
  const changed=replay(g,[],p)
  assert.equal(changed.first.arm,r.first.arm)
  assert.deepEqual(changed.paths.stay.path,['a'])
})
