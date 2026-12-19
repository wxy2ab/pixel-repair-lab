import test from 'node:test'
import assert from 'node:assert/strict'
import {forks,counts} from '../scripts/mistvale-evolution-inlet-rival-steps.mjs'
import {cost} from '../scripts/mistvale-evolution-inlet-rival-impact.mjs'
const t=(name,win,steps,rounds=10,losses=2)=>({name,y:{win,rounds,losses},
  trace:[[1,4,{kind:'end'}],...steps.map(x=>[0,5,{kind:'move',x}])]})
test('A common move can lead to a win and a loss. Only the later divergence distinguishes them',()=>{
  const rows=forks([t('bad',false,[1,2]),t('good',true,[1,3]),t('else',true,[4,5])],0)
  assert.deepEqual(rows.map(r=>r.offset),[1,2])
  assert.deepEqual(rows[0].pairs,[])
  assert.deepEqual(rows[1].pairs,[{a:1,b:0,why:'win'}])
  assert.deepEqual(counts(rows),{forks:2,supervised:1,win:1,quality:0,mixed:1})
})
test('Faster victories do not dominate lower-loss ones. Identical trajectories are not extra votes',()=>{
  const rows=forks([t('fast',true,[1],8,3),t('safe',true,[2],10,1),t('also',true,[2],10,1),t('slow',true,[3],11,3)],0)
  assert.deepEqual(rows[0].pairs,[{a:0,b:2,why:'quality'},{a:1,b:2,why:'quality'}])
  assert.equal(rows.length,1)
  assert.deepEqual(rows[0].moves[1].plans,['safe','also'])
})
test('The different command must be issued by the tested seat',()=>{
  assert.throws(()=>forks([t('one',true,[1]),t('two',false,[2])],1))
  assert.throws(()=>forks([t('one',true,[1]),t('two',false,[1,2])],0))
})
test('Search cost excludes cached v5. Count all failed attempts, none after the first win',()=>{
  const q=['wing3','focus','rally','wait','hunt0'],r=Object.fromEntries(q.map(k=>[k,{win:false,actions:7}]))
  r.column={win:false};r.v5={win:true}
  assert.deepEqual(cost(r,q),{solved:0,extra:5,first:0,second:0,actions:35})
  r.focus.win=true
  assert.deepEqual(cost(r,q),{solved:1,extra:2,first:0,second:1,actions:14})
  r.column.win=true
  assert.deepEqual(cost(r,q),{solved:1,extra:0,first:1,second:1,actions:0})
})
