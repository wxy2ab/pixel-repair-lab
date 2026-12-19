import test from 'node:test'
import assert from 'node:assert/strict'
import {lift,backward} from '../scripts/mistvale-evolution-inlet-grid-backward.mjs'
import {sample} from '../scripts/mistvale-evolution-inlet-grid-online.mjs'
import {compare} from '../scripts/mistvale-evolution-inlet-grid-diagnose.mjs'

const group='eliminate/open/3'
const out=win=>({win,hash:win?'winner':'loser',timeout:false})
const panels=()=>Array.from({length:4},(_,n)=>Array.from({length:3},(_,seat)=>({
  index:180+n,i:500+n,group,seat,windows:{commit:{x:{gap:34,first:seat===0}},pursue:{x:{gap:10}}},
  results:{base:out(false),raid:out(false),needle:out(true)}
}))).flat()
test('Earlier labels use out-of-map continuation choices, including all other seats of that map in the exclusion',()=>{
  const ts=panels(),base=lift(ts,group)
  assert.ok(base.decisions.every(t=>t.a==='needle'&&t.trainedMaps===3))
  for(const t of ts.filter(r=>r.i===500))t.results.needle=out(false)
  const altered=lift(ts,group)
  assert.deepEqual(altered.decisions.slice(0,3),base.decisions.slice(0,3))
  assert.ok(altered.training.slice(0,3).every(t=>!t.results.raid.win))
  assert.ok(base.training.every(t=>t.results.raid.win))
  assert.ok(ts.every(t=>!t.results.raid.win))
  assert.throws(()=>backward(ts,183),/Future/)
})
test('When the later opportunity is missing it cannot receive credit for continuation',()=>{
  const ts=panels()
  ts[0].windows.pursue=null
  assert.equal(lift(ts,group).decisions[0].a,'raid')
})
test('Audit sampling is based only on intended routes, including identical actions and losses',()=>{
  const rows=['raid','needle','needle','raid'].map(candidate=>({group,ray:'raid',candidate}))
  assert.deepEqual(sample(rows,184),[0,1,2])
  assert.deepEqual(sample(rows,185),[1,2])
})
test('A tie in aggregate must not discard offsetting missed opportunities',()=>{
  const rows=[0,1].map(k=>({control:{either:!!k},cold:{either:false},aggregate:{either:true},
    search:{either:!k},before:out(false),after:out(false)}))
  const comparison=compare(rows)
  assert.deepEqual(comparison.relativeTo.control,{more:1,less:1,net:0})
})
