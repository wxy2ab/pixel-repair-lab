import test from 'node:test'
import assert from 'node:assert/strict'
import {refit} from '../scripts/mistvale-evolution-adaptive-mix.mjs'

function trial(name,win){
  return {edits:[{kind:name}],cost:{actions:5},eligible:true,after:{hash:name,win}}
}
function example(i){
  const common=trial('same',false)
  return {i,work:{root:10},beam:{trials:[common,trial('b',false)]},
    greedy:{trials:[common,trial('g',true)]}}
}
test('Schedule choice excludes its own evaluation maps and counts a shared edit just once',()=>{
  const rows=Array.from({length:15},(_,i)=>example(i)),results=refit(rows,2)
  assert.equal(results.wins,15)
  assert.equal(results.trials,30)
  assert.equal(results.spent,150)
  assert.equal(new Set(results.folds.flatMap(t=>t.test)).size,15)
  for(const fold of results.folds){
    assert.ok(fold.test.every(id=>!fold.train.includes(id)))
    assert.deepEqual(fold.test,fold.score.won)
  }
  rows[0].greedy.trials[1].after.win=false
  const again=refit(rows,2)
  assert.equal(again.wins,14)
  assert.deepEqual(again.folds[0].fit,results.folds[0].fit)
  assert.throws(()=>refit([...rows,rows[1]],2))
})
test('Conflicting results for a proposed common prefix abort a cache hit',()=>{
  const rows=Array.from({length:5},(_,i)=>example(i))
  rows[1].greedy.trials[0]=trial('same',false)
  rows[1].greedy.trials[0].after.hash='different'
  assert.throws(()=>refit(rows,2))
})
