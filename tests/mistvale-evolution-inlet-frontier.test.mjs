import test from 'node:test'
import assert from 'node:assert/strict'
import {indexSeat} from '../scripts/mistvale-evolution-inlet-frontier.mjs'

const row=(stream,hash,rounds,losses,win=true)=>({stream,y:{hash,rounds,losses,win}})

test('reused paths retain their sources but contribute weight only once per seat',()=>{
  const a=row('grid','a',11,5)
  const t=indexSeat([a,row('rally-series','a',11,5),row('polish','b',11,5)])
  assert.deepEqual(t.attempts.map(({stream,weight})=>[stream,weight]),[['grid',1],['rally-series',0],['polish',1]])
  assert.equal(t.traces.length,2)
  assert.deepEqual(t.frontier,['a','b'])
  assert.equal(t.improved,false)
  assert.equal(indexSeat([a]).attempts[0].weight,1)
})

test('keeps both tradeoffs and strict improvements to an original frontier win',()=>{
  const seats=[row('grid','old',20,8),row('grid','fast',10,12),row('grid','slow',22,9),
    row('polish','less',20,7),row('revisit','earlier',18,8),row('rally','defeat',5,1,false)]
  const t=indexSeat(seats)
  assert.deepEqual(t.frontier,['fast','less','earlier'])
  assert.equal(t.original,true)
  assert.equal(t.improved,true)
  assert.equal(t.rescued,false)
  assert.deepEqual(indexSeat(seats.toReversed()).frontier.toSorted(),t.frontier.toSorted())
})

test('improving a weak original without beating a prior frontier win does not count',()=>{
  const t=indexSeat([row('variety','best',12,7),row('variety','slow',20,10),row('polish','new',17,8)])
  assert.deepEqual(t.frontier,['best'])
  assert.equal(t.improved,false)
})

test('unresolved seats and later first wins are separate from refinements',()=>{
  const lost=[row('gap','a',5,10,false),row('gap-retry','b',9,8,false)]
  const t=indexSeat(lost)
  assert.deepEqual(t.frontier,[])
  assert.equal(t.original||t.rescued||t.improved,false)
  const u=indexSeat([...lost,row('closure','c',18,9),row('rally','d',17,8)])
  assert.deepEqual(u.frontier,['d'])
  assert.equal(u.rescued,true)
  assert.equal(u.original||u.improved,false)
})

test('same trace with inconsistent outcomes fails closed',()=>{
  const a=row('grid','a',11,5)
  for(const b of [row('rally','a',11,5,false),row('polish','a',10,5),row('closure','a',11,6)])
    assert.throws(()=>indexSeat([a,b]),/Conflicting outcome/)
})
